package config

import "testing"

func TestLoadRequiresDatabaseAndStrongKey(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("WA_API_KEY", "")
	if _, err := Load(); err == nil {
		t.Fatal("tanpa DATABASE_URL harus gagal")
	}
	t.Setenv("DATABASE_URL", "postgres://x")
	t.Setenv("WA_API_KEY", "pendek")
	if _, err := Load(); err == nil {
		t.Fatal("API key pendek harus ditolak")
	}
	t.Setenv("WA_API_KEY", "0123456789abcdef")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.HTTPAddr != ":8000" || cfg.MediaMaxBytes != 25<<20 {
		t.Fatalf("nilai bawaan salah: %+v", cfg)
	}
}
