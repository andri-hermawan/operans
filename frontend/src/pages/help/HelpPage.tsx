// Help — jawaban pertanyaan dan istilah yang muncul di sistem, dikelompokkan per kelompok halaman.
// Isi ada di helpContent.ts. Kotak cari memeriksa semua kelompok sekaligus.
import { useMemo, useState } from 'react'
import { Collapse, Empty, Input, Tabs, Tag, Typography } from 'antd'
import { Search } from 'lucide-react'

import PageHeader from '@/components/ui/PageHeader'
import SectionCard from '@/components/ui/SectionCard'

import { HELP_GROUPS, type HelpGroup, type HelpItem } from './helpContent'

const matches = (it: HelpItem, q: string) => `${it.q} ${it.a.join(' ')}`.toLowerCase().includes(q)

function Answers({ items, groupTitle }: { items: HelpItem[]; groupTitle?: string }) {
  return (
    <Collapse
      accordion={false}
      items={items.map((it) => ({
        key: `${groupTitle ?? ''}${it.q}`,
        label: (
          <span>
            {groupTitle && <Tag color="blue">{groupTitle}</Tag>}
            <b>{it.q}</b>
          </span>
        ),
        children: it.a.map((p) => (
          <Typography.Paragraph key={p} style={{ marginBottom: 8 }}>
            {p}
          </Typography.Paragraph>
        )),
      }))}
    />
  )
}

function GroupPanel({ g }: { g: HelpGroup }) {
  return (
    <>
      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        Halaman: {g.pages}
      </Typography.Text>
      <Answers items={g.items} />
    </>
  )
}

export default function HelpPage() {
  const [text, setText] = useState('')
  const q = text.trim().toLowerCase()

  const found = useMemo(
    () => (q ? HELP_GROUPS.flatMap((g) => g.items.filter((it) => matches(it, q)).map((it) => ({ it, g }))) : []),
    [q],
  )

  return (
    <>
      <PageHeader title="Help" subtitle="Penjelasan istilah dan pertanyaan yang sering muncul, per kelompok halaman" />
      <SectionCard title="Cari penjelasan">
        <Input
          allowClear
          size="large"
          prefix={<Search size={16} />}
          placeholder="Ketik istilah, mis. PA, Loaded From, rest time, NIK…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ marginBottom: 16 }}
        />
        {q ? (
          found.length ? (
            <>
              <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                {found.length} hasil untuk “{text.trim()}”
              </Typography.Text>
              {found.map(({ it, g }) => (
                <div key={`${g.key}${it.q}`} style={{ marginBottom: 8 }}>
                  <Answers items={[it]} groupTitle={g.title} />
                </div>
              ))}
            </>
          ) : (
            <Empty description="Tidak ada penjelasan yang cocok. Coba kata lain." />
          )
        ) : (
          <Tabs
            tabPosition="top"
            items={HELP_GROUPS.map((g) => ({ key: g.key, label: `${g.title} (${g.items.length})`, children: <GroupPanel g={g} /> }))}
          />
        )}
      </SectionCard>
    </>
  )
}
