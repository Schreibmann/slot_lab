package postgres_test

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"slotlab/internal/adapt/postgres"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
)

func TestMigrateIdempotent(t *testing.T) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		t.Skip("DATABASE_URL not set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	pool, err := postgres.OpenPool(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
	if err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}
}

func TestPostgresAuthoringAndJobs(t *testing.T) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		t.Skip("DATABASE_URL not set")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	pool, err := postgres.OpenPool(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	if err := postgres.Migrate(ctx, pool); err != nil {
		t.Fatal(err)
	}

	authStore := postgres.NewAuthoringStore(pool)
	auth := appauth.NewService(authStore)
	tmpl, err := catalog.TemplateByID("tmpl-3x3-paylines")
	if err != nil {
		t.Fatal(err)
	}
	model, draft, err := auth.CreateModelFromTemplate(
		fmt.Sprintf("pg-model-%d", time.Now().UnixNano()),
		tmpl.ID,
		tmpl.Raw,
	)
	if err != nil {
		t.Fatal(err)
	}
	if model.ID == "" {
		t.Fatal("empty model id")
	}
	snap, err := auth.CreateSnapshot(draft.ID)
	if err != nil {
		t.Fatal(err)
	}
	got, err := authStore.GetSnapshot(snap.ID)
	if err != nil {
		t.Fatal(err)
	}
	if got.ContentHash != snap.ContentHash {
		t.Fatalf("hash mismatch")
	}

	err = authStore.UpdateDraft(authoring.Draft{
		ID: draft.ID, ModelID: draft.ModelID, Name: "x", Revision: draft.Revision + 10,
		Definition: draft.Definition, UpdatedAt: time.Now().UTC(),
	}, draft.Revision+1)
	if err != authoring.ErrRevisionConflict {
		t.Fatalf("want revision conflict, got %v", err)
	}

	entry, err := catalog.Reference3x3PaylinesCatalog()
	if err != nil {
		t.Fatal(err)
	}
	jobStore := postgres.NewJobStore(pool)
	svc := simulation.NewJobServiceWithStore(func(versionID string) (mathcore.ModelDefinition, error) {
		return entry.Definition, nil
	}, 1, jobStore)
	svc.SetChunkSize(20)
	job, err := svc.Start(simulation.StartJobInput{
		VersionID:  string(entry.VersionID),
		Seed:       3,
		TrialCount: 60,
	})
	if err != nil {
		t.Fatal(err)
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
	if final.Status != simulation.JobCompleted {
		t.Fatalf("job=%+v", final)
	}
	loaded, err := jobStore.LoadAll()
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, j := range loaded {
		if j.ID == job.ID && j.Status == simulation.JobCompleted {
			found = true
		}
	}
	if !found {
		t.Fatalf("job missing from store: %+v", loaded)
	}

	emuStore := postgres.NewEmulatorStore(pool)
	emu := emulator.NewServiceWithRepository(mathcore.MustRat(1000, 1), []emulator.CatalogEntry{entry}, nil, emuStore)
	sess, _, err := emu.CreateSession(entry.VersionID)
	if err != nil {
		t.Fatal(err)
	}
	_, _, err = emu.Spin(sess.ID, "idem-1")
	if err != nil {
		t.Fatal(err)
	}
	emu2 := emulator.NewServiceWithRepository(mathcore.MustRat(1000, 1), []emulator.CatalogEntry{entry}, nil, emuStore)
	n, err := emu2.ResumeFromRepository()
	if err != nil {
		t.Fatal(err)
	}
	if n < 1 {
		t.Fatalf("resumed sessions=%d", n)
	}
	gotSess, err := emu2.GetSession(sess.ID)
	if err != nil {
		t.Fatal(err)
	}
	if gotSess.RoundCount != 1 {
		t.Fatalf("round_count=%d", gotSess.RoundCount)
	}
	rounds, err := emu2.ListRounds(sess.ID)
	if err != nil || len(rounds) != 1 {
		t.Fatalf("rounds=%v err=%v", rounds, err)
	}
}
