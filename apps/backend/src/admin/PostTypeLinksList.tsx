'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

type PostTypeLink = { value: string; plural: string }

const LIST_PATH = '/admin/collections/pages'

export const PostTypeLinksList = ({ types }: { types: PostTypeLink[] }) => {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const active = pathname === LIST_PATH ? searchParams.get('where[postType][equals]') : null

  useEffect(() => {
    const allContent = document.getElementById('nav-pages')
    if (!active || !allContent || allContent.tagName === 'A') return
    const open = () => window.location.assign(LIST_PATH)
    allContent.style.cursor = 'pointer'
    allContent.addEventListener('click', open)
    return () => {
      allContent.style.cursor = ''
      allContent.removeEventListener('click', open)
    }
  }, [active])

  return (
    <div style={{ marginBottom: 24 }}>
      {active && <style>{'#nav-pages .nav__link-indicator { display: none; } #nav-pages { font-weight: normal; } #nav-pages:hover { text-decoration: underline; }'}</style>}
      <div style={{ opacity: 0.6, marginBottom: 8 }}>Content by type</div>
      {types.map((type) => (
        <Link
          className="nav__link"
          href={`${LIST_PATH}?where[postType][equals]=${type.value}`}
          key={type.value}
          style={{ display: 'block', padding: '4px 0', fontWeight: type.value === active ? 600 : undefined }}
        >
          {type.value === active && <div className="nav__link-indicator" />}
          <span className="nav__link-label">{type.plural}</span>
        </Link>
      ))}
    </div>
  )
}
