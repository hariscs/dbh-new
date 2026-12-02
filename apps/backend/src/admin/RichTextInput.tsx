'use client'

import { type MouseEvent, useEffect, useRef, useState } from 'react'

import { useDialog } from './Dialog'

type Props = {
  label: string
  description?: string
  value: string
  readOnly?: boolean
  onChange: (html: string) => void
}

const TOOLS = [
  { label: 'B', title: 'Bold', command: 'bold' },
  { label: 'I', title: 'Italic', command: 'italic' },
  { label: 'H2', title: 'Heading 2', command: 'formatBlock', argument: 'h2' },
  { label: 'H3', title: 'Heading 3', command: 'formatBlock', argument: 'h3' },
  { label: 'P', title: 'Paragraph', command: 'formatBlock', argument: 'p' },
  { label: '• List', title: 'Bulleted list', command: 'insertUnorderedList' },
  { label: '1. List', title: 'Numbered list', command: 'insertOrderedList' },
  { label: 'Unlink', title: 'Remove link', command: 'unlink' },
]

const CONTENT_STYLES = `.rich-text-input__content p { margin: 0 0 1em; }
.rich-text-input__content h2 { font-size: 1.5em; margin: 1em 0 0.5em; }
.rich-text-input__content h3 { font-size: 1.25em; margin: 1em 0 0.5em; }
.rich-text-input__content ul, .rich-text-input__content ol { margin: 0 0 1em; padding-left: 1.5em; }
.rich-text-input__content ul { list-style: disc; }
.rich-text-input__content ol { list-style: decimal; }
.rich-text-input__content a { text-decoration: underline; }
.rich-text-input__content > :last-child { margin-bottom: 0; }`

const BOX = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  padding: 12,
  minHeight: 160,
  maxHeight: 480,
  overflow: 'auto',
  background: 'var(--theme-input-bg)',
}

export const RichTextInput = ({ label, description, value, readOnly, onChange }: Props) => {
  const [mode, setMode] = useState<'visual' | 'html'>('visual')
  const editor = useRef<HTMLDivElement>(null)
  const { dialog, prompt } = useDialog()

  useEffect(() => {
    if (mode === 'visual' && editor.current) editor.current.innerHTML = value
  }, [mode])

  const run = (event: MouseEvent, command: string, argument?: string) => {
    event.preventDefault()
    document.execCommand(command, false, argument)
    if (editor.current) onChange(editor.current.innerHTML)
  }

  const addLink = async (event: MouseEvent) => {
    event.preventDefault()
    const selection = window.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null
    const url = await prompt('Link URL', 'Add link')
    if (!url || !range || !editor.current) return
    editor.current.focus()
    selection?.removeAllRanges()
    selection?.addRange(range)
    document.execCommand('createLink', false, url)
    onChange(editor.current.innerHTML)
  }

  const tab = (name: 'visual' | 'html', text: string) => (
    <button
      className={`btn btn--size-small ${mode === name ? 'btn--style-primary' : 'btn--style-secondary'}`}
      onClick={() => setMode(name)}
      style={{ margin: 0 }}
      type="button"
    >
      {text}
    </button>
  )

  return (
    <div className="field-type" style={{ marginBottom: 24 }}>
      {dialog}
      <style>{CONTENT_STYLES}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <label className="field-label">{label}</label>
        <div style={{ display: 'flex', gap: 4 }}>
          {tab('visual', 'Visual')}
          {tab('html', 'HTML')}
        </div>
      </div>
      {mode === 'visual' ? (
        <>
          {!readOnly && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
              {TOOLS.map((tool) => (
                <button
                  className="btn btn--style-secondary btn--size-small"
                  key={tool.title}
                  onMouseDown={(event) => run(event, tool.command, tool.argument)}
                  style={{ margin: 0 }}
                  title={tool.title}
                  type="button"
                >
                  {tool.label}
                </button>
              ))}
              <button
                className="btn btn--style-secondary btn--size-small"
                onMouseDown={addLink}
                style={{ margin: 0 }}
                title="Add link"
                type="button"
              >
                Link
              </button>
            </div>
          )}
          <div
            className="rich-text-input__content"
            contentEditable={!readOnly}
            onInput={(event) => onChange(event.currentTarget.innerHTML)}
            ref={editor}
            style={BOX}
            suppressContentEditableWarning
          />
        </>
      ) : (
        <textarea
          onChange={(event) => onChange(event.target.value)}
          readOnly={readOnly}
          rows={Math.min(16, Math.max(6, value.split('\n').length))}
          style={{ ...BOX, width: '100%', fontFamily: 'monospace', fontSize: 13 }}
          value={value}
        />
      )}
      {description && <div className="field-description" style={{ opacity: 0.6, marginTop: 4 }}>{description}</div>}
    </div>
  )
}
