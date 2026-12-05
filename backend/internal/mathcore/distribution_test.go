package mathcore_test

import (
	"math"
	"testing"

	"slotlab/internal/mathcore"
)

func TestExactBaseVolatility3x3Paylines(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive 1e6 volatility")
	}
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	q := mathcore.MustRat(207992, 1000000)
	s := mathcore.MustRat(15372, 1000000)
	f := mathcore.MustRat(51008, 1000000)
	raw := q.Add(s).Add(f.Mul(q.Mul(mathcore.MustRat(2, 1)).Add(s)))
	scale, err := mathcore.MustRat(96, 100).Quo(raw)
	if err != nil {
		t.Fatal(err)
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "slot-lab-3x3-paylines-9-v1",
		Geometry:      mathcore.Geo3x3(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x3(),
		PayoutScale:   scale,
	}
	vol, err := mathcore.ExactBaseVolatility(def)
	if err != nil {
		t.Fatal(err)
	}
	wantMean := q.Add(s).Mul(scale)
	if vol.MeanX.Cmp(wantMean) != 0 {
		t.Fatalf("meanX got %s want %s", vol.MeanX, wantMean)
	}
	if vol.StdDevX <= 0 || math.IsNaN(vol.StdDevX) {
		t.Fatalf("stdDev=%v", vol.StdDevX)
	}
	if vol.EvidenceClass != "EXACT" {
		t.Fatalf("evidence=%s", vol.EvidenceClass)
	}
	if vol.Percentiles["p50"] < 0 || vol.Percentiles["p99"] < vol.Percentiles["p50"] {
		t.Fatalf("percentiles=%v", vol.Percentiles)
	}
	if vol.ZeroPayoutProb.Sign() <= 0 {
		t.Fatalf("zero payout prob=%s", vol.ZeroPayoutProb)
	}
}

func TestExactAnalyzeDefinitionAssumptions(t *testing.T) {
	if testing.Short() {
		t.Skip("exhaustive analysis")
	}
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "t",
		Geometry:      mathcore.Geo3x3(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x3(),
		PayoutScale:   mathcore.MustRat(1, 1),
	}
	base, vol, err := mathcore.ExactAnalyzeDefinition(def)
	if err != nil {
		t.Fatal(err)
	}
	if base.StopSpace != 1_000_000 || vol.StopSpace != 1_000_000 {
		t.Fatalf("stop space mismatch")
	}
	if len(vol.Assumptions) == 0 {
		t.Fatal("missing assumptions")
	}
}
