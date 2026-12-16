// Halaman cetak Weighbridge Queue Duration (pratinjau ?preview=1 dari tombol "Cetak / PDF": ?date&shift&equipment).
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useCodeOf } from '@/hooks/useCodeOf'
import { WEIGHBRIDGE_FINDER } from '@/hooks/useHaulQueueReport'
import { useShifts } from '@/hooks/useShifts'
import { formatPlainDate } from '@/utils/format'
import { WB_LABEL } from '@/utils/weighbridgeQueue'
import HaulQueueReport, { WEIGHBRIDGE_LABELS } from '@/components/report/HaulQueueReport'

import PrintFrame from './PrintFrame'

export default function PrintReportWeighbridgeQueuePage() {
  const [params] = useSearchParams()
  const date = params.get('date') ?? undefined
  const shiftCode = params.get('shift') || undefined
  const equipmentId = params.get('equipment') || undefined
  const { data: shifts = [] } = useShifts()
  const codeOf = useCodeOf()
  const [loading, setLoading] = useState(true)
  const shift = shifts.find((s) => s.shift_code === shiftCode)
  return (
    <PrintFrame
      title="Weighbridge Queue Duration"
      subtitle={(d) =>
        `${WB_LABEL} · tanggal operasional ${formatPlainDate(d)} · ${shift ? `${shift.shift_name} (${shift.start_time}–${shift.end_time})` : 'Semua shift'}${equipmentId ? ` · ${codeOf(equipmentId)}` : ''}`
      }
      loading={false}
      ready={!loading}
    >
      {() => <HaulQueueReport finder={WEIGHBRIDGE_FINDER} labels={WEIGHBRIDGE_LABELS} date={date} shiftCode={shiftCode} equipmentId={equipmentId} onLoadingChange={setLoading} />}
    </PrintFrame>
  )
}
