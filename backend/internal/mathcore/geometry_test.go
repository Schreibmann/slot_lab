package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestBuildVisibleGridCircular(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	geo := mathcore.Geo3x5()
	grid, err := mathcore.BuildVisibleGrid(strips, [3]int{98, 0, 50}, geo)
	if err != nil {
		t.Fatal(err)
	}
	if len(grid) != 3 || len(grid[0]) != 5 {
		t.Fatalf("bad dims")
	}
	wantIdx := []int{98, 99, 0, 1, 2}
	for row, idx := range wantIdx {
		if grid[0][row] != strips[0][idx] {
			t.Fatalf("row %d got %s want %s", row, grid[0][row], strips[0][idx])
		}
	}
}

func TestBuildVisibleGridRejectsBadStop(t *testing.T) {
	strips, _ := mathcore.BuildReferenceStrips()
	_, err := mathcore.BuildVisibleGrid(strips, [3]int{100, 0, 0}, mathcore.Geo3x5())
	if err == nil {
		t.Fatal("expected error")
	}
}