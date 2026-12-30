import {toIAddress} from 'verus-typescript-primitives'
import {VerusIdInterface} from 'verusid-ts-client'

export const TEST_WIF = 'UsqX5dEuzVn5L1pJrubwhYF1FNuX51mWJPNsWQ9CUVpV6odE2Vf4'
const TEST_PRIMARY_ADDRESS = 'RHMsghtFGsHGTiwu3KUgP9ua5isRg5XSHx'
const HEIGHT = 1000

/** Only the RPC calls are faked, so the signing is real. */
export function makeTestIdInterface(chain: string) {
  const results: Record<string, unknown> = {
    getinfo: {longestchain: HEIGHT},
    getcurrency: {currencyid: toIAddress(chain, chain)},
    getblock: {time: Math.floor(Date.now() / 1000)},
    getidentity: {
      status: 'active',
      blockheight: 1,
      identity: {
        identityaddress: toIAddress('Signer@', chain),
        primaryaddresses: [TEST_PRIMARY_ADDRESS],
        minimumsignatures: 1,
        flags: 0,
      },
    },
  }

  return new VerusIdInterface(chain, '', undefined, ({method}) => {
    if (!(method in results)) {
      throw new Error(`Unexpected RPC call: ${method}`)
    }
    return Promise.resolve({
      id: 0,
      result: results[method],
      error: null,
    } as never)
  })
}
