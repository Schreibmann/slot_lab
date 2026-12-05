package httpapi_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/adapt/memory"
	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func TestAuthoringHTTPLifecycle(t *testing.T) {
	store := memory.NewAuthoringStore()
	auth := appauth.NewService(store)
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	emu := emulator.NewServiceWithPreviews(mathcore.MustRat(1000, 1), cat, nil)
	handler := httpapi.NewServer(emu, auth, nil)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/templates", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("templates status=%d body=%s", rec.Code, rec.Body.String())
	}
	var templates struct {
		Items []struct {
			ID string `json:"id"`
		} `json:"items"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &templates); err != nil {
		t.Fatal(err)
	}
	if len(templates.Items) < 4 {
		t.Fatalf("templates=%+v", templates.Items)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/models/from-template", bytes.NewBufferString(
		`{"name":"From Template","template_id":"tmpl-3x5-paylines"}`,
	))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("from-template status=%d body=%s", rec.Code, rec.Body.String())
	}

	// create model
	createBody := bytes.NewBufferString(`{"name":"Lab Model"}`)
	req = httptest.NewRequest(http.MethodPost, "/api/v1/models", createBody)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create model status=%d body=%s", rec.Code, rec.Body.String())
	}
	var created struct {
		Model struct {
			ID string `json:"id"`
		} `json:"model"`
		Draft struct {
			ID       string `json:"id"`
			Revision int64  `json:"revision"`
		} `json:"draft"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}

	ref, err := catalog.Reference3x5Paylines()
	if err != nil {
		t.Fatal(err)
	}
	raw, err := appauth.EncodeModelDefinition(ref.Definition)
	if err != nil {
		t.Fatal(err)
	}
	savePayload := []byte(`{"expected_revision":` + jsonNumber(created.Draft.Revision) + `,"name":"draft v2","definition":` + string(raw) + `}`)

	req = httptest.NewRequest(http.MethodPut, "/api/v1/drafts/"+created.Draft.ID, bytes.NewReader(savePayload))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("save draft status=%d body=%s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/drafts/"+created.Draft.ID+"/snapshots", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("snapshot status=%d body=%s", rec.Code, rec.Body.String())
	}
	var snap struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &snap); err != nil {
		t.Fatal(err)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/snapshots/"+snap.ID+"/validate", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("validate status=%d body=%s", rec.Code, rec.Body.String())
	}
	var report struct {
		ID     string `json:"id"`
		Status string `json:"status"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &report); err != nil {
		t.Fatal(err)
	}
	if report.Status != "PASSED" {
		t.Fatalf("validation=%+v", report)
	}

	previews := emu.ListPreviews()
	found := false
	for _, p := range previews {
		if string(p.SnapshotID) == snap.ID {
			found = true
		}
	}
	if !found {
		t.Fatal("validated snapshot was not registered for preview")
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/snapshots/"+snap.ID+"/versions", bytes.NewBufferString(`{"validation_id":"`+report.ID+`","label":"v1"}`))
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("version status=%d body=%s", rec.Code, rec.Body.String())
	}
	var ver struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &ver); err != nil {
		t.Fatal(err)
	}

	req = httptest.NewRequest(http.MethodPost, "/api/v1/versions/"+ver.ID+"/publish", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("publish status=%d body=%s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/models", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("list models status=%d", rec.Code)
	}
}

func jsonNumber(n int64) string {
	b, _ := json.Marshal(n)
	return string(b)
}
