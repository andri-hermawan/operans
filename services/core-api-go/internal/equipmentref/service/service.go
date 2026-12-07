// Package service (fitur equipmentref) = aturan master pilihan equipment: lihat = admin & superadmin (untuk dropdown di
// halaman Equipment), tambah/ubah = superadmin saja, karena master ini dipakai semua project.
package service

import (
	"context"

	"github.com/google/uuid"

	"simha/core-api/internal/equipmentref/domain"
	"simha/core-api/internal/shared/access"
	"simha/core-api/internal/shared/apperror"
	"simha/core-api/internal/shared/validate"
)

// Repository = kemampuan database yang dibutuhkan (dipenuhi *repository.Repository).
type Repository interface {
	List(ctx context.Context, k domain.Kind, activeOnly bool) ([]domain.Item, error)
	Insert(ctx context.Context, k domain.Kind, code, name string, active bool, by uuid.UUID) error
	Update(ctx context.Context, k domain.Kind, id uuid.UUID, in domain.Input, by uuid.UUID) (bool, error)
}

type Service struct{ repo Repository }

func New(repo Repository) *Service { return &Service{repo: repo} }

func (s *Service) List(ctx context.Context, a access.Actor, k domain.Kind, activeOnly bool) ([]domain.Item, error) {
	if err := access.RequireAdminView(a); err != nil {
		return nil, err
	}
	return s.repo.List(ctx, k, activeOnly)
}

// Save menambah (id nil) atau mengubah (id terisi) satu baris.
func (s *Service) Save(ctx context.Context, a access.Actor, k domain.Kind, id *uuid.UUID, in domain.Input) error {
	if !a.SuperAdmin {
		return apperror.ErrForbidden
	}
	var err error
	if in.Code, err = validate.Code(in.Code, "code"); err != nil {
		return err
	}
	if in.Name, err = validate.Name(in.Name, "name", 150); err != nil {
		return err
	}
	if id == nil {
		if in.Code == nil || in.Name == nil {
			return apperror.Invalid("code dan name wajib diisi")
		}
		return s.repo.Insert(ctx, k, *in.Code, *in.Name, in.IsActive == nil || *in.IsActive, a.UserID)
	}
	ok, err := s.repo.Update(ctx, k, *id, in, a.UserID)
	if err == nil && !ok {
		return apperror.ErrNotFound
	}
	return err
}
