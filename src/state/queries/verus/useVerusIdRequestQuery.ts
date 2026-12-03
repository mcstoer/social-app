import {useQuery} from '@tanstack/react-query'
import {type GenericRequest, GenericResponse} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {LOCAL_DEV_VSKY_SERVER} from '#/lib/constants'
import {decryptGenericResponse} from '#/lib/verus/requests/genericResponse'
import {useVerusService} from '#/state/preferences'

const RESPONSES_GET_ENDPOINT = `${LOCAL_DEV_VSKY_SERVER}/api/v2/responses/get`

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
  const response = await fetch(
    `${RESPONSES_GET_ENDPOINT}?requestId=${encodeURIComponent(requestId)}`,
  )

  // Occurs when the server hasn't received a response yet
  if (response.status === 204) {
    return null
  }

  if (!response.ok) {
    throw new Error('Failed to fetch VerusID request response')
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  const genericResponse = new GenericResponse()
  genericResponse.fromBuffer(buffer)

  const isValid = await verusIdInterface.verifyGenericResponse(genericResponse)

  if (!isValid) {
    throw new Error('Invalid VerusID request response')
  }

  if (!genericResponse.requestHash?.equals(request.getRawDataSha256())) {
    throw new Error('VerusID response does not match the request')
  }

  return await decryptGenericResponse(genericResponse, requestIvk)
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
