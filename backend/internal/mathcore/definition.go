package mathcore

type ModelDefinition struct {
	SchemaVersion string
	ProfileID     string
	Geometry      Geometry
	Mode          EvalMode
	Strips        [3][]Symbol
	Lines         [][3]int
	PayoutScale   Rat
	Capabilities  []string
	Symbols       []SymbolMeta
	Paytable      map[Symbol]Rat
	Features      FeatureRules
}

func (d ModelDefinition) Validate() error {
	if d.Geometry.ReelCount != 3 {
		return ErrInvalidGeometry
	}
	if d.Geometry.VisibleRows != 3 && d.Geometry.VisibleRows != 5 {
		return ErrInvalidGeometry
	}
	for r := 0; r < 3; r++ {
		if len(d.Strips[r]) != 100 {
			return ErrInvariant
		}
	}
	switch d.Mode {
	case EvalPaylines:
		if len(d.Lines) == 0 {
			return ErrInvariant
		}
	case EvalAllWays:
		// Lines are unused for ALL_WAYS.
	default:
		return ErrUnsupported
	}
	if d.PayoutScale.Sign() <= 0 {
		return ErrInvariant
	}
	return nil
}
