package postgres

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"slotlab/internal/app/simulation"
)

// JobStore persists simulation jobs in PostgreSQL.
type JobStore struct {
	pool *pgxpool.Pool
}

func NewJobStore(pool *pgxpool.Pool) *JobStore {
	return &JobStore{pool: pool}
}

var _ simulation.JobStore = (*JobStore)(nil)

func (s *JobStore) Save(job simulation.Job) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	var lease any
	if job.LeaseUntil.IsZero() {
		lease = nil
	} else {
		lease = job.LeaseUntil.UTC()
	}
	_, err := s.pool.Exec(ctx, `
INSERT INTO simulation_jobs (
  id, version_id, seed, start_index, trial_count, completed_trials, last_checkpoint,
  worker_id, lease_until, status, error, algorithm_id, mean_return_x, hit_rate, hit_count,
  total_stake_sum, total_pay_sum, created_at, updated_at,
  accum_sum_x, accum_stake, accum_pay, checkpoint_every
) VALUES (
  $1,$2,$3,$4,$5,$6,$7,
  $8,$9,$10,$11,$12,$13,$14,$15,
  $16,$17,$18,$19,
  $20,$21,$22,$23
)
ON CONFLICT (id) DO UPDATE SET
  version_id=EXCLUDED.version_id,
  seed=EXCLUDED.seed,
  start_index=EXCLUDED.start_index,
  trial_count=EXCLUDED.trial_count,
  completed_trials=EXCLUDED.completed_trials,
  last_checkpoint=EXCLUDED.last_checkpoint,
  worker_id=EXCLUDED.worker_id,
  lease_until=EXCLUDED.lease_until,
  status=EXCLUDED.status,
  error=EXCLUDED.error,
  algorithm_id=EXCLUDED.algorithm_id,
  mean_return_x=EXCLUDED.mean_return_x,
  hit_rate=EXCLUDED.hit_rate,
  hit_count=EXCLUDED.hit_count,
  total_stake_sum=EXCLUDED.total_stake_sum,
  total_pay_sum=EXCLUDED.total_pay_sum,
  updated_at=EXCLUDED.updated_at,
  accum_sum_x=EXCLUDED.accum_sum_x,
  accum_stake=EXCLUDED.accum_stake,
  accum_pay=EXCLUDED.accum_pay,
  checkpoint_every=EXCLUDED.checkpoint_every
`,
		job.ID, job.VersionID, int64(job.Seed), int64(job.StartIndex), job.TrialCount, job.CompletedTrials, job.LastCheckpoint,
		job.WorkerID, lease, string(job.Status), job.Error, job.AlgorithmID, job.MeanReturnX, job.HitRate, job.HitCount,
		job.TotalStakeSum, job.TotalPaySum, job.CreatedAt.UTC(), job.UpdatedAt.UTC(),
		job.AccumSumX, job.AccumStake, job.AccumPay, job.CheckpointEvery,
	)
	return err
}

func (s *JobStore) LoadAll() ([]simulation.Job, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, version_id, seed, start_index, trial_count, completed_trials, last_checkpoint,
       worker_id, lease_until, status, error, algorithm_id, mean_return_x, hit_rate, hit_count,
       total_stake_sum, total_pay_sum, created_at, updated_at,
       accum_sum_x, accum_stake, accum_pay, checkpoint_every
FROM simulation_jobs
ORDER BY created_at ASC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]simulation.Job, 0)
	for rows.Next() {
		var (
			job            simulation.Job
			seed           int64
			startIndex     int64
			lease          *time.Time
			status         string
			mean, hitRate  *string
			stake, pay     *string
			accumX, accumS *string
			accumP         *string
		)
		if err := rows.Scan(
			&job.ID, &job.VersionID, &seed, &startIndex, &job.TrialCount, &job.CompletedTrials, &job.LastCheckpoint,
			&job.WorkerID, &lease, &status, &job.Error, &job.AlgorithmID, &mean, &hitRate, &job.HitCount,
			&stake, &pay, &job.CreatedAt, &job.UpdatedAt,
			&accumX, &accumS, &accumP, &job.CheckpointEvery,
		); err != nil {
			return nil, err
		}
		job.Seed = uint64(seed)
		job.StartIndex = uint64(startIndex)
		job.Status = simulation.JobStatus(status)
		if lease != nil {
			job.LeaseUntil = lease.UTC()
		}
		job.MeanReturnX = deref(mean)
		job.HitRate = deref(hitRate)
		job.TotalStakeSum = deref(stake)
		job.TotalPaySum = deref(pay)
		job.AccumSumX = deref(accumX)
		job.AccumStake = deref(accumS)
		job.AccumPay = deref(accumP)
		out = append(out, job)
	}
	return out, rows.Err()
}

func deref(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}
