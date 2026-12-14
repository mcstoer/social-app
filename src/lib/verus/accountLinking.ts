import {sha256} from 'js-sha256'
import {EHashTypes, SignatureData} from 'verus-typescript-primitives'
import {type VerusIdInterface} from 'verusid-ts-client'

import {app} from '#/lexicons'
import * as bsky from '#/types/bsky'

export interface VerusIdLink {
  message: string
  identity: string
  signature: string
  postUri: string
}

function findVerusIdLink(
  posts: app.bsky.feed.defs.PostView[],
  linkIdentifier: string,
  handle: string,
): VerusIdLink | null {
  // The link is in the format of
  // linkId 1: controller of VerusID '${name}' controls ${handle}:${signature}
  // Message part is everything before the signature.
  const regexSafeHandle = handle.replace(/\./g, '\\.')
  const verusIdLinkPattern = new RegExp(
    `(${linkIdentifier} 1: controller of VerusID ["']([^"']+)["'] controls ${regexSafeHandle}):(\\S+)`,
    'm',
  )

  for (const post of posts) {
    const record = bsky.matches(app.bsky.feed.post, post.record)
      ? post.record
      : undefined

    if (record) {
      const text = record.text
      if (text) {
        const match = text.match(verusIdLinkPattern)

        if (match) {
          return {
            message: match[1],
            identity: match[2],
            signature: match[3],
            postUri: post.uri,
          }
        }
      }
    }
  }

  return null
}

async function verifyVerusIdLink(
  verusIdInterface: VerusIdInterface,
  link: VerusIdLink,
): Promise<boolean> {
  try {
    return await verifyVerusIdLinkSignature(verusIdInterface, link)
  } catch (error) {
    console.error('Failed to verify VerusID link:', error)
    throw error
  }
}

/**
 * Checks that a VerusID signed a link message by first trying to use verifyMessage
 * and falling back to verifyHash.
 */
export async function verifyVerusIdLinkSignature(
  verusIdInterface: VerusIdInterface,
  {
    identity,
    signature,
    message,
  }: {
    identity: string
    signature: string
    message: string
  },
): Promise<boolean> {
  if (await verusIdInterface.verifyMessage(identity, signature, message)) {
    return true
  }

  const [identityAddress, systemID, sigInfo] = await Promise.all([
    resolveIdentityAddress(verusIdInterface, identity),
    verusIdInterface.getChainId(),
    verusIdInterface.getSignatureInfo(identity, signature),
  ])

  const signatureData = new SignatureData({
    systemID,
    identityID: identityAddress,
    signatureHash: Buffer.from(sha256.array(message)),
  })
  const hash = signatureData.getIdentityHash({
    version: sigInfo.version,
    hash_type: EHashTypes.HASH_SHA256,
    height: sigInfo.height,
  })

  return await verusIdInterface.verifyHash(identityAddress, signature, hash)
}

async function resolveIdentityAddress(
  verusIdInterface: VerusIdInterface,
  identity: string,
): Promise<string> {
  const response = await verusIdInterface.interface.getIdentity(identity)
  const address = response.result?.identity.identityaddress
  if (response.error || !address) {
    throw new Error(
      `Failed to get the VerusID: ${response.error?.message ?? 'no result'}`,
    )
  }
  return address
}

export async function checkIfLinkedVerusID(
  posts: app.bsky.feed.defs.PostView[],
  linkIdentifier: string,
  verusIdInterface: VerusIdInterface,
  handle?: string,
): Promise<VerusIdLink | null> {
  if (!handle) {
    throw new Error('No handle provided to check the linked VerusID')
  }

  const link = findVerusIdLink(posts, linkIdentifier, handle)

  if (!link) {
    return null
  }

  const verified = await verifyVerusIdLink(verusIdInterface, link)

  if (!verified) {
    return null
  }

  return link
}
