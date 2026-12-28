// Halaman cetak Rincian per asset (Dashboard bagian 7): ?date&shift&preview=1.
import { useSearchParams } from 'react-router-dom'

import { isOwnUnit, useDashboardData } from '@/hooks/useDashboardData'
import { useShifts } from '@/hooks/useShifts'
import { equipmentStatusLabel } from '@/utils/colors'
import { formatNumber, formatPlainDate } from '@/utils/format'

import PrintFrame from './PrintFrame'

const n = (v: number, d = 0) => (v ? formatNumber(v, d) : '-')
const cell = { border: '1px solid #cbd5e1', padding: '3px 6px', fontSize: 11 } as const
const num = { ...cell, textAlign: 'right' } as const
const HEAD = ['No', 'Asset ID', 'Status', 'PA (%)', 'Running (jam)', 'Idle (jam)', 'Breakdown (jam)', 'Ritase', 'Produksi (ton)', 'Avg / Max (km/h)', 'Jarak (km)', 'BBM turun (L)', 'Burn (km/L)', 'Alert']

export default function PrintDashboardUnitsPage() {
  const [params] = useSearchParams()
  const date = params.get('date') ?? undefined
  const shiftCode = params.get('shift') || undefined
  const { data: shifts = [] } = useShifts()
  const d = useDashboardData({ date, shift: shiftCode })
  const shift = shifts.find((s) => s.shift_code === shiftCode)
  // kode "-" = daftar unit belum termuat; tunggu dulu
  // unit mitra (DT8…) tidak ikut
  const rows = d.rows.filter((r) => r.code !== '-' && isOwnUnit(r.code))
  return (
    <PrintFrame
      title="Rincian per Asset"
      subtitle={(dt) => `Tanggal operasional ${formatPlainDate(dt)} · ${shift ? shift.shift_name : 'Semua shift'}`}
      loading={false}
      ready={!d.loading && rows.length > 0}
    >
      {() => (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#e2e8f0' }}>
              {HEAD.map((h) => (
                <th key={h} style={cell}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.code}>
                <td style={num}>{i + 1}</td>
                <td style={cell}><b>{r.code}</b></td>
                <td style={cell}>{equipmentStatusLabel[r.status] ?? r.status}</td>
                <td style={num}>{formatNumber(r.pa, 0)}</td>
                <td style={num}>{n(r.running, 2)}</td>
                <td style={num}>{n(r.idle, 2)}</td>
                <td style={num}>{n(r.breakdown, 2)}</td>
                <td style={num}>{n(r.ritase)}</td>
                <td style={num}>{n(r.production, 1)}</td>
                <td style={num}>{r.avg || r.max ? `${formatNumber(r.avg, 1)} / ${formatNumber(r.max, 0)}` : '-'}</td>
                <td style={num}>{n(r.mileage, 1)}</td>
                <td style={num}>{n(r.fuelUsed)}</td>
                <td style={num}>{n(r.burn, 2)}</td>
                <td style={num}>{r.alerts || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PrintFrame>
  )
}
