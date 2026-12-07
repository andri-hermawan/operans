// System Data → Equipment Master: kategori, tipe, merek, model, dan class. Kelimanya berbentuk sama (kode + nama),
// jadi satu pabrik halaman; tiap halaman hanya mengisi jenis dan judulnya. Hanya Super Admin yang mengubah (master dipakai semua project).
import { createEquipmentRef, listEquipmentRefs, updateEquipmentRef } from '@/services/api/equipmentRef.api'
import type { CrudConfig } from '@/types/crud.types'
import type { EquipmentRef, EquipmentRefKind } from '@/types/equipmentRef.types'
import CrudPage from '@/components/crud/CrudPage'
import { col } from '@/components/table/columns'

export function makeEquipmentRefPage(kind: EquipmentRefKind, title: string, exportName: string) {
  const config: CrudConfig<EquipmentRef> = {
    title,
    resource: 'organization',
    rowKey: 'id',
    queryKey: `ref-${kind}`,
    list: () => listEquipmentRefs(kind),
    columns: [
      col.code('code', 'Code', { mobile: 'title' }),
      col.text('name', 'Name'),
      col.active(),
      col.dateTime('created_at', 'Created At', { mobile: 'hide' }),
    ],
    form: {
      fields: [
        { name: 'code', label: 'Code', type: 'upper', required: true },
        { name: 'name', label: 'Name', required: true },
        { name: 'is_active', label: 'Aktif', type: 'switch', initial: true },
      ],
      create: (p) => createEquipmentRef(kind, p),
      update: (r, p) => updateEquipmentRef(kind, r.id, p),
    },
    exportName,
  }
  return function EquipmentRefPage() {
    return <CrudPage config={config} />
  }
}
