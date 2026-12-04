package service

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"simha/wa-service/internal/message/domain"
)

type fakeGateway struct {
	ready      bool
	registered bool
	groups     map[string]string
	sentTo     string
	sentText   string
	sentFile   domain.File
	asDocument bool
}

func (g *fakeGateway) Ready() bool { return g.ready }
func (g *fakeGateway) Lookup(_ context.Context, phone string) (string, bool, error) {
	if !g.ready {
		return "", false, domain.ErrNotReady
	}
	return phone + "@s.whatsapp.net", g.registered, nil
}
func (g *fakeGateway) FindGroup(_ context.Context, name string) (string, error) {
	if id, ok := g.groups[name]; ok {
		return id, nil
	}
	return "", domain.ErrGroupNotFound
}
func (g *fakeGateway) SendText(_ context.Context, to, text string) (Receipt, error) {
	g.sentTo, g.sentText = to, text
	return Receipt{ID: "ID1"}, nil
}
func (g *fakeGateway) SendMedia(_ context.Context, to string, f domain.File, _ string, asDocument bool) (Receipt, error) {
	g.sentTo, g.sentFile, g.asDocument = to, f, asDocument
	return Receipt{ID: "ID2"}, nil
}

type fakeFetcher struct{ file domain.File }

func (f fakeFetcher) Fetch(context.Context, string) (domain.File, error) { return f.file, nil }

type memLog struct{ entries []Entry }

func (m *memLog) Save(_ context.Context, e Entry) error { m.entries = append(m.entries, e); return nil }

func newSvc(g *fakeGateway) (*Service, *memLog) {
	l := &memLog{}
	return New(g, fakeFetcher{file: domain.File{Data: []byte("x"), MimeType: "image/png", Name: "a.png"}}, l), l
}

func TestSendTextNormalizesNumberAndLogs(t *testing.T) {
	g := &fakeGateway{ready: true, registered: true}
	s, l := newSvc(g)
	r, err := s.SendText(context.Background(), "0812-3456-7890", "halo")
	if err != nil || r.ID != "ID1" {
		t.Fatalf("SendText = %+v, %v", r, err)
	}
	if g.sentTo != "6281234567890@s.whatsapp.net" || g.sentText != "halo" {
		t.Fatalf("tujuan/isi salah: %s %q", g.sentTo, g.sentText)
	}
	if len(l.entries) != 1 || l.entries[0].Kind != "text" || l.entries[0].Target != "6281234567890" {
		t.Fatalf("catatan salah: %+v", l.entries)
	}
}

func TestSendTextRejects(t *testing.T) {
	s, _ := newSvc(&fakeGateway{ready: true, registered: false})
	if _, err := s.SendText(context.Background(), "081234567890", "halo"); !errors.Is(err, domain.ErrNotRegistered) {
		t.Fatalf("nomor tidak terdaftar harus ErrNotRegistered, got %v", err)
	}
	if _, err := s.SendText(context.Background(), "081234567890", "  "); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("pesan kosong harus ErrInvalidInput, got %v", err)
	}
	if _, err := s.SendText(context.Background(), "12", "halo"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("nomor pendek harus ErrInvalidInput, got %v", err)
	}
	s2, l2 := newSvc(&fakeGateway{ready: false})
	if _, err := s2.SendText(context.Background(), "081234567890", "halo"); !errors.Is(err, domain.ErrNotReady) {
		t.Fatalf("belum siap harus ErrNotReady, got %v", err)
	}
	if len(l2.entries) != 0 {
		t.Fatal("belum siap tidak perlu dicatat")
	}
}

func TestSendMediaAlwaysDocument(t *testing.T) {
	g := &fakeGateway{ready: true, registered: true}
	s, _ := newSvc(g)
	if _, err := s.SendMedia(context.Background(), MediaInput{Number: "081234567890"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("tanpa file harus ErrInvalidInput, got %v", err)
	}
	up := &domain.File{Data: []byte("pdf")}
	if _, err := s.SendMedia(context.Background(), MediaInput{Number: "081234567890", File: up}); err != nil {
		t.Fatal(err)
	}
	if !g.asDocument || g.sentFile.Name != "file" || g.sentFile.MimeType != "application/octet-stream" {
		t.Fatalf("upload harus dikirim sebagai dokumen dengan nama/tipe bawaan: %+v doc=%v", g.sentFile, g.asDocument)
	}
}

func TestSendGroupByNameAndByID(t *testing.T) {
	g := &fakeGateway{ready: true, groups: map[string]string{"Tim Hauling": "123@g.us"}}
	s, _ := newSvc(g)
	if _, err := s.SendGroup(context.Background(), GroupInput{Name: "Tim Hauling", Message: "halo"}); err != nil || g.sentTo != "123@g.us" {
		t.Fatalf("by name: %v to=%s", err, g.sentTo)
	}
	if _, err := s.SendGroup(context.Background(), GroupInput{ID: "999", Message: "halo"}); err != nil || g.sentTo != "999@g.us" {
		t.Fatalf("by id harus menambah @g.us: %v to=%s", err, g.sentTo)
	}
	if _, err := s.SendGroup(context.Background(), GroupInput{Name: "Tidak Ada", Message: "halo"}); !errors.Is(err, domain.ErrGroupNotFound) {
		t.Fatalf("grup tak ada harus ErrGroupNotFound, got %v", err)
	}
	if _, err := s.SendGroup(context.Background(), GroupInput{Message: "halo"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("tanpa id/name harus ErrInvalidInput, got %v", err)
	}
	if _, err := s.SendGroup(context.Background(), GroupInput{ID: "1"}); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("tanpa pesan/file harus ErrInvalidInput, got %v", err)
	}
	if _, err := s.SendGroup(context.Background(), GroupInput{ID: "1", FileURL: "http://x/a.png"}); err != nil || g.asDocument {
		t.Fatalf("file grup dikirim sebagai media biasa: %v doc=%v", err, g.asDocument)
	}
}

func TestHTTPFetcher(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/besar.bin":
			w.Write(make([]byte, 100))
		case "/hilang":
			http.NotFound(w, r)
		default:
			w.Header().Set("Content-Type", "application/pdf; charset=binary")
			w.Write([]byte("%PDF"))
		}
	}))
	defer srv.Close()
	f := NewHTTPFetcher(50)

	got, err := f.Fetch(context.Background(), srv.URL+"/dir/laporan.pdf?x=1")
	if err != nil || got.Name != "laporan.pdf" || got.MimeType != "application/pdf" || string(got.Data) != "%PDF" {
		t.Fatalf("unduh normal: %+v, %v", got, err)
	}
	if _, err := f.Fetch(context.Background(), srv.URL+"/besar.bin"); !errors.Is(err, domain.ErrFileTooLarge) {
		t.Fatalf("file besar harus ErrFileTooLarge, got %v", err)
	}
	if _, err := f.Fetch(context.Background(), srv.URL+"/hilang"); err == nil {
		t.Fatal("404 harus error")
	}
	for _, bad := range []string{"ftp://x/a", "file:///etc/passwd", "bukan-url", ""} {
		if _, err := f.Fetch(context.Background(), bad); !errors.Is(err, domain.ErrInvalidInput) {
			t.Fatalf("%q harus ErrInvalidInput, got %v", bad, err)
		}
	}
}
