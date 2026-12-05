package authoring

import (
	"encoding/json"
	"fmt"

	"slotlab/internal/mathcore"
)

type wireDefinition struct {
	SchemaVersion string            `json:"schema_version"`
	ProfileID     string            `json:"profile_id"`
	Geometry      wireGeometry      `json:"geometry"`
	Mode          string            `json:"mode"`
	Strips        [3][]string       `json:"strips"`
	Lines         [][3]int          `json:"lines"`
	PayoutScale   wireRat           `json:"payout_scale"`
	Capabilities  []string          `json:"capabilities"`
	Symbols       []wireSymbol      `json:"symbols,omitempty"`
	Paytable      map[string]wireRat `json:"paytable,omitempty"`
	Features      *wireFeatures     `json:"features,omitempty"`
}

type wireGeometry struct {
	ReelCount   int `json:"reel_count"`
	VisibleRows int `json:"visible_rows"`
}

type wireRat struct {
	Num int64 `json:"num"`
	Den int64 `json:"den"`
}

type wireSymbol struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Role  string `json:"role"`
}

type wireFeatures struct {
	ScatterTiers         []wireScatterTier `json:"scatter_tiers"`
	FreeSpinStandardMult int64             `json:"free_spin_standard_mult"`
	AllowScatterRetrigger bool             `json:"allow_scatter_retrigger"`
}

type wireScatterTier struct {
	MinCount  int   `json:"min_count"`
	AwardMult int64 `json:"award_mult"`
	FreeSpins int   `json:"free_spins"`
}

func DecodeModelDefinition(raw []byte) (mathcore.ModelDefinition, error) {
	var w wireDefinition
	if err := json.Unmarshal(raw, &w); err != nil {
		return mathcore.ModelDefinition{}, fmt.Errorf("decode definition: %w", err)
	}
	scale, err := mathcore.NewRat(w.PayoutScale.Num, w.PayoutScale.Den)
	if err != nil {
		return mathcore.ModelDefinition{}, err
	}
	var strips [3][]mathcore.Symbol
	for i := 0; i < 3; i++ {
		strips[i] = make([]mathcore.Symbol, len(w.Strips[i]))
		for j, sym := range w.Strips[i] {
			strips[i][j] = mathcore.Symbol(sym)
		}
	}
	def := mathcore.ModelDefinition{
		SchemaVersion: w.SchemaVersion,
		ProfileID:     w.ProfileID,
		Geometry: mathcore.Geometry{
			ReelCount:   w.Geometry.ReelCount,
			VisibleRows: w.Geometry.VisibleRows,
		},
		Mode:         mathcore.EvalMode(w.Mode),
		Strips:       strips,
		Lines:        w.Lines,
		PayoutScale:  scale,
		Capabilities: append([]string(nil), w.Capabilities...),
	}
	if len(w.Symbols) > 0 {
		def.Symbols = make([]mathcore.SymbolMeta, 0, len(w.Symbols))
		for _, s := range w.Symbols {
			def.Symbols = append(def.Symbols, mathcore.SymbolMeta{
				ID:    mathcore.Symbol(s.ID),
				Label: s.Label,
				Role:  s.Role,
			})
		}
	}
	if len(w.Paytable) > 0 {
		def.Paytable = make(map[mathcore.Symbol]mathcore.Rat, len(w.Paytable))
		for id, wr := range w.Paytable {
			r, err := mathcore.NewRat(wr.Num, wr.Den)
			if err != nil {
				return mathcore.ModelDefinition{}, err
			}
			def.Paytable[mathcore.Symbol(id)] = r
		}
	}
	if w.Features != nil {
		tiers := make([]mathcore.ScatterTier, 0, len(w.Features.ScatterTiers))
		for _, t := range w.Features.ScatterTiers {
			tiers = append(tiers, mathcore.ScatterTier{
				MinCount:  t.MinCount,
				AwardMult: t.AwardMult,
				FreeSpins: t.FreeSpins,
			})
		}
		def.Features = mathcore.FeatureRules{
			ScatterTiers:          tiers,
			FreeSpinStandardMult:  w.Features.FreeSpinStandardMult,
			AllowScatterRetrigger: w.Features.AllowScatterRetrigger,
		}
	}
	return def, nil
}

func EncodeModelDefinition(def mathcore.ModelDefinition) ([]byte, error) {
	def.EnsureAuthoringDefaults()
	var strips [3][]string
	for i := 0; i < 3; i++ {
		strips[i] = make([]string, len(def.Strips[i]))
		for j, sym := range def.Strips[i] {
			strips[i][j] = string(sym)
		}
	}
	num := def.PayoutScale.RatCopy().Num()
	den := def.PayoutScale.RatCopy().Denom()
	symbols := make([]wireSymbol, 0, len(def.Symbols))
	for _, s := range def.Symbols {
		symbols = append(symbols, wireSymbol{ID: string(s.ID), Label: s.Label, Role: s.Role})
	}
	paytable := make(map[string]wireRat, len(def.Paytable))
	for sym, r := range def.Paytable {
		n := r.RatCopy().Num()
		d := r.RatCopy().Denom()
		paytable[string(sym)] = wireRat{Num: n.Int64(), Den: d.Int64()}
	}
	tiers := make([]wireScatterTier, 0, len(def.Features.ScatterTiers))
	for _, t := range def.Features.ScatterTiers {
		tiers = append(tiers, wireScatterTier{
			MinCount:  t.MinCount,
			AwardMult: t.AwardMult,
			FreeSpins: t.FreeSpins,
		})
	}
	feat := &wireFeatures{
		ScatterTiers:          tiers,
		FreeSpinStandardMult:  def.Features.FreeSpinStandardMult,
		AllowScatterRetrigger: def.Features.AllowScatterRetrigger,
	}
	w := wireDefinition{
		SchemaVersion: def.SchemaVersion,
		ProfileID:     def.ProfileID,
		Geometry: wireGeometry{
			ReelCount:   def.Geometry.ReelCount,
			VisibleRows: def.Geometry.VisibleRows,
		},
		Mode:         string(def.Mode),
		Strips:       strips,
		Lines:        def.Lines,
		PayoutScale:  wireRat{Num: num.Int64(), Den: den.Int64()},
		Capabilities: append([]string(nil), def.Capabilities...),
		Symbols:      symbols,
		Paytable:     paytable,
		Features:     feat,
	}
	return json.Marshal(w)
}
