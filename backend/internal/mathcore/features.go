package mathcore

const (
	PhaseBase     = "BASE"
	PhaseFreeSpin = "FREE_SPIN"
)

const FreeSpinStandardMultiplier int64 = 2

type FeatureState struct {
	Remaining int
	Phase     string
}

func InitialFeatureState() FeatureState {
	return FeatureState{Remaining: 0, Phase: PhaseBase}
}

func AdvanceAfterBase(state FeatureState, freeSpinsGranted int) FeatureState {
	_ = state
	if freeSpinsGranted <= 0 {
		return InitialFeatureState()
	}
	return FeatureState{Remaining: freeSpinsGranted, Phase: PhaseFreeSpin}
}

func AdvanceAfterFreeSpin(state FeatureState) FeatureState {
	if state.Phase != PhaseFreeSpin || state.Remaining <= 0 {
		return InitialFeatureState()
	}
	remaining := state.Remaining - 1
	if remaining <= 0 {
		return InitialFeatureState()
	}
	return FeatureState{Remaining: remaining, Phase: PhaseFreeSpin}
}