package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestGridDimensionsProperty(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	for _, geo := range []mathcore.Geometry{mathcore.Geo3x5(), mathcore.Geo3x3()} {
		for trial := 0; trial < 200; trial++ {
			stops := [3]int{trial % 100, (trial * 3) % 100, (trial * 7) % 100}
			grid, err := mathcore.BuildVisibleGrid(strips, stops, geo)
			if err != nil {
				t.Fatal(err)
			}
			if len(grid) != 3 || len(grid[0]) != geo.VisibleRows {
				t.Fatal("dims")
			}
		}
	}
}

func TestPayoutComponentsSum(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	paylinesStake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalPaylines,
		Lines:       mathcore.Paylines3x5(),
	}
	allWaysStake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalAllWays,
	}
	phases := []string{mathcore.PhaseBase, mathcore.PhaseFreeSpin}
	stakes := []mathcore.StakeContext{paylinesStake, allWaysStake}
	geo := mathcore.Geo3x5()

	for trial := 0; trial < 200; trial++ {
		stops := [3]int{trial % 100, (trial * 3) % 100, (trial * 7) % 100}
		for _, stake := range stakes {
			for _, phase := range phases {
				spin, err := mathcore.EvaluateSpin(strips, stops, geo, stake, phase)
				if err != nil {
					t.Fatal(err)
				}
				want := spin.StandardTotal.Add(spin.ScatterAward)
				if spin.SpinPayout.Cmp(want) != 0 {
					t.Fatalf(
						"trial=%d mode=%s phase=%s SpinPayout=%s want Standard+Scatter=%s",
						trial, stake.Mode, phase, spin.SpinPayout, want,
					)
				}
			}
		}
	}
}
