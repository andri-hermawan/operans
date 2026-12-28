// Halaman cetak Sisa fuel di tangki (Dashboard bagian 5): ?date&shift&preview=1.
// Urutan: Tunda Isi, Disarankan Isi, lalu unit tanpa data fuel.
import { useShifts } from '@/hooks/useShifts'
import { useDashboardData } from '@/hooks/useDashboardData'
import { REFILL_MAX_LITER, refillAdvice, sortForPrint } from '@/pages/dashboard/components/fuelRefill'
import { equipmentStatusLabel } from '@/utils/colors'
import { formatNumber, formatPlainDate } from '@/utils/format'
import { toLocal } from '@/utils/time'

import PrintFrame from './PrintFrame'
import { useSearchParams } from 'react-router-dom'

const n = (v: number | null, d = 0) => (v == null || v === 0 ? '-' : formatNumber(v, d))
const cell = { border: '1px solid #cbd5e1', padding: '3px 6px', fontSize: 11 } as const
const num = { ...cell, textAlign: 'right' } as const

export default function PrintDashboardFuelPage() {
  const [params] = useSearchParams()
  const date = params.get('date') ?? undefined
  const shiftCode = params.get('shift') || undefined
  const { data: shifts = [] } = useShifts()
  const d = useDashboardData({ date, shift: shiftCode })
  const shift = shifts.find((s) => s.shift_code === shiftCode)
  const rows = sortForPrint(d.fuelTank)
  return (
    <PrintFrame
      title="Sisa Fuel di Tangki"
      subtitle={(dt) => `Tanggal operasional ${formatPlainDate(dt)} · ${shift ? shift.shift_name : 'Semua shift'}`}
      loading={false}
      ready={!d.loading && rows.length > 0}
    >
      {() => (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#e2e8f0' }}>
              {['No', 'Asset ID', 'Status', 'Sisa (L)', 'Level', 'Awal (L)', 'In (L)', 'Out (L)', `Ref (>${REFILL_MAX_LITER} L)`, 'L/jam', 'Jarak (km)', 'Lokasi', 'Operator', 'Update'].map((h) => (
                <th key={h} style={cell}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td style={num}>{i + 1}</td>
                <td style={cell}><b>{r.code}</b></td>
                <td style={cell}>{equipmentStatusLabel[r.status] ?? r.status}</td>
                <td style={num}>{r.liter == null ? '-' : <b>{formatNumber(r.liter, 0)}</b>}</td>
                <td style={num}>{r.percent == null ? '-' : `${formatNumber(r.percent, 0)}%`}</td>
                <td style={num}>{n(r.startLiter)}</td>
                <td style={num}>{r.filled ? `+${formatNumber(r.filled, 0)}` : '-'}</td>
                <td style={num}>{r.used ? `-${formatNumber(r.used, 0)}` : '-'}</td>
                <td style={cell}>{refillAdvice(r.liter) || '-'}</td>
                <td style={num}>{n(r.lph, 1)}</td>
                <td style={num}>{n(r.mileage, 1)}</td>
                <td style={cell}>{r.location ?? '-'}</td>
                <td style={cell}>{r.operator ?? '-'}</td>
                <td style={cell}>{r.lastEventAt ? toLocal(r.lastEventAt).format('HH:mm') : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </PrintFrame>
  )
}
