package simulation_test

import (
	"path/filepath"
	"testing"
	"time"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/simulation"
	"slotlab/internal/mathcore"
)

func TestFileJobStoreResumesFromCheckpoint(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	dir := filepath.Join(t.TempDir(), "jobs")
	store, err := simulation.NewFileJobStore(dir)
	if err != nil {
		t.Fatal(err)
	}

	partial, err := simulation.RunTrials(entry.Definition, 11, 0, 50)
	if err != nil {
		t.Fatal(err)
	}
	sumX := partial.MeanReturnX.Mul(mathcore.MustRat(50, 1))
	now := time.Now().UTC()
	job := simulation.Job{
		ID:              "durable-job-1",
		VersionID:       string(entry.VersionID),
		Seed:            11,
		StartIndex:      0,
		TrialCount:      200,
		CompletedTrials: 50,
		CheckpointEvery: 1000,
		LastCheckpoint:  50,
		Status:          simulation.JobRunning,
		AlgorithmID:     simulation.AlgorithmID,
		HitCount:        partial.HitCount,
		TotalStakeSum:   partial.TotalStakeSum.Display(4),
		TotalPaySum:     partial.TotalPaySum.Display(4),
		AccumSumX:       sumX.String(),
		AccumStake:      partial.TotalStakeSum.String(),
		AccumPay:        partial.TotalPaySum.String(),
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	if err := store.Save(job); err != nil {
		t.Fatal(err)
	}

	svc := simulation.NewJobServiceWithStore(func(versionID string) (mathcore.ModelDefinition, error) {
		if versionID != string(entry.VersionID) {
			return mathcore.ModelDefinition{}, simulation.ErrJobNotFound
		}
		return entry.Definition, nil
	}, 1, store)
	svc.SetChunkSize(25)
	n, err := svc.ResumeIncomplete()
	if err != nil {
		t.Fatal(err)
	}
	if n != 1 {
		t.Fatalf("resumed=%d", n)
	}

	deadline := time.Now().Add(8 * time.Second)
	var final simulation.Job
	for time.Now().Before(deadline) {
		final, err = svc.Get(job.ID)
		if err != nil {
			t.Fatal(err)
		}
		if final.Status == simulation.JobCompleted {
			break
		}
		if final.Status == simulation.JobFailed {
			t.Fatalf("failed: %s", final.Error)
		}
		time.Sleep(20 * time.Millisecond)
	}
	if final.Status != simulation.JobCompleted || final.CompletedTrials != 200 {
		t.Fatalf("final=%+v", final)
	}
	full, err := simulation.RunTrials(entry.Definition, 11, 0, 200)
	if err != nil {
		t.Fatal(err)
	}
	if final.MeanReturnX != full.MeanReturnX.Display(8) || final.HitCount != full.HitCount {
		t.Fatalf("resume mismatch job=%+v sync mean=%s hits=%d", final, full.MeanReturnX.Display(8), full.HitCount)
	}

	reloaded, err := store.LoadAll()
	if err != nil {
		t.Fatal(err)
	}
	if len(reloaded) != 1 || reloaded[0].Status != simulation.JobCompleted {
		t.Fatalf("store=%+v", reloaded)
	}
}

func TestParseRatRoundTripUsedByJobs(t *testing.T) {
	r := mathcore.MustRat(3, 7)
	got, err := mathcore.ParseRat(r.String())
	if err != nil {
		t.Fatal(err)
	}
	if got.Cmp(r) != 0 {
		t.Fatalf("got %s", got)
	}
}
