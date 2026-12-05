package httpapi

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/go-chi/chi/v5"
)

func resolveBuilderDist() string {
	candidates := []string{
		filepath.Join("frontend", "dist"),
		filepath.Join("..", "frontend", "dist"),
		os.Getenv("SLOT_LAB_BUILDER_DIST"),
	}
	for _, c := range candidates {
		if c == "" {
			continue
		}
		index := filepath.Join(c, "index.html")
		if st, err := os.Stat(index); err == nil && !st.IsDir() {
			abs, err := filepath.Abs(c)
			if err == nil {
				return abs
			}
			return c
		}
	}
	return ""
}

func mountBuilder(r chi.Router) {
	root := resolveBuilderDist()
	if root == "" {
		r.Get("/builder", builderUnavailable)
		r.Get("/builder/*", builderUnavailable)
		return
	}
	fileServer := http.FileServer(http.Dir(root))
	r.Get("/builder", func(w http.ResponseWriter, req *http.Request) {
		http.Redirect(w, req, "/builder/", http.StatusFound)
	})
	r.Handle("/builder/*", http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		rel := strings.TrimPrefix(req.URL.Path, "/builder/")
		if rel == "" || strings.HasSuffix(req.URL.Path, "/") {
			http.ServeFile(w, req, filepath.Join(root, "index.html"))
			return
		}
		full := filepath.Join(root, filepath.FromSlash(rel))
		if st, err := os.Stat(full); err == nil && !st.IsDir() {
			http.StripPrefix("/builder/", fileServer).ServeHTTP(w, req)
			return
		}
		http.ServeFile(w, req, filepath.Join(root, "index.html"))
	}))
}

func builderUnavailable(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusServiceUnavailable)
	_, _ = w.Write([]byte(`<!doctype html><html><body style="font-family:sans-serif;background:#12141a;color:#e8ecf4;padding:2rem">
<p>SLOT LAB</p>
<h1>Model Builder</h1>
<p>Соберите UI: <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>, затем перезапустите сервер.</p>
<p><a href="/" style="color:#3d9cf0">← Эмулятор</a></p>
</body></html>`))
}
