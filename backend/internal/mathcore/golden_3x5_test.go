package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestExactScatterDistribution3x5(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive 1e6")
	}
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	geo := mathcore.Geo3x5()
	var hist [6]int
	for s0 := 0; s0 < 100; s0++ {
		for s1 := 0; s1 < 100; s1++ {
			for s2 := 0; s2 < 100; s2++ {
				grid, err := mathcore.BuildVisibleGrid(strips, [3]int{s0, s1, s2}, geo)
				if err != nil {
					t.Fatal(err)
				}
				c := mathcore.CountScatter(grid)
				if c > 5 {
					t.Fatalf("scatter %d > 5", c)
				}
				hist[c]++
			}
		}
	}
	want := [6]int{592620, 289200, 96500, 19100, 2400, 180}
	for i := 0; i < 6; i++ {
		if hist[i] != want[i] {
			t.Fatalf("count %d got %d want %d", i, hist[i], want[i])
		}
	}
}
