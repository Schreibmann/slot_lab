package ports

import "slotlab/internal/domain/authoring"

type AuthoringStore interface {
	CreateModel(m authoring.MathModel) error
	GetModel(id authoring.ModelID) (authoring.MathModel, error)
	ListModels() ([]authoring.MathModel, error)

	CreateDraft(d authoring.Draft) error
	GetDraft(id authoring.DraftID) (authoring.Draft, error)
	UpdateDraft(d authoring.Draft, expectedRevision int64) error
	ListDraftsByModel(modelID authoring.ModelID) ([]authoring.Draft, error)

	CreateSnapshot(s authoring.Snapshot) error
	GetSnapshot(id authoring.SnapshotID) (authoring.Snapshot, error)
	ListSnapshotsByDraft(draftID authoring.DraftID) ([]authoring.Snapshot, error)

	CreateValidation(v authoring.ValidationReport) error
	GetValidation(id authoring.ValidationID) (authoring.ValidationReport, error)
	ListValidationsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.ValidationReport, error)

	CreateVersion(v authoring.ModelVersion) error
	GetVersion(id authoring.VersionID) (authoring.ModelVersion, error)
	ListVersionsByModel(modelID authoring.ModelID) ([]authoring.ModelVersion, error)

	CreatePublication(p authoring.Publication) error
	GetPublication(id authoring.PublicationID) (authoring.Publication, error)
	UpdatePublication(p authoring.Publication) error
	ListPublications() ([]authoring.Publication, error)

	CreateAnalysisReport(r authoring.AnalysisReport) error
	GetAnalysisReport(id authoring.AnalysisReportID) (authoring.AnalysisReport, error)
	ListAnalysisReportsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.AnalysisReport, error)
}
