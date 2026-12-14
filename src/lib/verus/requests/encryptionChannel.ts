import {SaplingPaymentAddress} from 'verus-typescript-primitives'

import {zGetEncryptionAddress} from '#/lib/verus/zsupport/crypto'

export interface EncryptionChannel {
  address: SaplingPaymentAddress
  ivk: Buffer
}

/**
 * Creates a new one-off encryption channel from a random seed.
 */
export async function generateEncryptionChannel(): Promise<EncryptionChannel> {
  const seed = Buffer.from(crypto.getRandomValues(new Uint8Array(32)))
  const channelKeys = await zGetEncryptionAddress({
    seed: seed,
  })

  const address = new SaplingPaymentAddress()
  address.fromBuffer(Buffer.from(channelKeys.address))

  return {address, ivk: Buffer.from(channelKeys.ivk)}
}
