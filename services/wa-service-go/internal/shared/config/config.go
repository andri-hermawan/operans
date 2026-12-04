// Package config membaca pengaturan layanan dari variabel lingkungan (.env) menjadi satu struct Config.
// Semua nama variabel (HTTP_ADDR, DATABASE_URL, ...) hanya didefinisikan di sini.
package config

import (
	"errors"
	"os"
	"strconv"
	"strings"
)

const minAPIKeyLen = 16

type Config struct {
	HTTPAddr      string // alamat HTTP, bawaan :8000 (sama dengan server WhatsApp lama)
	DatabaseURL   string // database SIMHA, schema wa (search_path=wa)
	APIKey        string // kunci akses semua endpoint kecuali / dan /health
	MediaMaxBytes int64  // ukuran file maksimum (upload maupun unduhan dari URL)
	LogLevel      string // level log whatsmeow: DEBUG | INFO | WARN | ERROR
}

func getenv(key, def string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return def
}

func getint(key string, def int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(strings.TrimSpace(v)); err == nil && n > 0 {
			return n
		}
	}
	return def
}

// Load membaca .env (bila ada) lalu variabel sistem. Gagal bila DATABASE_URL kosong atau WA_API_KEY terlalu lemah:
// layanan ini mengirim pesan atas nama nomor WhatsApp sungguhan, jadi tidak boleh berjalan tanpa kunci.
func Load() (Config, error) {
	loadDotEnv(".env")
	cfg := Config{
		HTTPAddr:      getenv("HTTP_ADDR", ":8000"),
		DatabaseURL:   os.Getenv("DATABASE_URL"),
		APIKey:        strings.TrimSpace(os.Getenv("WA_API_KEY")),
		MediaMaxBytes: int64(getint("MEDIA_MAX_MB", 25)) << 20,
		LogLevel:      strings.ToUpper(getenv("LOG_LEVEL", "WARN")),
	}
	if cfg.DatabaseURL == "" {
		return cfg, errors.New("DATABASE_URL wajib diisi")
	}
	if len(cfg.APIKey) < minAPIKeyLen {
		return cfg, errors.New("WA_API_KEY wajib diisi, minimal 16 karakter (buat dengan: openssl rand -hex 24)")
	}
	return cfg, nil
}
