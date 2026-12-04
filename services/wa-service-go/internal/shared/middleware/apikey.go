// Package middleware berisi penjaga akses HTTP.
package middleware

import (
	"crypto/sha256"
	"crypto/subtle"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// APIKey menolak (401) permintaan tanpa kunci yang benar. Kunci dibaca dari header `X-API-Key` atau
// `Authorization: Bearer <kunci>`. allowQuery=true juga menerima `?key=` — hanya untuk /qr.png,
// karena gambar QR dibuka langsung dari browser yang tidak bisa mengirim header.
// Perbandingan memakai hash + ConstantTimeCompare agar waktu respons tidak membocorkan isi kunci.
func APIKey(key string, allowQuery bool) gin.HandlerFunc {
	want := sha256.Sum256([]byte(key))
	return func(c *gin.Context) {
		got := c.GetHeader("X-API-Key")
		if got == "" {
			if auth := c.GetHeader("Authorization"); strings.HasPrefix(auth, "Bearer ") {
				got = strings.TrimPrefix(auth, "Bearer ")
			}
		}
		if got == "" && allowQuery {
			got = c.Query("key")
		}
		have := sha256.Sum256([]byte(got))
		if got == "" || subtle.ConstantTimeCompare(have[:], want[:]) != 1 {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"status": false, "message": "API key tidak valid"})
			return
		}
		c.Next()
	}
}
