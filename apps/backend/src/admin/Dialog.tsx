'use client'

import { Button } from '@payloadcms/ui'
import { useState } from 'react'

type Kind = 'alert' | 'confirm' | 'prompt'
type Request = { kind: Kind; message: string; confirmLabel: string; resolve: (value: string | null) => void }

const OVERLAY = {
  position: 'fixed' as const,
  inset: 0,
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(0, 0, 0, 0.5)',
}
const CARD = {
  width: 'min(440px, 90vw)',
  padding: 24,
  borderRadius: 6,
  background: 'var(--theme-elevation-0)',
  border: '1px solid var(--theme-elevation-150)',
  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
}

export const useDialog = () => {
  const [request, setRequest] = useState<Request | null>(null)
  const [text, setText] = useState('')

  const open = (kind: Kind, message: string, confirmLabel: string) =>
    new Promise<string | null>((resolve) => {
      setText('')
      setRequest({ kind, message, confirmLabel, resolve })
    })
  const close = (value: string | null) => {
    request?.resolve(value)
    setRequest(null)
  }
  const accept = () => close(request?.kind === 'prompt' ? text.trim() || null : 'ok')

  const dialog = request && (
    <div onClick={() => close(null)} style={OVERLAY}>
      <div
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') close(null)
          if (event.key === 'Enter') accept()
        }}
        role="dialog"
        style={CARD}
      >
        <p style={{ marginTop: 0 }}>{request.message}</p>
        {request.kind === 'prompt' && (
          <input
            autoFocus
            className="field-type"
            onChange={(event) => setText(event.target.value)}
            placeholder="https://"
            style={{ width: '100%', padding: 8, marginBottom: 16 }}
            value={text}
          />
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {request.kind !== 'alert' && (
            <Button buttonStyle="secondary" margin={false} onClick={() => close(null)} size="small">
              Cancel
            </Button>
          )}
          <Button margin={false} onClick={accept} size="small">
            {request.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )

  return {
    dialog,
    alert: (message: string) => open('alert', message, 'OK').then(() => undefined),
    confirm: (message: string, confirmLabel = 'Delete') => open('confirm', message, confirmLabel).then(Boolean),
    prompt: (message: string, confirmLabel = 'OK') => open('prompt', message, confirmLabel),
  }
}
