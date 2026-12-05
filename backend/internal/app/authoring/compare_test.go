package authoring_test

import (
	"testing"

	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
)

func TestCompareAnalysisReports(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive snapshot analysis")
	}
	auth := appauth.NewService(memory.NewAuthoringStore())

	leftTmpl, err := catalog.TemplateByID("tmpl-3x3-paylines")
	if err != nil {
		t.Fatal(err)
	}
	_, leftDraft, err := auth.CreateModelFromTemplate("Left", leftTmpl.ID, leftTmpl.Raw)
	if err != nil {
		t.Fatal(err)
	}
	leftSnap, err := auth.CreateSnapshot(leftDraft.ID)
	if err != nil {
		t.Fatal(err)
	}
	leftReport, err := auth.AnalyzeSnapshot(leftSnap.ID)
	if err != nil {
		t.Fatal(err)
	}

	rightTmpl, err := catalog.TemplateByID("tmpl-3x3-allways")
	if err != nil {
		t.Fatal(err)
	}
	_, rightDraft, err := auth.CreateModelFromTemplate("Right", rightTmpl.ID, rightTmpl.Raw)
	if err != nil {
		t.Fatal(err)
	}
	rightSnap, err := auth.CreateSnapshot(rightDraft.ID)
	if err != nil {
		t.Fatal(err)
	}
	rightReport, err := auth.AnalyzeSnapshot(rightSnap.ID)
	if err != nil {
		t.Fatal(err)
	}

	out, err := auth.CompareAnalysisReports(leftReport.ID, rightReport.ID)
	if err != nil {
		t.Fatal(err)
	}
	if out.LeftID != string(leftReport.ID) || out.RightID != string(rightReport.ID) {
		t.Fatalf("ids=%+v", out)
	}
	if out.SameHash {
		t.Fatal("expected different content hashes for distinct templates")
	}
	if out.SameModel {
		t.Fatal("expected different models")
	}
	differs := 0
	for _, v := range out.Deltas {
		if v != "" && v != "equal" {
			differs++
		}
	}
	if differs == 0 {
		t.Fatalf("expected at least one metric delta, got %+v", out.Deltas)
	}
}
