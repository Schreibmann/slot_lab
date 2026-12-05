package mathcore

// StandardMultiplier returns the default reference paytable multiplier for sym.
func StandardMultiplier(sym Symbol) Rat {
	return DefaultRuleBook().Multiplier(sym)
}
