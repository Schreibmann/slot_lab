package httpapi

import (
	"net/http"
	"runtime"
	"strconv"
	"sync/atomic"
	"time"

	"slotlab/internal/mathcore"
)

const AppBuild = "slotlab-http-0.2.0"

type obsState struct {
	started time.Time
	reqs    atomic.Uint64
}

func newObs() *obsState {
	return &obsState{started: time.Now().UTC()}
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; base-uri 'self'; form-action 'self'")
		next.ServeHTTP(w, r)
	})
}

func (s *Server) withObs(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.obs != nil {
			s.obs.reqs.Add(1)
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	uptimeSec := 0.0
	var reqs uint64
	if s.obs != nil {
		uptimeSec = time.Since(s.obs.started).Seconds()
		reqs = s.obs.reqs.Load()
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"status":       "ok",
		"app_build":    AppBuild,
		"engine_build": mathcore.EngineBuild,
		"go_version":   runtime.Version(),
		"uptime_sec":   strconv.FormatFloat(uptimeSec, 'f', 1, 64),
		"requests":     strconv.FormatUint(reqs, 10),
	})
}
