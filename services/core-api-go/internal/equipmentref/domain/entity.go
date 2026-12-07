// Package domain (fitur equipmentref) = master pilihan equipment: kategori, tipe, merek, model, dan class.
// Kelimanya berbentuk sama (kode + nama), jadi satu fitur melayani semuanya; yang membedakan hanya Kind.
package domain

import (
	"time"

	"github.com/google/uuid"
)

// Kind = satu jenis master: alamat API (/api/v1/<Slug>), tabel, dan nama kolomnya.
type Kind struct {
	Slug    string // bagian alamat, mis. "equipment-types"
	Table   string // tabel di schema core
	CodeCol string
	NameCol string
	Label   string // nama untuk pesan kesalahan
}

// Kinds = kelima jenis master. Nama tabel/kolom ditulis tetap di sini (bukan dari input pengguna), jadi aman disisipkan ke SQL.
var Kinds = []Kind{
	{Slug: "equipment-categories", Table: "core.equipment_categories", CodeCol: "equipment_category_code", NameCol: "equipment_category_name", Label: "kategori"},
	{Slug: "equipment-types", Table: "core.equipment_types", CodeCol: "equipment_type_code", NameCol: "equipment_type_name", Label: "tipe"},
	{Slug: "equipment-brands", Table: "core.equipment_brands", CodeCol: "equipment_brand_code", NameCol: "equipment_brand_name", Label: "merek"},
	{Slug: "equipment-models", Table: "core.equipment_models", CodeCol: "equipment_model_code", NameCol: "equipment_model_name", Label: "model"},
	{Slug: "equipment-classes", Table: "core.equipment_classes", CodeCol: "equipment_class_code", NameCol: "equipment_class_name", Label: "class"},
}

// Item = satu baris master. Di API kolomnya bernama sama untuk semua jenis (code, name).
type Item struct {
	ID        uuid.UUID `json:"id"`
	Code      string    `json:"code"`
	Name      string    `json:"name"`
	IsActive  bool      `json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Input = isian tambah/ubah. Pada ubah, nil = tidak diubah.
type Input struct {
	Code     *string `json:"code"`
	Name     *string `json:"name"`
	IsActive *bool   `json:"is_active"`
}
