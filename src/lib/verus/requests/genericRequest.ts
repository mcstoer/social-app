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

async function createGenericRequest(
  verusIdInterface: VerusIdInterface,
  ordinals: OrdinalVDXFObject[],
  encryptResponseToAddress: SaplingPaymentAddress,
) {
  const isTestnet = DEFAULT_CHAIN === 'VRSCTEST'

  const params: GenericRequestInterface = {
    requestID: generateRequestID(),
    createdAt: new BN((Date.now() / 1000).toFixed(0)),
    responseURIs: RESPONSE_URIS,
    details: ordinals,
    appOrDelegatorID: CompactIAddressObject.fromAddress(
      VERUSSKY_APP_ID,
      DEFAULT_CHAIN,
    ),
    encryptResponseToAddress,
    flags: isTestnet
      ? GenericRequest.BASE_FLAGS.or(GenericRequest.FLAG_IS_TESTNET)
      : GenericRequest.BASE_FLAGS,
  }

  return await verusIdInterface.createGenericRequest(params)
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
