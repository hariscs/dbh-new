'use client'

import {
  type CollisionDetection,
  DndContext,
  type DragMoveEvent,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'

import { allItems, type Drop, dropProblem, type TreeNode } from './menuTree'

type Props<T> = {
  tree: T[]
  maxDepth: number
  readOnly?: boolean
  open: Set<number>
  onToggle: (id: number) => void
  shown: Set<number>
  onShownChange: (shown: Set<number>) => void
  onDrop: (item: T, drop: Drop) => void
  levelName: (depth: number) => string
  renderActions: (item: T, siblings: T[]) => ReactNode
  renderFields: (item: T) => ReactNode
}

const INDENT = 32
const EDGE = 0.3
const OPEN_DELAY_MS = 600
const AUTO_SCROLL = { threshold: { x: 0, y: 0.08 }, acceleration: 8 }
const ACCENT = 'var(--theme-success-500)'
const BLOCKED = 'var(--theme-error-500)'
const ROW = { position: 'relative' as const, paddingBottom: 6 }
const HEADER = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 12px',
  borderRadius: 4,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--theme-elevation-150)',
  background: 'var(--theme-elevation-50)',
}
const PLAIN_BUTTON = { background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer' }

type Indicator = { drop: Drop | null; blocked: boolean }
const IndicatorContext = createContext<Indicator>({ drop: null, blocked: false })

const DropRow = ({ id, disabled, children }: { id: number; disabled?: boolean; children: ReactNode }) => {
  const { drop, blocked } = useContext(IndicatorContext)
  const { setNodeRef: setDropRef } = useDroppable({ id })
  const { setNodeRef: setDragRef, listeners, isDragging } = useDraggable({ id, disabled })
  const position = drop?.targetId === id && !isDragging ? drop.position : null
  const color = blocked ? BLOCKED : ACCENT
  const line = position === 'before' ? { top: -4 } : position === 'after' ? { bottom: 1 } : null

  return (
    <div
      data-menu-row={id}
      ref={(node) => {
        setDropRef(node)
        setDragRef(node)
      }}
      style={{ ...ROW, opacity: isDragging ? 0.4 : 1, cursor: disabled ? 'default' : 'grab' }}
      {...listeners}
    >
      {line && <div style={{ position: 'absolute', left: 0, right: 0, height: 3, background: color, zIndex: 2, ...line }} />}
      <div style={{ ...HEADER, ...(position === 'inside' && { borderColor: color, boxShadow: `0 0 0 1px ${color}` }) }}>
        {children}
      </div>
    </div>
  )
}

export const MenuTreeList = <T extends TreeNode<T>>(props: Props<T>) => {
  const { tree, maxDepth, readOnly, open, onToggle, shown, onShownChange, onDrop, levelName, renderActions, renderFields } = props
  const [activeId, setActiveId] = useState<number | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  )
  const active = allItems(tree).find((item) => item.id === activeId)
  const problem = active && drop && drop.targetId !== active.id ? dropProblem(tree, active.id, drop, maxDepth) : ''
  const hovered = drop?.targetId
  const parents = allItems(tree).filter((item) => item.children.length)
  const hoveredIsClosed = parents.some((item) => item.id === hovered) && !shown.has(hovered ?? 0) && hovered !== activeId

  useEffect(() => {
    if (hovered === undefined || !hoveredIsClosed) return
    const timer = setTimeout(() => onShownChange(new Set([...shown, hovered])), OPEN_DELAY_MS)
    return () => clearTimeout(timer)
  }, [hovered, hoveredIsClosed])

  const detect: CollisionDetection = (args) =>
    pointerWithin(args)
      .slice(0, 1)
      .map((collision) => {
        const rect = args.droppableRects.get(collision.id)
        const ratio = rect && args.pointerCoordinates ? (args.pointerCoordinates.y - rect.top) / rect.height : 0
        const fits = (drop: Drop) => !dropProblem(tree, Number(args.active.id), drop, maxDepth)
        const targetId = Number(collision.id)
        const edge = fits({ targetId, position: 'inside' }) ? EDGE : 0.5
        const position = ratio < edge ? 'before' : ratio >= 1 - edge ? 'after' : 'inside'
        const firstChild = shown.has(targetId) ? allItems(tree).find((item) => item.id === targetId)?.children[0] : undefined
        if (position === 'after' && firstChild && fits({ targetId: firstChild.id, position: 'before' })) {
          return { ...collision, id: firstChild.id, data: { ...collision.data, position: 'before' } }
        }
        return { ...collision, data: { ...collision.data, position } }
      })

  const track = ({ collisions }: DragMoveEvent) => {
    const collision = collisions?.[0]
    const next: Drop | null = collision ? { targetId: Number(collision.id), position: collision.data?.position } : null
    setDrop((previous) =>
      previous?.targetId === next?.targetId && previous?.position === next?.position ? previous : next,
    )
  }
  const reset = () => {
    setActiveId(null)
    setDrop(null)
  }
  const finish = () => {
    if (active && drop && drop.targetId !== active.id && !problem) onDrop(active, drop)
    reset()
  }
  const toggleChildren = (id: number) =>
    onShownChange(shown.has(id) ? new Set([...shown].filter((other) => other !== id)) : new Set([...shown, id]))

  const renderList = (items: T[]): ReactNode =>
    items.map((item) => (
      <div key={item.id}>
        <DropRow disabled={readOnly} id={item.id}>
          <span aria-hidden style={{ opacity: 0.5 }}>
            ⠿
          </span>
          {item.children.length > 0 && (
            <button
              aria-expanded={shown.has(item.id)}
              onClick={() => toggleChildren(item.id)}
              style={{ ...PLAIN_BUTTON, width: 20 }}
              title={shown.has(item.id) ? 'Hide sub-items' : 'Show sub-items'}
              type="button"
            >
              {shown.has(item.id) ? '▾' : '▸'}
            </button>
          )}
          <button
            aria-expanded={open.has(item.id)}
            onClick={() => onToggle(item.id)}
            style={{ ...PLAIN_BUTTON, flex: 1, textAlign: 'left' }}
            title={open.has(item.id) ? 'Close' : 'Edit'}
            type="button"
          >
            {item.title}{' '}
            <small style={{ opacity: 0.6 }}>
              {levelName(item.depth)} · {item.url}
              {item.children.length > 0 && !shown.has(item.id) && ` · ${allItems(item.children).length} sub-items`}
            </small>
          </button>
          {!readOnly && <div style={{ display: 'flex', gap: 4 }}>{renderActions(item, items)}</div>}
        </DropRow>
        {open.has(item.id) && (
          <div style={{ padding: 16, marginBottom: 6, border: '1px solid var(--theme-elevation-150)', borderRadius: 4 }}>
            {renderFields(item)}
          </div>
        )}
        {item.children.length > 0 && shown.has(item.id) && (
          <div style={{ marginLeft: INDENT }}>{renderList(item.children)}</div>
        )}
      </div>
    ))

  const list = useMemo(
    () => renderList(tree),
    [tree, open, shown, readOnly, levelName, renderActions, renderFields],
  )
  const indicator = useMemo(() => ({ drop, blocked: Boolean(problem) }), [drop, problem])

  return (
    <>
      {parents.length > 0 && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
          <button onClick={() => onShownChange(new Set(parents.map((item) => item.id)))} style={{ ...PLAIN_BUTTON, textDecoration: 'underline' }} type="button">
            Expand all
          </button>
          <button
            onClick={() => onShownChange(new Set())}
            style={{ ...PLAIN_BUTTON, textDecoration: 'underline' }}
            type="button"
          >
            Collapse all
          </button>
        </div>
      )}
      <DndContext
        autoScroll={AUTO_SCROLL}
        collisionDetection={detect}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragCancel={reset}
        onDragEnd={finish}
        onDragMove={track}
        onDragStart={({ active: { id } }) => setActiveId(Number(id))}
        sensors={sensors}
      >
        <IndicatorContext.Provider value={indicator}>{list}</IndicatorContext.Provider>
        <DragOverlay dropAnimation={null}>
          {active && (
            <div style={{ ...HEADER, width: 'fit-content', boxShadow: '0 6px 20px rgba(0, 0, 0, 0.3)', cursor: 'grabbing' }}>
              {active.title}
              {active.children.length > 0 && <small>+ {allItems(active.children).length} sub-items</small>}
              {problem && <small style={{ color: BLOCKED }}>{problem}</small>}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  )
}
