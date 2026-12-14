import {
  DataDescriptorOrdinalVDXFObject,
  DataResponseOrdinalVDXFObject,
  GenericResponse,
} from 'verus-typescript-primitives'

import {decryptDescriptor} from '#/lib/verus/zsupport/crypto'

/**
 * Decrypts a generic response using the `ivk`.
 */
export async function decryptGenericResponse(
  response: GenericResponse,
  ivk: Buffer,
): Promise<GenericResponse> {
  if (!response.detailsAreEncrypted()) {
    throw new Error('VerusID response is not encrypted')
  }

  const encrypted = response.details[0]

  if (!(encrypted instanceof DataDescriptorOrdinalVDXFObject)) {
    throw new Error('Missing encrypted details in VerusID response')
  }

  const decryptedDescriptor = await decryptDescriptor({
    descriptor: encrypted.data,
    ivk,
  })

  const decrypted = new GenericResponse()
  decrypted.fromBuffer(response.toBuffer())
  decrypted.flags = decrypted.flags.xor(
    GenericResponse.FLAG_DETAILS_ARE_ENCRYPTED,
  )
  decrypted.setDetailsFromBuffer(decryptedDescriptor.objectdata)

  return decrypted
}

// Creates a map of data response ordinals to their request IDs for quick lookup.
export function buildDataResponseMap(
  response: GenericResponse,
): Map<string, DataResponseOrdinalVDXFObject> {
  const dataResponseMap = new Map<string, DataResponseOrdinalVDXFObject>()

  for (const ordinal of response.details) {
    if (
      ordinal instanceof DataResponseOrdinalVDXFObject &&
      ordinal.data.requestID
    ) {
      dataResponseMap.set(ordinal.data.requestID.toIAddress(), ordinal)
    }
  }

  return dataResponseMap
}
