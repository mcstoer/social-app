import {
  GENERIC_RESPONSE_DEEPLINK_VDXF_KEY,
  GenericResponse,
} from 'verus-typescript-primitives'

import {logger} from '#/logger'

/*
 * Holds the responses that Verus Mobile sends back through `verussky://` deep links
 * until the query waiting on that request reads them.
 */

type InboxEntry = {
  expiresAt: number
  response: GenericResponse | null
}

const inbox = new Map<string, InboxEntry>()

/** The scheme Verus Mobile uses to send responses back to the app. */
export const VERUS_RESPONSE_SCHEME = 'verussky://'

function pruneExpired() {
  const now = Date.now()
  for (const [requestId, entry] of inbox) {
    if (entry.expiresAt <= now) {
      inbox.delete(requestId)
    }
  }
}

/**
 * Records that a request was sent, so its response will be accepted until the
 * request expires.
 */
export function expectInboxResponse(requestId: string, expiresAt: number) {
  pruneExpired()
  inbox.set(requestId, {expiresAt, response: null})
}

/**
 * Gets the response received for a request and doesn't remove it from the inbox.
 */
export function peekInboxResponse(requestId: string): GenericResponse | null {
  pruneExpired()
  return inbox.get(requestId)?.response ?? null
}

/**
 * Forgets a request and its response once the response has been checked.
 */
export function removeInboxEntry(requestId: string) {
  inbox.delete(requestId)
}

/**
 * Reads the response from a `verussky://` deep link and stores in the inbox
 * under the request ID.
 */
export function receiveVerusResponseUrl(url: string) {
  try {
    const encoded = new URL(url).searchParams.get(
      GENERIC_RESPONSE_DEEPLINK_VDXF_KEY.vdxfid,
    )
    if (!encoded) {
      logger.warn('Verus response link has no response')
      return
    }

    const response = new GenericResponse()
    response.fromBuffer(Buffer.from(encoded, 'base64'))

    const requestId = response.requestID?.toAddress()
    if (!requestId) {
      logger.warn('Verus response has no request ID')
      return
    }

    pruneExpired()
    const entry = inbox.get(requestId)
    if (!entry) {
      logger.warn('Verus response is for no pending request')
      return
    }
    if (entry.response) {
      logger.warn('Verus response already received for this request')
      return
    }

    entry.response = response
  } catch (error) {
    logger.warn('Failed to read Verus response link', {
      safeMessage: String(error),
    })
  }
}
