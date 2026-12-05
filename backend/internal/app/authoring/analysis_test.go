package authoring_test

import (
	"encoding/json"
	"testing"

	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
)

func TestAnalyzeSnapshotCreatesReport(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive snapshot analysis")
	}
	tmpl, err := catalog.TemplateByID("tmpl-3x3-paylines")
	if err != nil {
		t.Fatal(err)
	}
	auth := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := auth.CreateModelFromTemplate("Analyze me", tmpl.ID, tmpl.Raw)
	if err != nil {
		t.Fatal(err)
	}
	snap, err := auth.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	report, err := auth.AnalyzeSnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if report.SnapshotID != snap.ID || report.ContentHash != snap.ContentHash {
		t.Fatalf("pin mismatch: %+v", report)
	}
	if report.EvidenceClass != "EXACT" || report.Algorithm == "" {
		t.Fatalf("meta=%+v", report)
	}
	var metrics map[string]json.RawMessage
	if err := json.Unmarshal(report.MetricsJSON, &metrics); err != nil {
		t.Fatal(err)
	}
	if _, ok := metrics["base_return_std_dev_x"]; !ok {
		t.Fatalf("metrics missing stddev: %s", report.MetricsJSON)
	}
	listed, err := auth.ListAnalysisReportsBySnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(listed) != 1 {
		t.Fatalf("listed=%d", len(listed))
	}
}
