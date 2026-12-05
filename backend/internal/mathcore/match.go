package mathcore

var regularSymbols = []Symbol{
	SymbolCherry, SymbolLemon, SymbolGrape, SymbolBell, SymbolClover, SymbolSeven,
}

func bestStandardAward(cells [3]Symbol, rules RuleBook) (Symbol, Rat, bool) {
	allWild := true
	for _, c := range cells {
		if c != SymbolWild {
			allWild = false
			break
		}
	}
	if allWild {
		return SymbolWild, rules.Multiplier(SymbolWild), true
	}

	var bestSym Symbol
	bestMult := Zero()
	found := false
	for _, sym := range regularSymbols {
		if !lineMatchesSymbol(cells, sym) {
			continue
		}
		mult := rules.Multiplier(sym)
		if !found || mult.Cmp(bestMult) > 0 {
			bestSym = sym
			bestMult = mult
			found = true
		}
	}
	return bestSym, bestMult, found
}

func lineMatchesSymbol(cells [3]Symbol, sym Symbol) bool {
	for _, c := range cells {
		if c == SymbolScatter {
			return false
		}
		if c != sym && c != SymbolWild {
			return false
		}
	}
	return true
}