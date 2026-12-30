import {afterEach, beforeEach, describe, expect, it, jest} from '@jest/globals'
import {
  AuthenticationResponseDetails,
  AuthenticationResponseOrdinalVDXFObject,
  BigNumber,
  GENERIC_RESPONSE_DEEPLINK_VDXF_KEY,
  GenericResponse,
} from 'verus-typescript-primitives'

import {generateRequestID} from '#/lib/verus/addresses'
import {
  expectInboxResponse,
  peekInboxResponse,
  receiveVerusResponseUrl,
  removeInboxEntry,
} from '#/lib/verus/requests/responseInbox'

const NOW = 1_800_000_000_000
const ONE_MINUTE = 60 * 1000

function makeResponse() {
  const requestID = generateRequestID()
  return {
    requestID,
    requestId: requestID.toAddress(),
    url: makeUrl(requestID, 1),
  }
}

function makeUrl(
  requestID: ReturnType<typeof generateRequestID>,
  createdAt: number,
) {
  const response = new GenericResponse({
    requestID,
    createdAt: new BigNumber(createdAt),
    details: [
      new AuthenticationResponseOrdinalVDXFObject({
        data: new AuthenticationResponseDetails({requestID}),
      }),
    ],
  })
  const url = new URL('verussky://verus/response')
  url.searchParams.set(
    GENERIC_RESPONSE_DEEPLINK_VDXF_KEY.vdxfid,
    response.toBuffer().toString('base64url'),
  )
  return url.toString()
}

describe('responseInbox', () => {
  beforeEach(() => {
    jest.useFakeTimers({now: NOW})
  })

  afterEach(() => {
    // The inbox is shared between tests, so expire everything in it.
    jest.setSystemTime(NOW + ONE_MINUTE)
    peekInboxResponse('')
    jest.useRealTimers()
  })

  it('stores a response that matches a pending request', () => {
    const {requestId, url} = makeResponse()
    expectInboxResponse(requestId, NOW + ONE_MINUTE)
    expect(peekInboxResponse(requestId)).toBeNull()

    receiveVerusResponseUrl(url)

    expect(peekInboxResponse(requestId)?.requestID?.toAddress()).toBe(requestId)
  })

  it('ignores a response for an unknown request', () => {
    const pending = makeResponse()
    const unknown = makeResponse()
    expectInboxResponse(pending.requestId, NOW + ONE_MINUTE)

    receiveVerusResponseUrl(unknown.url)

    expect(peekInboxResponse(unknown.requestId)).toBeNull()
    expect(peekInboxResponse(pending.requestId)).toBeNull()
  })

  it('ignores a response for an expired request', () => {
    const {requestId, url} = makeResponse()
    expectInboxResponse(requestId, NOW + ONE_MINUTE)

    jest.setSystemTime(NOW + ONE_MINUTE)
    receiveVerusResponseUrl(url)

    // Go back to before the expiry, so a stored response would be visible.
    jest.setSystemTime(NOW)
    expect(peekInboxResponse(requestId)).toBeNull()
  })

  it('keeps the first response if a second one arrives', () => {
    const {requestId, requestID} = makeResponse()
    expectInboxResponse(requestId, NOW + ONE_MINUTE)

    receiveVerusResponseUrl(makeUrl(requestID, 1))
    receiveVerusResponseUrl(makeUrl(requestID, 2))

    expect(peekInboxResponse(requestId)?.createdAt?.toString()).toBe('1')
  })

  it.each([
    ['not a URL', 'not a url'],
    ['no response', 'verussky://verus/response'],
    [
      'a corrupt response',
      `verussky://verus/response?${GENERIC_RESPONSE_DEEPLINK_VDXF_KEY.vdxfid}=AQID`,
    ],
  ])('ignores a malformed link: %s', (_name, url) => {
    const {requestId} = makeResponse()
    expectInboxResponse(requestId, NOW + ONE_MINUTE)

    expect(() => receiveVerusResponseUrl(url)).not.toThrow()

    expect(peekInboxResponse(requestId)).toBeNull()
  })

  it('forgets a response once it is removed', () => {
    const {requestId, url} = makeResponse()
    expectInboxResponse(requestId, NOW + ONE_MINUTE)
    receiveVerusResponseUrl(url)
    expect(peekInboxResponse(requestId)).not.toBeNull()

    removeInboxEntry(requestId)
    expect(peekInboxResponse(requestId)).toBeNull()

    receiveVerusResponseUrl(url)
    expect(peekInboxResponse(requestId)).toBeNull()
  })
})
