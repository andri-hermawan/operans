// Package domain (fitur equipment) = unit (dump truck, excavator, …) milik project.
package domain

import (
	"time"

	"github.com/google/uuid"
)

// Equipment = unit (dump truck, excavator, …) — tabel core.equipment.
type Equipment struct {
	ID             uuid.UUID `json:"id"`
	ProjectID      uuid.UUID `json:"project_id"`
	EquipmentCode  string    `json:"equipment_code"`
	EquipmentAlias *string   `json:"equipment_alias"`
	IsActive       bool      `json:"is_active"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`

	// Pilihan dari master (core.equipment_categories/types/brands/models/classes): id untuk form, nama untuk tampilan.
	// EquipmentTypeCode = pembeda tipe di logika (DT = Dump Truck), tidak berubah walau nama tipe diedit.
	EquipmentCategoryID *uuid.UUID `json:"equipment_category_id"`
	EquipmentCategory   *string    `json:"equipment_category"`
	EquipmentTypeID     *uuid.UUID `json:"equipment_type_id"`
	EquipmentType       *string    `json:"equipment_type"`
	EquipmentTypeCode   *string    `json:"equipment_type_code"`
	EquipmentBrandID    *uuid.UUID `json:"equipment_brand_id"`
	Brand               *string    `json:"brand"`
	EquipmentModelID    *uuid.UUID `json:"equipment_model_id"`
	Model               *string    `json:"model"`
	EquipmentClassID    *uuid.UUID `json:"equipment_class_id"`
	Class               *string    `json:"class"`
}

// EquipmentInput = isian tambah/ubah equipment. Pada ubah, nil = tidak diubah.
type EquipmentInput struct {
	ProjectID      *uuid.UUID `json:"project_id"` // hanya saat tambah
	EquipmentCode  *string    `json:"equipment_code"`
	EquipmentAlias *string    `json:"equipment_alias"`
	IsActive       *bool      `json:"is_active"`

	EquipmentCategoryID *uuid.UUID `json:"equipment_category_id"`
	EquipmentTypeID     *uuid.UUID `json:"equipment_type_id"`
	EquipmentBrandID    *uuid.UUID `json:"equipment_brand_id"`
	EquipmentModelID    *uuid.UUID `json:"equipment_model_id"`
	EquipmentClassID    *uuid.UUID `json:"equipment_class_id"`
}
