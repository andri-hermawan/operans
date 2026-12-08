// Aktivitas terkini tangki: solar masuk (In, hijau) dan keluar (Out, biru), paling baru di atas. Tanpa kode equipment.
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'

import { brand } from '@/utils/colors'
import { formatNumber } from '@/utils/format'

import type { FuelActivity } from '../useFuelStorageDummy'
import styles from '../fuelStorage.module.css'

export default function ActivityFeed({ items }: { items: FuelActivity[] }) {
  return (
    <div className={styles.feed}>
      {items.map((a) => {
        const isIn = a.type === 'in'
        const color = isIn ? brand.success : brand.info
        const Icon = isIn ? ArrowDownToLine : ArrowUpFromLine
        return (
          <div key={a.id} className={styles.feedItem}>
            <span className={styles.feedBadge} style={{ background: `${color}1f`, color }}><Icon size={18} /></span>
            <b className={styles.feedBody} style={{ color }}>{isIn ? 'In' : 'Out'}</b>
            <div className={styles.feedRight}>
              <b style={{ color }}>{isIn ? '+' : '-'}{formatNumber(a.liters, 0)} L</b>
              <span className={styles.feedMeta}>{a.time}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
