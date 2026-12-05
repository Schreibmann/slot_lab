package authoring

import (
	"encoding/json"
	"fmt"
	"time"

	"slotlab/internal/domain/authoring"
)

const DefinitionExportFormat = "slotlab-definition-export-v1"

type DefinitionExport struct {
	Format     string          `json:"format"`
	ExportedAt time.Time       `json:"exported_at"`
	Source     ExportSource    `json:"source"`
	Definition json.RawMessage `json:"definition"`
}

type ExportSource struct {
	DraftID     string `json:"draft_id,omitempty"`
	ModelID     string `json:"model_id,omitempty"`
	Revision    int64  `json:"revision,omitempty"`
	ContentHash string `json:"content_hash,omitempty"`
	Label       string `json:"label,omitempty"`
}

func (s *Service) ExportDraft(draftID authoring.DraftID) (DefinitionExport, error) {
	draft, err := s.store.GetDraft(draftID)
	if err != nil {
		return DefinitionExport{}, err
	}
	def := json.RawMessage(append([]byte(nil), draft.Definition...))
	if len(def) == 0 {
		def = json.RawMessage(`{}`)
	}
	hash := authoring.CanonicalHash(draft.Definition)
	return DefinitionExport{
		Format:     DefinitionExportFormat,
		ExportedAt: s.now().UTC(),
		Source: ExportSource{
			DraftID:     string(draft.ID),
			ModelID:     string(draft.ModelID),
			Revision:    draft.Revision,
			ContentHash: hash,
			Label:       draft.Name,
		},
		Definition: def,
	}, nil
}

type ImportInput struct {
	Name       string
	Definition json.RawMessage
	Format     string
}

// ImportDefinition creates a new model+draft from an untrusted declarative payload.
// It never publishes; the draft must go through normal validation/versioning.
func (s *Service) ImportDefinition(in ImportInput) (authoring.MathModel, authoring.Draft, error) {
	if in.Name == "" {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrInvariant
	}
	if in.Format != "" && in.Format != DefinitionExportFormat {
		return authoring.MathModel{}, authoring.Draft{}, fmt.Errorf("%w: unsupported export format", authoring.ErrInvariant)
	}
	raw := []byte(in.Definition)
	if len(raw) == 0 || !json.Valid(raw) {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrInvariant
	}
	def, err := DecodeModelDefinition(raw)
	if err != nil {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrInvariant
	}
	if err := def.Validate(); err != nil {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrValidationFailed
	}
	canonical, err := EncodeModelDefinition(def)
	if err != nil {
		return authoring.MathModel{}, authoring.Draft{}, err
	}
	return s.createModelWithDefinition(in.Name, canonical, "import:"+DefinitionExportFormat)
}
