package whatsapp

import (
	"context"
	"fmt"
	"strings"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"

	"simha/wa-service/internal/message/domain"
	"simha/wa-service/internal/message/service"
)

// Client memenuhi service.Gateway milik fitur message.
var _ service.Gateway = (*Client)(nil)

func (c *Client) usable() (*whatsmeow.Client, error) {
	wm := c.client()
	if wm == nil || !c.Ready() {
		return nil, domain.ErrNotReady
	}
	return wm, nil
}

// Lookup memeriksa nomor (62812…) terdaftar di WhatsApp; hasilnya id tujuan yang dipakai untuk mengirim.
func (c *Client) Lookup(ctx context.Context, phone string) (string, bool, error) {
	wm, err := c.usable()
	if err != nil {
		return "", false, err
	}
	res, err := wm.IsOnWhatsApp(ctx, []string{"+" + phone})
	if err != nil {
		return "", false, fmt.Errorf("cek nomor: %w", err)
	}
	if len(res) == 0 || !res[0].IsIn {
		return "", false, nil
	}
	return res[0].JID.String(), true, nil
}

// FindGroup mencari id grup menurut nama persis.
func (c *Client) FindGroup(ctx context.Context, name string) (string, error) {
	wm, err := c.usable()
	if err != nil {
		return "", err
	}
	groups, err := wm.GetJoinedGroups(ctx)
	if err != nil {
		return "", fmt.Errorf("baca daftar grup: %w", err)
	}
	for _, g := range groups {
		if g.Name == name {
			return g.JID.String(), nil
		}
	}
	return "", domain.ErrGroupNotFound
}

func (c *Client) SendText(ctx context.Context, to, text string) (service.Receipt, error) {
	return c.send(ctx, to, func(*whatsmeow.Client) (*waE2E.Message, error) {
		return &waE2E.Message{Conversation: proto.String(text)}, nil
	})
}

// SendMedia mengirim file. asDocument=true → selalu sebagai dokumen; false → gambar/video/audio dikirim sebagai
// media biasa menurut tipe file-nya, selain itu sebagai dokumen.
func (c *Client) SendMedia(ctx context.Context, to string, f domain.File, caption string, asDocument bool) (service.Receipt, error) {
	return c.send(ctx, to, func(wm *whatsmeow.Client) (*waE2E.Message, error) {
		kind := mediaKind(f.MimeType, asDocument)
		up, err := wm.Upload(ctx, f.Data, kind)
		if err != nil {
			return nil, fmt.Errorf("unggah file: %w", err)
		}
		length := proto.Uint64(uint64(len(f.Data)))
		switch kind {
		case whatsmeow.MediaImage:
			return &waE2E.Message{ImageMessage: &waE2E.ImageMessage{
				URL: &up.URL, DirectPath: &up.DirectPath, MediaKey: up.MediaKey, Mimetype: &f.MimeType, Caption: optional(caption),
				FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256, FileLength: length,
			}}, nil
		case whatsmeow.MediaVideo:
			return &waE2E.Message{VideoMessage: &waE2E.VideoMessage{
				URL: &up.URL, DirectPath: &up.DirectPath, MediaKey: up.MediaKey, Mimetype: &f.MimeType, Caption: optional(caption),
				FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256, FileLength: length,
			}}, nil
		case whatsmeow.MediaAudio:
			return &waE2E.Message{AudioMessage: &waE2E.AudioMessage{
				URL: &up.URL, DirectPath: &up.DirectPath, MediaKey: up.MediaKey, Mimetype: &f.MimeType,
				FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256, FileLength: length,
			}}, nil
		}
		return &waE2E.Message{DocumentMessage: &waE2E.DocumentMessage{
			URL: &up.URL, DirectPath: &up.DirectPath, MediaKey: up.MediaKey, Mimetype: &f.MimeType, Caption: optional(caption),
			Title: &f.Name, FileName: &f.Name,
			FileEncSHA256: up.FileEncSHA256, FileSHA256: up.FileSHA256, FileLength: length,
		}}, nil
	})
}

func (c *Client) send(ctx context.Context, to string, build func(*whatsmeow.Client) (*waE2E.Message, error)) (service.Receipt, error) {
	wm, err := c.usable()
	if err != nil {
		return service.Receipt{}, err
	}
	jid, err := types.ParseJID(to)
	if err != nil {
		return service.Receipt{}, fmt.Errorf("%w: %v", domain.ErrInvalidInput, err)
	}
	msg, err := build(wm)
	if err != nil {
		return service.Receipt{}, err
	}
	resp, err := wm.SendMessage(ctx, jid, msg)
	if err != nil {
		return service.Receipt{}, fmt.Errorf("kirim pesan: %w", err)
	}
	return service.Receipt{ID: resp.ID, Timestamp: resp.Timestamp}, nil
}

func mediaKind(mime string, asDocument bool) whatsmeow.MediaType {
	if asDocument {
		return whatsmeow.MediaDocument
	}
	switch {
	case strings.HasPrefix(mime, "image/"):
		return whatsmeow.MediaImage
	case strings.HasPrefix(mime, "video/"):
		return whatsmeow.MediaVideo
	case strings.HasPrefix(mime, "audio/"):
		return whatsmeow.MediaAudio
	}
	return whatsmeow.MediaDocument
}

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
