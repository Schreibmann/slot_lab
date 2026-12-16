package authoring

import "time"

type MathModel struct {
	ID        ModelID
	Name      string
	CreatedAt time.Time
}

type Draft struct {
	ID           DraftID
	ModelID      ModelID
	Name         string
	Revision     int64
	Definition    []byte // canonical JSON of model definition
	GraphDocument []byte // optional authoring graph; excluded from math hash
	SourceRef     string // optional provenance
	UpdatedAt     time.Time
}

type Snapshot struct {
	ID         SnapshotID
	DraftID    DraftID
	ModelID    ModelID
	Revision   int64
	Definition []byte
	ContentHash string
	CreatedAt  time.Time
}

type ValidationStatus string

const (
	ValidationPassed ValidationStatus = "PASSED"
	ValidationFailed ValidationStatus = "FAILED"
)

type ValidationReport struct {
	ID          ValidationID
	SnapshotID  SnapshotID
	ContentHash string
	Status      ValidationStatus
	Messages    []string
	EngineBuild string
	CreatedAt   time.Time
}

type ModelVersion struct {
	ID          VersionID
	ModelID     ModelID
	SnapshotID  SnapshotID
	ContentHash string
	Label       string
	CreatedAt   time.Time
}

type PublicationStatus string

const (
	PublicationActive    PublicationStatus = "ACTIVE"
	PublicationWithdrawn PublicationStatus = "WITHDRAWN"
)

type Publication struct {
	ID        PublicationID
	VersionID VersionID
	ModelID   ModelID
	Status    PublicationStatus
	CreatedAt time.Time
	UpdatedAt time.Time
}

// AnalysisReport is an immutable analytical result bound to one snapshot hash.
type AnalysisReport struct {
	ID            AnalysisReportID
	SnapshotID    SnapshotID
	ModelID       ModelID
	DraftID       DraftID
	ContentHash   string
	EngineBuild   string
	Algorithm     string
	EvidenceClass string
	Assumptions   []string
	// MetricsJSON is a stable presentation payload for API clients.
	MetricsJSON []byte
	CreatedAt   time.Time
}
