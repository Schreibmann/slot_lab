package catalog_test

import (
	"testing"

	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/domain/authoring"
)

func TestSeedDefaultPreview(t *testing.T) {
	store := memory.NewAuthoringStore()
	auth := appauth.NewService(store)
	preview, err := catalog.SeedDefaultPreview(auth)
	if err != nil {
		t.Fatal(err)
	}
	if preview.SnapshotID == "" || preview.DraftID == "" {
		t.Fatalf("empty ids: %+v", preview)
	}
	if preview.ValidationStatus != authoring.ValidationPassed {
		t.Fatalf("status=%s", preview.ValidationStatus)
	}
	if preview.DraftRevision < 1 {
		t.Fatalf("revision=%d", preview.DraftRevision)
	}
	snap, err := store.GetSnapshot(preview.SnapshotID)
	if err != nil {
		t.Fatal(err)
	}
	if snap.ContentHash != preview.ContentHash {
		t.Fatalf("hash mismatch store=%s entry=%s", snap.ContentHash, preview.ContentHash)
	}
}
