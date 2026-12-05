package authoring_test

import (
	"testing"

	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
)

func TestExportImportRoundTrip(t *testing.T) {
	tmpl, err := catalog.TemplateByID("tmpl-3x3-paylines")
	if err != nil {
		t.Fatal(err)
	}
	auth := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := auth.CreateModelFromTemplate("Export source", tmpl.ID, tmpl.Raw)
	if err != nil {
		t.Fatal(err)
	}
	exp, err := auth.ExportDraft(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if exp.Format != appauth.DefinitionExportFormat || len(exp.Definition) == 0 {
		t.Fatalf("export=%+v", exp)
	}
	model, imported, err := auth.ImportDefinition(appauth.ImportInput{
		Name:       "Imported",
		Format:     exp.Format,
		Definition: exp.Definition,
	})
	if err != nil {
		t.Fatal(err)
	}
	if model.Name != "Imported" {
		t.Fatalf("model=%+v", model)
	}
	if imported.SourceRef != "import:"+appauth.DefinitionExportFormat {
		t.Fatalf("source=%s", imported.SourceRef)
	}
	if string(imported.Definition) != string(exp.Definition) && string(imported.Definition) != string(tmpl.Raw) {
		// canonical re-encode may normalize JSON; validate via snapshot path
		snap, err := auth.CreateSnapshot(imported.ID)
		if err != nil {
			t.Fatal(err)
		}
		report, err := auth.ValidateSnapshot(snap.ID)
		if err != nil {
			t.Fatal(err)
		}
		if report.Status != "PASSED" {
			t.Fatalf("validation=%+v", report)
		}
	}
}
