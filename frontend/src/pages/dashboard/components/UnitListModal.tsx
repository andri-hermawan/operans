// Daftar unit di balik sebuah angka Dashboard: Asset ID (equipment_code), tipe, status, dan data terakhir.
// Mode `detailed` (Running / Idle / Stop / Breakdown) menambah Operator, Status Active, dan Remarks (Equipment Activation).
import { Modal, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'

import type { UnitListItem } from '@/types/dashboard.types'
import { equipmentStatusColor, equipmentStatusLabel } from '@/utils/colors'
import { formatDateTime } from '@/utils/format'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  /** Penjelasan singkat dari mana daftar ini dihitung. */
  description: string
  units: UnitListItem[]
  emptyText?: string
  /** Kolom lengkap: No, Asset ID, Tipe, Operator, Lokasi Terakhir, Status, Status Active, Remarks, Data Terakhir. */
  detailed?: boolean
}

const noCol: ColumnsType<UnitListItem>[number] = { title: 'No', width: 52, render: (_: unknown, __: UnitListItem, i: number) => i + 1 }
const codeCol: ColumnsType<UnitListItem>[number] = { title: 'Asset ID', dataIndex: 'code', sorter: (a, b) => a.code.localeCompare(b.code), render: (c: string) => <b>{c}</b> }
const typeCol: ColumnsType<UnitListItem>[number] = { title: 'Tipe', dataIndex: 'type', render: (t: string | null) => t ?? '-' }
const locationCol: ColumnsType<UnitListItem>[number] = { title: 'Lokasi Terakhir', dataIndex: 'location', render: (l: string | null) => l ?? '-' }
const statusCol: ColumnsType<UnitListItem>[number] = {
  title: 'Status',
  dataIndex: 'status',
  render: (s: string | null) => (s ? <Tag color={equipmentStatusColor[s]} variant="solid">{equipmentStatusLabel[s] ?? s}</Tag> : <Tag>Belum pernah terpantau</Tag>),
}
const lastCol: ColumnsType<UnitListItem>[number] = { title: 'Data Terakhir', dataIndex: 'lastEventAt', render: (t: string | null) => (t ? formatDateTime(t) : '-') }

// kosong bila unit tidak punya catatan Equipment Activation pada tanggal itu
const operatorCol: ColumnsType<UnitListItem>[number] = { title: 'Operator', dataIndex: 'operator', render: (o: string | null | undefined) => o ?? '' }
const activeCol: ColumnsType<UnitListItem>[number] = {
  title: 'Status Active',
  dataIndex: 'activation',
  render: (a: UnitListItem['activation']) => (a ? <Tag color={a === 'active' ? 'success' : 'default'}>{a === 'active' ? 'Active' : 'Inactive'}</Tag> : ''),
}
const remarksCol: ColumnsType<UnitListItem>[number] = { title: 'Remarks', dataIndex: 'remarks', render: (r: string | null | undefined) => r ?? '' }

const BASIC = [noCol, codeCol, typeCol, statusCol, locationCol, lastCol]
const DETAILED = [noCol, codeCol, typeCol, operatorCol, locationCol, statusCol, activeCol, remarksCol, lastCol]

export default function UnitListModal({ open, onClose, title, description, units, emptyText = 'Tidak ada asset', detailed = false }: Props) {
  return (
    <Modal open={open} onCancel={onClose} footer={null} width={detailed ? 1100 : 760} title={`${title} (${units.length})`} destroyOnHidden>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>{description}</Typography.Paragraph>
      <Table<UnitListItem>
        size="small"
        rowKey="id"
        dataSource={units}
        pagination={units.length > 12 ? { pageSize: 12, showSizeChanger: false } : false}
        locale={{ emptyText }}
        scroll={{ x: 'max-content' }}
        columns={detailed ? DETAILED : BASIC}
      />
    </Modal>
  )
}
