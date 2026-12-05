package httpapi

import (
	"net/http"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"slotlab/internal/mathcore"
)

const AppBuild = "slotlab-http-0.3.0"

type obsState struct {
	started time.Time
	reqs    atomic.Uint64
}

func newObs() *obsState {
	return &obsState{started: time.Now().UTC()}
}

type rateLimiter struct {
	mu      sync.Mutex
	window  time.Duration
	maxHits int
	hits    map[string][]time.Time
}

func newRateLimiter(window time.Duration, maxHits int) *rateLimiter {
	if maxHits < 1 {
		maxHits = 1
	}
	return &rateLimiter{
		window:  window,
		maxHits: maxHits,
		hits:    make(map[string][]time.Time),
	}
}

func (rl *rateLimiter) allow(key string, now time.Time) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	cut := now.Add(-rl.window)
	kept := rl.hits[key][:0]
	for _, t := range rl.hits[key] {
		if t.After(cut) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= rl.maxHits {
		rl.hits[key] = kept
		return false
	}
	rl.hits[key] = append(kept, now)
	return true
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

func (s *Server) withGateToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.gateToken == "" || !strings.HasPrefix(r.URL.Path, "/api/v1/") {
			next.ServeHTTP(w, r)
			return
		}
		token := r.Header.Get("X-Lab-Token")
		if token == "" {
			auth := r.Header.Get("Authorization")
			if strings.HasPrefix(strings.ToLower(auth), "bearer ") {
				token = strings.TrimSpace(auth[7:])
			}
		}
		if token != s.gateToken {
			writeErr(w, http.StatusUnauthorized, "lab gate token required")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) withExpensiveRateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.expensiveRL == nil || r.Method != http.MethodPost {
			next.ServeHTTP(w, r)
			return
		}
		path := r.URL.Path
		expensive := strings.HasSuffix(path, "/analyze") ||
			path == "/api/v1/simulation-jobs" ||
			path == "/api/v1/simulations"
		if !expensive {
			next.ServeHTTP(w, r)
			return
		}
		key := r.RemoteAddr + "|" + path
		if !s.expensiveRL.allow(key, time.Now()) {
			writeErr(w, http.StatusTooManyRequests, "rate limit exceeded for expensive operation")
			return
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
	gate := "off"
	if s.gateToken != "" {
		gate = "on"
	}
	writeJSON(w, http.StatusOK, map[string]string{
		"status":       "ok",
		"app_build":    AppBuild,
		"engine_build": mathcore.EngineBuild,
		"go_version":   runtime.Version(),
		"uptime_sec":   strconv.FormatFloat(uptimeSec, 'f', 1, 64),
		"requests":     strconv.FormatUint(reqs, 10),
		"gate_token":   gate,
	})
}
