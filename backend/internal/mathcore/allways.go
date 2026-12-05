package mathcore

func EnumerateWays(rows int) [][3]int {
	if rows <= 0 {
		return nil
	}
	n := rows * rows * rows
	out := make([][3]int, 0, n)
	for r0 := 0; r0 < rows; r0++ {
		for r1 := 0; r1 < rows; r1++ {
			for r2 := 0; r2 < rows; r2++ {
				out = append(out, [3]int{r0, r1, r2})
			}
		}
	}
	return out
}

func EvaluateAllWays(
	grid [][]Symbol,
	totalStake Rat,
	payoutScale Rat,
	rules RuleBook,
) ([]StandardWin, Rat, error) {
	rows, err := paylineGridRows(grid)
	if err != nil {
		return nil, Zero(), err
	}
	wayCount := rows * rows * rows
	betPerWay, err := totalStake.Quo(MustRat(int64(wayCount), 1))
	if err != nil {
		return nil, Zero(), err
	}

	ways := EnumerateWays(rows)
	var wins []StandardWin
	total := Zero()
	for i, way := range ways {
		cells := [3]Symbol{
			grid[0][way[0]],
			grid[1][way[1]],
			grid[2][way[2]],
		}
		sym, mult, ok := bestStandardAward(cells, rules)
		if !ok {
			continue
		}
		award := mult.Mul(betPerWay).Mul(payoutScale)
		wins = append(wins, StandardWin{
			LineIndex:  i,
			Rows:       way,
			Symbol:     sym,
			Multiplier: mult,
			Award:      award,
		})
		total = total.Add(award)
	}
	return wins, total, nil
}