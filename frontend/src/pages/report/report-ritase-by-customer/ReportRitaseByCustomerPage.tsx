// Report → Ritase Hauling per Customer (dari tiket timbangan): harian, semua shift atau satu shift, dikelompokkan per customer.
import { Alert, Button, Spin } from 'antd'
import { useState } from 'react'
import { Download, Printer } from 'lucide-react'

import { errorMessage } from '@/services/http/ApiError'
import { useRitaseByCustomer } from '@/hooks/useRitaseByCustomer'
import { useShifts } from '@/hooks/useShifts'
import { useSlotFilters } from '@/hooks/useSlotFilters'
import { appUrl } from '@/utils/basePath'
import type { ExcelSheet } from '@/types/excel.types'
import { downloadExcel } from '@/utils/excel'
import { formatPlainDate } from '@/utils/format'
import FilterBar from '@/components/filters/FilterBar'
import BackToReports from '@/components/report/BackToReports'
import RitaseByCustomerReport, { customerTitle, ritaseMatrix } from '@/components/report/RitaseByCustomerReport'
import PageHeader from '@/components/ui/PageHeader'

/** Satu baris Excel: unit (atau baris total) dengan jumlah ritase per customer. */
type ExcelRow = { no: number | ''; unit: string; counts: number[]; total: number | '' }

export default function ReportRitaseByCustomerPage() {
  const [exporting, setExporting] = useState(false)
  const { values, set } = useSlotFilters()
  const shifts = useShifts()
  const { data, isLoading, error } = useRitaseByCustomer(values.date, values.shift)
  const shift = shifts.data?.find((s) => s.shift_code === values.shift)

  // Excel: sama dengan tabel (NO, CN UNIT, kolom per customer) + kolom total per unit dan baris total di bawahnya
  const doExport = async () => {
    setExporting(true)
    try {
      const m = ritaseMatrix(data ?? [])
      const sum = (c: string) => m.units.reduce((t, u) => t + (m.perUnit.get(u)?.get(c) ?? 0), 0)
      const rows: ExcelRow[] = [
        ...m.units.map((u, i) => {
          const counts = m.customers.map((c) => m.perUnit.get(u)?.get(c) ?? 0)
          return { no: i + 1, unit: u, counts, total: counts.reduce((a, b) => a + b, 0) }
        }),
        { no: '', unit: `Total Ritase ${shift ? shift.shift_name : 'Semua Shift'}`, counts: m.customers.map(sum), total: m.grand },
        { no: '', unit: `Total DT Run ${shift ? shift.shift_name : 'Semua Shift'}`, counts: m.customers.map(() => 0), total: m.running },
      ]
      const sheet: ExcelSheet<ExcelRow> = {
        name: 'Ritase per Customer',
        rows,
        columns: [
          { header: 'NO', value: (r) => r.no },
          { header: 'CN UNIT', value: (r) => r.unit },
          ...m.customers.map((c, i) => ({ header: customerTitle(c), value: (r: ExcelRow) => (r.unit.startsWith('Total DT Run') ? '' : r.counts[i]) })),
          { header: 'TOTAL', value: (r) => r.total },
        ],
      }
      await downloadExcel(`ritase_hauling_per_customer_${values.date}_${values.shift ?? 'semua-shift'}`, [sheet as ExcelSheet<unknown>])
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Ritase Hauling per Customer"
        subtitle={values.date ? `Tiket timbangan · ${formatPlainDate(values.date)} · ${shift ? shift.shift_name : 'Semua shift'}` : undefined}
        extra={
          <>
            <Button icon={<Download size={14} />} onClick={doExport} loading={exporting} disabled={!data?.length}>Export Excel</Button>
            <Button icon={<Printer size={14} />} onClick={() => window.open(appUrl(`/print/report-ritase-by-customer?date=${values.date ?? ''}&shift=${values.shift ?? ''}&preview=1`), '_blank')}>Cetak / PDF</Button>
            <BackToReports />
          </>
        }
      />
      <div style={{ marginBottom: 12 }}>
        <FilterBar fields={[{ type: 'date' }, { type: 'shift', allowAll: true }]} values={values} onChange={set} />
      </div>
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} title={errorMessage(error)} />}
      {isLoading ? <Spin style={{ display: 'block', margin: 60 }} /> : <RitaseByCustomerReport rows={data ?? []} totalLabel={shift ? shift.shift_name : 'Semua Shift'} />}
    </>
  )
}
