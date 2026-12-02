'use client'

import { FormSubmit, useAuth, useDocumentInfo, useField, useForm } from '@payloadcms/ui'
import { useEffect } from 'react'

import type { User } from '../payload-types'
import { LAST_OPENED_COOKIE } from './labels'

const PUBLISH = 'publish'
const DRAFT = 'draft'

export const PublishButtons = () => {
  const { submit } = useForm()
  const { value: status, setValue } = useField<string>({ path: 'status' })
  const { id } = useDocumentInfo()
  const { value: postType } = useField<string>({ path: 'postType' })
  const published = Boolean(id) && status === PUBLISH
  const { user } = useAuth<User>()
  const canPublish = (user?.roles ?? []).some((role) => typeof role === 'object' && (role.fullAccess || role.canPublish))

  useEffect(() => {
    if (!id || !postType) return
    const value = encodeURIComponent(JSON.stringify({ id, postType }))
    document.cookie = `${LAST_OPENED_COOKIE}=${value}; path=/admin; max-age=600; samesite=lax`
  }, [id, postType])

  const save = (next: string) => {
    setValue(next)
    void submit({ overrides: { status: next } })
  }

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <FormSubmit buttonStyle="secondary" onClick={() => save(DRAFT)} size="medium" type="button">
        {published ? 'Switch to draft' : 'Save draft'}
      </FormSubmit>
      {(published || canPublish) && (
        <FormSubmit onClick={() => save(PUBLISH)} size="medium" type="button">
          {published ? 'Update' : 'Publish'}
        </FormSubmit>
      )}
    </div>
  )
}
