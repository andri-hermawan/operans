import { useMemo, useState, type ReactNode } from 'react'
import { Alert, Button, Card, Empty, Grid, Input, List, Space, Table, type TableColumnsType } from 'antd'
import { Download, RefreshCw, Search } from 'lucide-react'

import { errorMessage } from '@/services/http/ApiError'
import type { DataTableProps } from '@/types/table.types'
import { downloadExcel } from '@/utils/excel'
import { dayjs } from '@/utils/time'
import { text } from '@/utils/format'
import styles from '@/components/components.module.css'

import { valueOf } from './columns'

const keyOf = <T,>(rowKey: DataTableProps<T>['rowKey'], row: T) =>
  typeof rowKey === 'function' ? rowKey(row) : String(row[rowKey])

/** Tabel standar: pencarian, urut, halaman, ekspor Excel, galat + coba lagi, tampilan kartu di HP. */
export default function DataTable<T>(p: DataTableProps<T>) {
  const screens = Grid.useBreakpoint()
  const mobile = screens.md === false
  const [q, setQ] = useState('')
  const [exporting, setExporting] = useState(false)

  const filtered = useMemo(() => {
    const rows = p.rows ?? []
    const term = q.trim().toLowerCase()
    if (!term) return rows
    return rows.filter((r) => p.columns.some((c) => String(valueOf(c, r) ?? '').toLowerCase().includes(term)))
  }, [p.rows, p.columns, q])

  // Mode kelompok: baris diurut per kelompok, lalu satu baris total di bawah tiap kelompok
  type Item = { __total: true; key: string; rows: T[] } | { __total?: false; row: T; no: number }
  const items = useMemo<Item[] | undefined>(() => {
    const g = p.group
    if (!g) return undefined
    const by = new Map<string, T[]>()
    for (const r of filtered) by.set(g.by(r), [...(by.get(g.by(r)) ?? []), r])
    const out: Item[] = []
    let no = 0
    for (const key of [...by.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
      const rows = by.get(key)!
      rows.forEach((row) => out.push({ row, no: no++ }))
      out.push({ __total: true, key, rows })
    }
    return out
  }, [filtered, p.group])

  const doExport = async () => {
    setExporting(true)
    try {
      const cols = p.columns.filter((c) => c.exportable !== false)
      const g = p.group
      if (g && items) {
        // sama dengan tabel: baris per kelompok + baris total di bawahnya
        await downloadExcel(p.exportName!, [
          {
            name: p.exportName!,
            rows: items as never[],
            columns: cols.map((c) => ({
              header: c.title,
              numFmt: c.numFmt,
              value: (r: never) => {
                const it = r as Item
                if (!it.__total) return valueOf(c, it.row)
                return c.key === g.labelColumn ? 'Total' : (g.totalValues?.[c.key]?.(it.rows) ?? '')
              },
            })),
          },
        ])
        return
      }
      await downloadExcel(p.exportName!, [{ name: p.exportName!, rows: filtered as never[], columns: cols.map((c) => ({ header: c.title, numFmt: c.numFmt, value: (r: never) => valueOf(c, r as T) })) }])
    } finally {
      setExporting(false)
    }
  }

  const toolbar = (
    <div className={styles.tableToolbar}>
      <Space wrap>
        {p.searchable && (
          <Input allowClear prefix={<Search size={14} />} placeholder="Cari..." value={q} onChange={(e) => setQ(e.target.value)} style={{ width: mobile ? '100%' : 240 }} />
        )}
        {p.toolbar}
      </Space>
      <Space wrap>
        {p.onRetry && p.updatedAt ? <span style={{ fontSize: 12, color: '#64748b' }}>Diperbarui {dayjs(p.updatedAt).format('HH:mm:ss')}</span> : null}
        {p.onRetry && <Button icon={<RefreshCw size={14} />} onClick={() => p.onRetry?.()} loading={p.loading}>Refresh</Button>}
        {p.exportName && (
          <Button icon={<Download size={14} />} onClick={doExport} loading={exporting} disabled={!filtered.length}>Export Excel</Button>
        )}
      </Space>
    </div>
  )

  const errorBox = p.error ? (
    <Alert type="error" showIcon title={errorMessage(p.error)} action={p.onRetry && <Button size="small" onClick={p.onRetry}>Coba lagi</Button>} style={{ marginBottom: 12 }} />
  ) : null

  if (mobile) {
    const titleCol = p.columns.find((c) => c.mobile === 'title') ?? p.columns.find((c) => c.key !== '__no')
    const fields = p.columns.filter((c) => c !== titleCol && c.mobile !== 'hide')
    return (
      <Card size="small">
        {toolbar}
        {errorBox}
        <List
          loading={p.loading}
          dataSource={filtered}
          rowKey={(r) => keyOf(p.rowKey, r)}
          pagination={filtered.length > (p.pageSize ?? 25) ? { pageSize: p.pageSize ?? 25, size: 'small', align: 'center' } : false}
          locale={{ emptyText: <Empty description="Tidak ada data" /> }}
          renderItem={(r, i) => (
            <Card size="small" className={styles.mobileCard} onClick={() => p.onRowClick?.(r)} style={{ marginBottom: 8 }}>
              {titleCol && <div className={styles.mobileTitle}>{titleCol.render ? titleCol.render(r, i) : text(valueOf(titleCol, r))}</div>}
              {fields.map((c) => (
                <div key={c.key} className={styles.mobileRow}>
                  <span className={styles.mobileLabel}>{c.title}</span>
                  <span className={styles.mobileValue}>{c.render ? c.render(r, i) : text(valueOf(c, r))}</span>
                </div>
              ))}
              {p.actions && <div className={styles.mobileActions} onClick={(e) => e.stopPropagation()}>{p.actions(r)}</div>}
            </Card>
          )}
        />
      </Card>
    )
  }

  const columns: TableColumnsType<T> = p.columns.map((c) => ({
    key: c.key,
    title: c.title,
    width: c.width,
    align: c.align,
    fixed: c.fixed,
    ellipsis: false,
    sorter: c.sortable && !p.group
      ? (a: T, b: T) => {
          const x = valueOf(c, a)
          const y = valueOf(c, b)
          if (x == null) return -1
          if (y == null) return 1
          return x instanceof Date && y instanceof Date ? x.getTime() - y.getTime() : typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id')
        }
      : undefined,
    render: (_: unknown, r: T, i: number) => (c.render ? c.render(r, i) : text(valueOf(c, r))),
  }))
  if (p.actions) columns.push({ key: '__actions', title: 'Actions', fixed: 'right', width: 110, align: 'center', render: (_: unknown, r: T) => p.actions!(r) })

  // Mode kelompok: kolom dibungkus agar baris total memakai isi sendiri
  const groupColumns: TableColumnsType<Item> | undefined =
    p.group &&
    columns.map((col) => ({
      ...col,
      render: (_: unknown, it: Item) => {
        if (it.__total) {
          const g = p.group!
          const key = String(col.key)
          if (key === g.labelColumn) return <div style={{ textAlign: 'right' }}><b>Total</b></div>
          const t = g.totals[key]
          return t ? <b>{t(it.rows)}</b> : null
        }
        return (col.render as (v: unknown, r: T, i: number) => ReactNode)(undefined, it.row, it.no)
      },
    })) as TableColumnsType<Item>

  return (
    <Card size="small">
      {toolbar}
      {errorBox}
      {items && groupColumns ? (
        <Table<Item>
          size="small"
          columns={groupColumns}
          dataSource={items}
          rowKey={(it) => (it.__total ? `total:${it.key}` : keyOf(p.rowKey, it.row))}
          loading={p.loading}
          scroll={{ x: 'max-content', y: p.scrollY }}
          rowClassName={(it) => (it.__total ? styles.groupTotalRow : '')}
          locale={{ emptyText: <Empty description="Tidak ada data" /> }}
          pagination={{
            defaultPageSize: 50,
            showSizeChanger: true,
            pageSizeOptions: [25, 50, 100, 200],
          }}
        />
      ) : (
      <Table<T>
        size="small"
        columns={columns}
        dataSource={filtered}
        rowKey={(r) => keyOf(p.rowKey, r)}
        loading={p.loading}
        scroll={{ x: 'max-content', y: p.scrollY }}
        onRow={p.onRowClick ? (r) => ({ onClick: () => p.onRowClick!(r), style: { cursor: 'pointer' } }) : undefined}
        locale={{ emptyText: <Empty description="Tidak ada data" /> }}
        pagination={{
          defaultPageSize: p.pageSize ?? 25,
          showSizeChanger: true,
          pageSizeOptions: [10, 25, 50, 100],
          showTotal: (total, [from, to]) => `${from}–${to} dari ${total} data`,
        }}
      />
      )}
    </Card>
  )
}
