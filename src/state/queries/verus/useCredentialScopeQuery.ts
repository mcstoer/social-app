import {useQuery} from '@tanstack/react-query'

import {getCredentialScope} from '#/lib/verus/requests/transport'
import {STALE} from '#/state/queries'

const useCredentialScopeQueryKeyRoot = 'credential-scope'

export const createCredentialScopeQueryKey = () => [
  useCredentialScopeQueryKeyRoot,
]

/**
 * Gets the identity to scope saved credentials based on the platform.
 */
export function useCredentialScopeQuery() {
  return useQuery({
    staleTime: STALE.MINUTES.THIRTY,
    queryKey: createCredentialScopeQueryKey(),
    queryFn: getCredentialScope,
  })
}
