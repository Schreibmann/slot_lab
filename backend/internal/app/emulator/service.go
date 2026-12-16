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

// PreviewEntry is an unpublished draft snapshot eligible for PREVIEW sessions only.
type PreviewEntry struct {
	SnapshotID      authoring.SnapshotID
	DraftID         authoring.DraftID
	ModelID         authoring.ModelID
	Label           string
	DraftRevision   int64
	ProfileID       string
	Mode            mathcore.EvalMode
	Geometry        mathcore.Geometry
	Definition      mathcore.ModelDefinition
	ContentHash     string
	ValidationID    authoring.ValidationID
	ValidationStatus authoring.ValidationStatus
}

type sessionState struct {
	session emulator.Session
	ledger  []emulator.LedgerEntry
	rounds  []emulator.RoundView
	idem    map[string]emulator.RoundView
	rules   mathcore.RuleBook
	symbols []mathcore.SymbolMeta
}

type Service struct {
	mu       sync.Mutex
	catalog  []CatalogEntry
	byVer    map[authoring.VersionID]CatalogEntry
	previews []PreviewEntry
	bySnap   map[authoring.SnapshotID]PreviewEntry
	sessions map[emulator.SessionID]*sessionState
	initial  mathcore.Rat
	now      func() time.Time
	newID    func() string
	repo     SessionRepository
}

func NewService(initialGrant mathcore.Rat, catalog []CatalogEntry) *Service {
	return NewServiceWithPreviews(initialGrant, catalog, nil)
}

func NewServiceWithPreviews(initialGrant mathcore.Rat, catalog []CatalogEntry, previews []PreviewEntry) *Service {
	return NewServiceWithRepository(initialGrant, catalog, previews, nil)
}

func NewServiceWithRepository(
	initialGrant mathcore.Rat,
	catalog []CatalogEntry,
	previews []PreviewEntry,
	repo SessionRepository,
) *Service {
	s := &Service{
		catalog:  append([]CatalogEntry(nil), catalog...),
		byVer:    make(map[authoring.VersionID]CatalogEntry),
		previews: append([]PreviewEntry(nil), previews...),
		bySnap:   make(map[authoring.SnapshotID]PreviewEntry),
		sessions: make(map[emulator.SessionID]*sessionState),
		initial:  initialGrant,
		now:      time.Now,
		newID:    newRandomID,
		repo:     repo,
	}
	for _, e := range catalog {
		s.byVer[e.VersionID] = e
	}
	for _, e := range previews {
		s.bySnap[e.SnapshotID] = e
	}
	return s
}

func (s *Service) persistLocked(st *sessionState) {
	if s.repo == nil || st == nil {
		return
	}
	_ = s.repo.SaveSessionBundle(SessionBundle{
		Session: st.session,
		Ledger:  append([]emulator.LedgerEntry(nil), st.ledger...),
		Rounds:  append([]emulator.RoundView(nil), st.rounds...),
		Rules:   st.rules,
	})
}

// ResumeFromRepository loads durable sessions into memory.
func (s *Service) ResumeFromRepository() (int, error) {
	if s.repo == nil {
		return 0, nil
	}
	ids, err := s.repo.ListSessionIDs()
	if err != nil {
		return 0, err
	}
	loaded := 0
	for _, id := range ids {
		bundle, err := s.repo.LoadSessionBundle(id)
		if err != nil {
			return loaded, err
		}
		idem := make(map[string]emulator.RoundView, len(bundle.Rounds))
		for _, r := range bundle.Rounds {
			if r.Idempotency != "" {
				idem[r.Idempotency] = r
			}
		}
		s.mu.Lock()
		rules := bundle.Rules
		if len(rules.Multipliers) == 0 {
			rules = mathcore.DefaultRuleBook()
		}
		s.sessions[id] = &sessionState{
			session: bundle.Session,
			ledger:  append([]emulator.LedgerEntry(nil), bundle.Ledger...),
			rounds:  append([]emulator.RoundView(nil), bundle.Rounds...),
			idem:    idem,
			rules:   rules,
		}
		s.mu.Unlock()
		loaded++
	}
	return loaded, nil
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

func (s *Service) ListPreviews() []PreviewEntry {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]PreviewEntry, len(s.previews))
	copy(out, s.previews)
	return out
}

// RegisterCatalog upserts a published version into the playable catalog.
func (s *Service) RegisterCatalog(entry CatalogEntry) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, exists := s.byVer[entry.VersionID]; exists {
		for i := range s.catalog {
			if s.catalog[i].VersionID == entry.VersionID {
				s.catalog[i] = entry
				break
			}
		}
		s.byVer[entry.VersionID] = entry
		return
	}
	s.catalog = append(s.catalog, entry)
	s.byVer[entry.VersionID] = entry
}

// RegisterPreview upserts an unpublished validated snapshot into the preview catalog.
func (s *Service) RegisterPreview(entry PreviewEntry) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, exists := s.bySnap[entry.SnapshotID]; exists {
		for i := range s.previews {
			if s.previews[i].SnapshotID == entry.SnapshotID {
				s.previews[i] = entry
				break
			}
		}
		s.bySnap[entry.SnapshotID] = entry
		return
	}
	s.previews = append(s.previews, entry)
	s.bySnap[entry.SnapshotID] = entry
}

func (s *Service) CreateSession(versionID authoring.VersionID) (emulator.Session, []emulator.LedgerEntry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.byVer[versionID]
	if !ok {
		return emulator.Session{}, nil, emulator.ErrNotFound
	}
	return s.openSession(sessionOpenInput{
		kind:           emulator.SessionKindStandard,
		versionID:      entry.VersionID,
		modelID:        entry.ModelID,
		definitionHash: entry.ContentHash,
		def:            entry.Definition,
	})
}

func (s *Service) CreatePreviewSession(snapshotID authoring.SnapshotID) (emulator.Session, []emulator.LedgerEntry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.bySnap[snapshotID]
	if !ok {
		return emulator.Session{}, nil, emulator.ErrNotFound
	}
	if entry.ValidationStatus != authoring.ValidationPassed {
		return emulator.Session{}, nil, emulator.ErrPreviewNotValidated
	}
	if err := entry.Definition.Validate(); err != nil {
		return emulator.Session{}, nil, emulator.ErrPreviewNotValidated
	}
	return s.openSession(sessionOpenInput{
		kind:           emulator.SessionKindPreview,
		snapshotID:     entry.SnapshotID,
		draftID:        entry.DraftID,
		draftRevision:  entry.DraftRevision,
		modelID:        entry.ModelID,
		definitionHash: entry.ContentHash,
		def:            entry.Definition,
	})
}

type sessionOpenInput struct {
	kind           emulator.SessionKind
	versionID      authoring.VersionID
	snapshotID     authoring.SnapshotID
	draftID        authoring.DraftID
	draftRevision  int64
	modelID        authoring.ModelID
	definitionHash string
	def            mathcore.ModelDefinition
}

func (s *Service) openSession(in sessionOpenInput) (emulator.Session, []emulator.LedgerEntry, error) {
	def := in.def
	now := s.now().UTC()
	sess := emulator.Session{
		ID:                emulator.SessionID(s.newID()),
		Kind:              in.kind,
		ModelVersionID:    in.versionID,
		SnapshotID:        in.snapshotID,
		DraftID:           in.draftID,
		DraftRevision:     in.draftRevision,
		ModelID:           in.modelID,
		DefinitionHash:    in.definitionHash,
		Status:            emulator.SessionActive,
		Balance:           s.initial,
		StakePerSpin:      defaultStake(def),
		Geometry:          def.Geometry,
		Mode:              def.Mode,
		Lines:             append([][3]int(nil), def.Lines...),
		Strips:            def.Strips,
		PayoutScale:       def.PayoutScale,
		RoundCount:        0,
		BiggestWin:        mathcore.Zero(),
		BiggestWinRoundID: "",
		CreatedAt:         now,
		UpdatedAt:         now,
	}
	grant := emulator.LedgerEntry{
		ID:        emulator.LedgerEntryID(s.newID()),
		SessionID: sess.ID,
		Type:      emulator.LedgerInitialGrant,
		Amount:    s.initial.Display(4),
		CreatedAt: now,
	}
	st := &sessionState{
		session: sess,
		ledger:  []emulator.LedgerEntry{grant},
		rounds:  nil,
		idem:    make(map[string]emulator.RoundView),
		rules:   mathcore.RuleBookFromDefinition(in.def),
		symbols: append([]mathcore.SymbolMeta(nil), in.def.Symbols...),
	}
	s.sessions[sess.ID] = st
	s.persistLocked(st)
	return sess, append([]emulator.LedgerEntry(nil), st.ledger...), nil
}

func stakeStep(sess emulator.Session) mathcore.Rat {
	if sess.Mode == mathcore.EvalPaylines {
		n := int64(len(sess.Lines))
		if n < 1 {
			n = 1
		}
		return mathcore.MustRat(n, 1)
	}
	return mathcore.MustRat(1, 1)
}

func minStake(sess emulator.Session) mathcore.Rat {
	return stakeStep(sess)
}

func maxStake() mathcore.Rat {
	return mathcore.MustRat(10_000, 1)
}

func betPerLineFor(sess emulator.Session) mathcore.Rat {
	if sess.Mode == mathcore.EvalPaylines && len(sess.Lines) > 0 {
		bet, err := sess.StakePerSpin.Quo(mathcore.MustRat(int64(len(sess.Lines)), 1))
		if err == nil {
			return bet
		}
	}
	return mathcore.MustRat(1, 1)
}

func defaultStake(def mathcore.ModelDefinition) mathcore.Rat {
	switch def.Mode {
	case mathcore.EvalPaylines:
		return mathcore.MustRat(int64(len(def.Lines)), 1)
	case mathcore.EvalAllWays:
		rows := int64(def.Geometry.VisibleRows)
		// Reference profiles use total stake = visible_rows² (25 for 3×5, 9 for 3×3).
		return mathcore.MustRat(rows*rows, 1)
	default:
		rows := int64(def.Geometry.VisibleRows)
		if rows <= 0 {
			rows = 5
		}
		return mathcore.MustRat(rows*rows, 1)
	}
}

func (s *Service) AdjustStake(id emulator.SessionID, direction int) (emulator.Session, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return emulator.Session{}, emulator.ErrNotFound
	}
	if st.session.Status != emulator.SessionActive {
		return emulator.Session{}, emulator.ErrSessionClosed
	}
	if direction != 1 && direction != -1 {
		return emulator.Session{}, emulator.ErrInvalidStake
	}
	step := stakeStep(st.session)
	next := st.session.StakePerSpin.Add(step)
	if direction < 0 {
		next = st.session.StakePerSpin.Sub(step)
	}
	if next.Cmp(minStake(st.session)) < 0 || next.Cmp(maxStake()) > 0 {
		return st.session, nil
	}
	st.session.StakePerSpin = next
	st.session.UpdatedAt = time.Now().UTC()
	s.persistLocked(st)
	return st.session, nil
}

func (s *Service) GetSession(id emulator.SessionID) (emulator.Session, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return emulator.Session{}, emulator.ErrNotFound
	}
	return st.session, nil
}

func (s *Service) ListLedger(id emulator.SessionID) ([]emulator.LedgerEntry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return nil, emulator.ErrNotFound
	}
	out := make([]emulator.LedgerEntry, len(st.ledger))
	copy(out, st.ledger)
	return out, nil
}

func (s *Service) ListRounds(id emulator.SessionID) ([]emulator.RoundView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return nil, emulator.ErrNotFound
	}
	out := make([]emulator.RoundView, len(st.rounds))
	copy(out, st.rounds)
	return out, nil
}

func (s *Service) GetRound(sessionID emulator.SessionID, roundID emulator.RoundID) (emulator.RoundView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[sessionID]
	if !ok {
		return emulator.RoundView{}, emulator.ErrNotFound
	}
	for _, r := range st.rounds {
		if r.ID == roundID {
			return r, nil
		}
	}
	return emulator.RoundView{}, emulator.ErrNotFound
}

func (s *Service) Spin(id emulator.SessionID, idempotencyKey string) (emulator.Session, emulator.RoundView, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrNotFound
	}
	if idempotencyKey == "" {
		idempotencyKey = s.newID()
	}
	if cached, hit := st.idem[idempotencyKey]; hit {
		return st.session, cached, nil
	}
	sess := st.session
	if sess.Status != emulator.SessionActive {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrSessionClosed
	}
	if sess.Balance.Cmp(sess.StakePerSpin) < 0 {
		return emulator.Session{}, emulator.RoundView{}, emulator.ErrInsufficientBalance
	}

	stake := mathcore.StakeContext{
		TotalStake:  sess.StakePerSpin,
		BetPerLine:  betPerLineFor(sess),
		PayoutScale: sess.PayoutScale,
		Mode:        sess.Mode,
		Lines:       sess.Lines,
		Rules:       st.rules,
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
		stops, err := adaptrng.DrawReelStops(100)
		if err != nil {
			return emulator.Session{}, emulator.RoundView{}, err
		}
		stopsSeq = append(stopsSeq, stops)
	}
	round, err := mathcore.PlayPaidRound(sess.Strips, sess.Geometry, stake, stopsSeq)
	if err != nil {
		return emulator.Session{}, emulator.RoundView{}, err
	}

	now := s.now().UTC()
	roundID := emulator.RoundID(s.newID())
	sess.Balance = sess.Balance.Add(sess.StakePerSpin.Mul(mathcore.MustRat(-1, 1))).Add(round.TotalPayout)
	sess.RoundCount++
	if sess.BiggestWinRoundID == "" || round.TotalPayout.Cmp(sess.BiggestWin) > 0 {
		sess.BiggestWin = round.TotalPayout
		sess.BiggestWinRoundID = roundID
	}
	sess.UpdatedAt = now

	st.ledger = append(st.ledger,
		emulator.LedgerEntry{
			ID:        emulator.LedgerEntryID(s.newID()),
			SessionID: sess.ID,
			Type:      emulator.LedgerStakeDebit,
			Amount:    sess.StakePerSpin.Mul(mathcore.MustRat(-1, 1)).Display(4),
			RoundID:   roundID,
			CreatedAt: now,
		},
		emulator.LedgerEntry{
			ID:        emulator.LedgerEntryID(s.newID()),
			SessionID: sess.ID,
			Type:      emulator.LedgerPayoutCredit,
			Amount:    round.TotalPayout.Display(4),
			RoundID:   roundID,
			CreatedAt: now,
		},
	)

	view := toRoundView(roundID, idempotencyKey, round, sess.Balance, sess.RoundCount)
	st.rounds = append(st.rounds, view)
	st.idem[idempotencyKey] = view
	st.session = sess
	s.sessions[sess.ID] = st
	s.persistLocked(st)
	return sess, view, nil
}

func toRoundView(id emulator.RoundID, idem string, round mathcore.RoundResult, balance mathcore.Rat, roundIndex int64) emulator.RoundView {
	return emulator.RoundView{
		ID:           id,
		RoundIndex:   roundIndex,
		Idempotency:  idem,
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
	var wins []emulator.WinView
	if len(sp.StandardWins) > 0 {
		wins = make([]emulator.WinView, len(sp.StandardWins))
		for i, w := range sp.StandardWins {
			wins[i] = emulator.WinView{
				LineIndex: w.LineIndex,
				Rows:      w.Rows,
				Symbol:    string(w.Symbol),
				Award:     w.Award.Display(4),
			}
		}
	}
	scatterAward := ""
	if sp.ScatterAward.Sign() > 0 {
		scatterAward = sp.ScatterAward.Display(4)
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
		Wins:         wins,
		ScatterAward: scatterAward,
	}
}

// Presentation returns render data (strips, lines, symbols) for a live session.
func (s *Service) Presentation(id emulator.SessionID) (emulator.Presentation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	st, ok := s.sessions[id]
	if !ok {
		return emulator.Presentation{}, emulator.ErrNotFound
	}
	sess := st.session
	var strips [3][]string
	for r := 0; r < 3; r++ {
		strips[r] = make([]string, len(sess.Strips[r]))
		for i, sym := range sess.Strips[r] {
			strips[r][i] = string(sym)
		}
	}
	meta := st.symbols
	if len(meta) == 0 {
		meta = mathcore.DefaultSymbolCatalog()
	}
	symbols := make([]emulator.PresentationSym, 0, len(meta))
	for _, m := range meta {
		symbols = append(symbols, emulator.PresentationSym{ID: string(m.ID), Label: m.Label, Role: m.Role})
	}
	lines := sess.Lines
	if lines == nil {
		lines = [][3]int{}
	}
	return emulator.Presentation{
		SessionID: sess.ID,
		Geometry: emulator.PresentationGeo{
			ReelCount:   sess.Geometry.ReelCount,
			VisibleRows: sess.Geometry.VisibleRows,
		},
		Mode:         string(sess.Mode),
		Lines:        append([][3]int(nil), lines...),
		Strips:       strips,
		Symbols:      symbols,
		StakePerSpin: sess.StakePerSpin.Display(4),
	}, nil
}

func (s *Service) SessionDTO(sess emulator.Session) map[string]string {
	kind := sess.Kind
	if kind == "" {
		kind = emulator.SessionKindStandard
	}
	return map[string]string{
		"id":                   string(sess.ID),
		"kind":                 string(kind),
		"version_id":           string(sess.ModelVersionID),
		"snapshot_id":          string(sess.SnapshotID),
		"draft_id":             string(sess.DraftID),
		"draft_revision":       fmt.Sprintf("%d", sess.DraftRevision),
		"status":               string(sess.Status),
		"balance":              sess.Balance.Display(4),
		"stake_per_spin":       sess.StakePerSpin.Display(4),
		"stake_step":           stakeStep(sess).Display(4),
		"min_stake":            minStake(sess).Display(4),
		"mode":                 string(sess.Mode),
		"geometry":             fmt.Sprintf("%dx%d", sess.Geometry.ReelCount, sess.Geometry.VisibleRows),
		"round_count":          fmt.Sprintf("%d", sess.RoundCount),
		"biggest_win":          sess.BiggestWin.Display(4),
		"biggest_win_round_id": string(sess.BiggestWinRoundID),
		"definition_hash":      sess.DefinitionHash,
	}
}
