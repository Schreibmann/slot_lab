package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/mathcore"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP listen address")
	dataDir := flag.String("data-dir", envOr("SLOT_LAB_DATA_DIR", "data"), "durable data directory for simulation jobs")
	gateToken := flag.String("gate-token", envOr("SLOT_LAB_GATE_TOKEN", ""), "optional private-lab gate token for /api/v1/*")
	flag.Parse()

	entries, err := catalog.DefaultCatalog()
	if err != nil {
		log.Fatalf("catalog: %v", err)
	}

	store := memory.NewAuthoringStore()
	auth := appauth.NewService(store)
	preview, err := catalog.SeedDefaultPreview(auth)
	if err != nil {
		log.Fatalf("preview seed: %v", err)
	}

	emu := emulator.NewServiceWithPreviews(mathcore.MustRat(10000, 1), entries, []emulator.PreviewEntry{preview})

	jobStore, err := simulation.NewFileJobStore(filepath.Join(*dataDir, "simulation-jobs"))
	if err != nil {
		log.Fatalf("job store: %v", err)
	}
	jobs := simulation.NewJobServiceWithStore(func(versionID string) (mathcore.ModelDefinition, error) {
		for _, e := range entries {
			if string(e.VersionID) == versionID {
				return e.Definition, nil
			}
		}
		return mathcore.ModelDefinition{}, fmt.Errorf("%w: catalog version not found", simulation.ErrJobNotFound)
	}, 2, jobStore)
	resumed, err := jobs.ResumeIncomplete()
	if err != nil {
		log.Fatalf("resume jobs: %v", err)
	}

	handler := httpapi.NewServerWithConfig(emu, auth, jobs, httpapi.ServerConfig{
		GateToken: *gateToken,
	})

	log.Printf("SLOT LAB listening on http://%s", *addr)
	log.Printf("open the URL in a browser; API health: http://%s/api/health", *addr)
	log.Printf("preview snapshot ready: %s (rev %d)", preview.SnapshotID, preview.DraftRevision)
	log.Printf("durable job store: %s (resumed %d incomplete)", filepath.Join(*dataDir, "simulation-jobs"), resumed)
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
