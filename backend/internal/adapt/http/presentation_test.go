package httpapi_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func TestSessionPresentationEndpoint(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	emu := emulator.NewService(mathcore.MustRat(1000, 1), cat)
	handler := httpapi.NewServer(emu, nil, nil)

	body, _ := json.Marshal(map[string]string{"version_id": string(cat[0].VersionID)})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/sessions", bytes.NewReader(body))
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create status=%d body=%s", rec.Code, rec.Body.String())
	}
	var created struct {
		Session map[string]string `json:"session"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/sessions/"+created.Session["id"]+"/presentation", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("presentation status=%d body=%s", rec.Code, rec.Body.String())
	}
	var p struct {
		Strips  [3][]string `json:"strips"`
		Symbols []struct {
			ID string `json:"id"`
		} `json:"symbols"`
		Geometry struct {
			VisibleRows int `json:"visible_rows"`
		} `json:"geometry"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &p); err != nil {
		t.Fatal(err)
	}
	if len(p.Strips[0]) != 100 || len(p.Symbols) == 0 || p.Geometry.VisibleRows == 0 {
		t.Fatalf("unexpected presentation: %s", rec.Body.String())
	}
}
