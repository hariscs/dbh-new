import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Payload } from 'payload'

import { LAST_OPENED_COOKIE } from './labels'

type SearchParams = Record<string, unknown> & { where?: { postType?: { equals?: string } } }

export const ReturnAfterDelete = async ({ payload, searchParams }: { payload: Payload; searchParams?: SearchParams }) => {
  if (searchParams?.['where[postType][equals]'] || searchParams?.where?.postType?.equals) return null
  const stored = (await cookies()).get(LAST_OPENED_COOKIE)?.value
  if (!stored) return null
  const { id, postType } = JSON.parse(stored) as { id: string; postType: string }
  const { totalDocs } = await payload.count({ collection: 'pages', where: { id: { equals: id } } })
  if (!totalDocs) redirect(`/admin/collections/pages?where[postType][equals]=${encodeURIComponent(postType)}`)
  return null
}
