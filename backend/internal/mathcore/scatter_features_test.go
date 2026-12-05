package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestScatterThresholds(t *testing.T) {
	cases := []struct {
		n, fs int
		mult  int64
	}{
		{0, 0, 0}, {2, 0, 0}, {3, 8, 2}, {4, 12, 8}, {5, 20, 30}, {7, 20, 30},
	}
	stake := mathcore.MustRat(10, 1)
	scale := mathcore.MustRat(1, 1)
	for _, tc := range cases {
		award, fs := mathcore.ScatterOutcome(tc.n, stake, scale, true)
		if fs != tc.fs {
			t.Fatalf("n=%d fs=%d want %d", tc.n, fs, tc.fs)
		}
		want := mathcore.MustRat(tc.mult*10, 1)
		if award.Cmp(want) != 0 {
			t.Fatalf("n=%d award=%s want %s", tc.n, award, want)
		}
	}
}

func TestScatterDuringFreeSpinsNoRetrigger(t *testing.T) {
	award, fs := mathcore.ScatterOutcome(5, mathcore.MustRat(10, 1), mathcore.MustRat(1, 1), false)
	if fs != 0 {
		t.Fatalf("fs=%d", fs)
	}
	if award.Cmp(mathcore.MustRat(300, 1)) != 0 {
		t.Fatalf("award=%s", award)
	}
}

func TestCountScatter(t *testing.T) {
	grid := [][]mathcore.Symbol{
		{mathcore.SymbolCherry, mathcore.SymbolScatter, mathcore.SymbolLemon},
		{mathcore.SymbolScatter, mathcore.SymbolBell, mathcore.SymbolScatter},
		{mathcore.SymbolSeven, mathcore.SymbolCherry, mathcore.SymbolWild},
	}
	if got := mathcore.CountScatter(grid); got != 3 {
		t.Fatalf("count=%d want 3", got)
	}
}

func TestFeatureStateAfterBaseGrant(t *testing.T) {
	idle := mathcore.InitialFeatureState()
	next := mathcore.AdvanceAfterBase(idle, 8)
	if next.Phase != mathcore.PhaseFreeSpin || next.Remaining != 8 {
		t.Fatalf("state=%+v", next)
	}
}

func TestFeatureStateAdvanceThroughFreeSpins(t *testing.T) {
	state := mathcore.AdvanceAfterBase(mathcore.InitialFeatureState(), 2)
	state = mathcore.AdvanceAfterFreeSpin(state)
	if state.Remaining != 1 || state.Phase != mathcore.PhaseFreeSpin {
		t.Fatalf("after first FS: %+v", state)
	}
	state = mathcore.AdvanceAfterFreeSpin(state)
	if state.Remaining != 0 || state.Phase != mathcore.PhaseBase {
		t.Fatalf("after last FS: %+v", state)
	}
}