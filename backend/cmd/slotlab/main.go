package main

import (
	"flag"
	"log"
	"net/http"

	httpapi "slotlab/internal/adapt/http"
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
	emu := emulator.NewService(mathcore.MustRat(10000, 1), entries)
	handler := httpapi.NewServer(emu)

	log.Printf("SLOT LAB listening on http://%s", *addr)
	log.Printf("open the URL in a browser; API health: http://%s/api/health", *addr)
	if err := http.ListenAndServe(*addr, handler); err != nil {
		log.Fatal(err)
	}
}
