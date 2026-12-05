package mathcore

func CountScatter(grid [][]Symbol) int {
	n := 0
	for _, col := range grid {
		for _, sym := range col {
			if sym == SymbolScatter {
				n++
			}
		}
	}
	return n
}

func scatterThreshold(count int) (mult int64, freeSpins int) {
	return DefaultRuleBook().ScatterAward(count)
}

func ScatterOutcome(count int, totalStake, payoutScale Rat, grantFreeSpins bool) (Rat, int) {
	return ScatterOutcomeWithRules(count, totalStake, payoutScale, grantFreeSpins, DefaultRuleBook())
}

func ScatterOutcomeWithRules(count int, totalStake, payoutScale Rat, grantFreeSpins bool, rules RuleBook) (Rat, int) {
	mult, fs := rules.ScatterAward(count)
	if !grantFreeSpins {
		fs = 0
	}
	if mult == 0 {
		return Zero(), fs
	}
	award := totalStake.Mul(MustRat(mult, 1)).Mul(payoutScale)
	return award, fs
}