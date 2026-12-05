package simulation

import (
	"fmt"

	adaptrng "slotlab/internal/adapt/rng"
	"slotlab/internal/mathcore"
)

const AlgorithmID = adaptrng.AlgorithmPhilox4x32_10_V1

// TrialInput identifies one deterministic paid-round trial.
type TrialInput struct {
	Seed       uint64
	TrialIndex uint64
	Definition mathcore.ModelDefinition
}

// RunPaidTrial executes one paid round using PHILOX4X32_10_V1 coordinate draws.
func RunPaidTrial(in TrialInput) (mathcore.RoundResult, error) {
	if err := in.Definition.Validate(); err != nil {
		return mathcore.RoundResult{}, err
	}
	stake, err := stakeFor(in.Definition)
	if err != nil {
		return mathcore.RoundResult{}, err
	}
	stripLen := len(in.Definition.Strips[0])
	baseStops, err := adaptrng.DrawReelStopsPhilox(in.Seed, in.TrialIndex, 0, stripLen)
	if err != nil {
		return mathcore.RoundResult{}, err
	}
	base, err := mathcore.EvaluateSpin(in.Definition.Strips, baseStops, in.Definition.Geometry, stake, mathcore.PhaseBase)
	if err != nil {
		return mathcore.RoundResult{}, err
	}
	stopsSeq := make([][3]int, 1, 1+base.FreeSpinsGrant)
	stopsSeq[0] = baseStops
	for i := 0; i < base.FreeSpinsGrant; i++ {
		stops, err := adaptrng.DrawReelStopsPhilox(in.Seed, in.TrialIndex, uint32(i+1), stripLen)
		if err != nil {
			return mathcore.RoundResult{}, err
		}
		stopsSeq = append(stopsSeq, stops)
	}
	return mathcore.PlayPaidRound(in.Definition.Strips, in.Definition.Geometry, stake, stopsSeq)
}

// EmpiricalSummary aggregates Monte Carlo paid-round returns.
type EmpiricalSummary struct {
	AlgorithmID   string
	Seed          uint64
	TrialCount    int64
	MeanReturnX   mathcore.Rat // mean TotalPayout / PaidStake
	HitCount      int64
	HitRate       mathcore.Rat
	TotalStakeSum mathcore.Rat
	TotalPaySum   mathcore.Rat
}

// RunTrials runs trials [startIndex, startIndex+count) and aggregates return ratio X.
func RunTrials(def mathcore.ModelDefinition, seed uint64, startIndex uint64, count int64) (EmpiricalSummary, error) {
	out := EmpiricalSummary{
		AlgorithmID:   AlgorithmID,
		Seed:          seed,
		TrialCount:    count,
		MeanReturnX:   mathcore.Zero(),
		HitRate:       mathcore.Zero(),
		TotalStakeSum: mathcore.Zero(),
		TotalPaySum:   mathcore.Zero(),
	}
	if count <= 0 {
		return out, fmt.Errorf("simulation: count must be positive")
	}
	sumX := mathcore.Zero()
	for i := int64(0); i < count; i++ {
		round, err := RunPaidTrial(TrialInput{
			Seed:       seed,
			TrialIndex: startIndex + uint64(i),
			Definition: def,
		})
		if err != nil {
			return EmpiricalSummary{}, err
		}
		x, err := round.TotalPayout.Quo(round.PaidStake)
		if err != nil {
			return EmpiricalSummary{}, err
		}
		sumX = sumX.Add(x)
		out.TotalStakeSum = out.TotalStakeSum.Add(round.PaidStake)
		out.TotalPaySum = out.TotalPaySum.Add(round.TotalPayout)
		if round.TotalPayout.Sign() > 0 {
			out.HitCount++
		}
	}
	mean, err := sumX.Quo(mathcore.MustRat(count, 1))
	if err != nil {
		return EmpiricalSummary{}, err
	}
	out.MeanReturnX = mean
	out.HitRate = mathcore.MustRat(out.HitCount, count)
	return out, nil
}

func stakeFor(def mathcore.ModelDefinition) (mathcore.StakeContext, error) {
	switch def.Mode {
	case mathcore.EvalPaylines:
		n := int64(len(def.Lines))
		if n == 0 {
			return mathcore.StakeContext{}, mathcore.ErrInvariant
		}
		return mathcore.StakeContext{
			TotalStake:  mathcore.MustRat(n, 1),
			BetPerLine:  mathcore.MustRat(1, 1),
			PayoutScale: def.PayoutScale,
			Mode:        mathcore.EvalPaylines,
			Lines:       def.Lines,
			Rules:       mathcore.RuleBookFromDefinition(def),
		}, nil
	case mathcore.EvalAllWays:
		rows := int64(def.Geometry.VisibleRows)
		return mathcore.StakeContext{
			TotalStake:  mathcore.MustRat(rows*rows, 1),
			BetPerLine:  mathcore.MustRat(1, 1),
			PayoutScale: def.PayoutScale,
			Mode:        mathcore.EvalAllWays,
			Rules:       mathcore.RuleBookFromDefinition(def),
		}, nil
	default:
		return mathcore.StakeContext{}, mathcore.ErrUnsupported
	}
}
