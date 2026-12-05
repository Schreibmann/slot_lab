package catalog_test

import (
	"testing"

	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/domain/authoring"
)

func TestBuiltinTemplates(t *testing.T) {
	items, err := catalog.BuiltinTemplates()
	if err != nil {
		t.Fatal(err)
	}
	if len(items) != 4 {
		t.Fatalf("templates=%d", len(items))
	}
	for _, tmpl := range items {
		if tmpl.ID == "" || len(tmpl.Raw) == 0 || tmpl.ContentHash == "" {
			t.Fatalf("incomplete template: %+v", tmpl)
		}
		if err := tmpl.Definition.Validate(); err != nil {
			t.Fatalf("%s validate: %v", tmpl.ID, err)
		}
	}
}

func TestCreateModelFromTemplate(t *testing.T) {
	tmpl, err := catalog.TemplateByID("tmpl-3x3-paylines")
	if err != nil {
		t.Fatal(err)
	}
	auth := appauth.NewService(memory.NewAuthoringStore())
	model, draft, err := auth.CreateModelFromTemplate("From 3x3", tmpl.ID, tmpl.Raw)
	if err != nil {
		t.Fatal(err)
	}
	if model.Name != "From 3x3" {
		t.Fatalf("model=%+v", model)
	}
	if draft.SourceRef != "template:tmpl-3x3-paylines" {
		t.Fatalf("source=%s", draft.SourceRef)
	}
	if string(draft.Definition) != string(tmpl.Raw) {
		t.Fatal("definition mismatch")
	}
	snap, err := auth.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	report, err := auth.ValidateSnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if report.Status != authoring.ValidationPassed {
		t.Fatalf("validation=%+v", report)
	}
}
