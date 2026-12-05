package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestRatAddMulExact(t *testing.T) {
	a := mathcore.MustRat(1, 5) // 0.2
	b := mathcore.MustRat(1, 4) // 0.25
	sum := a.Add(b)
	if sum.Cmp(mathcore.MustRat(9, 20)) != 0 {
		t.Fatalf("got %s want 9/20", sum)
	}
	prod := a.Mul(mathcore.MustRat(25, 1))
	if prod.Cmp(mathcore.MustRat(5, 1)) != 0 {
		t.Fatalf("got %s want 5", prod)
	}
}

func TestRatRejectsZeroDenominator(t *testing.T) {
	_, err := mathcore.NewRat(1, 0)
	if err == nil {
		t.Fatal("expected error")
	}
}

func TestRatNormalizes(t *testing.T) {
	r := mathcore.MustRat(2, 4)
	if r.String() != "1/2" {
		t.Fatalf("got %s", r.String())
	}
}