import {
  GenericRequest,
  GenericResponse,
  ResponseURI,
} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {LOCAL_DEV_VSKY_SERVER} from '#/lib/constants'

/*
 * On web, the signing server signs requests, and the wallet POSTs its response
 * to the server for the app to poll.
 */

const RESPONSES_ENDPOINT = `${LOCAL_DEV_VSKY_SERVER}/api/v2/responses`
const RESPONSES_GET_ENDPOINT = `${LOCAL_DEV_VSKY_SERVER}/api/v2/responses/get`
const SIGNING_ENDPOINT = `${LOCAL_DEV_VSKY_SERVER}/api/v2/signing`
const SERVICE_INFO_ENDPOINT = `${LOCAL_DEV_VSKY_SERVER}/api/v1/service-info`

/**
 * The identity that the saved credentials are scoped the one the signing server
 * signs requests. This is because unless running the signing server locally, the
 * delegation to VerusSky@ may not be available.
 *
 * TODO: Subject to change in the future.
 */
export async function getCredentialScope(): Promise<string> {
  const res = await fetch(SERVICE_INFO_ENDPOINT)
  if (!res.ok) {
    throw new Error('Unable to fetch signing service information')
  }
  const data = (await res.json()) as {signingAddress: string}
  return data.signingAddress
}

export const RESPONSE_URIS = [
  ResponseURI.fromUriString(RESPONSES_ENDPOINT, ResponseURI.TYPE_POST),
]

/** Signs a request with the signing server. */
export async function signGenericRequest(
  _verusIdInterface: VerusIdInterface,
  request: GenericRequest,
): Promise<GenericRequest> {
  const response = await fetch(SIGNING_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
    },
    body: new Uint8Array(request.toBuffer()),
  })

  if (!response.ok) {
    throw new Error(`Signing request failed: ${response.status}`)
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  const signed = new GenericRequest()
  signed.fromBuffer(buffer)
  return signed
}

/**
 * Gets the raw response for a request from the server, or `null` if the wallet
 * hasn't sent it yet.
 */
export async function getRawResponse(
  requestId: string,
): Promise<GenericResponse | null> {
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
  return genericResponse
}

/** On web the signing server keeps the responses, unlike native. */
export function removeRawResponse(_requestId: string) {}
