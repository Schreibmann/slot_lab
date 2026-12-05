package mathcore

type EvalMode string

const (
	EvalPaylines EvalMode = "PAYLINES"
	EvalAllWays  EvalMode = "ALL_WAYS"
)

type StakeContext struct {
	TotalStake  Rat
	BetPerLine  Rat // PAYLINES
	PayoutScale Rat
	Mode        EvalMode
	Lines       [][3]int // PAYLINES
}

type SpinResult struct {
	Stops          [3]int
	Grid           [][]Symbol
	StandardWins   []StandardWin
	StandardTotal  Rat
	ScatterCount   int
	ScatterAward   Rat
	FreeSpinsGrant int
	SpinPayout     Rat
	Phase          string // "BASE" | "FREE_SPIN"
}

func EvaluateSpin(strips [3][]Symbol, stops [3]int, geo Geometry, stake StakeContext, phase string) (SpinResult, error) {
	out := SpinResult{
		Stops:         stops,
		StandardTotal: Zero(),
		ScatterAward:  Zero(),
		SpinPayout:    Zero(),
		Phase:         phase,
	}
	if phase != PhaseBase && phase != PhaseFreeSpin {
		return out, ErrUnsupported
	}

	grid, err := BuildVisibleGrid(strips, stops, geo)
	if err != nil {
		return out, err
	}
	out.Grid = grid

	var wins []StandardWin
	var total Rat
	switch stake.Mode {
	case EvalPaylines:
		wins, total, err = EvaluatePaylines(grid, stake.Lines, stake.BetPerLine, stake.PayoutScale)
	case EvalAllWays:
		wins, total, err = EvaluateAllWays(grid, stake.TotalStake, stake.PayoutScale)
	default:
		return out, ErrUnsupported
	}
	if err != nil {
		return out, err
	}

	if phase == PhaseFreeSpin {
		mult := MustRat(FreeSpinStandardMultiplier, 1)
		total = total.Mul(mult)
		for i := range wins {
			wins[i].Award = wins[i].Award.Mul(mult)
		}
	}
	out.StandardWins = wins
	out.StandardTotal = total

	grantFS := phase == PhaseBase
	count := CountScatter(grid)
	award, grant := ScatterOutcome(count, stake.TotalStake, stake.PayoutScale, grantFS)
	out.ScatterCount = count
	out.ScatterAward = award
	out.FreeSpinsGrant = grant
	out.SpinPayout = total.Add(award)
	return out, nil
}
