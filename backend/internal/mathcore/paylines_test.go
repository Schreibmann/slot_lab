package mathcore_test

import (
	"testing"

	"slotlab/internal/mathcore"
)

func grid3x5(fill func(reel, row int) mathcore.Symbol) [][]mathcore.Symbol {
	g := make([][]mathcore.Symbol, 3)
	for r := 0; r < 3; r++ {
		g[r] = make([]mathcore.Symbol, 5)
		for y := 0; y < 5; y++ {
			g[r][y] = fill(r, y)
		}
	}
	return g
}

func grid3x3(fill func(reel, row int) mathcore.Symbol) [][]mathcore.Symbol {
	g := make([][]mathcore.Symbol, 3)
	for r := 0; r < 3; r++ {
		g[r] = make([]mathcore.Symbol, 3)
		for y := 0; y < 3; y++ {
			g[r][y] = fill(r, y)
		}
	}
	return g
}

func TestPaylines3x5CanonicalCount(t *testing.T) {
	lines := mathcore.Paylines3x5()
	if len(lines) != 25 {
		t.Fatalf("got %d", len(lines))
	}
	seen := map[[3]int]bool{}
	for _, l := range lines {
		if seen[l] {
			t.Fatalf("duplicate %v", l)
		}
		seen[l] = true
		for _, row := range l {
			if row < 0 || row > 4 {
				t.Fatalf("row out of range %v", l)
			}
		}
	}
	first := lines[0]
	if first != [3]int{0, 0, 0} {
		t.Fatalf("first line %v", first)
	}
}

func TestPaylines3x3CanonicalCount(t *testing.T) {
	lines := mathcore.Paylines3x3()
	if len(lines) != 9 {
		t.Fatalf("got %d", len(lines))
	}
	seen := map[[3]int]bool{}
	for _, l := range lines {
		if seen[l] {
			t.Fatalf("duplicate %v", l)
		}
		seen[l] = true
		for _, row := range l {
			if row < 0 || row > 2 {
				t.Fatalf("row out of range %v", l)
			}
		}
	}
	if lines[0] != [3]int{0, 0, 0} {
		t.Fatalf("first line %v", lines[0])
	}
}

func TestEvaluatePaylinesThreeCherries(t *testing.T) {
	grid := grid3x5(func(reel, row int) mathcore.Symbol {
		if row == 0 {
			return mathcore.SymbolCherry
		}
		return mathcore.SymbolLemon
	})
	lines := [][3]int{{0, 0, 0}}
	wins, total, err := mathcore.EvaluatePaylines(
		grid, lines,
		mathcore.MustRat(1, 1),
		mathcore.MustRat(1, 1),
		mathcore.RuleBook{},
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 || wins[0].Symbol != mathcore.SymbolCherry {
		t.Fatalf("wins=%v", wins)
	}
	if total.Cmp(mathcore.MustRat(2, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}

func TestEvaluatePaylinesWildSubstitution(t *testing.T) {
	grid := grid3x3(func(reel, row int) mathcore.Symbol {
		if row != 0 {
			return mathcore.SymbolLemon
		}
		switch reel {
		case 0:
			return mathcore.SymbolSeven
		case 1:
			return mathcore.SymbolWild
		case 2:
			return mathcore.SymbolSeven
		}
		return mathcore.SymbolLemon
	})
	wins, total, err := mathcore.EvaluatePaylines(
		grid, [][3]int{{0, 0, 0}},
		mathcore.MustRat(1, 1), mathcore.MustRat(1, 1),
		mathcore.RuleBook{},
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 || wins[0].Symbol != mathcore.SymbolSeven {
		t.Fatalf("wins=%v", wins)
	}
	if total.Cmp(mathcore.MustRat(10, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}

func TestEvaluatePaylinesThreeWilds(t *testing.T) {
	grid := grid3x3(func(reel, row int) mathcore.Symbol {
		if row == 0 {
			return mathcore.SymbolWild
		}
		return mathcore.SymbolLemon
	})
	wins, total, err := mathcore.EvaluatePaylines(
		grid, [][3]int{{0, 0, 0}},
		mathcore.MustRat(1, 1), mathcore.MustRat(1, 1),
		mathcore.RuleBook{},
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 1 || wins[0].Symbol != mathcore.SymbolWild {
		t.Fatalf("wins=%v", wins)
	}
	if total.Cmp(mathcore.MustRat(15, 1)) != 0 {
		t.Fatalf("total=%s", total)
	}
}

func TestEvaluatePaylinesScatterBlocksLine(t *testing.T) {
	grid := grid3x3(func(reel, row int) mathcore.Symbol {
		if row == 0 && reel == 1 {
			return mathcore.SymbolScatter
		}
		if row == 0 {
			return mathcore.SymbolCherry
		}
		return mathcore.SymbolLemon
	})
	wins, total, err := mathcore.EvaluatePaylines(
		grid, [][3]int{{0, 0, 0}},
		mathcore.MustRat(1, 1), mathcore.MustRat(1, 1),
		mathcore.RuleBook{},
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(wins) != 0 || !total.IsZero() {
		t.Fatalf("wins=%v total=%s", wins, total)
	}
}