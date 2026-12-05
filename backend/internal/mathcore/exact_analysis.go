package mathcore

// ExactBaseMetrics holds exhaustive base-game statistics over a uniform stop space.
// Awards are before payout_scale. Probabilities are exact rationals over stopSpace.
type ExactBaseMetrics struct {
	StopSpace int64
	// ScatterHist[i] = number of stop triplets with exactly i visible scatters (i=0..5; 5 means 5+).
	ScatterHist [6]int64
	// Q: expected standard award for one path (line/way) in units of that path's stake.
	Q Rat
	// S: expected Scatter award in units of one total paid stake.
	S Rat
	// F: expected Free Spins awarded per paid base spin.
	F Rat
	// Hit rates as exact probabilities (numerator / StopSpace).
	StandardHitProb Rat
	ScatterTrigProb Rat
	AnyBaseHitProb  Rat
	RawRTP          Rat // Q + S + F*(2Q + S) before scale
}

// ExactAnalyze3x5 enumerates all 100^3 stop triplets for the reference strips on 3×5 geometry.
func ExactAnalyze3x5(mode EvalMode) (ExactBaseMetrics, error) {
	strips, err := BuildReferenceStrips()
	if err != nil {
		return ExactBaseMetrics{}, err
	}
	return ExactAnalyze(strips, Geo3x5(), mode, Paylines3x5(), DefaultRuleBook())
}

// ExactAnalyze3x3 enumerates all 100^3 stop triplets for the reference strips on 3×3 geometry.
func ExactAnalyze3x3(mode EvalMode) (ExactBaseMetrics, error) {
	strips, err := BuildReferenceStrips()
	if err != nil {
		return ExactBaseMetrics{}, err
	}
	return ExactAnalyze(strips, Geo3x3(), mode, Paylines3x3(), DefaultRuleBook())
}

// ExactAnalyze enumerates all 100^3 stop triplets for the given strips/geometry/mode/rules.
// mode must be EvalPaylines or EvalAllWays. For PAYLINES, lines must be non-empty.
func ExactAnalyze(strips [3][]Symbol, geo Geometry, mode EvalMode, lines [][3]int, rules RuleBook) (ExactBaseMetrics, error) {
	var pathCount int64
	switch mode {
	case EvalPaylines:
		if len(lines) == 0 {
			return ExactBaseMetrics{}, ErrInvariant
		}
		pathCount = int64(len(lines))
	case EvalAllWays:
		pathCount = int64(len(EnumerateWays(geo.VisibleRows)))
	default:
		return ExactBaseMetrics{}, ErrUnsupported
	}

	const stopSpace int64 = 1_000_000
	unit := MustRat(1, 1)
	scale := MustRat(1, 1)
	rules = rules.resolved()
	scatterMin := scatterTriggerMin(rules)

	var (
		hist             [6]int64
		standardAwardSum Rat = Zero()
		scatterMultSum   int64
		freeSpinSum      int64
		standardHits     int64
		scatterTriggers  int64
		anyHits          int64
	)

	for s0 := 0; s0 < 100; s0++ {
		for s1 := 0; s1 < 100; s1++ {
			for s2 := 0; s2 < 100; s2++ {
				grid, err := BuildVisibleGrid(strips, [3]int{s0, s1, s2}, geo)
				if err != nil {
					return ExactBaseMetrics{}, err
				}
				sc := CountScatter(grid)
				bucket := sc
				if bucket > 5 {
					bucket = 5
				}
				hist[bucket]++

				mult, fs := rules.ScatterAward(sc)
				scatterMultSum += mult
				freeSpinSum += int64(fs)

				var stdTotal Rat
				var errEval error
				switch mode {
				case EvalPaylines:
					_, stdTotal, errEval = EvaluatePaylines(grid, lines, unit, scale, rules)
				case EvalAllWays:
					_, stdTotal, errEval = EvaluateAllWays(grid, MustRat(pathCount, 1), scale, rules)
				}
				if errEval != nil {
					return ExactBaseMetrics{}, errEval
				}
				standardAwardSum = standardAwardSum.Add(stdTotal)

				stdHit := stdTotal.Sign() > 0
				scHit := sc >= scatterMin
				if stdHit {
					standardHits++
				}
				if scHit {
					scatterTriggers++
				}
				if stdHit || scHit {
					anyHits++
				}
			}
		}
	}

	qNumSpace := MustRat(stopSpace*pathCount, 1)
	q, err := standardAwardSum.Quo(qNumSpace)
	if err != nil {
		return ExactBaseMetrics{}, err
	}
	s, err := MustRat(scatterMultSum, 1).Quo(MustRat(stopSpace, 1))
	if err != nil {
		return ExactBaseMetrics{}, err
	}
	f, err := MustRat(freeSpinSum, 1).Quo(MustRat(stopSpace, 1))
	if err != nil {
		return ExactBaseMetrics{}, err
	}

	twoQ := q.Mul(MustRat(2, 1))
	raw := q.Add(s).Add(f.Mul(twoQ.Add(s)))

	return ExactBaseMetrics{
		StopSpace:       stopSpace,
		ScatterHist:     hist,
		Q:               q,
		S:               s,
		F:               f,
		StandardHitProb: MustRat(standardHits, stopSpace),
		ScatterTrigProb: MustRat(scatterTriggers, stopSpace),
		AnyBaseHitProb:  MustRat(anyHits, stopSpace),
		RawRTP:          raw,
	}, nil
}
