package httpapi

import (
	"net/http"
	"os"
	"path/filepath"

	"github.com/go-chi/chi/v5"
)

// spaRoutes are client-side routes served by the React app (frontend/dist).
var spaRoutes = []string{"/builder", "/play"}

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
		for _, route := range spaRoutes {
			r.Get(route, builderUnavailable)
			r.Get(route+"/*", builderUnavailable)
		}
		return
	}
	index := filepath.Join(root, "index.html")
	serveIndex := func(w http.ResponseWriter, req *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeFile(w, req, index)
	}
	for _, route := range spaRoutes {
		prefix := route
		r.Get(prefix, func(w http.ResponseWriter, req *http.Request) {
			http.Redirect(w, req, prefix+"/", http.StatusFound)
		})
		r.Get(prefix+"/*", serveIndex)
	}
	assets := http.StripPrefix("/assets/", http.FileServer(http.Dir(filepath.Join(root, "assets"))))
	r.Handle("/assets/*", assets)
	for _, name := range []string{"favicon.svg", "icons.svg"} {
		file := filepath.Join(root, name)
		r.Get("/"+name, func(w http.ResponseWriter, req *http.Request) {
			if st, err := os.Stat(file); err != nil || st.IsDir() {
				http.NotFound(w, req)
				return
			}
			http.ServeFile(w, req, file)
		})
	}
}

func builderUnavailable(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusServiceUnavailable)
	_, _ = w.Write([]byte(`<!doctype html><html><body style="font-family:sans-serif;background:#12141a;color:#e8ecf4;padding:2rem">
<p>SLOT LAB</p>
<h1>UI не собран</h1>
<p>Соберите UI: <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>, затем перезапустите сервер.</p>
<p><a href="/lab/" style="color:#3d9cf0">Math Lab (static)</a></p>
</body></html>`))
}
