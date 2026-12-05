package httpapi_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	httpapi "slotlab/internal/adapt/http"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/mathcore"
)

func TestHealthObservabilityAndSecurityHeaders(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	emu := emulator.NewServiceWithPreviews(mathcore.MustRat(1000, 1), cat, nil)
	handler := httpapi.NewServer(emu, nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Fatalf("X-Content-Type-Options=%q", got)
	}
	if got := rec.Header().Get("X-Frame-Options"); got != "DENY" {
		t.Fatalf("X-Frame-Options=%q", got)
	}
	var body map[string]string
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["status"] != "ok" {
		t.Fatalf("body=%v", body)
	}
	if body["app_build"] != httpapi.AppBuild {
		t.Fatalf("app_build=%q", body["app_build"])
	}
	if body["engine_build"] != mathcore.EngineBuild {
		t.Fatalf("engine_build=%q", body["engine_build"])
	}
	if body["requests"] == "" || body["uptime_sec"] == "" {
		t.Fatalf("missing counters: %v", body)
	}
	if body["gate_token"] != "off" {
		t.Fatalf("gate_token=%q", body["gate_token"])
	}
}

func TestGateTokenProtectsAPIV1(t *testing.T) {
	cat, err := catalog.DefaultCatalog()
	if err != nil {
		t.Fatal(err)
	}
	emu := emulator.NewServiceWithPreviews(mathcore.MustRat(1000, 1), cat, nil)
	handler := httpapi.NewServerWithConfig(emu, nil, nil, httpapi.ServerConfig{GateToken: "secret"})

	req := httptest.NewRequest(http.MethodGet, "/api/v1/catalog", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("without token status=%d", rec.Code)
	}

	req = httptest.NewRequest(http.MethodGet, "/api/v1/catalog", nil)
	req.Header.Set("X-Lab-Token", "secret")
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("with token status=%d body=%s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec = httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("health status=%d", rec.Code)
	}
}
