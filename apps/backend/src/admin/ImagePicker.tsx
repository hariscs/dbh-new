'use client'

import { Button } from '@payloadcms/ui'
import { useState } from 'react'

export type PickerImage = { label: string; url: string; alt: string; thumbnail: string; source: 'Media' | 'WordPress' }

const MAX_SHOWN = 120
const SOURCES = ['Media', 'WordPress'] as const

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
  width: 'min(960px, 94vw)',
  height: 'min(720px, 90vh)',
  display: 'flex',
  flexDirection: 'column' as const,
  gap: 12,
  padding: 20,
  borderRadius: 6,
  background: 'var(--theme-elevation-0)',
  border: '1px solid var(--theme-elevation-150)',
  boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
}
const GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
  gap: 10,
  overflowY: 'auto' as const,
  flex: 1,
  alignContent: 'start',
}
const TILE = {
  display: 'flex',
  flexDirection: 'column' as const,
  gap: 4,
  padding: 6,
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  background: 'var(--theme-elevation-50)',
  cursor: 'pointer',
  textAlign: 'left' as const,
  color: 'inherit',
}

export const ImagePicker = ({
  images,
  onPick,
  onClose,
}: {
  images: PickerImage[]
  onPick: (image: PickerImage) => void
  onClose: () => void
}) => {
  const [search, setSearch] = useState('')
  const [source, setSource] = useState<PickerImage['source']>('WordPress')
  const query = search.trim().toLowerCase()
  const matching = images.filter(
    (image) =>
      image.source === source &&
      (!query || `${image.label} ${image.url} ${image.alt}`.toLowerCase().includes(query)),
  )

  return (
    <div onClick={onClose} style={OVERLAY}>
      <div
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
        role="dialog"
        style={CARD}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {SOURCES.map((each) => (
            <Button
              buttonStyle={each === source ? 'primary' : 'secondary'}
              key={each}
              margin={false}
              onClick={() => setSource(each)}
              size="small"
            >
              {each === 'Media' ? 'Media uploads' : 'WordPress images'}
            </Button>
          ))}
          <input
            autoFocus
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, file or alt text"
            style={{ flex: 1, padding: 8 }}
            value={search}
          />
          <Button buttonStyle="secondary" margin={false} onClick={onClose} size="small">
            Close
          </Button>
        </div>
        <small>
          {matching.length > MAX_SHOWN
            ? `Showing ${MAX_SHOWN} of ${matching.length}. Type to narrow the list`
            : `${matching.length} images`}
        </small>
        <div style={GRID}>
          {matching.slice(0, MAX_SHOWN).map((image) => (
            <button key={image.url} onClick={() => onPick(image)} style={TILE} title={image.url} type="button">
              <img
                alt={image.alt || image.label}
                loading="lazy"
                src={image.thumbnail}
                style={{ width: '100%', height: 110, objectFit: 'contain', background: 'var(--theme-elevation-100)' }}
              />
              <span style={{ fontSize: 12, wordBreak: 'break-all' }}>{image.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
