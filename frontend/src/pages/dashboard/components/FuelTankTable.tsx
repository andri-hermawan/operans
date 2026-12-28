// Sisa fuel di tangki tiap unit (realtime). Default urut sisa terbanyak; 10 unit pertama tampil di halaman 1.
// Kolom lain membantu analisa: kapasitas, pemakaian shift, burn rate, perkiraan jarak tersisa, dan kondisi level.
import { Badge, Button, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Download, Printer } from 'lucide-react'

import type { FuelTankRow } from '@/types/dashboard.types'
import type { ExcelColumn, ExcelSheet } from '@/types/excel.types'
import { brand, equipmentStatusColor, equipmentStatusLabel } from '@/utils/colors'
import { downloadExcel } from '@/utils/excel'
import { formatNumber } from '@/utils/format'
import { statusRank } from '@/hooks/useDashboardData'
import { appUrl } from '@/utils/basePath'
import { toLocal } from '@/utils/time'

import { REFILL_MAX_LITER, refillAdvice } from './fuelRefill'

const LEVEL = {
  critical: { label: 'Kritis (< 15%)', color: brand.danger },
  low: { label: 'Rendah (< 25%)', color: brand.warning },
  ok: { label: 'Normal', color: brand.success },
  unknown: { label: 'Tidak ada data', color: brand.muted },
} as const

const levelColor = (p: number | null) => (p == null ? brand.muted : p < 15 ? brand.danger : p < 25 ? brand.warning : brand.success)
const num = (digits: number) => (v: number | null) => (v == null || v === 0 ? '-' : formatNumber(v, digits))
const when = (iso: string | null) => (iso ? toLocal(iso).format('HH:mm') : '')
const byNum = (k: keyof FuelTankRow) => (a: FuelTankRow, b: FuelTankRow) => ((a[k] as number | null) ?? -1) - ((b[k] as number | null) ?? -1)

const columns: ColumnsType<FuelTankRow> = [
  { title: 'Asset ID', dataIndex: 'code', fixed: 'left', width: 100, sorter: (a, b) => a.code.localeCompare(b.code), render: (c: string) => <b>{c}</b> },
  {
    title: 'Status',
    dataIndex: 'status',
    width: 110,
    sorter: (a, b) => statusRank(a.status) - statusRank(b.status),
    filters: Object.entries(equipmentStatusLabel).map(([value, text]) => ({ value, text })),
    onFilter: (v, r) => r.status === v,
    render: (s: string) => <Badge color={equipmentStatusColor[s]} text={equipmentStatusLabel[s] ?? s} />,
  },
  {
    title: 'Sisa (L)',
    dataIndex: 'liter',
    align: 'right',
    width: 120,
    sorter: byNum('liter'),
    render: (v: number | null, r) => (v == null ? '-' : <b style={{ color: levelColor(r.percent) }}>{formatNumber(v, 0)}</b>),
  },
  {
    title: 'Level tangki',
    dataIndex: 'percent',
    align: 'right',
    width: 100,
    sorter: byNum('percent'),
    render: (v: number | null) => (v == null ? '-' : <span style={{ color: levelColor(v) }}>{formatNumber(v, 0)}%</span>),
  },
  {
    title: 'Kondisi',
    dataIndex: 'level',
    width: 130,
    filters: Object.entries(LEVEL).map(([value, l]) => ({ value, text: l.label })),
    onFilter: (v, r) => r.level === v,
    render: (l: FuelTankRow['level']) => <Tag color={LEVEL[l].color}>{LEVEL[l].label}</Tag>,
  },
  { title: 'Awal (L)', dataIndex: 'startLiter', align: 'right', sorter: byNum('startLiter'), render: num(0) },
  { title: 'In (L)', dataIndex: 'filled', align: 'right', sorter: byNum('filled'), render: (v: number) => (v ? <b style={{ color: brand.success }}>+{formatNumber(v, 0)}</b> : '-') },
  { title: 'Out (L)', dataIndex: 'used', align: 'right', sorter: byNum('used'), render: (v: number) => (v ? <b style={{ color: brand.warning }}>-{formatNumber(v, 0)}</b> : '-') },
  {
    title: `Ref (>${REFILL_MAX_LITER} L)`,
    key: 'refill',
    width: 190,
    filters: [
      { value: 'no', text: 'Tunda Isi' },
      { value: 'yes', text: 'Disarankan Isi' },
    ],
    onFilter: (v, r) => r.liter != null && (v === 'no') === (r.liter > REFILL_MAX_LITER),
    render: (_: unknown, r) => (r.liter == null ? '-' : <Tag color={r.liter > REFILL_MAX_LITER ? 'default' : 'blue'}>{refillAdvice(r.liter)}</Tag>),
  },
  { title: 'AVG (L/jam)', dataIndex: 'lph', align: 'right', sorter: byNum('lph'), render: num(1) },
  { title: 'Kapasitas (L)', dataIndex: 'capacity', hidden: true, align: 'right', sorter: byNum('capacity'), render: num(0) },
  { title: 'Burn (km/L)', dataIndex: 'burn', hidden: true, align: 'right', sorter: byNum('burn'), render: num(2) },
  { title: 'Jarak (km)', dataIndex: 'mileage', align: 'right', sorter: byNum('mileage'), render: num(1) },
  { title: 'Lokasi', dataIndex: 'location', width: 180, filterSearch: true, onFilter: (v, r) => r.location === v, render: (v: string | null) => v ?? '-' },
  { title: 'Operator', dataIndex: 'operator', width: 150, render: (v: string | null) => v ?? '-' },
  { title: 'Update terakhir', dataIndex: 'lastEventAt', width: 110, sorter: (a, b) => (a.lastEventAt ?? '').localeCompare(b.lastEventAt ?? ''), render: (v: string | null) => when(v) || '-' },
]

const EXCEL: ExcelColumn<FuelTankRow>[] = [
  { header: 'Asset ID', value: (r) => r.code },
  { header: 'Tipe', value: (r) => r.type },
  { header: 'Status', value: (r) => equipmentStatusLabel[r.status] ?? r.status },
  { header: 'Sisa (L)', value: (r) => r.liter, numFmt: '#,##0' },
  { header: 'Level tangki (%)', value: (r) => r.percent, numFmt: '0.0' },
  { header: 'Kondisi', value: (r) => LEVEL[r.level].label },
  { header: 'Awal (L)', value: (r) => r.startLiter, numFmt: '#,##0' },
  { header: 'In (L)', value: (r) => r.filled, numFmt: '#,##0' },
  { header: 'Out (L)', value: (r) => r.used, numFmt: '#,##0' },
  { header: `Ref (>${REFILL_MAX_LITER} L)`, value: (r) => refillAdvice(r.liter) },
  { header: 'Jam mesin hidup', value: (r) => r.engineHours || null, numFmt: '0.00' },
  { header: 'Rata-rata (L/jam)', value: (r) => r.lph, numFmt: '0.0' },
  { header: 'Kapasitas (L)', value: (r) => r.capacity, numFmt: '#,##0' },
  { header: 'Burn (km/L)', value: (r) => r.burn || null, numFmt: '0.00' },
  { header: 'Jarak (km)', value: (r) => r.mileage, numFmt: '#,##0.0' },
  { header: 'Lokasi', value: (r) => r.location },
  { header: 'Operator', value: (r) => r.operator },
  { header: 'Update terakhir', value: (r) => when(r.lastEventAt) },
]

interface Props {
  rows: FuelTankRow[]
  /** Dipakai di nama file, mis. "2026-12-23_Shift 1". */
  label: string
  /** Alamat halaman cetak PDF (tanggal + shift sudah terisi). */
  printUrl: string
  loading?: boolean
}

export default function FuelTankTable({ rows, label, printUrl, loading }: Props) {
  // pilihan filter Lokasi = lokasi yang ada di data saat ini
  const locations = [...new Set(rows.map((r) => r.location).filter((l): l is string => !!l))].sort()
  const cols = columns.map((c) => ('dataIndex' in c && c.dataIndex === 'location' ? { ...c, filters: locations.map((l) => ({ value: l, text: l })) } : c))
  const exportExcel = () => downloadExcel(`sisa_fuel_${label}`, [{ name: 'Sisa Fuel', columns: EXCEL, rows } as ExcelSheet<unknown>])
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <span style={{ fontWeight: 600 }}>Sisa fuel di tangki (realtime) · urut status lalu fuel terbanyak</span>
        <span style={{ display: 'flex', gap: 8 }}>
          <Button icon={<Printer size={14} />} onClick={() => window.open(appUrl(printUrl), '_blank')} disabled={!rows.length}>
            Export PDF
          </Button>
          <Button icon={<Download size={14} />} onClick={exportExcel} disabled={!rows.length}>
            Export Excel
          </Button>
        </span>
      </div>
      <Table<FuelTankRow>
        size="small"
        rowKey="id"
        loading={loading}
        columns={cols}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
      />
    </div>
  )
}
