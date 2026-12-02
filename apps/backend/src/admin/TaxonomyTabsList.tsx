'use client'

import { useSearchParams } from 'next/navigation'

type Tab = { value: string; label: string; count: number; postTypes: string[] }

export const TaxonomyTabsList = ({ tabs, total }: { tabs: Tab[]; total: number }) => {
  const selected = useSearchParams().get('where[taxonomy][equals]') ?? ''
  const current = tabs.find((tab) => tab.value === selected)
  const linkStyle = (active: boolean) => ({ fontWeight: active ? 700 : 400, textDecoration: active ? 'none' : 'underline' })

  return (
    <div style={{ margin: '16px 0' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
        <a href="/admin/collections/terms" style={linkStyle(!selected)}>
          All ({total})
        </a>
        {tabs.map((tab) => (
          <a href={`/admin/collections/terms?where[taxonomy][equals]=${tab.value}`} key={tab.value} style={linkStyle(tab.value === selected)}>
            {tab.label} ({tab.count})
          </a>
        ))}
      </div>
      {current && (
        <p style={{ margin: '8px 0 0', opacity: 0.7 }}>
          {current.label} is attached to: {current.postTypes.length ? current.postTypes.join(', ') : 'no content yet'}
        </p>
      )}
    </div>
  )
}
