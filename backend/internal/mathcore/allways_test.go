package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func TestEnumerateWaysCounts(t *testing.T) {
	if len(mathcore.EnumerateWays(5)) != 125 {
		t.Fatal("3x5 ways")
	}
	if len(mathcore.EnumerateWays(3)) != 27 {
		t.Fatal("3x3 ways")
	}
	ways := mathcore.EnumerateWays(2)
	if ways[0] != [3]int{0, 0, 0} || ways[len(ways)-1] != [3]int{1, 1, 1} {
		t.Fatalf("lex order broken: first=%v last=%v", ways[0], ways[len(ways)-1])
	}
}

func TestEvaluateAllWaysBetPerWay(t *testing.T) {
	grid := grid3x3(func(reel, row int) mathcore.Symbol {
		if row == 0 {
			return mathcore.SymbolCherry
		}
		return mathcore.SymbolScatter
	})
	wins, total, err := mathcore.EvaluateAllWays(
		grid,
		mathcore.MustRat(27, 1),
		mathcore.MustRat(1, 1),
		mathcore.RuleBook{},
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 {
		t.Fatalf("wins=%v", wins)
	}
	if wins[0].Rows != [3]int{0, 0, 0} || wins[0].Symbol != mathcore.SymbolCherry {
		t.Fatalf("win=%v", wins[0])
	}
	if total.Cmp(mathcore.MustRat(2, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}