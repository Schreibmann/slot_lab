package authoring

import (
	"encoding/json"
	"fmt"

	"slotlab/internal/mathcore"
)

type wireDefinition struct {
	SchemaVersion string           `json:"schema_version"`
	ProfileID     string           `json:"profile_id"`
	Geometry      wireGeometry     `json:"geometry"`
	Mode          string           `json:"mode"`
	Strips        [3][]string      `json:"strips"`
	Lines         [][3]int         `json:"lines"`
	PayoutScale   wireRat          `json:"payout_scale"`
	Capabilities  []string         `json:"capabilities"`
}

type wireGeometry struct {
	ReelCount   int `json:"reel_count"`
	VisibleRows int `json:"visible_rows"`
}

type wireRat struct {
	Num int64 `json:"num"`
	Den int64 `json:"den"`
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
	return mathcore.ModelDefinition{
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
	}, nil
}

func EncodeModelDefinition(def mathcore.ModelDefinition) ([]byte, error) {
	var strips [3][]string
	for i := 0; i < 3; i++ {
		strips[i] = make([]string, len(def.Strips[i]))
		for j, sym := range def.Strips[i] {
			strips[i][j] = string(sym)
		}
	}
	num := def.PayoutScale.RatCopy().Num()
	den := def.PayoutScale.RatCopy().Denom()
	w := wireDefinition{
		SchemaVersion: def.SchemaVersion,
		ProfileID:     def.ProfileID,
		Geometry: wireGeometry{
			ReelCount:   def.Geometry.ReelCount,
			VisibleRows: def.Geometry.VisibleRows,
		},
		Mode:  string(def.Mode),
		Strips: strips,
		Lines: def.Lines,
		PayoutScale: wireRat{
			Num: num.Int64(),
			Den: den.Int64(),
		},
		Capabilities: append([]string(nil), def.Capabilities...),
	}
	return json.Marshal(w)
}
