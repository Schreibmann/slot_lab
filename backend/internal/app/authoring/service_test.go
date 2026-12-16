package authoring_test

import (
	"errors"
	"testing"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/adapt/memory"
	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
)

func validDefinitionJSON(t *testing.T) []byte {
	t.Helper()
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "test-3x5-paylines",
		Geometry:      mathcore.Geo3x5(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x5(),
		PayoutScale:   mathcore.MustRat(26706518965135917, 10000000000000000),
		Capabilities:  []string{mathcore.CapPaylines},
	}
	raw, err := appauth.EncodeModelDefinition(def)
	if err != nil {
		t.Fatal(err)
	}
	return raw
}

func TestLifecyclePublishAndWithdraw(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	def := validDefinitionJSON(t)
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, def, "demo draft")
	if err != nil {
		t.Fatal(err)
	}
	snap, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if snap.ContentHash == "" {
		t.Fatal("empty hash")
	}
	report, err := svc.ValidateSnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if report.Status != authoring.ValidationPassed {
		t.Fatalf("status=%s msgs=%v", report.Status, report.Messages)
	}
	ver, err := svc.CreateVersion(snap.ID, report.ID, "v1")
	if err != nil {
		t.Fatal(err)
	}
	pub, err := svc.Publish(ver.ID)
	if err != nil {
		t.Fatal(err)
	}
	if pub.Status != authoring.PublicationActive {
		t.Fatalf("pub status=%s", pub.Status)
	}
	pub, err = svc.Withdraw(pub.ID)
	if err != nil {
		t.Fatal(err)
	}
	if pub.Status != authoring.PublicationWithdrawn {
		t.Fatalf("pub status=%s", pub.Status)
	}
}

func TestSaveDraftRevisionConflict(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	_, err = svc.SaveDraft(draft.ID, draft.Revision+1, []byte(`{}`), "")
	if !errors.Is(err, authoring.ErrRevisionConflict) {
		t.Fatalf("got %v", err)
	}
}

func TestStaleValidationCannotVersion(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	def := validDefinitionJSON(t)
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, def, "")
	if err != nil {
		t.Fatal(err)
	}
	snap1, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	report, err := svc.ValidateSnapshot(snap1.ID)
	if err != nil {
		t.Fatal(err)
	}
	// mutate draft and create a new snapshot
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, def, "renamed")
	if err != nil {
		t.Fatal(err)
	}
	snap2, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = svc.CreateVersion(snap2.ID, report.ID, "v1")
	if !errors.Is(err, authoring.ErrStaleValidation) {
		t.Fatalf("got %v", err)
	}
}

func TestFailedValidationCannotVersion(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, []byte(`{"geometry":{"reel_count":3,"visible_rows":5}}`), "")
	if err != nil {
		t.Fatal(err)
	}
	snap, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	report, err := svc.ValidateSnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if report.Status != authoring.ValidationFailed {
		t.Fatalf("expected failed, got %s", report.Status)
	}
	_, err = svc.CreateVersion(snap.ID, report.ID, "v1")
	if !errors.Is(err, authoring.ErrValidationFailed) {
		t.Fatalf("got %v", err)
	}
}

func TestSaveDraftGraphDoesNotChangeSnapshotHash(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	def := validDefinitionJSON(t)
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, def, "src")
	if err != nil {
		t.Fatal(err)
	}
	snap1, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	draft, err = svc.SaveDraftWithGraph(draft.ID, draft.Revision, def, "src", []byte(`{"schemaVersion":1,"metadata":{"name":"src"},"nodes":[],"edges":[]}`), true)
	if err != nil {
		t.Fatal(err)
	}
	if len(draft.GraphDocument) == 0 {
		t.Fatal("expected graph_document to persist")
	}
	snap2, err := svc.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if snap1.ContentHash != snap2.ContentHash {
		t.Fatal("layout/graph save must not change math hash")
	}
}

func TestCloneDraft(t *testing.T) {
	svc := appauth.NewService(memory.NewAuthoringStore())
	_, draft, err := svc.CreateModel("demo")
	if err != nil {
		t.Fatal(err)
	}
	def := validDefinitionJSON(t)
	draft, err = svc.SaveDraft(draft.ID, draft.Revision, def, "src")
	if err != nil {
		t.Fatal(err)
	}
	clone, err := svc.CloneDraft(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	if clone.ID == draft.ID {
		t.Fatal("clone must have new id")
	}
	if clone.Revision != 1 {
		t.Fatalf("revision=%d", clone.Revision)
	}
	if string(clone.Definition) != string(draft.Definition) {
		t.Fatal("definition mismatch")
	}
	if clone.SourceRef == "" {
		t.Fatal("expected provenance")
	}
}
