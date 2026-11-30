import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { rainSlipperyApi } from '@/services/api/daily.api'
import { activeWeatherAreas } from '@/utils/weather'

import { useProjectKey } from './useProjectKey'

/** Area peta yang sedang hujan / licin (jam Start sudah diinput, Stop belum). Diperiksa ulang tiap 30 detik. */
export function useWeatherAreas() {
  const { pid, key } = useProjectKey('weather-active')
  const q = useQuery({
    queryKey: key,
    enabled: !!pid,
    refetchInterval: 30_000,
    queryFn: () => rainSlipperyApi.active(pid!),
  })
  return useMemo(() => activeWeatherAreas(q.data ?? []), [q.data])
}
