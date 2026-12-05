package authoring_test

import (
	"testing"

	"slotlab/internal/app/authoring"
	"slotlab/internal/mathcore"
)

func TestEncodeDecodePreservesPaytableAndFeatures(t *testing.T) {
	t.Parallel()
	strips, err := mathcore.BuildReferenceStrips()
	if err != nil {
		t.Fatal(err)
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: "1",
		ProfileID:     "test-profile",
		Geometry:      mathcore.Geo3x3(),
		Mode:          mathcore.EvalPaylines,
		Strips:        strips,
		Lines:         mathcore.Paylines3x3(),
		PayoutScale:   mathcore.MustRat(1, 1),
		Capabilities:  []string{mathcore.CapPaylines},
		Paytable: map[mathcore.Symbol]mathcore.Rat{
			mathcore.SymbolCherry: mathcore.MustRat(7, 1),
		},
		Features: mathcore.FeatureRules{
			ScatterTiers: []mathcore.ScatterTier{
				{MinCount: 3, AwardMult: 5, FreeSpins: 10},
			},
			FreeSpinStandardMult:  3,
			AllowScatterRetrigger: false,
		},
	}
	raw, err := authoring.EncodeModelDefinition(def)
	if err != nil {
		t.Fatal(err)
	}
	got, err := authoring.DecodeModelDefinition(raw)
	if err != nil {
		t.Fatal(err)
	}
	if got.Paytable[mathcore.SymbolCherry].Cmp(mathcore.MustRat(7, 1)) != 0 {
		t.Fatalf("paytable cherry=%s", got.Paytable[mathcore.SymbolCherry].String())
	}
	if len(got.Features.ScatterTiers) != 1 || got.Features.ScatterTiers[0].FreeSpins != 10 {
		t.Fatalf("features %#v", got.Features)
	}
	if got.Features.FreeSpinStandardMult != 3 {
		t.Fatalf("fs mult %d", got.Features.FreeSpinStandardMult)
	}
	if len(got.Symbols) == 0 {
		t.Fatal("expected default symbols filled on encode")
	}
}
