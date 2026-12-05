package simulation_test

import (
	"testing"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/simulation"
)

func TestRunPaidTrialDeterministic(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	in := simulation.TrialInput{Seed: 7, TrialIndex: 3, Definition: entry.Definition}
	a, err := simulation.RunPaidTrial(in)
	if err != nil {
		t.Fatal(err)
	}
	b, err := simulation.RunPaidTrial(in)
	if err != nil {
		t.Fatal(err)
	}
	if a.TotalPayout.Cmp(b.TotalPayout) != 0 || a.PaidStake.Cmp(b.PaidStake) != 0 {
		t.Fatalf("not deterministic: %+v vs %+v", a, b)
	}
}

func TestRunTrialsPartitionIndependent(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	full, err := simulation.RunTrials(entry.Definition, 11, 0, 200)
	if err != nil {
		t.Fatal(err)
	}
	left, err := simulation.RunTrials(entry.Definition, 11, 0, 100)
	if err != nil {
		t.Fatal(err)
	}
	right, err := simulation.RunTrials(entry.Definition, 11, 100, 100)
	if err != nil {
		t.Fatal(err)
	}
	combinedPay := left.TotalPaySum.Add(right.TotalPaySum)
	combinedStake := left.TotalStakeSum.Add(right.TotalStakeSum)
	if combinedPay.Cmp(full.TotalPaySum) != 0 || combinedStake.Cmp(full.TotalStakeSum) != 0 {
		t.Fatalf("partition mismatch pay %s/%s stake %s/%s", combinedPay, full.TotalPaySum, combinedStake, full.TotalStakeSum)
	}
	if full.AlgorithmID != simulation.AlgorithmID {
		t.Fatalf("algo=%s", full.AlgorithmID)
	}
}
