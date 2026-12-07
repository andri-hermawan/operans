// Package repository (fitur equipmentref) = SQL ke lima tabel master equipment. Nama tabel/kolom berasal dari domain.Kind
// (tetap, bukan input pengguna); semua nilai tetap lewat parameter.
package repository

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"simha/core-api/internal/equipmentref/domain"
	"simha/core-api/internal/shared/apperror"
	"simha/core-api/internal/shared/database"
)

type Repository struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

// List: activeOnly=true hanya yang aktif (untuk pilihan di form); urut menurut kode.
func (r *Repository) List(ctx context.Context, k domain.Kind, activeOnly bool) ([]domain.Item, error) {
	rows, err := r.pool.Query(ctx, fmt.Sprintf(
		`SELECT id, %[2]s, %[3]s, is_active, created_at, updated_at FROM %[1]s WHERE ($1 = false OR is_active) ORDER BY %[2]s`,
		k.Table, k.CodeCol, k.NameCol), activeOnly)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Item{}
	for rows.Next() {
		var it domain.Item
		if err := rows.Scan(&it.ID, &it.Code, &it.Name, &it.IsActive, &it.CreatedAt, &it.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, it)
	}
	return out, rows.Err()
}

func (r *Repository) Insert(ctx context.Context, k domain.Kind, code, name string, active bool, by uuid.UUID) error {
	_, err := r.pool.Exec(ctx, fmt.Sprintf(
		`INSERT INTO %s (%s, %s, is_active, created_by, updated_by) VALUES ($1, $2, $3, $4, $4)`, k.Table, k.CodeCol, k.NameCol),
		code, name, active, by)
	if database.IsUniqueViolation(err) {
		return apperror.Invalid("kode atau nama %s sudah dipakai", k.Label)
	}
	return err
}

// Update mengubah kolom yang tidak nil; false bila barisnya tidak ada.
func (r *Repository) Update(ctx context.Context, k domain.Kind, id uuid.UUID, in domain.Input, by uuid.UUID) (bool, error) {
	tag, err := r.pool.Exec(ctx, fmt.Sprintf(
		`UPDATE %[1]s SET %[2]s = COALESCE($2, %[2]s), %[3]s = COALESCE($3, %[3]s), is_active = COALESCE($4, is_active), updated_by = $5 WHERE id = $1`,
		k.Table, k.CodeCol, k.NameCol), id, in.Code, in.Name, in.IsActive, by)
	if database.IsUniqueViolation(err) {
		return false, apperror.Invalid("kode atau nama %s sudah dipakai", k.Label)
	}
	return tag.RowsAffected() == 1, err
}
