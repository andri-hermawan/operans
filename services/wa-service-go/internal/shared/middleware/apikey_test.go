package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func serve(allowQuery bool, req *http.Request) int {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/x", APIKey("rahasia-rahasia-123", allowQuery), func(c *gin.Context) { c.Status(http.StatusOK) })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w.Code
}

func TestAPIKey(t *testing.T) {
	cases := []struct {
		name       string
		allowQuery bool
		prep       func(*http.Request)
		want       int
	}{
		{"tanpa kunci", false, func(*http.Request) {}, 401},
		{"kunci salah", false, func(r *http.Request) { r.Header.Set("X-API-Key", "salah") }, 401},
		{"header X-API-Key", false, func(r *http.Request) { r.Header.Set("X-API-Key", "rahasia-rahasia-123") }, 200},
		{"Bearer", false, func(r *http.Request) { r.Header.Set("Authorization", "Bearer rahasia-rahasia-123") }, 200},
		{"query ditolak bila tidak diizinkan", false, func(r *http.Request) { r.URL.RawQuery = "key=rahasia-rahasia-123" }, 401},
		{"query diterima untuk qr", true, func(r *http.Request) { r.URL.RawQuery = "key=rahasia-rahasia-123" }, 200},
	}
	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		tc.prep(req)
		if got := serve(tc.allowQuery, req); got != tc.want {
			t.Errorf("%s: status %d, want %d", tc.name, got, tc.want)
		}
	}
}
