package http

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"

	"simha/wa-service/internal/shared/middleware"
)

type fakeSession struct {
	ready bool
	qr    []byte
}

func (f fakeSession) Ready() bool                  { return f.ready }
func (f fakeSession) StatusMessage() string        { return "msg" }
func (f fakeSession) QRPNG() ([]byte, bool)        { return f.qr, f.qr != nil }
func (f fakeSession) Logout(context.Context) error { return nil }

func router(s Session) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := New(s)
	h.RegisterPublic(r)
	h.RegisterProtected(r.Group("", middleware.APIKey("kunci-kunci-kunci-1", true)), r.Group("", middleware.APIKey("kunci-kunci-kunci-1", false)))
	return r
}

func do(r *gin.Engine, method, target string, hdr map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, nil)
	for k, v := range hdr {
		req.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestStatusAndHealthArePublic(t *testing.T) {
	r := router(fakeSession{ready: true})
	if w := do(r, "GET", "/", nil); w.Code != 200 || !strings.Contains(w.Body.String(), `"ready":true`) {
		t.Fatalf("/ = %d %s", w.Code, w.Body)
	}
	if w := do(r, "GET", "/health", nil); w.Code != 200 {
		t.Fatalf("/health = %d", w.Code)
	}
}

func TestQRNeedsKeyAndExists(t *testing.T) {
	r := router(fakeSession{qr: []byte("PNG")})
	if w := do(r, "GET", "/qr.png", nil); w.Code != 401 {
		t.Fatalf("tanpa key harus 401, got %d", w.Code)
	}
	w := do(r, "GET", "/qr.png?key=kunci-kunci-kunci-1", nil)
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/png" {
		t.Fatalf("dengan key = %d %s", w.Code, w.Header().Get("Content-Type"))
	}
	r = router(fakeSession{})
	if w := do(r, "GET", "/qr.png", map[string]string{"X-API-Key": "kunci-kunci-kunci-1"}); w.Code != 404 {
		t.Fatalf("tanpa QR harus 404, got %d", w.Code)
	}
}

func TestQRPageNeedsKey(t *testing.T) {
	r := router(fakeSession{})
	if w := do(r, "GET", "/qr", nil); w.Code != 401 {
		t.Fatalf("/qr tanpa key harus 401, got %d", w.Code)
	}
	w := do(r, "GET", "/qr?key=kunci-kunci-kunci-1", nil)
	if w.Code != 200 || !strings.Contains(w.Body.String(), "Login WhatsApp") {
		t.Fatalf("/qr dengan key = %d", w.Code)
	}
}

func TestLogoutRejectsQueryKey(t *testing.T) {
	r := router(fakeSession{ready: true})
	if w := do(r, "POST", "/logout?key=kunci-kunci-kunci-1", nil); w.Code != 401 {
		t.Fatalf("logout tidak boleh menerima key lewat query, got %d", w.Code)
	}
	if w := do(r, "POST", "/logout", map[string]string{"X-API-Key": "kunci-kunci-kunci-1"}); w.Code != 200 {
		t.Fatalf("logout dengan header = %d", w.Code)
	}
}
