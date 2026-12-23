import { InvalidRequestError } from '@atproto/xrpc-server'
import { QueryParams } from '../lexicon/types/app/bsky/feed/getFeedSkeleton'
import { AppContext } from '../config'

// max 15 chars
export const shortname = 'indie-music'

// accounts that never appear in this feed, by DID so handle changes don't matter
export const bannedDids = [
  'did:plc:y7vteewsgfphs36twd2cibvl', // kb-radio.bsky.social
  'did:plc:3r3m7nkakmunzjx4vw6f65qm', // kbcountryradio.bsky.social
  'did:plc:acgbgp5bxoc3g74rni3jxgy3', // tiorr1.bsky.social
  'did:plc:qskh6nwze4hsygaodrgdxzur', // vortexradio.bsky.social
]

export const handler = async (ctx: AppContext, params: QueryParams) => {
  let builder = ctx.db
    .selectFrom('indie_post')
    .selectAll()
    .orderBy('indexedAt', 'desc')
    .orderBy('cid', 'desc')
    .limit(params.limit)

  for (const did of bannedDids) {
    builder = builder.where('indie_post.uri', 'not like', `at://${did}/%`)
  }

  if (params.cursor) {
    const [indexedAt, cid] = params.cursor.split('::')
    if (!indexedAt || !cid) {
      throw new InvalidRequestError('malformed cursor')
    }
    const timeStr = new Date(parseInt(indexedAt, 10)).toISOString()
    builder = builder
      .where('indie_post.indexedAt', '<', timeStr)
      .where('indie_post.cid', '<', cid)
  }
  const res = await builder.execute()

  const feed = res.map((row) => ({
    post: row.uri,
  }))

  let cursor: string | undefined
  const last = res.at(-1)
  if (last) {
    cursor = `${new Date(last.indexedAt).getTime()}::${last.cid}`
  }

  return {
    cursor,
    feed,
  }
}
