package catalog

import (
	"fmt"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/emulator"
	"slotlab/internal/domain/authoring"
)

// SeedDefaultPreview creates an unpublished draft snapshot (validated, not published)
// for experimental PREVIEW sessions. It does not add a catalog publication.
func SeedDefaultPreview(auth *appauth.Service) (emulator.PreviewEntry, error) {
	base, err := Reference3x5Paylines()
	if err != nil {
		return emulator.PreviewEntry{}, err
	}
	def := base.Definition
	def.ProfileID = "slot-lab-3x5-paylines-25-preview-v1"

	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		return emulator.PreviewEntry{}, err
	}

	model, draft, err := auth.CreateModel("Preview lab model")
	if err != nil {
		return emulator.PreviewEntry{}, err
	}
	draft, err = auth.SaveDraft(draft.ID, draft.Revision, raw, "PREVIEW draft — unpublished Paylines")
	if err != nil {
		return emulator.PreviewEntry{}, err
	}
	snap, err := auth.CreateSnapshot(draft.ID)
	if err != nil {
		return emulator.PreviewEntry{}, err
	}
	report, err := auth.ValidateSnapshot(snap.ID)
	if err != nil {
		return emulator.PreviewEntry{}, err
	}
	if report.Status != authoring.ValidationPassed {
		return emulator.PreviewEntry{}, fmt.Errorf("preview seed validation failed: %v", report.Messages)
	}

	return emulator.PreviewEntry{
		SnapshotID:       snap.ID,
		DraftID:          draft.ID,
		ModelID:          model.ID,
		Label:            "PREVIEW · unpublished Paylines draft",
		DraftRevision:    snap.Revision,
		ProfileID:        def.ProfileID,
		Mode:             def.Mode,
		Geometry:         def.Geometry,
		Definition:       def,
		ContentHash:      snap.ContentHash,
		ValidationID:     report.ID,
		ValidationStatus: report.Status,
	}, nil
}
