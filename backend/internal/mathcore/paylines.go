package mathcore

type StandardWin struct {
	LineIndex  int
	Rows       [3]int
	Symbol     Symbol
	Multiplier Rat
	Award      Rat
}

var canonicalPaylines3x5 = [][3]int{
	{0, 0, 0}, {1, 1, 1}, {2, 2, 2}, {3, 3, 3}, {4, 4, 4},
	{0, 1, 2}, {2, 1, 0}, {1, 2, 3}, {3, 2, 1}, {2, 3, 4}, {4, 3, 2},
	{0, 0, 1}, {1, 0, 0}, {1, 1, 2}, {2, 1, 1}, {2, 2, 3}, {3, 2, 2}, {3, 3, 4}, {4, 3, 3},
	{1, 0, 1}, {3, 4, 3}, {2, 1, 2}, {2, 3, 2}, {0, 2, 4}, {4, 2, 0},
}

var canonicalPaylines3x3 = [][3]int{
	{0, 0, 0}, {1, 1, 1}, {2, 2, 2},
	{0, 1, 2}, {2, 1, 0},
	{0, 1, 0}, {2, 1, 2},
	{1, 0, 1}, {1, 2, 1},
}

func Paylines3x5() [][3]int {
	out := make([][3]int, len(canonicalPaylines3x5))
	copy(out, canonicalPaylines3x5)
	return out
}

func Paylines3x3() [][3]int {
	out := make([][3]int, len(canonicalPaylines3x3))
	copy(out, canonicalPaylines3x3)
	return out
}

func EvaluatePaylines(
	grid [][]Symbol,
	lines [][3]int,
	betPerLine Rat,
	payoutScale Rat,
	rules RuleBook,
) ([]StandardWin, Rat, error) {
	rows, err := paylineGridRows(grid)
	if err != nil {
		return nil, Zero(), err
	}
	var wins []StandardWin
	total := Zero()
	for i, line := range lines {
		for _, row := range line {
			if row < 0 || row >= rows {
				return nil, Zero(), ErrInvalidGeometry
			}
		}
		cells := [3]Symbol{
			grid[0][line[0]],
			grid[1][line[1]],
			grid[2][line[2]],
		}
		sym, mult, ok := bestStandardAward(cells, rules)
		if !ok {
			continue
		}
		award := mult.Mul(betPerLine).Mul(payoutScale)
		wins = append(wins, StandardWin{
			LineIndex:  i,
			Rows:       line,
			Symbol:     sym,
			Multiplier: mult,
			Award:      award,
		})
		total = total.Add(award)
	}
	return wins, total, nil
}

func paylineGridRows(grid [][]Symbol) (int, error) {
	if len(grid) != 3 {
		return 0, ErrInvalidGeometry
	}
	rows := len(grid[0])
	if rows == 0 {
		return 0, ErrInvalidGeometry
	}
	for r := 1; r < 3; r++ {
		if len(grid[r]) != rows {
			return 0, ErrInvalidGeometry
		}
	}
	return rows, nil
}