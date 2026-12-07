// System Data → Equipment.
import { createEquipment, listEquipment, updateEquipment } from '@/services/api/equipment.api'
import { listEquipmentRefs } from '@/services/api/equipmentRef.api'
import type { CrudConfig } from '@/types/crud.types'
import type { Equipment } from '@/types/equipment.types'
import type { EquipmentRefKind } from '@/types/equipmentRef.types'
import CrudPage from '@/components/crud/CrudPage'
import { col } from '@/components/table/columns'


/** Pilihan dari master (System Data → Equipment Master): value = id, tampilan = nama saja; hanya yang aktif. */
const refOptions = (kind: EquipmentRefKind) => ({
  key: `equipment-ref-options-${kind}`,
  load: async () => (await listEquipmentRefs(kind, true)).map((r) => ({ value: r.id, label: r.name })),
})

const equipmentConfig: CrudConfig<Equipment> = {
  title: 'Equipment',
  resource: 'master',
  rowKey: 'id',
  queryKey: 'equipment-master',
  list: (_f, ctx) => listEquipment(ctx.projectId, true),
  columns: [
    col.code('equipment_code', 'Unit Code', { mobile: 'title' }),
    col.text('equipment_alias', 'Alias'),
    col.text('equipment_category', 'Category'),
    col.text('equipment_type', 'Type'),
    col.text('brand', 'Brand'),
    col.text('model', 'Model'),
    col.text('class', 'Class'),
    col.active(),
    col.dateTime('created_at', 'Created At', { mobile: 'hide' }),
  ],
  form: {
    width: 560,
    fields: [
      { name: 'equipment_code', label: 'Unit Code', type: 'upper', required: true },
      { name: 'equipment_alias', label: 'Alias' },
      { name: 'equipment_category_id', label: 'Category', type: 'select', options: refOptions('equipment-categories'), required: true },
      { name: 'equipment_type_id', label: 'Type', type: 'select', options: refOptions('equipment-types') },
      { name: 'equipment_brand_id', label: 'Brand', type: 'select', options: refOptions('equipment-brands') },
      { name: 'equipment_model_id', label: 'Model', type: 'select', options: refOptions('equipment-models') },
      { name: 'equipment_class_id', label: 'Class', type: 'select', options: refOptions('equipment-classes') },
      { name: 'is_active', label: 'Aktif', type: 'switch', initial: true },
    ],
    create: (p, ctx) => createEquipment({ ...p, project_id: ctx.projectId }),
    update: (r, p) => updateEquipment(r.id, p),
  },
  exportName: 'equipment',
}

export default function EquipmentPage() {
  return <CrudPage config={equipmentConfig} />
}
