// Ringkasan kinerja tiap unit pada shift ini. PA diberi batang warna (hijau ≥ 90, kuning ≥ 75, merah di bawahnya).
import { Badge, Button, Progress, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { Download, Printer } from 'lucide-react'

import type { DashboardUnitRow } from '@/types/dashboard.types'
import type { ExcelColumn, ExcelSheet } from '@/types/excel.types'
import { appUrl } from '@/utils/basePath'
import { downloadExcel } from '@/utils/excel'
import { brand, equipmentStatusColor, equipmentStatusLabel } from '@/utils/colors'
import { formatNumber } from '@/utils/format'

const paColor = (v: number) => (v >= 90 ? brand.success : v >= 75 ? brand.warning : brand.danger)
const num = (digits: number) => (v: number) => (v ? formatNumber(v, digits) : '-')

const columns: ColumnsType<DashboardUnitRow> = [
  { title: 'Asset ID', dataIndex: 'code', fixed: 'left', width: 100, sorter: (a, b) => a.code.localeCompare(b.code), render: (c: string) => <b>{c}</b> },
  {
    title: 'Status',
    dataIndex: 'status',
    width: 110,
    filters: Object.entries(equipmentStatusLabel).map(([value, text]) => ({ value, text })),
    onFilter: (v, r) => r.status === v,
    render: (s: string) => <Badge color={equipmentStatusColor[s]} text={equipmentStatusLabel[s] ?? s} />,
  },
  { title: 'PA', dataIndex: 'pa', width: 150, sorter: (a, b) => a.pa - b.pa, render: (v: number) => <Progress percent={v} size="small" strokeColor={paColor(v)} format={(p) => `${p}%`} /> },
  { title: 'Running (jam)', dataIndex: 'running', align: 'right', sorter: (a, b) => a.running - b.running, render: num(2) },
  { title: 'Idle (jam)', dataIndex: 'idle', align: 'right', sorter: (a, b) => a.idle - b.idle, render: num(2) },
  { title: 'Breakdown (jam)', dataIndex: 'breakdown', align: 'right', sorter: (a, b) => a.breakdown - b.breakdown, render: num(2) },
  { title: 'Ritase', dataIndex: 'ritase', align: 'right', sorter: (a, b) => a.ritase - b.ritase, render: num(0) },
  { title: 'Produksi (ton)', dataIndex: 'production', align: 'right', sorter: (a, b) => a.production - b.production, render: num(1) },
  { title: 'Avg / Max (km/h)', key: 'speed', align: 'right', render: (_: unknown, r) => (r.avg || r.max ? `${formatNumber(r.avg, 1)} / ${formatNumber(r.max, 0)}` : '-') },
  { title: 'Jarak (km)', dataIndex: 'mileage', align: 'right', sorter: (a, b) => a.mileage - b.mileage, render: num(1) },
  { title: 'BBM turun (L)', dataIndex: 'fuelUsed', align: 'right', sorter: (a, b) => a.fuelUsed - b.fuelUsed, render: num(0) },
  { title: 'Burn (km/L)', dataIndex: 'burn', align: 'right', render: num(2) },
  { title: 'Alert', dataIndex: 'alerts', align: 'right', fixed: 'right', width: 80, sorter: (a, b) => a.alerts - b.alerts, render: (v: number) => (v ? <b style={{ color: brand.danger }}>{v}</b> : '-') },
]

type NumberedRow = DashboardUnitRow & { no: number }

const EXCEL: ExcelColumn<NumberedRow>[] = [
  { header: 'No', value: (r) => r.no, width: 6 },
  { header: 'Asset ID', value: (r) => r.code },
  { header: 'Status', value: (r) => equipmentStatusLabel[r.status] ?? r.status },
  { header: 'PA (%)', value: (r) => r.pa, numFmt: '0' },
  { header: 'Running (jam)', value: (r) => r.running, numFmt: '0.00' },
  { header: 'Idle (jam)', value: (r) => r.idle, numFmt: '0.00' },
  { header: 'Breakdown (jam)', value: (r) => r.breakdown, numFmt: '0.00' },
  { header: 'Ritase', value: (r) => r.ritase, numFmt: '#,##0' },
  { header: 'Produksi (ton)', value: (r) => r.production, numFmt: '#,##0.0' },
  { header: 'Avg (km/h)', value: (r) => r.avg, numFmt: '0.0' },
  { header: 'Max (km/h)', value: (r) => r.max, numFmt: '0' },
  { header: 'Jarak (km)', value: (r) => r.mileage, numFmt: '#,##0.0' },
  { header: 'BBM turun (L)', value: (r) => r.fuelUsed, numFmt: '#,##0' },
  { header: 'Burn (km/L)', value: (r) => r.burn, numFmt: '0.00' },
  { header: 'Alert', value: (r) => r.alerts, numFmt: '0' },
]

interface Props {
  rows: DashboardUnitRow[]
  /** Dipakai di nama file, mis. "2026-12-28_Shift 1". */
  label: string
  /** Alamat halaman cetak PDF (tanggal + shift sudah terisi). */
  printUrl: string
  loading?: boolean
}

export default function UnitPerformanceTable({ rows, label, printUrl, loading }: Props) {
  const exportExcel = () =>
    downloadExcel(`rincian_per_asset_${label}`, [{ name: 'Rincian per Asset', columns: EXCEL, rows: rows.map((r, i) => ({ ...r, no: i + 1 })) } as ExcelSheet<unknown>])
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 8 }}>
        <Button icon={<Printer size={14} />} onClick={() => window.open(appUrl(printUrl), '_blank')} disabled={!rows.length}>
          Export PDF
        </Button>
        <Button icon={<Download size={14} />} onClick={exportExcel} disabled={!rows.length}>
          Export Excel
        </Button>
      </div>
      <Table<DashboardUnitRow>
        size="small"
        rowKey="code"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1200 }}
        pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
      />
    </>
  )
}
