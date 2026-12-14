import {
  AuthenticationRequestOrdinalVDXFObject,
  type GenericRequest,
  type OrdinalVDXFObject,
} from 'verus-typescript-primitives'

import {DEFAULT_EXPIRY_SECONDS} from '#/lib/verus/requests/details/authDetail'

function isAuthenticationOrdinal(
  detail: OrdinalVDXFObject,
): detail is AuthenticationRequestOrdinalVDXFObject {
  return detail instanceof AuthenticationRequestOrdinalVDXFObject
}

/**
 * Calculates when the app stops waiting for a response to a request, in ms.
 * Requests without an expiry time get the default expiry from when they were created.
 */
export function getRequestExpiresAt(request: GenericRequest): number {
  const expiryTime = request.details.find(isAuthenticationOrdinal)?.data
    .expiryTime
  if (expiryTime) {
    return expiryTime.toNumber() * 1000
  }

  const createdAtMs = request.createdAt
    ? request.createdAt.toNumber() * 1000
    : Date.now()
  return createdAtMs + DEFAULT_EXPIRY_SECONDS * 1000
}

export function isRequestExpired(request: GenericRequest): boolean {
  return Date.now() >= getRequestExpiresAt(request)
}
