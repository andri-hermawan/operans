package service

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"simha/wa-service/internal/message/domain"
)

const fetchTimeout = 30 * time.Second

// HTTPFetcher mengunduh file dari URL http/https dengan batas waktu dan batas ukuran.
// Catatan: URL berasal dari pemanggil yang sudah memegang API key; alamat jaringan internal tidak diblokir
// karena file laporan memang bisa berada di server internal.
type HTTPFetcher struct {
	MaxBytes int64
	Client   *http.Client
}

func NewHTTPFetcher(maxBytes int64) *HTTPFetcher {
	return &HTTPFetcher{MaxBytes: maxBytes, Client: &http.Client{Timeout: fetchTimeout}}
}

func (f *HTTPFetcher) Fetch(ctx context.Context, rawURL string) (domain.File, error) {
	u, err := url.Parse(rawURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return domain.File{}, fmt.Errorf("%w: file harus berupa URL http/https", domain.ErrInvalidInput)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return domain.File{}, fmt.Errorf("%w: %v", domain.ErrInvalidInput, err)
	}
	resp, err := f.Client.Do(req)
	if err != nil {
		return domain.File{}, fmt.Errorf("unduh file: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return domain.File{}, fmt.Errorf("unduh file: server menjawab %d", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, f.MaxBytes+1))
	if err != nil {
		return domain.File{}, fmt.Errorf("unduh file: %w", err)
	}
	if int64(len(data)) > f.MaxBytes {
		return domain.File{}, domain.ErrFileTooLarge
	}
	mime, _, _ := strings.Cut(resp.Header.Get("Content-Type"), ";")
	if mime = strings.TrimSpace(mime); mime == "" {
		mime = http.DetectContentType(data)
	}
	return domain.File{Data: data, MimeType: mime, Name: fileNameFromURL(u.Path)}, nil
}
