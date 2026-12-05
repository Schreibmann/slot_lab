package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/adapt/memory"
	"slotlab/internal/adapt/postgres"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/mathcore"
	"slotlab/internal/ports"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP listen address")
	dataDir := flag.String("data-dir", envOr("SLOT_LAB_DATA_DIR", "data"), "durable data directory (file job store fallback)")
	databaseURL := flag.String("database-url", envOr("DATABASE_URL", ""), "PostgreSQL URL; enables PG authoring + job/session stores")
	gateToken := flag.String("gate-token", envOr("SLOT_LAB_GATE_TOKEN", ""), "optional private-lab gate token for /api/v1/*")
	flag.Parse()

	entries, err := catalog.DefaultCatalog()
	if err != nil {
		log.Fatalf("catalog: %v", err)
	}

	var authStore ports.AuthoringStore = memory.NewAuthoringStore()
	var jobStore simulation.JobStore
	var emuRepo emulator.SessionRepository
	persistenceMode := "memory+file"

	if *databaseURL != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		pool, err := postgres.OpenPool(ctx, *databaseURL)
		cancel()
		if err != nil {
			log.Fatalf("postgres: %v", err)
		}
		migCtx, migCancel := context.WithTimeout(context.Background(), 60*time.Second)
		if err := postgres.Migrate(migCtx, pool); err != nil {
			migCancel()
			log.Fatalf("migrate: %v", err)
		}
		migCancel()
		authStore = postgres.NewAuthoringStore(pool)
		jobStore = postgres.NewJobStore(pool)
		emuRepo = postgres.NewEmulatorStore(pool)
		persistenceMode = "postgres"
		log.Printf("postgres connected; migrations applied")
	} else {
		fsStore, err := simulation.NewFileJobStore(filepath.Join(*dataDir, "simulation-jobs"))
		if err != nil {
			log.Fatalf("job store: %v", err)
		}
		jobStore = fsStore
		log.Printf("DATABASE_URL empty — using in-memory authoring/emulator and file job store under %s", *dataDir)
	}

	auth := appauth.NewService(authStore)
	preview, err := catalog.SeedDefaultPreview(auth)
	if err != nil {
		log.Fatalf("preview seed: %v", err)
	}

	emu := emulator.NewServiceWithRepository(
		mathcore.MustRat(10000, 1),
		entries,
		[]emulator.PreviewEntry{preview},
		emuRepo,
	)
	sessionsResumed, err := emu.ResumeFromRepository()
	if err != nil {
		log.Fatalf("resume sessions: %v", err)
	}

	jobs := simulation.NewJobServiceWithStore(func(versionID string) (mathcore.ModelDefinition, error) {
		for _, e := range entries {
			if string(e.VersionID) == versionID {
				return e.Definition, nil
			}
		}
		return mathcore.ModelDefinition{}, fmt.Errorf("%w: catalog version not found", simulation.ErrJobNotFound)
	}, 2, jobStore)
	jobsResumed, err := jobs.ResumeIncomplete()
	if err != nil {
		log.Fatalf("resume jobs: %v", err)
	}

	handler := httpapi.NewServerWithConfig(emu, auth, jobs, httpapi.ServerConfig{
		GateToken: *gateToken,
	})

	log.Printf("SLOT LAB listening on http://%s", *addr)
	log.Printf("persistence=%s; resumed sessions=%d jobs=%d", persistenceMode, sessionsResumed, jobsResumed)
	log.Printf("open the URL in a browser; API health: http://%s/api/health", *addr)
	log.Printf("Emulator UI: http://%s/play/", *addr)
	log.Printf("Model Builder UI: http://%s/builder/", *addr)
	log.Printf("Math Lab (static): http://%s/lab/", *addr)
	log.Printf("preview snapshot ready: %s (rev %d)", preview.SnapshotID, preview.DraftRevision)
	if *gateToken != "" {
		log.Printf("lab gate token: enabled (header X-Lab-Token or Authorization: Bearer)")
	}
	if err := http.ListenAndServe(*addr, handler); err != nil {
		log.Fatal(err)
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
