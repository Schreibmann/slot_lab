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
)

type SessionID string

type SessionStatus string

const (
	SessionActive SessionStatus = "ACTIVE"
	SessionClosed SessionStatus = "CLOSED"
)

type Session struct {
	ID              SessionID
	ModelVersionID  authoring.VersionID
	ModelID         authoring.ModelID
	DefinitionHash  string
	Status          SessionStatus
	Balance         mathcore.Rat
	StakePerSpin    mathcore.Rat
	Geometry        mathcore.Geometry
	Mode            mathcore.EvalMode
	Lines           [][3]int
	Strips          [3][]mathcore.Symbol
	PayoutScale     mathcore.Rat
	RoundCount      int64
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type SpinView struct {
	RoundIndex   int64             `json:"round_index"`
	Stops        [3]int            `json:"stops"`
	Grid         [][]string        `json:"grid"`
	ScatterCount int               `json:"scatter_count"`
	StandardWins int               `json:"standard_win_count"`
	SpinPayout   string            `json:"spin_payout"`
	Phase        string            `json:"phase"`
	FreeSpins    int               `json:"free_spins_grant"`
}

type RoundView struct {
	PaidStake   string     `json:"paid_stake"`
	TotalPayout string     `json:"total_payout"`
	NetResult   string     `json:"net_result"`
	BalanceAfter string    `json:"balance_after"`
	Base        SpinView   `json:"base"`
	Bonus       []SpinView `json:"bonus"`
}
