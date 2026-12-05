package mathcore

type RoundResult struct {
	PaidStake   Rat
	Base        SpinResult
	BonusSpins  []SpinResult
	TotalPayout Rat
	NetResult   Rat
}

func PlayPaidRound(strips [3][]Symbol, geo Geometry, stake StakeContext, stopsSeq [][3]int) (RoundResult, error) {
	out := RoundResult{
		PaidStake:   stake.TotalStake,
		TotalPayout: Zero(),
		NetResult:   Zero(),
	}
	if len(stopsSeq) < 1 {
		return out, ErrInvariant
	}

	base, err := EvaluateSpin(strips, stopsSeq[0], geo, stake, PhaseBase)
	if err != nil {
		return out, err
	}
	out.Base = base

	wantLen := 1 + base.FreeSpinsGrant
	if len(stopsSeq) != wantLen {
		return out, ErrInvariant
	}

	bonus := make([]SpinResult, 0, base.FreeSpinsGrant)
	total := base.SpinPayout
	for i := 1; i < len(stopsSeq); i++ {
		spin, err := EvaluateSpin(strips, stopsSeq[i], geo, stake, PhaseFreeSpin)
		if err != nil {
			return out, err
		}
		bonus = append(bonus, spin)
		total = total.Add(spin.SpinPayout)
	}
	out.BonusSpins = bonus
	out.TotalPayout = total
	out.NetResult = total.Add(stake.TotalStake.Mul(MustRat(-1, 1)))
	return out, nil
}
