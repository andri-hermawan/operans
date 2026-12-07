/**
 * Kode tipe master (core.equipment_types). Logika memakai KODE, bukan nama, agar mengganti nama tipe di master
 * tidak mengubah perilaku (aturan yang sama dengan layanan IoT).
 */
export const TYPE_DUMP_TRUCK = 'DT'
export const TYPE_WATER_TRUCK = 'WT'
export const TYPE_FUEL_TRUCK = 'FT'

/** Status muatan (Loaded/Empty) hanya berlaku untuk Dump Truck. Unit tanpa tipe diperlakukan seperti Dump Truck. */
export const hasVessel = (typeCode?: string | null) => !typeCode || typeCode === TYPE_DUMP_TRUCK
