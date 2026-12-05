package emulator

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"sync"
	"time"

	adaptrng "slotlab/internal/adapt/rng"
	"slotlab/internal/domain/authoring"
	"slotlab/internal/domain/emulator"
	"slotlab/internal/mathcore"
)

type CatalogEntry struct {
	VersionID   authoring.VersionID
	ModelID     authoring.ModelID
	Label       string
	ProfileID   string
	Mode        mathcore.EvalMode
	Geometry    mathcore.Geometry
	Definition  mathcore.ModelDefinition
	ContentHash string
}

type Service struct {
	mu       sync.Mutex
	catalog  []CatalogEntry
	byVer    map[authoring.VersionID]CatalogEntry
	sessions map[emulator.SessionID]*emulator.Session
	initial  mathcore.Rat
	now      func() time.Time
	newID    func() string
}

func NewService(initialGrant mathcore.Rat, catalog []CatalogEntry) *Service {
	s := &Service{
		catalog:  append([]CatalogEntry(nil), catalog...),
		byVer:    make(map[authoring.VersionID]CatalogEntry),
		sessions: make(map[emulator.SessionID]*emulator.Session),
		initial:  initialGrant,
		now:      time.Now,
		newID:    newRandomID,
	}
	for _, e := range catalog {
		s.byVer[e.VersionID] = e
	}
	return s
}

func newRandomID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

func (s *Service) ListCatalog() []CatalogEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]CatalogEntry, len(s.catalog))
	copy(out, s.catalog)
	return out
}

func (s *Service) CreateSession(versionID authoring.VersionID) (emulator.Session, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.byVer[versionID]
	if !ok {
		return emulator.Session{}, emulator.ErrNotFound
	}
	def := entry.Definition
	now := s.now().UTC()
	sess := &emulator.Session{
		ID:             emulator.SessionID(s.newID()),
		ModelVersionID: entry.VersionID,
		ModelID:        entry.ModelID,
		DefinitionHash: entry.ContentHash,
		Status:         emulator.SessionActive,
		Balance:        s.initial,
		StakePerSpin:   defaultStake(def),
		Geometry:       def.Geometry,
		Mode:           def.Mode,
		Lines:          append([][3]int(nil), def.Lines...),
		Strips:         def.Strips,
		PayoutScale:    def.PayoutScale,
		RoundCount:     0,
		CreatedAt:      now,
		UpdatedAt:      now,
	}
	s.sessions[sess.ID] = sess
	return *sess, nil
}

func defaultStake(def mathcore.ModelDefinition) mathcore.Rat {
	switch def.Mode {
	case mathcore.EvalPaylines:
		return mathcore.MustRat(int64(len(def.Lines)), 1)
	case mathcore.EvalAllWays:
		return mathcore.MustRat(25, 1)
	default:
		return mathcore.MustRat(25, 1)
	}
}

func (s *Service) GetSession(id emulator.SessionID) (emulator.Session, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, ok := s.sessions[id]
	if !ok {
		return emulator.Session{}, emulator.ErrNotFound
	}
	return *sess, nil
}

func (s *Service) Spin(id emulator.SessionID) (emulator.Session, emulator.RoundView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, ok := s.sessions[id]
	if !ok {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrNotFound
	}
	if sess.Status != emulator.SessionActive {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrSessionClosed
	}
	if sess.Balance.Cmp(sess.StakePerSpin) < 0 {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrInsufficientBalance
	}

	stake := mathcore.StakeContext{
		TotalStake:  sess.StakePerSpin,
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: sess.PayoutScale,
		Mode:        sess.Mode,
		Lines:       sess.Lines,
	}

	baseStops, err := adaptrng.DrawReelStops(100)
	if err != nil {
		return emulator.Session{}, emulator.RoundView{}, err
	}
	base, err := mathcore.EvaluateSpin(sess.Strips, baseStops, sess.Geometry, stake, mathcore.PhaseBase)
	if err != nil {
		return emulator.Session{}, emulator.RoundView{}, err
	}
	stopsSeq := make([][3]int, 1, 1+base.FreeSpinsGrant)
	stopsSeq[0] = baseStops
	for i := 0; i < base.FreeSpinsGrant; i++ {
		st, err := adaptrng.DrawReelStops(100)
		if err != nil {
			return emulator.Session{}, emulator.RoundView{}, err
		}
		stopsSeq = append(stopsSeq, st)
	}
	round, err := mathcore.PlayPaidRound(sess.Strips, sess.Geometry, stake, stopsSeq)
	if err != nil {
		return emulator.Session{}, emulator.RoundView{}, err
	}

	sess.Balance = sess.Balance.Add(sess.StakePerSpin.Mul(mathcore.MustRat(-1, 1))).Add(round.TotalPayout)
	sess.RoundCount++
	sess.UpdatedAt = s.now().UTC()
	s.sessions[sess.ID] = sess

	view := toRoundView(round, sess.Balance, sess.RoundCount)
	return *sess, view, nil
}

func toRoundView(round mathcore.RoundResult, balance mathcore.Rat, roundIndex int64) emulator.RoundView {
	return emulator.RoundView{
		PaidStake:    round.PaidStake.Display(4),
		TotalPayout:  round.TotalPayout.Display(4),
		NetResult:    round.NetResult.Display(4),
		BalanceAfter: balance.Display(4),
		Base:         toSpinView(round.Base, roundIndex),
		Bonus:        mapSpins(round.BonusSpins, roundIndex),
	}
}

func mapSpins(spins []mathcore.SpinResult, roundIndex int64) []emulator.SpinView {
	out := make([]emulator.SpinView, len(spins))
	for i, sp := range spins {
		out[i] = toSpinView(sp, roundIndex)
	}
	return out
}

func toSpinView(sp mathcore.SpinResult, roundIndex int64) emulator.SpinView {
	grid := make([][]string, len(sp.Grid))
	for r, col := range sp.Grid {
		grid[r] = make([]string, len(col))
		for y, sym := range col {
			grid[r][y] = string(sym)
		}
	}
	return emulator.SpinView{
		RoundIndex:   roundIndex,
		Stops:        sp.Stops,
		Grid:         grid,
		ScatterCount: sp.ScatterCount,
		StandardWins: len(sp.StandardWins),
		SpinPayout:   sp.SpinPayout.Display(4),
		Phase:        sp.Phase,
		FreeSpins:    sp.FreeSpinsGrant,
	}
}

func (s *Service) SessionDTO(sess emulator.Session) map[string]string {
	return map[string]string{
		"id":              string(sess.ID),
		"version_id":      string(sess.ModelVersionID),
		"status":          string(sess.Status),
		"balance":         sess.Balance.Display(4),
		"stake_per_spin":  sess.StakePerSpin.Display(4),
		"mode":            string(sess.Mode),
		"geometry":        fmt.Sprintf("%dx%d", sess.Geometry.ReelCount, sess.Geometry.VisibleRows),
		"round_count":     fmt.Sprintf("%d", sess.RoundCount),
		"definition_hash": sess.DefinitionHash,
	}
}
