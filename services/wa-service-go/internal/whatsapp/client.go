// Package whatsapp membungkus pustaka whatsmeow (protokol WhatsApp Web tanpa browser): sambungan, login lewat QR,
// dan pengiriman pesan. Sesi login disimpan di database (schema wa) sehingga tidak perlu scan ulang setelah restart.
//
// Fitur lain tidak memakai whatsmeow langsung: fitur message hanya bergantung pada interface Gateway yang ditulis
// di sisinya, dan fitur session pada interface Session-nya; keduanya dipenuhi oleh *Client ini.
package whatsapp

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/skip2/go-qrcode"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/store"
	"go.mau.fi/whatsmeow/store/sqlstore"
	"go.mau.fi/whatsmeow/types/events"
	waLog "go.mau.fi/whatsmeow/util/log"
)

const (
	qrPNGSize     = 512
	retryInterval = 5 * time.Second
)

// Client = satu nomor WhatsApp. Aman dipakai banyak goroutine.
type Client struct {
	container *sqlstore.Container
	log       waLog.Logger

	ctx    context.Context
	cancel context.CancelFunc

	mu      sync.RWMutex
	wm      *whatsmeow.Client
	qr      []byte // gambar PNG QR terbaru; nil = tidak sedang menunggu scan
	ready   bool
	pairing bool // proses login QR sedang berjalan
}

func New(container *sqlstore.Container, log waLog.Logger) *Client {
	return &Client{container: container, log: log}
}

// Start menyambung ke WhatsApp. Belum pernah login → menampilkan QR (lihat QRPNG) sampai discan.
// Selanjutnya (sesi tersimpan) menyambung otomatis dan tersambung ulang sendiri bila koneksi putus.
func (c *Client) Start(ctx context.Context) error {
	c.ctx, c.cancel = context.WithCancel(ctx)
	device, err := c.container.GetFirstDevice(c.ctx)
	if err != nil {
		return fmt.Errorf("baca sesi WhatsApp: %w", err)
	}
	wm := c.attach(device)
	if device.ID == nil {
		slog.Info("belum ada sesi WhatsApp, menunggu scan QR (buka /qr.png)")
		c.beginPairing()
		return nil
	}
	if err := wm.Connect(); err != nil {
		return fmt.Errorf("sambung ke WhatsApp: %w", err)
	}
	return nil
}

// Stop memutus sambungan (sesi tetap tersimpan).
func (c *Client) Stop() {
	if c.cancel != nil {
		c.cancel()
	}
	if wm := c.client(); wm != nil {
		wm.Disconnect()
	}
}

func (c *Client) client() *whatsmeow.Client {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.wm
}

// attach membuat klien whatsmeow untuk device dan memasang pendengar kejadian.
func (c *Client) attach(device *store.Device) *whatsmeow.Client {
	wm := whatsmeow.NewClient(device, c.log)
	wm.AddEventHandler(c.onEvent)
	c.mu.Lock()
	c.wm = wm
	c.mu.Unlock()
	return wm
}

func (c *Client) onEvent(evt any) {
	switch e := evt.(type) {
	case *events.Connected:
		c.setReady(true)
		slog.Info("WhatsApp tersambung")
	case *events.Disconnected:
		c.setReady(false)
		slog.Warn("WhatsApp terputus, mencoba tersambung ulang")
	case *events.StreamReplaced:
		c.setReady(false)
		slog.Warn("sesi digantikan oleh perangkat lain yang memakai nomor yang sama")
	case *events.LoggedOut:
		c.setReady(false)
		slog.Warn("nomor dikeluarkan dari WhatsApp (logout dari HP), perlu scan QR ulang", "reason", e.Reason)
		go c.startFreshPairing()
	case *events.PairSuccess:
		c.clearQR()
		slog.Info("login WhatsApp berhasil", "jid", e.ID.String())
	}
}

func (c *Client) setReady(v bool) {
	c.mu.Lock()
	c.ready = v
	c.mu.Unlock()
}

func (c *Client) setQR(png []byte) {
	c.mu.Lock()
	c.qr = png
	c.mu.Unlock()
}

func (c *Client) clearQR() { c.setQR(nil) }

// startFreshPairing menyiapkan perangkat baru (sesi lama sudah tidak berlaku) lalu menampilkan QR.
func (c *Client) startFreshPairing() {
	if c.ctx.Err() != nil {
		return
	}
	c.attach(c.container.NewDevice())
	c.beginPairing()
}

// beginPairing menjalankan login QR di latar belakang. Bila sudah berjalan, tidak membuat yang kedua.
func (c *Client) beginPairing() {
	c.mu.Lock()
	if c.pairing {
		c.mu.Unlock()
		return
	}
	c.pairing = true
	c.mu.Unlock()
	go func() {
		defer func() {
			c.mu.Lock()
			c.pairing = false
			c.mu.Unlock()
		}()
		c.pairLoop()
	}()
}

// pairLoop menghasilkan QR baru terus-menerus sampai discan: satu rangkaian kode WhatsApp berlaku ±2 menit,
// setelah itu sambungan ditutup dan harus dimulai lagi untuk mendapat QR baru.
func (c *Client) pairLoop() {
	for c.ctx.Err() == nil {
		wm := c.client()
		ch, err := wm.GetQRChannel(c.ctx)
		if err != nil {
			slog.Error("gagal menyiapkan QR", "err", err)
			return
		}
		if err := wm.Connect(); err != nil {
			slog.Error("gagal menyambung untuk QR, dicoba lagi", "err", err)
			if !sleep(c.ctx, retryInterval) {
				return
			}
			continue
		}
		for item := range ch {
			switch item.Event {
			case whatsmeow.QRChannelEventCode:
				png, err := qrcode.Encode(item.Code, qrcode.Medium, qrPNGSize)
				if err != nil {
					slog.Error("gagal membuat gambar QR", "err", err)
					continue
				}
				c.setQR(png)
				slog.Info("QR WhatsApp baru siap di /qr.png")
			case whatsmeow.QRChannelSuccess.Event:
				c.clearQR()
				return
			case whatsmeow.QRChannelTimeout.Event:
				slog.Info("QR kedaluwarsa tanpa discan, membuat yang baru")
			default:
				slog.Warn("login QR gagal", "event", item.Event, "err", item.Error)
			}
		}
		c.clearQR()
	}
}

func sleep(ctx context.Context, d time.Duration) bool {
	select {
	case <-ctx.Done():
		return false
	case <-time.After(d):
		return true
	}
}

// Ready: tersambung dan sudah login, siap mengirim pesan.
func (c *Client) Ready() bool {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.ready && c.wm != nil && c.wm.IsConnected() && c.wm.IsLoggedIn()
}

// QRPNG = gambar QR yang sedang menunggu scan (false bila tidak ada, mis. sudah login).
func (c *Client) QRPNG() ([]byte, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.qr, c.qr != nil
}

// StatusMessage = keterangan status untuk endpoint /.
func (c *Client) StatusMessage() string {
	if c.Ready() {
		return "WhatsApp client is ready"
	}
	if _, ok := c.QRPNG(); ok {
		return "Waiting for QR scan"
	}
	return "Initializing WhatsApp client"
}

// Logout mengeluarkan nomor dari WhatsApp (perangkat tertaut dihapus) lalu menyiapkan QR baru.
func (c *Client) Logout(ctx context.Context) error {
	wm := c.client()
	if wm == nil || !wm.IsLoggedIn() {
		return errors.New("belum login")
	}
	if err := wm.Logout(ctx); err != nil {
		return err
	}
	c.setReady(false)
	go c.startFreshPairing()
	return nil
}
