package mathcore

func StandardMultiplier(sym Symbol) Rat {
	switch sym {
	case SymbolCherry, SymbolLemon:
		return MustRat(2, 1)
	case SymbolGrape:
		return MustRat(3, 1)
	case SymbolBell:
		return MustRat(4, 1)
	case SymbolClover:
		return MustRat(6, 1)
	case SymbolSeven:
		return MustRat(10, 1)
	case SymbolWild:
		return MustRat(15, 1)
	default:
		return Zero()
	}
}