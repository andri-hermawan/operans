// Kolom & properti tabel standar (komponennya ada di components/table/).
import type { ReactNode } from 'react'

import type { ExcelCell } from './excel.types'

export interface Column<T> {
  key: string
  title: string
  /** Isi sel di layar (default: teks dari value). */
  render?: (row: T, index: number) => ReactNode
  /** Nilai mentah untuk urut, cari & Excel (default: row[key], boleh "a.b"). */
  value?: (row: T) => ExcelCell
  width?: number
  align?: 'left' | 'center' | 'right'
  fixed?: 'left' | 'right'
  sortable?: boolean
  /** Format Excel, mis. '#,##0.00', 'dd-mm-yyyy hh:mm:ss'. */
  numFmt?: string
  /** 'title' = judul kartu di HP, 'hide' = tidak tampil di HP. */
  mobile?: 'title' | 'hide'
  /** false = tidak ikut diekspor. */
  exportable?: boolean
}

/** Kelompokkan baris (mis. per Asset ID); di bawah tiap kelompok ada satu baris total. Hanya tampilan desktop; urut kolom dimatikan. */
export interface TableGroup<T> {
  by: (row: T) => string
  /** key kolom tempat tulisan "Total" (rata kanan, biasanya kolom tepat sebelum kolom yang dijumlah) */
  labelColumn: string
  /** isi baris total per key kolom (kolom lain kosong) */
  totals: Record<string, (rows: T[]) => ReactNode>
  /** nilai baris total di Excel per key kolom (angka); kolom lain kosong */
  totalValues?: Record<string, (rows: T[]) => ExcelCell>
}

export interface DataTableProps<T> {
  rows: T[] | undefined
  columns: Column<T>[]
  rowKey: keyof T | ((row: T) => string)
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  /** waktu data terakhir berhasil dimuat (ms); tampil di samping tombol Refresh supaya jelas bahwa data sudah diperbarui */
  updatedAt?: number
  /** Pencarian teks di semua kolom (di browser). */
  searchable?: boolean
  /** Nama file Excel → tombol "Export Excel" muncul (ekspor SEMUA baris hasil filter, bukan satu halaman). */
  exportName?: string
  /** Tombol/isi tambahan di kiri toolbar. */
  toolbar?: ReactNode
  /** Kolom aksi per baris (Edit/Delete/...). */
  actions?: (row: T) => ReactNode
  pageSize?: number
  onRowClick?: (row: T) => void
  /** Tinggi area scroll tabel (desktop). */
  scrollY?: number | string
  group?: TableGroup<T>
}

/** Pengaturan tambahan kolom (menimpa bawaan pembuat kolom). */
export type ColumnOptions<T> = Partial<Column<T>>
