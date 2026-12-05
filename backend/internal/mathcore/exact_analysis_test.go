package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestExactAnalyze3x5PaylinesReference(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive 1e6 analysis")
	}
	m, err := mathcore.ExactAnalyze3x5(mathcore.EvalPaylines)
	if err != nil {
		t.Fatal(err)
	}
	wantHist := [6]int64{592620, 289200, 96500, 19100, 2400, 180}
	if m.ScatterHist != wantHist {
		t.Fatalf("scatter hist got %v want %v", m.ScatterHist, wantHist)
	}
	// Spec decimals: Q=0.207992, S=0.0628, F=0.1852
	assertRatEq(t, "S", m.S, mathcore.MustRat(628, 10000))
	assertRatEq(t, "F", m.F, mathcore.MustRat(1852, 10000))
	assertRatEq(t, "Q", m.Q, mathcore.MustRat(207992, 1000000))
	assertRatEq(t, "scatterTrig", m.ScatterTrigProb, mathcore.MustRat(21680, 1000000))
	assertRatEq(t, "standardHit", m.StandardHitProb, mathcore.MustRat(677645, 1000000))
	assertRatEq(t, "anyHit", m.AnyBaseHitProb, mathcore.MustRat(689927, 1000000))

	wantRaw := mathcore.MustRat(207992, 1000000).
		Add(mathcore.MustRat(628, 10000)).
		Add(mathcore.MustRat(1852, 10000).Mul(
			mathcore.MustRat(207992, 1000000).Mul(mathcore.MustRat(2, 1)).Add(mathcore.MustRat(628, 10000)),
		))
	assertRatEq(t, "rawRTP", m.RawRTP, wantRaw)

	scale, err := mathcore.MustRat(96, 100).Quo(m.RawRTP)
	if err != nil {
		t.Fatal(err)
	}
	calibrated := m.RawRTP.Mul(scale)
	assertRatEq(t, "calibratedRTP", calibrated, mathcore.MustRat(96, 100))
}

func TestExactAnalyze3x5AllWaysHitRates(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive 1e6 analysis")
	}
	m, err := mathcore.ExactAnalyze3x5(mathcore.EvalAllWays)
	if err != nil {
		t.Fatal(err)
	}
	assertRatEq(t, "S", m.S, mathcore.MustRat(628, 10000))
	assertRatEq(t, "F", m.F, mathcore.MustRat(1852, 10000))
	assertRatEq(t, "Q", m.Q, mathcore.MustRat(207992, 1000000))
	assertRatEq(t, "scatterTrig", m.ScatterTrigProb, mathcore.MustRat(21680, 1000000))
	assertRatEq(t, "standardHit", m.StandardHitProb, mathcore.MustRat(937760, 1000000))
	assertRatEq(t, "anyHit", m.AnyBaseHitProb, mathcore.MustRat(942113, 1000000))
}

func assertRatEq(t *testing.T, name string, got, want mathcore.Rat) {
	t.Helper()
	if got.Cmp(want) != 0 {
		t.Fatalf("%s got %s want %s", name, got, want)
	}
}
