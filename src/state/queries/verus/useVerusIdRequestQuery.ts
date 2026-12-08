import {useQuery} from '@tanstack/react-query'
import {
  type GenericRequest,
  type GenericResponse,
} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {isRequestExpired} from '#/lib/verus/requests/expiry'
import {decryptGenericResponse} from '#/lib/verus/requests/genericResponse'
import {getRequiredSigner} from '#/lib/verus/requests/requiredSigner'
import {getRawResponse, removeRawResponse} from '#/lib/verus/requests/transport'
import {useVerusService} from '#/state/preferences'

export async function getVerusIdRequestResponse({
  request,
  requestIvk,
  verusIdInterface,
}: {
  request: GenericRequest
  requestIvk: Buffer
  verusIdInterface: VerusIdInterface
}): Promise<GenericResponse | null> {
  const requestId = getRequestId(request)
  const genericResponse = await getRawResponse(requestId)

  if (!genericResponse) {
    // Stops any polling for this request
    if (isRequestExpired(request)) {
      removeRawResponse(requestId)
      throw new Error('The VerusID request expired')
    }
    return null
  }

  try {
    const isValid =
      await verusIdInterface.verifyGenericResponse(genericResponse)

    if (!isValid) {
      throw new Error('Invalid VerusID request response')
    }

    if (isRequestExpired(request)) {
      throw new Error('The VerusID request expired')
    }

    if (!genericResponse.requestHash?.equals(request.getRawDataSha256())) {
      throw new Error('VerusID response does not match the request')
    }

    const requiredSigner = getRequiredSigner(request)
    if (
      requiredSigner &&
      genericResponse.signature?.identityID?.toIAddress() !== requiredSigner
    ) {
      throw new Error('VerusID response is not signed by the required VerusID')
    }

    return await decryptGenericResponse(genericResponse, requestIvk)
  } finally {
    removeRawResponse(requestId)
  }
}

export function getRequestId(request: GenericRequest | null) {
  return request?.requestID?.toAddress() ?? ''
}

export const createVerusIdRequestQueryKey = (requestId: string) => [
  'verusid-request',
  requestId,
]

export function useVerusIdRequestQuery({
  request,
  requestIvk,
  enabled = true,
}: {
  request: GenericRequest | null
  requestIvk: Buffer | null
  enabled?: boolean
}) {
  const {verusIdInterface} = useVerusService()
  const requestId = getRequestId(request)
  return useQuery({
    enabled: !!request && !!requestId && !!requestIvk && enabled !== false,
    queryKey: createVerusIdRequestQueryKey(requestId),
    queryFn: async () => {
      return await getVerusIdRequestResponse({
        request: request!,
        requestIvk: requestIvk!,
        verusIdInterface,
      })
    },
    refetchInterval: query => {
      return query.state.data || query.state.error ? false : 1000
    },
    staleTime: query => (query.state.data ? Infinity : 0),
    retry: false,
  })
}
