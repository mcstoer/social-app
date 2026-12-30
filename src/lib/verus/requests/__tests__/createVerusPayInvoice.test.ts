import {beforeEach, describe, expect, it, jest} from '@jest/globals'
import {
  GenericRequest,
  toIAddress,
  TransferDestination,
  VerusPayInvoiceDetailsOrdinalVDXFObject,
} from 'verus-typescript-primitives'

import {createAndSignVerusPayInvoice} from '#/lib/verus/requests/createVerusPayInvoice'
import {expectInboxResponse} from '#/lib/verus/requests/responseInbox'
import {makeTestIdInterface, TEST_WIF} from '#/lib/verus/requests/testUtils'

let mockChain = 'VRSCTEST'

jest.mock('#/env/verussky', () => ({
  get DEFAULT_CHAIN() {
    return mockChain
  },
  VERUSSKY_APP_ID: 'i4W4v6faBEcnD4TzJD68LyEMRhs6jivFdv',
}))

jest.mock('#/lib/verus/requests/responseInbox', () => ({
  expectInboxResponse: jest.fn(),
}))

const DESTINATION_ID = 'i5w5MuNik5NtLcYmNzcvaoixooEebB6MGV'
const CURRENCY_ID = 'i61cV2uicKSi1rSMQCBNQeSYC3UAi9GVzd'

/** Reads the donation back from its link, as the wallet would. */
async function createDonation(amount?: number) {
  const idInterface = makeTestIdInterface(mockChain)
  const signed = await createAndSignVerusPayInvoice(
    idInterface,
    DESTINATION_ID,
    CURRENCY_ID,
    amount,
  )
  const request = GenericRequest.fromWalletDeeplinkUri(
    signed.toWalletDeeplinkUri(),
  )
  const ordinal = request.getDetails(0)
  if (!(ordinal instanceof VerusPayInvoiceDetailsOrdinalVDXFObject)) {
    throw new Error('Expected an invoice')
  }
  const invoice = ordinal.data
  if (!(invoice.destination instanceof TransferDestination)) {
    throw new Error('Expected a VerusID destination')
  }
  return {
    idInterface,
    request,
    invoice,
    destination: invoice.destination.getAddressString(),
    flags: Object.entries(invoice.getFlagsJson())
      .filter(([_, enabled]) => enabled)
      .map(([flag]) => flag),
  }
}

describe('createAndSignVerusPayInvoice', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockChain = 'VRSCTEST'
    process.env.EXPO_PUBLIC_SIGNING_ADDRESS = 'Signer@'
    process.env.EXPO_PUBLIC_WIF = TEST_WIF
  })

  it('creates a v4 invoice for a fixed amount', async () => {
    const {request, invoice, destination, flags} = await createDonation(1)

    expect(request.details).toHaveLength(1)
    expect(invoice.verusPayVersion.toString()).toBe('4')
    expect(invoice.isValid()).toBe(true)
    expect(invoice.amount.toString()).toBe('100000000')
    expect(flags).toEqual(['acceptsConversion', 'isTestnet'])
    expect(invoice.maxestimatedslippage.toString()).toBe('5000000')
    expect(invoice.requestedcurrencyid).toBe(CURRENCY_ID)
    expect(destination).toBe(DESTINATION_ID)
  })

  it('creates an invoice for an open amount', async () => {
    const {invoice, destination, flags} = await createDonation()

    expect(flags).toEqual(['acceptsAnyAmount', 'isTestnet'])
    expect(invoice.requestedcurrencyid).toBe(CURRENCY_ID)
    expect(destination).toBe(DESTINATION_ID)
  })

  // 0.29 * 10^8 is 28999999.999999996 in floating point.
  it.each([
    [0.29, '29000000'],
    [1.1, '110000000'],
    [0.00000001, '1'],
    [1234.56789012, '123456789012'],
  ])('converts %d to exact satoshis', async (amount, sats) => {
    const {invoice} = await createDonation(amount)

    expect(invoice.amount.toString()).toBe(sats)
  })

  it.each([0, 0.000000001, -1, NaN, Infinity])(
    'rejects an amount of %d',
    async amount => {
      await expect(createDonation(amount)).rejects.toThrow('Invalid amount')
    },
  )

  it.each([
    ['VRSCTEST', true],
    ['VRSC', false],
  ])('uses the %s network', async (chain, isTestnet) => {
    mockChain = chain
    const {idInterface, request, invoice} = await createDonation(1)

    expect(request.isTestnet()).toBe(isTestnet)
    expect(invoice.isTestnet()).toBe(isTestnet)
    expect(request.signature?.systemID.toIAddress()).toBe(
      toIAddress(chain, chain),
    )
    expect(await idInterface.verifyGenericRequest(request)).toBe(true)
  })

  it('signs the request', async () => {
    const {idInterface, request} = await createDonation(1)

    expect(request.isSigned()).toBe(true)
    expect(request.signature?.identityID.toIAddress()).toBe(
      toIAddress('Signer@', 'VRSCTEST'),
    )
    expect(await idInterface.verifyGenericRequest(request)).toBe(true)
  })

  it('has a signature that fails if the invoice changes', async () => {
    const {idInterface, request, invoice} = await createDonation(1)

    invoice.amount = invoice.amount.addn(1)

    expect(await idInterface.verifyGenericRequest(request)).toBe(false)
  })

  // With an app ID, Verus Mobile only accepts requests that include a login.
  it('does not include an app ID', async () => {
    const {request} = await createDonation(1)

    expect(request.hasAppOrDelegatorID()).toBe(false)
  })

  it('does not expect a reply', async () => {
    const {request} = await createDonation(1)

    expect(request.hasResponseURIs()).toBe(false)
    expect(request.hasEncryptResponseToAddress()).toBe(false)
    expect(request.requestID).toBeUndefined()
    expect(expectInboxResponse).not.toHaveBeenCalled()
  })
})
