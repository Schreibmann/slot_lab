package emulator_test

import (
	"fmt"
	"testing"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	domem "slotlab/internal/domain/emulator"
	"slotlab/internal/mathcore"
)

func TestSpinViewWinsMatchGrid(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1_000_000, 1), cat)
	sess, _, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	sawWin := false
	for i := 0; i < 400 && !sawWin; i++ {
		_, round, err := svc.Spin(sess.ID, fmt.Sprintf("k-%d", i))
		if err != nil {
			t.Fatal(err)
		}
		spins := append([]domem.SpinView{round.Base}, round.Bonus...)
		for _, sp := range spins {
			if len(sp.Wins) != sp.StandardWins {
				t.Fatalf("wins=%d standard_win_count=%d", len(sp.Wins), sp.StandardWins)
			}
			for _, w := range sp.Wins {
				sawWin = true
				if w.Award == "" {
					t.Fatal("empty award")
				}
				for c := 0; c < 3; c++ {
					row := w.Rows[c]
					if row < 0 || row >= len(sp.Grid[c]) {
						t.Fatalf("row %d out of grid", row)
					}
					got := sp.Grid[c][row]
					if got != w.Symbol && got != string(mathcore.SymbolWild) {
						t.Fatalf("cell (%d,%d)=%s does not match win symbol %s", c, row, got, w.Symbol)
					}
				}
			}
		}
	}
	if !sawWin {
		t.Fatal("expected at least one standard win in 400 spins")
	}
}

func TestPresentationExposesStripsLinesSymbols(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	sess, _, err := svc.CreateSession(cat[0].VersionID)
	if err != nil {
		t.Fatal(err)
	}
	p, err := svc.Presentation(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	for r := 0; r < 3; r++ {
		if len(p.Strips[r]) != 100 {
			t.Fatalf("strip %d len=%d", r, len(p.Strips[r]))
		}
	}
	if len(p.Symbols) == 0 {
		t.Fatal("no symbols")
	}
	if p.Mode == string(mathcore.EvalPaylines) && len(p.Lines) != len(sess.Lines) {
		t.Fatalf("lines=%d want %d", len(p.Lines), len(sess.Lines))
	}
	if p.Geometry.VisibleRows != sess.Geometry.VisibleRows || p.StakePerSpin == "" {
		t.Fatalf("presentation=%+v", p)
	}
	if _, err := svc.Presentation("missing"); err == nil {
		t.Fatal("expected not found")
	}
}
