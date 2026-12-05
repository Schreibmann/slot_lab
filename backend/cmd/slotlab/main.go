package main

import (
	"flag"
	"log"
	"net/http"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func main() {
	addr := flag.String("addr", "127.0.0.1:8080", "HTTP listen address")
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
	handler := httpapi.NewServer(emu, auth)

	log.Printf("SLOT LAB listening on http://%s", *addr)
	log.Printf("open the URL in a browser; API health: http://%s/api/health", *addr)
	log.Printf("preview snapshot ready: %s (rev %d)", preview.SnapshotID, preview.DraftRevision)
	if err := http.ListenAndServe(*addr, handler); err != nil {
		log.Fatal(err)
	}
}
