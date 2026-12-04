// Package service (fitur message) = logika kirim pesan: validasi, cek nomor/grup, unduh file dari URL, catat hasilnya.
// WhatsApp sendiri diakses lewat interface Gateway (dipenuhi internal/whatsapp), jadi logika ini bisa diuji tanpa WhatsApp.
package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"path"
	"strings"
	"time"

	"simha/wa-service/internal/message/domain"
)

// Receipt = bukti kirim dari WhatsApp.
type Receipt struct {
	ID        string
	Timestamp time.Time
}

// Gateway = yang dibutuhkan fitur ini dari WhatsApp.
type Gateway interface {
	Ready() bool
	// Lookup: nomor (62812…) terdaftar? Hasilnya id tujuan untuk mengirim.
	Lookup(ctx context.Context, phone string) (id string, registered bool, err error)
	// FindGroup: id grup menurut nama persis (domain.ErrGroupNotFound bila tidak ada).
	FindGroup(ctx context.Context, name string) (string, error)
	SendText(ctx context.Context, to, text string) (Receipt, error)
	SendMedia(ctx context.Context, to string, f domain.File, caption string, asDocument bool) (Receipt, error)
}

// Fetcher mengunduh file dari URL.
type Fetcher interface {
	Fetch(ctx context.Context, url string) (domain.File, error)
}

// Entry = satu catatan pesan keluar (isi pesan tidak disimpan).
type Entry struct {
	Kind      string // text | media | group
	Target    string
	MessageID string
	Err       error
}

// Logger menyimpan catatan pesan keluar.
type Logger interface {
	Save(ctx context.Context, e Entry) error
}

type Service struct {
	gw      Gateway
	fetcher Fetcher
	log     Logger
}

func New(gw Gateway, fetcher Fetcher, log Logger) *Service {
	return &Service{gw: gw, fetcher: fetcher, log: log}
}

// Ready: WhatsApp siap mengirim.
func (s *Service) Ready() bool { return s.gw.Ready() }

// SendText mengirim teks ke satu nomor.
func (s *Service) SendText(ctx context.Context, number, text string) (Receipt, error) {
	if strings.TrimSpace(text) == "" {
		return Receipt{}, fmt.Errorf("%w: message tidak boleh kosong", domain.ErrInvalidInput)
	}
	to, target, err := s.resolveNumber(ctx, number)
	if err != nil {
		return Receipt{}, err
	}
	r, err := s.gw.SendText(ctx, to, text)
	s.record("text", target, r, err)
	return r, err
}

// MediaInput = file dari upload (File terisi) atau dari URL.
type MediaInput struct {
	Number  string
	Caption string
	File    *domain.File
	URL     string
}

// SendMedia mengirim file ke satu nomor, selalu sebagai dokumen (perilaku server lama).
func (s *Service) SendMedia(ctx context.Context, in MediaInput) (Receipt, error) {
	if in.File == nil && strings.TrimSpace(in.URL) == "" {
		return Receipt{}, fmt.Errorf("%w: file tidak boleh kosong", domain.ErrInvalidInput)
	}
	to, target, err := s.resolveNumber(ctx, in.Number)
	if err != nil {
		return Receipt{}, err
	}
	file, err := s.fileOf(ctx, in.File, in.URL)
	if err != nil {
		return Receipt{}, err
	}
	r, err := s.gw.SendMedia(ctx, to, file, in.Caption, true)
	s.record("media", target, r, err)
	return r, err
}

// GroupInput = tujuan grup (ID atau Name) + teks atau file dari URL.
type GroupInput struct {
	ID      string
	Name    string
	Message string
	FileURL string
	Caption string
}

// SendGroup mengirim ke grup. File dari URL dikirim sebagai media biasa menurut tipenya.
func (s *Service) SendGroup(ctx context.Context, in GroupInput) (Receipt, error) {
	if in.FileURL == "" && strings.TrimSpace(in.Message) == "" {
		return Receipt{}, fmt.Errorf("%w: message atau file wajib diisi", domain.ErrInvalidInput)
	}
	id := strings.TrimSpace(in.ID)
	switch {
	case id != "" && !strings.Contains(id, "@"):
		id += "@g.us"
	case id == "":
		name := strings.TrimSpace(in.Name)
		if name == "" {
			return Receipt{}, fmt.Errorf("%w: id atau name grup wajib diisi", domain.ErrInvalidInput)
		}
		var err error
		if id, err = s.gw.FindGroup(ctx, name); err != nil {
			return Receipt{}, err
		}
	}
	var (
		r   Receipt
		err error
	)
	if in.FileURL != "" {
		var file domain.File
		if file, err = s.fetcher.Fetch(ctx, in.FileURL); err != nil {
			return Receipt{}, err
		}
		r, err = s.gw.SendMedia(ctx, id, file, in.Caption, false)
	} else {
		r, err = s.gw.SendText(ctx, id, in.Message)
	}
	s.record("group", id, r, err)
	return r, err
}

// resolveNumber merapikan nomor lalu memastikan terdaftar di WhatsApp. Mengembalikan id tujuan dan nomor (untuk catatan).
func (s *Service) resolveNumber(ctx context.Context, number string) (to, phone string, err error) {
	phone, err = domain.NormalizePhone(number)
	if err != nil {
		return "", "", err
	}
	to, ok, err := s.gw.Lookup(ctx, phone)
	if err != nil {
		return "", "", err
	}
	if !ok {
		return "", "", domain.ErrNotRegistered
	}
	return to, phone, nil
}

func (s *Service) fileOf(ctx context.Context, upload *domain.File, url string) (domain.File, error) {
	if upload != nil {
		f := *upload
		if f.Name == "" {
			f.Name = "file"
		}
		if f.MimeType == "" {
			f.MimeType = "application/octet-stream"
		}
		return f, nil
	}
	return s.fetcher.Fetch(ctx, strings.TrimSpace(url))
}

// record mencatat hasil kirim. Gagal mencatat tidak boleh menggagalkan pengiriman.
func (s *Service) record(kind, target string, r Receipt, sendErr error) {
	if errors.Is(sendErr, domain.ErrNotReady) {
		return
	}
	if err := s.log.Save(context.Background(), Entry{Kind: kind, Target: target, MessageID: r.ID, Err: sendErr}); err != nil {
		slog.Warn("gagal mencatat pesan keluar", "err", err)
	}
}

// fileNameFromURL mengambil nama berkas dari path URL ("…/laporan.pdf?x=1" → "laporan.pdf").
func fileNameFromURL(rawPath string) string {
	if name := path.Base(rawPath); name != "." && name != "/" && name != "" {
		return name
	}
	return "file"
}
