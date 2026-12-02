import { visiblePostTypes } from '../access'
import type { User } from '../payload-types'
import { POST_TYPES } from './labels'
import { PostTypeLinksList } from './PostTypeLinksList'

export const PostTypeLinks = ({ user }: { user?: User | null }) => {
  const types = visiblePostTypes(user, POST_TYPES).filter((type) => type.value !== 'post')
  if (!types.length) return null
  return <PostTypeLinksList types={types.map(({ value, plural }) => ({ value, plural }))} />
}
