package mathcore

import (
	"math"
	"sort"
)

const AnalysisAlgoExactBaseVol = "exact-base-return-volatility-v1"

// ExactVolatilityMetrics are exact base-spin return-ratio statistics over the stop space.
// X = BaseSpinPayout / PaidStake. Free Spins are excluded from X (see Assumptions).
type ExactVolatilityMetrics struct {
	StopSpace       int64
	PaidStake       Rat
	PayoutScale     Rat
	MeanX           Rat // E[X]
	MeanX2          Rat // E[X^2]
	VarianceX       Rat // E[X^2]-E[X]^2
	StdDevX         float64
	CoefOfVariation float64 // StdDev / Mean when Mean > 0
	ZeroPayoutProb  Rat
	MaxReturnX      Rat
	Percentiles     map[string]float64 // P50/P90/P95/P99 presentation floats
	Assumptions     []string
	EvidenceClass   string // EXACT
	Algorithm       string
}

// ExactAnalyzeDefinition runs exhaustive base metrics + base-spin volatility for a model definition.
func ExactAnalyzeDefinition(def ModelDefinition) (ExactBaseMetrics, ExactVolatilityMetrics, error) {
	if err := def.Validate(); err != nil {
		return ExactBaseMetrics{}, ExactVolatilityMetrics{}, err
	}
	base, err := ExactAnalyze(def.Strips, def.Geometry, def.Mode, def.Lines, RuleBookFromDefinition(def))
	if err != nil {
		return ExactBaseMetrics{}, ExactVolatilityMetrics{}, err
	}
	vol, err := ExactBaseVolatility(def)
	if err != nil {
		return ExactBaseMetrics{}, ExactVolatilityMetrics{}, err
	}
	return base, vol, nil
}

// ExactBaseVolatility enumerates all stop triplets and computes σ of base-spin return ratio X.
func ExactBaseVolatility(def ModelDefinition) (ExactVolatilityMetrics, error) {
	if err := def.Validate(); err != nil {
		return ExactVolatilityMetrics{}, err
	}
	stake, err := analysisStake(def)
	if err != nil {
		return ExactVolatilityMetrics{}, err
	}

	const stopSpace int64 = 1_000_000
	sumX := Zero()
	sumX2 := Zero()
	zeros := int64(0)
	maxX := Zero()
	samples := make([]float64, 0, stopSpace)

	for s0 := 0; s0 < 100; s0++ {
		for s1 := 0; s1 < 100; s1++ {
			for s2 := 0; s2 < 100; s2++ {
				spin, err := EvaluateSpin(def.Strips, [3]int{s0, s1, s2}, def.Geometry, stake, PhaseBase)
				if err != nil {
					return ExactVolatilityMetrics{}, err
				}
				x, err := spin.SpinPayout.Quo(stake.TotalStake)
				if err != nil {
					return ExactVolatilityMetrics{}, err
				}
				sumX = sumX.Add(x)
				sumX2 = sumX2.Add(x.Mul(x))
				if x.IsZero() {
					zeros++
				}
				if x.Cmp(maxX) > 0 {
					maxX = x
				}
				samples = append(samples, x.Float64())
			}
		}
	}

	mean, err := sumX.Quo(MustRat(stopSpace, 1))
	if err != nil {
		return ExactVolatilityMetrics{}, err
	}
	mean2, err := sumX2.Quo(MustRat(stopSpace, 1))
	if err != nil {
		return ExactVolatilityMetrics{}, err
	}
	variance := mean2.Sub(mean.Mul(mean))
	if variance.Sign() < 0 {
		variance = Zero()
	}
	std := math.Sqrt(variance.Float64())
	cv := 0.0
	if mean.Sign() > 0 {
		cv = std / mean.Float64()
	}

	sort.Float64s(samples)
	pct := map[string]float64{
		"p50":  percentileSorted(samples, 0.50),
		"p90":  percentileSorted(samples, 0.90),
		"p95":  percentileSorted(samples, 0.95),
		"p99":  percentileSorted(samples, 0.99),
		"p99_9": percentileSorted(samples, 0.999),
	}

	return ExactVolatilityMetrics{
		StopSpace:       stopSpace,
		PaidStake:       stake.TotalStake,
		PayoutScale:     def.PayoutScale,
		MeanX:           mean,
		MeanX2:          mean2,
		VarianceX:       variance,
		StdDevX:         std,
		CoefOfVariation: cv,
		ZeroPayoutProb:  MustRat(zeros, stopSpace),
		MaxReturnX:      maxX,
		Percentiles:     pct,
		Assumptions: []string{
			"X = BaseSpinPayout / PaidStake over uniform stop triplets",
			"Free Spins payouts excluded from X (base-spin volatility only)",
			"Percentiles are exact-enumeration ranks presented as float64",
		},
		EvidenceClass: "EXACT",
		Algorithm:     AnalysisAlgoExactBaseVol,
	}, nil
}

func analysisStake(def ModelDefinition) (StakeContext, error) {
	switch def.Mode {
	case EvalPaylines:
		n := int64(len(def.Lines))
		if n == 0 {
			return StakeContext{}, ErrInvariant
		}
		return StakeContext{
			TotalStake:  MustRat(n, 1),
			BetPerLine:  MustRat(1, 1),
			PayoutScale: def.PayoutScale,
			Mode:        EvalPaylines,
			Lines:       def.Lines,
			Rules:       RuleBookFromDefinition(def),
		}, nil
	case EvalAllWays:
		rows := int64(def.Geometry.VisibleRows)
		total := MustRat(rows*rows, 1)
		return StakeContext{
			TotalStake:  total,
			BetPerLine:  MustRat(1, 1),
			PayoutScale: def.PayoutScale,
			Mode:        EvalAllWays,
			Lines:       nil,
			Rules:       RuleBookFromDefinition(def),
		}, nil
	default:
		return StakeContext{}, ErrUnsupported
	}
}

func percentileSorted(sorted []float64, p float64) float64 {
	if len(sorted) == 0 {
		return 0
	}
	if p <= 0 {
		return sorted[0]
	}
	if p >= 1 {
		return sorted[len(sorted)-1]
	}
	idx := int(math.Ceil(p*float64(len(sorted)))) - 1
	if idx < 0 {
		idx = 0
	}
	if idx >= len(sorted) {
		idx = len(sorted) - 1
	}
	return sorted[idx]
}
