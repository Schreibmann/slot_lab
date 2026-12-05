package ports

import "slotlab/internal/domain/authoring"

type AuthoringStore interface {
	CreateModel(m authoring.MathModel) error
	GetModel(id authoring.ModelID) (authoring.MathModel, error)

	CreateDraft(d authoring.Draft) error
	GetDraft(id authoring.DraftID) (authoring.Draft, error)
	UpdateDraft(d authoring.Draft, expectedRevision int64) error

	CreateSnapshot(s authoring.Snapshot) error
	GetSnapshot(id authoring.SnapshotID) (authoring.Snapshot, error)

	CreateValidation(v authoring.ValidationReport) error
	GetValidation(id authoring.ValidationID) (authoring.ValidationReport, error)

	CreateVersion(v authoring.ModelVersion) error
	GetVersion(id authoring.VersionID) (authoring.ModelVersion, error)

	CreatePublication(p authoring.Publication) error
	GetPublication(id authoring.PublicationID) (authoring.Publication, error)
	UpdatePublication(p authoring.Publication) error
}
