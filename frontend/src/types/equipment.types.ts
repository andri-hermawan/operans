// Unit / alat (data induk core-api).

export interface Equipment {
  id: string
  project_id: string
  equipment_code: string
  equipment_alias: string | null
  /** Pilihan dari master (id untuk form, nama untuk tampilan). */
  equipment_category_id: string | null
  equipment_category: string | null
  equipment_type_id: string | null
  equipment_type: string | null
  /** Kode tipe (DT = Dump Truck): dipakai logika (status muatan, ikon peta); tidak berubah walau nama tipe diedit. */
  equipment_type_code: string | null
  equipment_brand_id: string | null
  brand: string | null
  equipment_model_id: string | null
  model: string | null
  equipment_class_id: string | null
  class: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

/** Baris Equipment Graphic: unit + ketersediaan dari Status Breakdown. */
export type EquipmentAvailabilityRow = Equipment & { availability: 'Ready' | 'Breakdown' | 'Continue' }
