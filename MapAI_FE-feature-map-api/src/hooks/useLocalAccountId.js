import { useAuth } from './useAuth'

export function useLocalAccountId() {
  return useAuth().user?.id ?? null
}
