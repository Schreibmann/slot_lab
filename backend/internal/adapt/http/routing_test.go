package httpapi_test

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func TestRootRedirectsToPlayAndLabServesStatic(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	handler := httpapi.NewServer(emulator.NewService(mathcore.MustRat(1000, 1), cat), nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/?snapshot=abc", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusFound || rec.Header().Get("Location") != "/play/?snapshot=abc" {
		t.Fatalf("root: status=%d location=%q", rec.Code, rec.Header().Get("Location"))
	}

	req = httptest.NewRequest(http.MethodGet, "/lab/", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "/lab/app.js") {
		t.Fatalf("lab: status=%d", rec.Code)
	}
}
