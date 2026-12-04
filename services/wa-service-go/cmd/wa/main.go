// Program wa = WhatsApp service SIMHA (HTTP :8000), pengganti server WhatsApp lama (Node.js + whatsapp-web.js).
//
// Di file ini semua fitur dirakit (ADR 0011): whatsapp (sambungan + sesi di database) → message (kirim pesan) dan
// session (status & QR), lalu route didaftarkan. Endpoint:
//
//	GET  /                    status layanan (tanpa API key)
//	GET  /health              pemeriksa hidup (tanpa API key)
//	GET  /qr.png              gambar QR untuk login (API key; boleh ?key=)
//	POST /logout              keluarkan nomor dari WhatsApp (API key)
//	POST /send-message        kirim teks ke satu nomor (API key)
//	POST /send-media          kirim file ke satu nomor (API key)
//	POST /send-group-message  kirim teks/file ke grup (API key)
package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/jackc/pgx/v5/stdlib" // driver database/sql "pgx"
	"go.mau.fi/whatsmeow/store/sqlstore"
	waLog "go.mau.fi/whatsmeow/util/log"

	messagehttp "simha/wa-service/internal/message/delivery/http"
	messagerepo "simha/wa-service/internal/message/repository"
	messagesvc "simha/wa-service/internal/message/service"
	sessionhttp "simha/wa-service/internal/session/delivery/http"
	"simha/wa-service/internal/shared/config"
	"simha/wa-service/internal/shared/middleware"
	"simha/wa-service/internal/whatsapp"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil))) // log terstruktur JSON
	if err := run(); err != nil {
		slog.Error("server berhenti karena error", "err", err)
		os.Exit(1)
	}
}

// run berisi seluruh program, dipisah dari main agar semua `defer` tetap berjalan.
func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("konfigurasi: %w", err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// --- database: satu koneksi bersama untuk sesi WhatsApp (whatsmeow) dan catatan pesan
	db, err := sql.Open("pgx", cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("buka database: %w", err)
	}
	defer db.Close()
	db.SetMaxOpenConns(8)
	if err := db.PingContext(ctx); err != nil {
		return fmt.Errorf("hubungi database: %w", err)
	}
	logger := waLog.Stdout("whatsmeow", cfg.LogLevel, false)
	container := sqlstore.NewWithDB(db, "postgres", logger)
	if err := container.Upgrade(ctx); err != nil { // membuat/memperbarui tabel sesi whatsmeow_* di schema wa
		return fmt.Errorf("siapkan tabel sesi WhatsApp: %w", err)
	}

	// --- whatsapp: sambungan ke WhatsApp
	wa := whatsapp.New(container, logger)
	if err := wa.Start(ctx); err != nil {
		return fmt.Errorf("mulai WhatsApp: %w", err)
	}
	defer wa.Stop()

	// --- message & session
	messages := messagesvc.New(wa, messagesvc.NewHTTPFetcher(cfg.MediaMaxBytes), messagerepo.New(db))
	messageHandler := messagehttp.New(messages, cfg.MediaMaxBytes)
	sessionHandler := sessionhttp.New(wa)

	router := gin.New()
	router.Use(gin.Recovery())
	sessionHandler.RegisterPublic(router)
	sessionHandler.RegisterProtected(router.Group("", middleware.APIKey(cfg.APIKey, true)), router.Group("", middleware.APIKey(cfg.APIKey, false)))
	messageHandler.Register(router.Group("", middleware.APIKey(cfg.APIKey, false)))

	srv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute, // upload file
		WriteTimeout:      2 * time.Minute, // unggah media ke WhatsApp bisa lama
	}
	errc := make(chan error, 1)
	go func() {
		slog.Info("WA service berjalan", "addr", cfg.HTTPAddr)
		errc <- srv.ListenAndServe()
	}()

	select {
	case err := <-errc:
		if !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("server HTTP: %w", err)
		}
	case <-ctx.Done():
		slog.Info("berhenti...")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
	return nil
}
