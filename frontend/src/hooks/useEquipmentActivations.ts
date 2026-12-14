import { useQuery } from '@tanstack/react-query'

import { activationApi } from '@/services/api/daily.api'

import { useProjectKey } from './useProjectKey'

/** Equipment Activation satu tanggal operasional (status Active / Non Active + remarks per unit). */
export function useEquipmentActivations(date: string | undefined) {
  const { pid, key } = useProjectKey('equipment-activations-dashboard', date)
  return useQuery({
    queryKey: key,
    enabled: !!pid && !!date,
    queryFn: () => activationApi.list(pid!, date),
    staleTime: 60_000,
  })
}
