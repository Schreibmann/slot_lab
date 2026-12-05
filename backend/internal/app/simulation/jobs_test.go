package simulation_test

import (
	"testing"
	"time"

	"slotlab/internal/app/catalog"
	"slotlab/internal/app/simulation"
	"slotlab/internal/mathcore"
)

func TestJobCompletesAndIsDeterministic(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := simulation.NewJobService(func(versionID string) (mathcore.ModelDefinition, error) {
		if versionID != string(entry.VersionID) {
			return mathcore.ModelDefinition{}, simulation.ErrJobNotFound
		}
		return entry.Definition, nil
	})
	job, err := svc.Start(simulation.StartJobInput{
		VersionID:  string(entry.VersionID),
		Seed:       9,
		StartIndex: 0,
		TrialCount: 80,
	})
	if err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(5 * time.Second)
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
	if final.Status != simulation.JobCompleted || final.CompletedTrials != 80 {
		t.Fatalf("job=%+v", final)
	}
	sync, err := simulation.RunTrials(entry.Definition, 9, 0, 80)
	if err != nil {
		t.Fatal(err)
	}
	if final.MeanReturnX != sync.MeanReturnX.Display(8) || final.HitCount != sync.HitCount {
		t.Fatalf("job vs sync: job=%+v sync mean=%s hits=%d", final, sync.MeanReturnX.Display(8), sync.HitCount)
	}
}

func TestWorkerPoolBoundsConcurrency(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := simulation.NewJobServiceWithWorkers(func(versionID string) (mathcore.ModelDefinition, error) {
		return entry.Definition, nil
	}, 1)
	if svc.WorkerSlots() != 1 {
		t.Fatalf("slots=%d", svc.WorkerSlots())
	}
	j1, err := svc.Start(simulation.StartJobInput{VersionID: string(entry.VersionID), Seed: 1, TrialCount: 400})
	if err != nil {
		t.Fatal(err)
	}
	j2, err := svc.Start(simulation.StartJobInput{VersionID: string(entry.VersionID), Seed: 2, TrialCount: 400})
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(40 * time.Millisecond)
	a, _ := svc.Get(j1.ID)
	b, _ := svc.Get(j2.ID)
	running := 0
	if a.Status == simulation.JobRunning {
		running++
	}
	if b.Status == simulation.JobRunning {
		running++
	}
	if running > 1 {
		t.Fatalf("expected at most 1 running with 1 worker, got a=%s b=%s", a.Status, b.Status)
	}
	deadline := time.Now().Add(8 * time.Second)
	for time.Now().Before(deadline) {
		a, _ = svc.Get(j1.ID)
		b, _ = svc.Get(j2.ID)
		if isDone(a.Status) && isDone(b.Status) {
			return
		}
		time.Sleep(30 * time.Millisecond)
	}
	t.Fatal("jobs did not finish")
}

func isDone(st simulation.JobStatus) bool {
	return st == simulation.JobCompleted || st == simulation.JobCancelled || st == simulation.JobFailed
}

func TestJobCancel(t *testing.T) {
	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	svc := simulation.NewJobService(func(versionID string) (mathcore.ModelDefinition, error) {
		return entry.Definition, nil
	})
	job, err := svc.Start(simulation.StartJobInput{
		VersionID:  string(entry.VersionID),
		Seed:       1,
		StartIndex: 0,
		TrialCount: 50_000,
	})
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(30 * time.Millisecond)
	cancelled, err := svc.Cancel(job.ID)
	if err != nil && cancelled.Status != simulation.JobCancelled {
		// Cancel may return conflict if already terminal; still check Get.
		_ = err
	}
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		got, err := svc.Get(job.ID)
		if err != nil {
			t.Fatal(err)
		}
		if got.Status == simulation.JobCancelled {
			if got.CompletedTrials >= 50_000 {
				t.Fatalf("cancel too late: %+v", got)
			}
			return
		}
		if got.Status == simulation.JobCompleted {
			t.Fatalf("completed before cancel observed: %+v", got)
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("job did not cancel in time")
}
