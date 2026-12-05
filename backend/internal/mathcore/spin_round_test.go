package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestPaidRoundIncludesFreeSpinsWithoutExtraStake(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	// Find one stop triplet whose 3x5 window yields scatterCount >= 3, then
	// supply exactly 1+grant stop triplets to PlayPaidRound.
	var base [3]int
	var grant int
	found := false
	for s0 := 0; s0 < 100 && !found; s0++ {
		for s1 := 0; s1 < 100 && !found; s1++ {
			for s2 := 0; s2 < 100 && !found; s2++ {
				grid, err := mathcore.BuildVisibleGrid(strips, [3]int{s0, s1, s2}, mathcore.Geo3x5())
				if err != nil {
					t.Fatal(err)
				}
				c := mathcore.CountScatter(grid)
				if c >= 3 {
					_, grant = mathcore.ScatterOutcome(c, mathcore.MustRat(25, 1), mathcore.MustRat(1, 1), true)
					base = [3]int{s0, s1, s2}
					found = true
				}
			}
		}
	}
	if !found {
		t.Fatal("no scatter trigger stops found")
	}
	seq := make([][3]int, 1+grant)
	seq[0] = base
	for i := 1; i < len(seq); i++ {
		seq[i] = [3]int{i % 100, (i * 3) % 100, (i * 7) % 100}
	}
	stake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalPaylines,
		Lines:       mathcore.Paylines3x5(),
	}
	round, err := mathcore.PlayPaidRound(strips, mathcore.Geo3x5(), stake, seq)
	if err != nil {
		t.Fatal(err)
	}
	if len(round.BonusSpins) != grant {
		t.Fatalf("bonus=%d want %d", len(round.BonusSpins), grant)
	}
	sum := round.Base.SpinPayout
	for _, b := range round.BonusSpins {
		sum = sum.Add(b.SpinPayout)
	}
	if round.TotalPayout.Cmp(sum) != 0 {
		t.Fatalf("total %s != sum %s", round.TotalPayout, sum)
	}
	if round.PaidStake.Cmp(mathcore.MustRat(25, 1)) != 0 {
		t.Fatalf("paid stake changed: %s", round.PaidStake)
	}
}

func TestEvaluateSpinPayoutEqualsStandardPlusScatter(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	stake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalPaylines,
		Lines:       mathcore.Paylines3x5(),
	}
	stops := [3]int{0, 0, 0}
	spin, err := mathcore.EvaluateSpin(strips, stops, mathcore.Geo3x5(), stake, mathcore.PhaseBase)
	if err != nil {
		t.Fatal(err)
	}
	want := spin.StandardTotal.Add(spin.ScatterAward)
	if spin.SpinPayout.Cmp(want) != 0 {
		t.Fatalf("SpinPayout=%s want StandardTotal+ScatterAward=%s", spin.SpinPayout, want)
	}

	spinFS, err := mathcore.EvaluateSpin(strips, stops, mathcore.Geo3x5(), stake, mathcore.PhaseFreeSpin)
	if err != nil {
		t.Fatal(err)
	}
	wantFS := spinFS.StandardTotal.Add(spinFS.ScatterAward)
	if spinFS.SpinPayout.Cmp(wantFS) != 0 {
		t.Fatalf("FS SpinPayout=%s want %s", spinFS.SpinPayout, wantFS)
	}
	if spinFS.FreeSpinsGrant != 0 {
		t.Fatalf("FS grant=%d want 0", spinFS.FreeSpinsGrant)
	}
}

func TestEvaluateSpinFreeSpinMultipliesStandardOnly(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	stake := mathcore.StakeContext{
		TotalStake:  mathcore.MustRat(25, 1),
		BetPerLine:  mathcore.MustRat(1, 1),
		PayoutScale: mathcore.MustRat(1, 1),
		Mode:        mathcore.EvalPaylines,
		Lines:       mathcore.Paylines3x5(),
	}
	var stops [3]int
	found := false
	for s0 := 0; s0 < 100 && !found; s0++ {
		for s1 := 0; s1 < 100 && !found; s1++ {
			for s2 := 0; s2 < 100 && !found; s2++ {
				base, err := mathcore.EvaluateSpin(strips, [3]int{s0, s1, s2}, mathcore.Geo3x5(), stake, mathcore.PhaseBase)
				if err != nil {
					t.Fatal(err)
				}
				if base.StandardTotal.Sign() > 0 {
					stops = [3]int{s0, s1, s2}
					found = true
					fs, err := mathcore.EvaluateSpin(strips, stops, mathcore.Geo3x5(), stake, mathcore.PhaseFreeSpin)
					if err != nil {
						t.Fatal(err)
					}
					wantStd := base.StandardTotal.Mul(mathcore.MustRat(mathcore.FreeSpinStandardMultiplier, 1))
					if fs.StandardTotal.Cmp(wantStd) != 0 {
						t.Fatalf("FS standard=%s want 2x base=%s", fs.StandardTotal, wantStd)
					}
					if fs.ScatterAward.Cmp(base.ScatterAward) != 0 {
						t.Fatalf("scatter must not get FS multiplier: base=%s fs=%s", base.ScatterAward, fs.ScatterAward)
					}
				}
			}
		}
	}
	if !found {
		t.Fatal("no standard-win stops found")
	}
}

func TestModelDefinitionValidate(t *testing.T) {
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	ok := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "3x5",
		Geometry:      mathcore.Geo3x5(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x5(),
		PayoutScale:   mathcore.MustRat(1, 1),
		Capabilities:  []string{mathcore.CapPaylines},
	}
	if err := ok.Validate(); err != nil {
		t.Fatalf("valid definition: %v", err)
	}

	badLen := ok
	badLen.Strips[0] = strips[0][:99]
	if err := badLen.Validate(); err == nil {
		t.Fatal("expected strip length error")
	}

	badMode := ok
	badMode.Mode = mathcore.EvalPaylines
	badMode.Lines = nil
	if err := badMode.Validate(); err == nil {
		t.Fatal("expected paylines-without-lines error")
	}

	ways := ok
	ways.Mode = mathcore.EvalAllWays
	ways.Lines = nil
	if err := ways.Validate(); err != nil {
		t.Fatalf("all-ways without lines: %v", err)
	}
}
