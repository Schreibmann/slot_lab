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
	switch {
	case count >= 5:
		return 30, 20
	case count == 4:
		return 8, 12
	case count == 3:
		return 2, 8
	default:
		return 0, 0
	}
}

func ScatterOutcome(count int, totalStake, payoutScale Rat, grantFreeSpins bool) (Rat, int) {
	mult, fs := scatterThreshold(count)
	if !grantFreeSpins {
		fs = 0
	}
	if mult == 0 {
		return Zero(), fs
	}
	award := totalStake.Mul(MustRat(mult, 1)).Mul(payoutScale)
	return award, fs
}