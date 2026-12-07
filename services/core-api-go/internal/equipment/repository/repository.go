// Package repository (fitur equipment) = semua SQL ke tabel core.equipment.
package repository

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"simha/core-api/internal/equipment/domain"
	"simha/core-api/internal/shared/apperror"
	"simha/core-api/internal/shared/database"
)

type Repository struct{ pool *pgxpool.Pool }

func New(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

// equipmentSelect = kolom unit + nama pilihan master (LEFT JOIN: unit lama boleh belum punya pilihan).
const equipmentSelect = `SELECT e.id, e.project_id, e.equipment_code, e.equipment_alias, e.is_active, e.created_at, e.updated_at,
    e.equipment_category_id, ca.equipment_category_name,
    e.equipment_type_id, ty.equipment_type_name, ty.equipment_type_code,
    e.equipment_brand_id, br.equipment_brand_name,
    e.equipment_model_id, mo.equipment_model_name,
    e.equipment_class_id, cl.equipment_class_name
  FROM core.equipment e
  LEFT JOIN core.equipment_categories ca ON ca.id = e.equipment_category_id
  LEFT JOIN core.equipment_types      ty ON ty.id = e.equipment_type_id
  LEFT JOIN core.equipment_brands     br ON br.id = e.equipment_brand_id
  LEFT JOIN core.equipment_models     mo ON mo.id = e.equipment_model_id
  LEFT JOIN core.equipment_classes    cl ON cl.id = e.equipment_class_id`

func scanEquipment(row pgx.Row) (*domain.Equipment, error) {
	var e domain.Equipment
	err := row.Scan(&e.ID, &e.ProjectID, &e.EquipmentCode, &e.EquipmentAlias, &e.IsActive, &e.CreatedAt, &e.UpdatedAt,
		&e.EquipmentCategoryID, &e.EquipmentCategory, &e.EquipmentTypeID, &e.EquipmentType, &e.EquipmentTypeCode,
		&e.EquipmentBrandID, &e.Brand, &e.EquipmentModelID, &e.Model, &e.EquipmentClassID, &e.Class)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &e, nil
}

// List: projectID nil = semua project; q = cari di kode/alias. Maks. 2000 baris.
func (r *Repository) List(ctx context.Context, projectID *uuid.UUID, q string, includeInactive bool) ([]domain.Equipment, error) {
	rows, err := r.pool.Query(ctx, equipmentSelect+`
		 WHERE ($1::uuid IS NULL OR e.project_id = $1)
		   AND ($2 OR e.is_active)
		   AND ($3::text = '' OR e.equipment_code ILIKE '%' || $3 || '%' OR e.equipment_alias ILIKE '%' || $3 || '%')
		 ORDER BY e.equipment_code
		 LIMIT 2000`, projectID, includeInactive, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []domain.Equipment{}
	for rows.Next() {
		e, err := scanEquipment(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *e)
	}
	return out, rows.Err()
}

func (r *Repository) Get(ctx context.Context, id uuid.UUID) (*domain.Equipment, error) {
	return scanEquipment(r.pool.QueryRow(ctx, equipmentSelect+` WHERE e.id = $1`, id))
}

func (r *Repository) Insert(ctx context.Context, e domain.Equipment, by uuid.UUID) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.pool.QueryRow(ctx, `
		INSERT INTO core.equipment (project_id, equipment_code, equipment_alias, equipment_category_id, equipment_type_id,
		                            equipment_brand_id, equipment_model_id, equipment_class_id, is_active, created_by, updated_by)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
		RETURNING id`,
		e.ProjectID, e.EquipmentCode, e.EquipmentAlias, e.EquipmentCategoryID, e.EquipmentTypeID, e.EquipmentBrandID,
		e.EquipmentModelID, e.EquipmentClassID, e.IsActive, by).Scan(&id)
	if database.IsUniqueViolation(err) {
		return uuid.Nil, apperror.ErrCodeExists
	}
	if database.IsForeignKeyViolation(err) {
		return uuid.Nil, apperror.Invalid("pilihan kategori/tipe/merek/model/class tidak ditemukan")
	}
	return id, err
}

// Update mengubah kolom yang tidak nil.
func (r *Repository) Update(ctx context.Context, id uuid.UUID, in domain.EquipmentInput, by uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE core.equipment
		   SET equipment_code  = COALESCE($2, equipment_code),
		       equipment_alias = COALESCE($3, equipment_alias),
		       equipment_category_id = COALESCE($4, equipment_category_id),
		       equipment_type_id     = COALESCE($5, equipment_type_id),
		       equipment_brand_id    = COALESCE($6, equipment_brand_id),
		       equipment_model_id    = COALESCE($7, equipment_model_id),
		       equipment_class_id    = COALESCE($8, equipment_class_id),
		       is_active             = COALESCE($9, is_active),
		       updated_by            = $10
		 WHERE id = $1`,
		id, in.EquipmentCode, in.EquipmentAlias, in.EquipmentCategoryID, in.EquipmentTypeID, in.EquipmentBrandID,
		in.EquipmentModelID, in.EquipmentClassID, in.IsActive, by)
	if database.IsUniqueViolation(err) {
		return apperror.ErrCodeExists
	}
	if database.IsForeignKeyViolation(err) {
		return apperror.Invalid("pilihan kategori/tipe/merek/model/class tidak ditemukan")
	}
	return err
}

// CodeMap = kode → id semua equipment project (untuk menautkan kode unit di data harian).
func (r *Repository) CodeMap(ctx context.Context, projectID uuid.UUID) (map[string]uuid.UUID, error) {
	rows, err := r.pool.Query(ctx, `SELECT equipment_code, id FROM core.equipment WHERE project_id = $1`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]uuid.UUID{}
	for rows.Next() {
		var code string
		var id uuid.UUID
		if err := rows.Scan(&code, &id); err != nil {
			return nil, err
		}
		out[code] = id
	}
	return out, rows.Err()
}
