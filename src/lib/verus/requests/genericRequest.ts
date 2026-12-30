import BN from 'bn.js'
import {
  CompactIAddressObject,
  GenericRequest,
  type GenericRequestInterface,
  type OrdinalVDXFObject,
  type SaplingPaymentAddress,
} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {generateRequestID} from '#/lib/verus/addresses'
import {generateEncryptionChannel} from '#/lib/verus/requests/encryptionChannel'
import {RESPONSE_URIS, signGenericRequest} from '#/lib/verus/requests/transport'
import {DEFAULT_CHAIN, VERUSSKY_APP_ID} from '#/env/verussky'

function getBaseParams(ordinals: OrdinalVDXFObject[]): GenericRequestInterface {
  const isTestnet = DEFAULT_CHAIN === 'VRSCTEST'

  return {
    createdAt: new BN((Date.now() / 1000).toFixed(0)),
    details: ordinals,
    flags: isTestnet
      ? GenericRequest.BASE_FLAGS.or(GenericRequest.FLAG_IS_TESTNET)
      : GenericRequest.BASE_FLAGS,
  }
}

async function createGenericRequest(
  verusIdInterface: VerusIdInterface,
  ordinals: OrdinalVDXFObject[],
  encryptResponseToAddress: SaplingPaymentAddress,
) {
  return await verusIdInterface.createGenericRequest({
    ...getBaseParams(ordinals),
    requestID: generateRequestID(),
    responseURIs: RESPONSE_URIS,
    appOrDelegatorID: CompactIAddressObject.fromAddress(
      VERUSSKY_APP_ID,
      DEFAULT_CHAIN,
    ),
    encryptResponseToAddress,
  })
}

export interface SignedGenericRequest {
  request: GenericRequest
  requestIvk: Buffer
}

/**
 * Creates a generic request with a new encryption channel for the response and
 * then signs it.
 */
export async function createAndSignGenericRequest(
  verusIdInterface: VerusIdInterface,
  ordinals: OrdinalVDXFObject[],
): Promise<SignedGenericRequest> {
  const {address, ivk} = await generateEncryptionChannel()
  const request = await createGenericRequest(
    verusIdInterface,
    ordinals,
    address,
  )
  return {
    request: await signGenericRequest(verusIdInterface, request),
    requestIvk: ivk,
  }
}

/**
 * For requests that get no response, like payments, leave out the request ID so
 * we don't wait for a response.
 */
export async function createAndSignOneWayRequest(
  verusIdInterface: VerusIdInterface,
  ordinals: OrdinalVDXFObject[],
): Promise<GenericRequest> {
  const request = await verusIdInterface.createGenericRequest(
    getBaseParams(ordinals),
  )
  return await signGenericRequest(verusIdInterface, request)
}
