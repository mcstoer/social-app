import {afterEach, beforeEach, describe, expect, it, jest} from '@jest/globals'
import {
  BigNumber,
  GenericRequest,
  SaplingPaymentAddress,
  toIAddress,
} from 'verus-typescript-primitives'

import {generateAppEncryptionRequestOrdinal} from '#/lib/verus/requests/details/appEncryptionDetail'
import {generateAuthenticationRequestOrdinal} from '#/lib/verus/requests/details/authDetail'
import {createAndSignGenericRequest} from '#/lib/verus/requests/genericRequest'
import {expectInboxResponse} from '#/lib/verus/requests/responseInbox'
import {makeTestIdInterface, TEST_WIF} from '#/lib/verus/requests/testUtils'
import {signGenericRequest as signOnWeb} from '#/lib/verus/requests/transport/index.web'
import {VERUSSKY_APP_ID} from '#/env/verussky'

const mockChannel = {
  address: new SaplingPaymentAddress({
    d: Buffer.alloc(11, 1),
    pkD: Buffer.alloc(32, 2),
  }),
  ivk: Buffer.alloc(32, 3),
}

jest.mock('#/lib/verus/requests/encryptionChannel', () => ({
  generateEncryptionChannel: () => Promise.resolve(mockChannel),
}))

jest.mock('#/lib/verus/requests/responseInbox', () => ({
  expectInboxResponse: jest.fn(),
}))

beforeEach(() => {
  jest.clearAllMocks()
  process.env.EXPO_PUBLIC_SIGNING_ADDRESS = 'Signer@'
  process.env.EXPO_PUBLIC_WIF = TEST_WIF
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('createAndSignGenericRequest', () => {
  it('creates a signed request that the wallet can reply to', async () => {
    const idInterface = makeTestIdInterface('VRSCTEST')
    const ordinals = [
      generateAuthenticationRequestOrdinal(),
      (await generateAppEncryptionRequestOrdinal()).ordinal,
    ]

    const signed = await createAndSignGenericRequest(idInterface, ordinals)
    const request = GenericRequest.fromWalletDeeplinkUri(
      signed.request.toWalletDeeplinkUri(),
    )

    expect(request.details.map(d => d.toBuffer().toString('hex'))).toEqual(
      ordinals.map(o => o.toBuffer().toString('hex')),
    )
    expect(request.isTestnet()).toBe(true)
    expect(request.requestID?.toIAddress()).toBeTruthy()
    expect(request.appOrDelegatorID?.toIAddress()).toBe(VERUSSKY_APP_ID)
    expect(request.responseURIs?.map(uri => uri.getUriString())).toEqual([
      'verussky://verus/response',
    ])
    expect(request.encryptResponseToAddress?.toAddressString()).toBe(
      mockChannel.address.toAddressString(),
    )
    expect(signed.requestIvk).toBe(mockChannel.ivk)
    expect(request.signature?.identityID.toIAddress()).toBe(
      toIAddress('Signer@', 'VRSCTEST'),
    )
    expect(await idInterface.verifyGenericRequest(request)).toBe(true)
  })

  it('waits for the response until the login expires', async () => {
    const ordinal = generateAuthenticationRequestOrdinal({expirySeconds: 120})

    const {request} = await createAndSignGenericRequest(
      makeTestIdInterface('VRSCTEST'),
      [ordinal],
    )

    expect(expectInboxResponse).toHaveBeenCalledTimes(1)
    expect(expectInboxResponse).toHaveBeenCalledWith(
      request.requestID!.toAddress(),
      ordinal.data.expiryTime!.toNumber() * 1000,
    )
  })
})

describe('signGenericRequest on web', () => {
  const unsigned = new GenericRequest({
    createdAt: new BigNumber(1),
    details: [generateAuthenticationRequestOrdinal()],
  })
  const signed = new GenericRequest({
    createdAt: new BigNumber(2),
    details: [generateAuthenticationRequestOrdinal()],
  })

  it('returns the request signed by the server', async () => {
    const buffer = signed.toBuffer()
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(new Uint8Array(buffer).buffer),
    } as Response)

    const result = await signOnWeb(makeTestIdInterface('VRSCTEST'), unsigned)

    expect(result.toBuffer().equals(buffer)).toBe(true)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://localhost:25000/api/v2/signing')
    expect(
      Buffer.from(init?.body as Uint8Array).equals(unsigned.toBuffer()),
    ).toBe(true)
  })

  it('throws if the server cannot sign it', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ok: false, status: 500} as Response)

    await expect(
      signOnWeb(makeTestIdInterface('VRSCTEST'), unsigned),
    ).rejects.toThrow('500')
  })
})
