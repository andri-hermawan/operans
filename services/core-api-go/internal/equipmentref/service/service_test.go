package service

import (
	"context"
	"testing"

	"github.com/google/uuid"

	"simha/core-api/internal/equipmentref/domain"
	"simha/core-api/internal/shared/access"
	"simha/core-api/internal/shared/apperror"
)

type memRepo struct {
	inserted []domain.Input
	updated  int
	found    bool
}

func (m *memRepo) List(context.Context, domain.Kind, bool) ([]domain.Item, error) {
	return []domain.Item{{Code: "DT", Name: "DUMP TRUCK", IsActive: true}}, nil
}

func (m *memRepo) Insert(_ context.Context, _ domain.Kind, code, name string, active bool, _ uuid.UUID) error {
	m.inserted = append(m.inserted, domain.Input{Code: &code, Name: &name, IsActive: &active})
	return nil
}

func (m *memRepo) Update(context.Context, domain.Kind, uuid.UUID, domain.Input, uuid.UUID) (bool, error) {
	m.updated++
	return m.found, nil
}

func p(s string) *string { return &s }

var (
	superadmin = access.Actor{UserID: uuid.New(), SuperAdmin: true}
	admin      = access.Actor{UserID: uuid.New(), Role: access.RoleAdmin}
	dispatcher = access.Actor{UserID: uuid.New(), Role: access.RoleDispatcher}
	kind       = domain.Kinds[1] // equipment-types
)

func TestListHanyaAdminDanSuperadmin(t *testing.T) {
	s := New(&memRepo{})
	for _, a := range []access.Actor{superadmin, admin} {
		if _, err := s.List(context.Background(), a, kind, true); err != nil {
			t.Fatalf("admin/superadmin harus boleh melihat: %v", err)
		}
	}
	if _, err := s.List(context.Background(), dispatcher, kind, true); err != apperror.ErrForbidden {
		t.Fatalf("dispatcher tidak boleh: %v", err)
	}
}

func TestSaveHanyaSuperadmin(t *testing.T) {
	s := New(&memRepo{})
	if err := s.Save(context.Background(), admin, kind, nil, domain.Input{Code: p("DT"), Name: p("DUMP TRUCK")}); err != apperror.ErrForbidden {
		t.Fatalf("admin project tidak boleh mengubah master global: %v", err)
	}
}

func TestSaveTambahMerapikanKodeDanWajibIsi(t *testing.T) {
	repo := &memRepo{}
	s := New(repo)
	if err := s.Save(context.Background(), superadmin, kind, nil, domain.Input{Code: p(" dt "), Name: p(" DUMP TRUCK ")}); err != nil {
		t.Fatal(err)
	}
	got := repo.inserted[0]
	if *got.Code != "DT" || *got.Name != "DUMP TRUCK" || !*got.IsActive {
		t.Fatalf("kode huruf besar, nama dipangkas, aktif bawaan: %+v", got)
	}
	if err := s.Save(context.Background(), superadmin, kind, nil, domain.Input{Code: p("DT")}); err == nil {
		t.Fatal("tanpa name harus ditolak")
	}
	if err := s.Save(context.Background(), superadmin, kind, nil, domain.Input{Code: p("d t"), Name: p("X")}); err == nil {
		t.Fatal("kode berspasi harus ditolak")
	}
}

func TestSaveUbahBarisTidakAdaNotFound(t *testing.T) {
	s := New(&memRepo{found: false})
	id := uuid.New()
	if err := s.Save(context.Background(), superadmin, kind, &id, domain.Input{Name: p("BARU")}); err != apperror.ErrNotFound {
		t.Fatalf("baris tidak ada harus ErrNotFound: %v", err)
	}
}
