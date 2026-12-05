package simulation

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"sync"
	"time"

	"slotlab/internal/mathcore"
)

var (
	ErrJobNotFound = errors.New("simulation: job not found")
	ErrJobConflict = errors.New("simulation: job conflict")
)

type JobStatus string

const (
	JobPending   JobStatus = "PENDING"
	JobRunning   JobStatus = "RUNNING"
	JobCompleted JobStatus = "COMPLETED"
	JobCancelled JobStatus = "CANCELLED"
	JobFailed    JobStatus = "FAILED"
)

type Job struct {
	ID              string    `json:"id"`
	VersionID       string    `json:"version_id"`
	Seed            uint64    `json:"seed"`
	StartIndex      uint64    `json:"start_index"`
	TrialCount      int64     `json:"trial_count"`
	CompletedTrials int64     `json:"completed_trials"`
	CheckpointEvery int64     `json:"checkpoint_every"`
	LastCheckpoint  int64     `json:"last_checkpoint"`
	WorkerID        string    `json:"worker_id,omitempty"`
	LeaseUntil      time.Time `json:"lease_until,omitempty"`
	Status          JobStatus `json:"status"`
	Error           string    `json:"error,omitempty"`
	AlgorithmID     string    `json:"algorithm_id"`
	MeanReturnX     string    `json:"mean_return_x,omitempty"`
	HitRate         string    `json:"hit_rate,omitempty"`
	HitCount        int64     `json:"hit_count"`
	TotalStakeSum   string    `json:"total_stake_sum,omitempty"`
	TotalPaySum     string    `json:"total_pay_sum,omitempty"`
	// Exact accumulators for durable resume (Rat.String form).
	AccumSumX  string    `json:"accum_sum_x,omitempty"`
	AccumStake string    `json:"accum_stake,omitempty"`
	AccumPay   string    `json:"accum_pay,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

type JobService struct {
	mu         sync.Mutex
	jobs       map[string]*jobState
	chunk      int64
	checkpoint int64
	workers    int
	workerSem  chan struct{}
	now        func() time.Time
	newID      func() string
	resolve    func(versionID string) (mathcore.ModelDefinition, error)
	leaseTTL   time.Duration
	store      JobStore
}

type jobState struct {
	job      Job
	cancelCh chan struct{}
	def      mathcore.ModelDefinition
}

func NewJobService(resolve func(versionID string) (mathcore.ModelDefinition, error)) *JobService {
	return NewJobServiceWithWorkers(resolve, 2)
}

func NewJobServiceWithWorkers(resolve func(versionID string) (mathcore.ModelDefinition, error), workers int) *JobService {
	return NewJobServiceWithStore(resolve, workers, NewMemoryJobStore())
}

func NewJobServiceWithStore(
	resolve func(versionID string) (mathcore.ModelDefinition, error),
	workers int,
	store JobStore,
) *JobService {
	if workers < 1 {
		workers = 1
	}
	if store == nil {
		store = NewMemoryJobStore()
	}
	return &JobService{
		jobs:       make(map[string]*jobState),
		chunk:      250,
		checkpoint: 1000,
		workers:    workers,
		workerSem:  make(chan struct{}, workers),
		now:        time.Now,
		newID:      newJobID,
		resolve:    resolve,
		leaseTTL:   15 * time.Second,
		store:      store,
	}
}

func (s *JobService) persistLocked(job Job) {
	if s.store == nil {
		return
	}
	_ = s.store.Save(job)
}

// ResumeIncomplete reloads durable jobs and re-dispatches non-terminal ones.
func (s *JobService) ResumeIncomplete() (int, error) {
	if s.store == nil {
		return 0, nil
	}
	items, err := s.store.LoadAll()
	if err != nil {
		return 0, err
	}
	resumed := 0
	for _, job := range items {
		if isTerminal(job.Status) {
			s.mu.Lock()
			s.jobs[job.ID] = &jobState{job: job, cancelCh: make(chan struct{})}
			s.mu.Unlock()
			continue
		}
		def, err := s.resolve(job.VersionID)
		if err != nil {
			job.Status = JobFailed
			job.Error = err.Error()
			job.UpdatedAt = s.now().UTC()
			_ = s.store.Save(job)
			s.mu.Lock()
			s.jobs[job.ID] = &jobState{job: job, cancelCh: make(chan struct{})}
			s.mu.Unlock()
			continue
		}
		job.Status = JobPending
		job.WorkerID = ""
		job.LeaseUntil = time.Time{}
		job.UpdatedAt = s.now().UTC()
		st := &jobState{
			job:      job,
			cancelCh: make(chan struct{}),
			def:      def,
		}
		s.mu.Lock()
		s.jobs[job.ID] = st
		s.mu.Unlock()
		_ = s.store.Save(job)
		go s.dispatch(job.ID)
		resumed++
	}
	return resumed, nil
}

func newJobID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

type StartJobInput struct {
	VersionID  string
	Seed       uint64
	StartIndex uint64
	TrialCount int64
}

func (s *JobService) WorkerSlots() int { return s.workers }

func (s *JobService) Start(in StartJobInput) (Job, error) {
	if in.VersionID == "" || in.TrialCount <= 0 {
		return Job{}, fmt.Errorf("%w: version_id and positive trial_count required", ErrJobConflict)
	}
	if in.TrialCount > 5_000_000 {
		return Job{}, fmt.Errorf("%w: trial_count too large", ErrJobConflict)
	}
	def, err := s.resolve(in.VersionID)
	if err != nil {
		return Job{}, err
	}
	now := s.now().UTC()
	id := s.newID()
	st := &jobState{
		job: Job{
			ID:              id,
			VersionID:       in.VersionID,
			Seed:            in.Seed,
			StartIndex:      in.StartIndex,
			TrialCount:      in.TrialCount,
			CheckpointEvery: s.checkpoint,
			Status:          JobPending,
			AlgorithmID:     AlgorithmID,
			CreatedAt:       now,
			UpdatedAt:       now,
		},
		cancelCh: make(chan struct{}),
		def:      def,
	}
	s.mu.Lock()
	s.jobs[id] = st
	s.persistLocked(st.job)
	s.mu.Unlock()
	go s.dispatch(id)
	return st.job, nil
}

func (s *JobService) Get(id string) (Job, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.jobs[id]
	if !ok {
		return Job{}, ErrJobNotFound
	}
	return st.job, nil
}

func (s *JobService) Cancel(id string) (Job, error) {
	s.mu.Lock()
	st, ok := s.jobs[id]
	if !ok {
		s.mu.Unlock()
		return Job{}, ErrJobNotFound
	}
	if isTerminal(st.job.Status) {
		job := st.job
		s.mu.Unlock()
		return job, fmt.Errorf("%w: job already finished", ErrJobConflict)
	}
	select {
	case <-st.cancelCh:
	default:
		close(st.cancelCh)
	}
	s.mu.Unlock()
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		s.mu.Lock()
		cur := s.jobs[id].job
		s.mu.Unlock()
		if isTerminal(cur.Status) {
			return cur, nil
		}
		time.Sleep(10 * time.Millisecond)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.jobs[id].job, nil
}

func (s *JobService) dispatch(id string) {
	select {
	case s.workerSem <- struct{}{}:
	case <-s.cancelWait(id):
		s.finish(id, JobCancelled, "", 0, mathcore.Zero(), mathcore.Zero(), mathcore.Zero(), 0)
		return
	}
	defer func() { <-s.workerSem }()
	s.run(id)
}

func (s *JobService) cancelWait(id string) <-chan struct{} {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.jobs[id]
	if !ok {
		ch := make(chan struct{})
		close(ch)
		return ch
	}
	return st.cancelCh
}

func (s *JobService) run(id string) {
	s.mu.Lock()
	st, ok := s.jobs[id]
	if !ok {
		s.mu.Unlock()
		return
	}
	workerID := "worker-" + s.newID()[:8]
	st.job.Status = JobRunning
	st.job.WorkerID = workerID
	st.job.LeaseUntil = s.now().UTC().Add(s.leaseTTL)
	st.job.UpdatedAt = s.now().UTC()
	def := st.def
	seed := st.job.Seed
	start := st.job.StartIndex
	total := st.job.TrialCount
	done := st.job.CompletedTrials
	hits := st.job.HitCount
	cancelCh := st.cancelCh
	sumX, errSum := mathcore.ParseRat(st.job.AccumSumX)
	totalStake, errStake := mathcore.ParseRat(st.job.AccumStake)
	totalPay, errPay := mathcore.ParseRat(st.job.AccumPay)
	s.persistLocked(st.job)
	s.mu.Unlock()
	if errSum != nil || errStake != nil || errPay != nil {
		s.finish(id, JobFailed, "corrupt durable accumulators", done, mathcore.Zero(), mathcore.Zero(), mathcore.Zero(), hits)
		return
	}

	for done < total {
		select {
		case <-cancelCh:
			s.finish(id, JobCancelled, "", done, sumX, totalStake, totalPay, hits)
			return
		default:
		}
		chunk := s.chunk
		if remaining := total - done; remaining < chunk {
			chunk = remaining
		}
		for i := int64(0); i < chunk; i++ {
			select {
			case <-cancelCh:
				s.finish(id, JobCancelled, "", done, sumX, totalStake, totalPay, hits)
				return
			default:
			}
			round, err := RunPaidTrial(TrialInput{
				Seed:       seed,
				TrialIndex: start + uint64(done),
				Definition: def,
			})
			if err != nil {
				s.finish(id, JobFailed, err.Error(), done, sumX, totalStake, totalPay, hits)
				return
			}
			x, err := round.TotalPayout.Quo(round.PaidStake)
			if err != nil {
				s.finish(id, JobFailed, err.Error(), done, sumX, totalStake, totalPay, hits)
				return
			}
			sumX = sumX.Add(x)
			totalStake = totalStake.Add(round.PaidStake)
			totalPay = totalPay.Add(round.TotalPayout)
			if round.TotalPayout.Sign() > 0 {
				hits++
			}
			done++
		}
		s.progress(id, workerID, done, sumX, totalStake, totalPay, hits)
	}
	s.finish(id, JobCompleted, "", done, sumX, totalStake, totalPay, hits)
}

func (s *JobService) progress(id, workerID string, done int64, sumX, stake, pay mathcore.Rat, hits int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.jobs[id]
	if !ok || st.job.Status != JobRunning {
		return
	}
	st.job.CompletedTrials = done
	st.job.HitCount = hits
	st.job.TotalStakeSum = stake.Display(4)
	st.job.TotalPaySum = pay.Display(4)
	st.job.AccumSumX = sumX.String()
	st.job.AccumStake = stake.String()
	st.job.AccumPay = pay.String()
	st.job.WorkerID = workerID
	st.job.LeaseUntil = s.now().UTC().Add(s.leaseTTL)
	if s.checkpoint > 0 && done%s.checkpoint == 0 {
		st.job.LastCheckpoint = done
	}
	if done > 0 {
		mean, err := sumX.Quo(mathcore.MustRat(done, 1))
		if err == nil {
			st.job.MeanReturnX = mean.Display(8)
		}
		st.job.HitRate = mathcore.MustRat(hits, done).Display(8)
	}
	st.job.UpdatedAt = s.now().UTC()
	s.persistLocked(st.job)
}

// SetChunkSize overrides the trial chunk size (tests / tuning).
func (s *JobService) SetChunkSize(n int64) {
	if n < 1 {
		n = 1
	}
	s.mu.Lock()
	s.chunk = n
	s.mu.Unlock()
}

func isTerminal(status JobStatus) bool {
	return status == JobCompleted || status == JobCancelled || status == JobFailed
}

func (s *JobService) finish(id string, status JobStatus, errMsg string, done int64, sumX, stake, pay mathcore.Rat, hits int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.jobs[id]
	if !ok {
		return
	}
	if isTerminal(st.job.Status) {
		return
	}
	st.job.Status = status
	st.job.Error = errMsg
	st.job.CompletedTrials = done
	st.job.HitCount = hits
	st.job.TotalStakeSum = stake.Display(4)
	st.job.TotalPaySum = pay.Display(4)
	st.job.AccumSumX = sumX.String()
	st.job.AccumStake = stake.String()
	st.job.AccumPay = pay.String()
	st.job.LastCheckpoint = done
	st.job.LeaseUntil = time.Time{}
	st.job.WorkerID = ""
	if done > 0 {
		mean, err := sumX.Quo(mathcore.MustRat(done, 1))
		if err == nil {
			st.job.MeanReturnX = mean.Display(8)
		}
		st.job.HitRate = mathcore.MustRat(hits, done).Display(8)
	}
	st.job.UpdatedAt = s.now().UTC()
	s.persistLocked(st.job)
}
