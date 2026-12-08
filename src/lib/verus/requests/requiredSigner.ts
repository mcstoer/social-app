import {
  AuthenticationRequestOrdinalVDXFObject,
  type GenericRequest,
  IdentityUpdateRequestOrdinalVDXFObject,
  RecipientConstraint,
} from 'verus-typescript-primitives'

import {DEFAULT_CHAIN} from '#/env/verussky'

/**
 * Gets the expected signer of the response to a request based on if it has an
 * constraint in the auth detail or has an identity update detail.
 */
export function getRequiredSigner(request: GenericRequest): string | null {
  for (const detail of request.details) {
    if (detail instanceof AuthenticationRequestOrdinalVDXFObject) {
      const constraint = detail.data.recipientConstraints?.find(
        c => c.type === RecipientConstraint.REQUIRED_ID,
      )
      if (constraint) {
        return constraint.identity.toIAddress()
      }
    }
    if (detail instanceof IdentityUpdateRequestOrdinalVDXFObject) {
      return detail.data.getIdentityAddress(DEFAULT_CHAIN === 'VRSCTEST')
    }
  }
  return null
}
