import { useEffect, useState } from 'react'
import { getApiUsage, subscribeApiUsage } from '@/lib/apiUsage'

export function useApiUsage() {
  const [total, setTotal] = useState(() => getApiUsage().total)
  useEffect(() => subscribeApiUsage((s) => setTotal(s.total)), [])
  return total
}
