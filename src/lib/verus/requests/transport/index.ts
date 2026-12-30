import BN from 'bn.js'
import {
  CompactIAddressObject,
  type GenericRequest,
  type GenericResponse,
  HASH_TYPE_SHA256,
  ResponseURI,
  VerifiableSignatureData,
} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {processIAddress} from '#/lib/verus/addresses'
import {getRequestExpiresAt} from '#/lib/verus/requests/expiry'
import {
  expectInboxResponse,
  peekInboxResponse,
  removeInboxEntry,
} from '#/lib/verus/requests/responseInbox'
import {DEFAULT_CHAIN, VERUSSKY_APP_ID} from '#/env/verussky'

/*
 * Native talks to Verus Mobile directly through deep links. Requests are signed locally
 * with the app specific ID, and the wallet sends the response back by opening this URL.
 */

export const VERUS_RESPONSE_REDIRECT_URI = 'verussky://verus/response'

export const RESPONSE_URIS = [
  ResponseURI.fromUriString(
    VERUS_RESPONSE_REDIRECT_URI,
    ResponseURI.TYPE_REDIRECT,
  ),
]

/**
 * The identity that the saved credentials are scoped to. This doesn't need to be the signer
 * on native since we have an app specific ID that we delegate to.
 */
export function getCredentialScope(): Promise<string> {
  return Promise.resolve(VERUSSKY_APP_ID)
}

/** The i-address of the identity that signs requests from `EXPO_PUBLIC_SIGNING_ADDRESS`. */
function getSigningAddress(): string {
  const signingAddress = process.env.EXPO_PUBLIC_SIGNING_ADDRESS
  if (!signingAddress) {
    throw new Error('EXPO_PUBLIC_SIGNING_ADDRESS is not set')
  }
  return processIAddress(signingAddress, DEFAULT_CHAIN)
}

/**
 * Signs a request with the identity in `EXPO_PUBLIC_SIGNING_ADDRESS`, using
 * the WIF in `EXPO_PUBLIC_WIF`.
 */
export async function signGenericRequest(
  verusIdInterface: VerusIdInterface,
  request: GenericRequest,
): Promise<GenericRequest> {
  const signingAddress = getSigningAddress()
  // TEMP: Replace this with the app specific ID mechanism.
  const wif = process.env.EXPO_PUBLIC_WIF

  if (!wif) {
    throw new Error('EXPO_PUBLIC_WIF is not set')
  }

  request.signature = new VerifiableSignatureData({
    signatureVersion: new BN(2),
    hashType: HASH_TYPE_SHA256,
    systemID: CompactIAddressObject.fromAddress(
      processIAddress(DEFAULT_CHAIN, DEFAULT_CHAIN),
      DEFAULT_CHAIN,
    ),
    identityID: CompactIAddressObject.fromAddress(
      signingAddress,
      DEFAULT_CHAIN,
    ),
  })

  const signed = await verusIdInterface.signGenericRequest(request, wif)

  const requestId = signed.requestID?.toAddress()
  if (requestId) {
    expectInboxResponse(requestId, getRequestExpiresAt(signed))
  }

  return signed
}

/**
 * Gets the raw response for a request from the deep link inbox, or `null` if
 * the wallet hasn't sent it back yet.
 */
export function getRawResponse(
  requestId: string,
): Promise<GenericResponse | null> {
  return Promise.resolve(peekInboxResponse(requestId))
}

/**
 * Removes a request's response from the deep link inbox.
 */
export function removeRawResponse(requestId: string) {
  removeInboxEntry(requestId)
}
