import {
  BigNumber,
  DEST_ID,
  fromBase58Check,
  type GenericRequest,
  TransferDestination,
  VerusPayInvoiceDetails,
  VerusPayInvoiceDetailsOrdinalVDXFObject,
} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {createAndSignOneWayRequest} from '#/lib/verus/requests/genericRequest'
import {DEFAULT_CHAIN} from '#/env/verussky'

const AMOUNT_TO_SATS = 100000000 // 10^8
const MAX_ESTIMATED_SLIPPAGE = new BigNumber(0.05 * AMOUNT_TO_SATS, 10)

function createVerusPayInvoiceDetails(
  destinationId: string,
  currencyId: string,
  amount?: number,
): VerusPayInvoiceDetails {
  const hasAmount = amount !== undefined
  // Round since the product can be fractional, e.g. for 0.29.
  const sats = hasAmount ? Math.round(amount * AMOUNT_TO_SATS) : undefined
  if (sats !== undefined && !(sats >= 1 && Number.isSafeInteger(sats))) {
    throw new Error('Invalid amount')
  }

  const details = new VerusPayInvoiceDetails({
    amount: sats ? new BigNumber(sats.toString(), 10) : undefined,
    destination: new TransferDestination({
      type: DEST_ID,
      destinationBytes: fromBase58Check(destinationId).hash,
    }),
    requestedcurrencyid: currencyId,
    maxestimatedslippage: MAX_ESTIMATED_SLIPPAGE,
  })

  details.setFlags({
    acceptsAnyAmount: !hasAmount,
    // Conversions aren't allowed for unknown amounts.
    acceptsConversion: hasAmount,
    // The invoice and the request must be for the same network.
    isTestnet: DEFAULT_CHAIN === 'VRSCTEST',
  })

  return details
}

export async function createAndSignVerusPayInvoice(
  idInterface: VerusIdInterface,
  destinationId: string,
  currency: string,
  amount?: number,
): Promise<GenericRequest> {
  const details = createVerusPayInvoiceDetails(destinationId, currency, amount)
  return await createAndSignOneWayRequest(idInterface, [
    new VerusPayInvoiceDetailsOrdinalVDXFObject({data: details}),
  ])
}
