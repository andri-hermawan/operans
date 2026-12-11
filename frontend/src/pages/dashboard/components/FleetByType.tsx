// Kondisi armada saat ini per tipe unit (Dump Truck, Water Truck, Fuel Truck): jumlah Running, Idle, Stop, Breakdown.
import { Empty } from 'antd'
import { Droplets, Fuel, Truck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import type { FleetTypeRow } from '@/hooks/useDashboardData'
import { equipmentStatusColor, equipmentStatusLabel } from '@/utils/colors'
import { TYPE_DUMP_TRUCK, TYPE_FUEL_TRUCK, TYPE_WATER_TRUCK } from '@/utils/equipmentType'

import styles from '../dashboard.module.css'

const STATUSES = ['running', 'idle', 'stop', 'breakdown'] as const
const ICON: Record<string, LucideIcon> = { [TYPE_DUMP_TRUCK]: Truck, [TYPE_WATER_TRUCK]: Droplets, [TYPE_FUEL_TRUCK]: Fuel }

interface Props {
  rows: FleetTypeRow[]
  /** Dipanggil saat angka status diklik (membuka daftar unit tipe + status itu). */
  onSelect: (type: string, status: (typeof STATUSES)[number]) => void
}

export default function FleetByType({ rows, onSelect }: Props) {
  if (!rows.some((r) => r.total)) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data asset" />
  return (
    <div className={styles.typeGrid}>
      {rows.map((r) => {
        const Icon = ICON[r.type] ?? Truck
        return (
          <div key={r.type} className={styles.typeCard}>
            <div className={styles.typeHead}>
              <span className={styles.typeIcon}><Icon size={18} /></span>
              <span className={styles.typeName}>{r.label}</span>
              <span className={styles.typeTotal}>{r.total} asset · {r.online} online</span>
            </div>
            <div className={styles.statusBar}>
              {STATUSES.filter((k) => r[k]).map((k) => (
                <span key={k} title={`${equipmentStatusLabel[k]}: ${r[k]}`} style={{ width: `${(r[k] / r.total) * 100}%`, background: equipmentStatusColor[k] }} />
              ))}
            </div>
            <div className={styles.typeStatuses}>
              {STATUSES.map((k) => (
                <button key={k} type="button" className={`${styles.statusItem} ${styles.statusClickable}`} onClick={() => onSelect(r.type, k)}>
                  <span className={styles.statusDot} style={{ background: equipmentStatusColor[k] }} />
                  <div>
                    <div className={styles.statusCount}>{r[k]}</div>
                    <div className={styles.statusName}>{equipmentStatusLabel[k]}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
