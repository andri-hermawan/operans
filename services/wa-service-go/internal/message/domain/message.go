// Package domain (fitur message) = aturan murni pengiriman pesan: format nomor, bentuk file, dan jenis kesalahan.
package domain

import (
	"errors"
	"strings"
)

var (
	ErrNotReady      = errors.New("Client belum siap")
	ErrInvalidInput  = errors.New("input tidak valid")
	ErrNotRegistered = errors.New("Nomor WhatsApp tidak terdaftar")
	ErrGroupNotFound = errors.New("Grup tidak ditemukan")
	ErrFileTooLarge  = errors.New("ukuran file melebihi batas")
)

// File = isi file yang akan dikirim.
type File struct {
	Data     []byte
	MimeType string
	Name     string
}

const (
	minPhoneDigits = 8
	maxPhoneDigits = 15 // batas E.164
)

// NormalizePhone mengubah nomor apa adanya ("0812-3456-789", "+62 812 3456 789", "6281234567@c.us") menjadi digit
// berawalan kode negara ("62812…"). Awalan 0 dianggap nomor Indonesia (62).
func NormalizePhone(raw string) (string, error) {
	raw, _, _ = strings.Cut(strings.TrimSpace(raw), "@") // buang akhiran @c.us bila ada
	var b strings.Builder
	for _, r := range raw {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if strings.HasPrefix(digits, "0") {
		digits = "62" + digits[1:]
	}
	if len(digits) < minPhoneDigits || len(digits) > maxPhoneDigits {
		return "", errors.Join(ErrInvalidInput, errors.New("nomor tidak valid"))
	}
	return digits, nil
}
