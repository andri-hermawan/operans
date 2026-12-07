// Master pilihan equipment: kategori, tipe, merek, model, class (core-api).
import { core } from '@/services/http/client'
import type { ListResponse } from '@/types/api.types'
import type { EquipmentRef, EquipmentRefKind } from '@/types/equipmentRef.types'

/** activeOnly = hanya yang aktif (untuk pilihan di form). */
export const listEquipmentRefs = async (kind: EquipmentRefKind, activeOnly = false) =>
  (await core.get<ListResponse<EquipmentRef>>(`/api/v1/${kind}`, { params: { active: activeOnly || undefined } })).data
export const createEquipmentRef = (kind: EquipmentRefKind, body: Record<string, unknown>) => core.post(`/api/v1/${kind}`, body)
export const updateEquipmentRef = (kind: EquipmentRefKind, id: string, body: Record<string, unknown>) => core.patch(`/api/v1/${kind}/${id}`, body)
