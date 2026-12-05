package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestReferenceStripChecksums(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	want := [3]string{
		"4655916426930fb72b536b1fa52b168b59594a0315b6e29e971b4dfa44af03b9",
		"627460acead9473f252ec075063b100993aadb743ed45016a4a8d1b46a4ee55b",
		"58c8580a90f3331ebca1e52ed3da245c7df21631cd9dde7b580995b0e9a8a84f",
	}
	for i := 0; i < 3; i++ {
		if len(strips[i]) != 100 {
			t.Fatalf("reel %d len=%d", i+1, len(strips[i]))
		}
		got := mathcore.StripSHA256(strips[i])
		if got != want[i] {
			t.Fatalf("reel %d checksum got %s want %s", i+1, got, want[i])
		}
	}
}