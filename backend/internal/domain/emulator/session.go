package emulator

import (
	"errors"
	"time"

	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
)

var (
	ErrNotFound            = errors.New("emulator: not found")
	ErrInsufficientBalance = errors.New("emulator: insufficient virtual balance")
	ErrSessionClosed       = errors.New("emulator: session closed")
	ErrInvariant           = errors.New("emulator: invariant violation")
	ErrPreviewNotValidated = errors.New("emulator: preview snapshot not validated")
	ErrInvalidStake        = errors.New("emulator: invalid stake")
)

type SessionID string
type LedgerEntryID string
type RoundID string

type SessionStatus string

const (
	SessionActive SessionStatus = "ACTIVE"
	SessionClosed SessionStatus = "CLOSED"
)

type SessionKind string

const (
	SessionKindStandard SessionKind = "STANDARD"
	SessionKindPreview  SessionKind = "PREVIEW"
)

type LedgerEntryType string

const (
	LedgerInitialGrant LedgerEntryType = "SESSION_INITIAL_VC_GRANT"
	LedgerStakeDebit   LedgerEntryType = "STAKE_DEBIT"
	LedgerPayoutCredit LedgerEntryType = "PAYOUT_CREDIT"
)

type Session struct {
	ID                SessionID
	Kind              SessionKind
	ModelVersionID    authoring.VersionID
	SnapshotID        authoring.SnapshotID
	DraftID           authoring.DraftID
	DraftRevision     int64
	ModelID           authoring.ModelID
	DefinitionHash    string
	Status            SessionStatus
	Balance           mathcore.Rat
	StakePerSpin      mathcore.Rat
	Geometry          mathcore.Geometry
	Mode              mathcore.EvalMode
	Lines             [][3]int
	Strips            [3][]mathcore.Symbol
	PayoutScale       mathcore.Rat
	RoundCount        int64
	BiggestWin        mathcore.Rat
	BiggestWinRoundID RoundID
	CreatedAt         time.Time
	UpdatedAt         time.Time
}

type LedgerEntry struct {
	ID        LedgerEntryID   `json:"id"`
	SessionID SessionID       `json:"session_id"`
	Type      LedgerEntryType `json:"type"`
	Amount    string          `json:"amount"`
	RoundID   RoundID         `json:"round_id,omitempty"`
	CreatedAt time.Time       `json:"created_at"`
}

type WinView struct {
	LineIndex int    `json:"line_index"`
	Rows      [3]int `json:"rows"`
	Symbol    string `json:"symbol"`
	Award     string `json:"award"`
}

type SpinView struct {
	RoundIndex   int64      `json:"round_index"`
	Stops        [3]int     `json:"stops"`
	Grid         [][]string `json:"grid"`
	ScatterCount int        `json:"scatter_count"`
	StandardWins int        `json:"standard_win_count"`
	SpinPayout   string     `json:"spin_payout"`
	Phase        string     `json:"phase"`
	FreeSpins    int        `json:"free_spins_grant"`
	Wins         []WinView  `json:"wins,omitempty"`
	ScatterAward string     `json:"scatter_award,omitempty"`
}

// Presentation is client-facing data needed to render reels for a session.
type Presentation struct {
	SessionID    SessionID         `json:"session_id"`
	Geometry     PresentationGeo   `json:"geometry"`
	Mode         string            `json:"mode"`
	Lines        [][3]int          `json:"lines"`
	Strips       [3][]string       `json:"strips"`
	Symbols      []PresentationSym `json:"symbols"`
	StakePerSpin string            `json:"stake_per_spin"`
}

type PresentationGeo struct {
	ReelCount   int `json:"reel_count"`
	VisibleRows int `json:"visible_rows"`
}

type PresentationSym struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Role  string `json:"role"`
}

type RoundView struct {
	ID           RoundID    `json:"id"`
	RoundIndex   int64      `json:"round_index"`
	Idempotency  string     `json:"idempotency_key"`
	PaidStake    string     `json:"paid_stake"`
	TotalPayout  string     `json:"total_payout"`
	NetResult    string     `json:"net_result"`
	BalanceAfter string     `json:"balance_after"`
	Base         SpinView   `json:"base"`
	Bonus        []SpinView `json:"bonus"`
}
