package mathcore

// SymbolMeta is authoring metadata; mathematical identity is Symbol ID.
type SymbolMeta struct {
	ID    Symbol
	Label string
	Role  string // REGULAR | WILD | SCATTER
}

// ScatterTier defines award + free-spin grant for a minimum visible scatter count.
type ScatterTier struct {
	MinCount  int
	AwardMult int64
	FreeSpins int
}

// FeatureRules configures Scatter and Free Spin behaviour for a model.
type FeatureRules struct {
	ScatterTiers           []ScatterTier
	FreeSpinStandardMult   int64
	AllowScatterRetrigger  bool
}

// RuleBook is the payout/feature rule set used by evaluators.
type RuleBook struct {
	Multipliers map[Symbol]Rat
	Features    FeatureRules
}

func DefaultSymbolCatalog() []SymbolMeta {
	return []SymbolMeta{
		{ID: SymbolCherry, Label: "Вишня", Role: "REGULAR"},
		{ID: SymbolLemon, Label: "Лимон", Role: "REGULAR"},
		{ID: SymbolGrape, Label: "Виноград", Role: "REGULAR"},
		{ID: SymbolBell, Label: "Колокол", Role: "REGULAR"},
		{ID: SymbolClover, Label: "Клевер", Role: "REGULAR"},
		{ID: SymbolSeven, Label: "Семёрка", Role: "REGULAR"},
		{ID: SymbolWild, Label: "Wild", Role: "WILD"},
		{ID: SymbolScatter, Label: "Scatter", Role: "SCATTER"},
	}
}

func DefaultPaytableMultipliers() map[Symbol]Rat {
	return map[Symbol]Rat{
		SymbolCherry: MustRat(2, 1),
		SymbolLemon:  MustRat(2, 1),
		SymbolGrape:  MustRat(3, 1),
		SymbolBell:   MustRat(4, 1),
		SymbolClover: MustRat(6, 1),
		SymbolSeven:  MustRat(10, 1),
		SymbolWild:   MustRat(15, 1),
	}
}

func DefaultFeatureRules() FeatureRules {
	return FeatureRules{
		ScatterTiers: []ScatterTier{
			{MinCount: 5, AwardMult: 30, FreeSpins: 20},
			{MinCount: 4, AwardMult: 8, FreeSpins: 12},
			{MinCount: 3, AwardMult: 2, FreeSpins: 8},
		},
		FreeSpinStandardMult:  FreeSpinStandardMultiplier,
		AllowScatterRetrigger: false,
	}
}

func DefaultRuleBook() RuleBook {
	return RuleBook{
		Multipliers: DefaultPaytableMultipliers(),
		Features:    DefaultFeatureRules(),
	}
}

func (r RuleBook) resolved() RuleBook {
	out := r
	if out.Multipliers == nil || len(out.Multipliers) == 0 {
		out.Multipliers = DefaultPaytableMultipliers()
	}
	if len(out.Features.ScatterTiers) == 0 {
		out.Features = DefaultFeatureRules()
	}
	if out.Features.FreeSpinStandardMult <= 0 {
		out.Features.FreeSpinStandardMult = FreeSpinStandardMultiplier
	}
	return out
}

func (r RuleBook) Multiplier(sym Symbol) Rat {
	rb := r.resolved()
	if m, ok := rb.Multipliers[sym]; ok {
		return m
	}
	return Zero()
}

func (r RuleBook) ScatterAward(count int) (mult int64, freeSpins int) {
	rb := r.resolved()
	var chosen *ScatterTier
	for i := range rb.Features.ScatterTiers {
		t := &rb.Features.ScatterTiers[i]
		if count >= t.MinCount {
			if chosen == nil || t.MinCount > chosen.MinCount {
				chosen = t
			}
		}
	}
	if chosen == nil {
		return 0, 0
	}
	return chosen.AwardMult, chosen.FreeSpins
}

func (r RuleBook) FreeSpinMult() Rat {
	rb := r.resolved()
	return MustRat(rb.Features.FreeSpinStandardMult, 1)
}

func scatterTriggerMin(rules RuleBook) int {
	rb := rules.resolved()
	min := 0
	for _, t := range rb.Features.ScatterTiers {
		if t.MinCount <= 0 {
			continue
		}
		if min == 0 || t.MinCount < min {
			min = t.MinCount
		}
	}
	if min == 0 {
		return 3
	}
	return min
}

// RuleBookFromDefinition builds evaluator rules from an optional model definition payload.
func RuleBookFromDefinition(def ModelDefinition) RuleBook {
	rb := DefaultRuleBook()
	if len(def.Paytable) > 0 {
		rb.Multipliers = make(map[Symbol]Rat, len(def.Paytable))
		for sym, mult := range def.Paytable {
			rb.Multipliers[sym] = mult
		}
	}
	if len(def.Features.ScatterTiers) > 0 || def.Features.FreeSpinStandardMult > 0 {
		rb.Features = def.Features
		if rb.Features.FreeSpinStandardMult <= 0 {
			rb.Features.FreeSpinStandardMult = FreeSpinStandardMultiplier
		}
	}
	return rb
}

// EnsureAuthoringDefaults fills empty optional authoring fields with reference defaults.
func (d *ModelDefinition) EnsureAuthoringDefaults() {
	if len(d.Symbols) == 0 {
		d.Symbols = DefaultSymbolCatalog()
	}
	if len(d.Paytable) == 0 {
		d.Paytable = DefaultPaytableMultipliers()
	}
	if len(d.Features.ScatterTiers) == 0 {
		d.Features = DefaultFeatureRules()
	}
	if d.Features.FreeSpinStandardMult <= 0 {
		d.Features.FreeSpinStandardMult = FreeSpinStandardMultiplier
	}
}
