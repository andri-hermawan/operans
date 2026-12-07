// Master pilihan equipment (kategori, tipe, merek, model, class) dari core-api.

/** Jenis master = bagian alamat API (/api/v1/<kind>). */
export type EquipmentRefKind = 'equipment-categories' | 'equipment-types' | 'equipment-brands' | 'equipment-models' | 'equipment-classes'

export interface EquipmentRef {
  id: string
  code: string
  name: string
  is_active: boolean
  created_at: string
  updated_at: string
}
