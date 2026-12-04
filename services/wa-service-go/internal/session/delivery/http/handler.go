// Package http (fitur session) = status layanan dan login WhatsApp: GET /, GET /health, GET /qr.png, GET /qr, POST /logout.
package http

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// Session = yang dibutuhkan fitur ini dari WhatsApp (dipenuhi internal/whatsapp.Client).
type Session interface {
	Ready() bool
	StatusMessage() string
	QRPNG() ([]byte, bool)
	Logout(ctx context.Context) error
}

const serviceName = "SIMHA WA Service"

type Handler struct{ s Session }

func New(s Session) *Handler { return &Handler{s: s} }

// RegisterPublic: status ringkas, tanpa API key (aman: tidak memuat data apa pun selain siap/tidaknya).
func (h *Handler) RegisterPublic(r gin.IRoutes) {
	r.GET("/", h.status)
	r.GET("/health", h.health)
}

// RegisterProtected: butuh API key (QR = kunci masuk ke nomor WhatsApp).
func (h *Handler) RegisterProtected(qr, other gin.IRoutes) {
	qr.GET("/qr.png", h.qr)
	qr.GET("/qr", h.qrPage)
	other.POST("/logout", h.logout)
}

func (h *Handler) status(c *gin.Context) {
	ready := h.s.Ready()
	c.JSON(http.StatusOK, gin.H{
		"service": serviceName,
		"status":  "OK",
		"ready":   ready,
		"message": h.s.StatusMessage(),
		"time":    time.Now().Format(time.RFC3339),
	})
}

// health untuk pemeriksa otomatis (load balancer, monitoring): 200 bila proses hidup, tanpa melihat WhatsApp.
func (h *Handler) health(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "ok"})
}

func (h *Handler) qr(c *gin.Context) {
	png, ok := h.s.QRPNG()
	if !ok {
		c.String(http.StatusNotFound, "QR belum siap atau Anda sudah login.")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "image/png", png)
}

// qrPage = halaman login: QR disegarkan otomatis (kode WhatsApp berganti tiap 20 detik, gambar statis cepat kedaluwarsa).
// Kunci dibaca dari ?key= pada alamat halaman ini dan diteruskan ke gambar.
func (h *Handler) qrPage(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "text/html; charset=utf-8", []byte(qrPageHTML))
}

const qrPageHTML = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Login WhatsApp</title>
<style>
body{font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;gap:12px;margin:32px;color:#1f2937}
img{width:320px;height:320px;border:1px solid #e5e7eb;border-radius:12px;background:#f8fafc}
#msg{font-size:15px;font-weight:600}.ok{color:#16a34a}.wait{color:#b45309}
small{color:#6b7280;max-width:340px;text-align:center}
</style></head><body>
<h2>Login WhatsApp</h2>
<img id="qr" alt="QR">
<div id="msg" class="wait">Memuat...</div>
<small>Buka WhatsApp di HP &rarr; Pengaturan &rarr; Perangkat Tertaut &rarr; Tautkan Perangkat, lalu scan. QR diperbarui otomatis; scan yang tampil sekarang.</small>
<script>
const key = new URLSearchParams(location.search).get('key') || '';
const img = document.getElementById('qr'), msg = document.getElementById('msg');
async function tick() {
  try {
    const st = await (await fetch('/')).json();
    if (st.ready) { img.style.display = 'none'; msg.className = 'ok'; msg.textContent = 'Tersambung: WhatsApp sudah login.'; return; }
    img.style.display = '';
    const r = await fetch('/qr.png?key=' + encodeURIComponent(key) + '&t=' + Date.now(), { cache: 'no-store' });
    if (r.status === 401) { msg.className = 'wait'; msg.textContent = 'API key salah atau tidak ada (?key=...).'; return; }
    if (r.ok) { img.src = URL.createObjectURL(await r.blob()); msg.className = 'wait'; msg.textContent = 'Scan QR ini sekarang'; }
    else { msg.className = 'wait'; msg.textContent = st.message; }
  } catch (e) { msg.textContent = 'Menghubungi layanan...'; }
}
tick(); setInterval(tick, 3000);
</script></body></html>`

func (h *Handler) logout(c *gin.Context) {
	if err := h.s.Logout(c.Request.Context()); err != nil {
		c.JSON(http.StatusConflict, gin.H{"status": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Logout berhasil, scan QR baru di /qr.png"})
}
