package authoring_test

import (
	"testing"

	"slotlab/internal/domain/authoring"
)

func TestCanonicalHashStable(t *testing.T) {
	payload := []byte(`{"geometry":"3x5","mode":"PAYLINES"}`)
	a := authoring.CanonicalHash(payload)
	b := authoring.CanonicalHash(payload)
	if a != b {
		t.Fatalf("unstable hash: %s vs %s", a, b)
	}
	if len(a) != 64 {
		t.Fatalf("want 64 hex chars, got %d", len(a))
	}
}

func TestCanonicalHashDiffers(t *testing.T) {
	a := authoring.CanonicalHash([]byte(`{"a":1}`))
	b := authoring.CanonicalHash([]byte(`{"a":2}`))
	if a == b {
		t.Fatal("expected different hashes")
	}
}
