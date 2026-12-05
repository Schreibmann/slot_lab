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
	Rules       RuleBook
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
	rules := stake.Rules
	switch stake.Mode {
	case EvalPaylines:
		wins, total, err = EvaluatePaylines(grid, stake.Lines, stake.BetPerLine, stake.PayoutScale, rules)
	case EvalAllWays:
		wins, total, err = EvaluateAllWays(grid, stake.TotalStake, stake.PayoutScale, rules)
	default:
		return out, ErrUnsupported
	}
	if err != nil {
		return out, err
	}

	if phase == PhaseFreeSpin {
		mult := rules.FreeSpinMult()
		total = total.Mul(mult)
		for i := range wins {
			wins[i].Award = wins[i].Award.Mul(mult)
		}
	}
	out.StandardWins = wins
	out.StandardTotal = total

	grantFS := phase == PhaseBase
	if !grantFS && !rules.resolved().Features.AllowScatterRetrigger {
		grantFS = false
	}
	count := CountScatter(grid)
	award, grant := ScatterOutcomeWithRules(count, stake.TotalStake, stake.PayoutScale, grantFS, rules)
	out.ScatterCount = count
	out.ScatterAward = award
	out.FreeSpinsGrant = grant
	out.SpinPayout = total.Add(award)
	return out, nil
}
