package emulator

import (
	domem "slotlab/internal/domain/emulator"
	"slotlab/internal/mathcore"
)

// SessionRepository persists game sessions so spins survive process restart.
type SessionRepository interface {
	SaveSessionBundle(bundle SessionBundle) error
	LoadSessionBundle(id domem.SessionID) (SessionBundle, error)
	ListSessionIDs() ([]domem.SessionID, error)
}

// SessionBundle is the durable projection of one in-memory sessionState.
type SessionBundle struct {
	Session domem.Session
	Ledger  []domem.LedgerEntry
	Rounds  []domem.RoundView
	Rules   mathcore.RuleBook
}
