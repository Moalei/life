import type { ReactNode } from 'react'

/** Tiny, safe markdown renderer (builds React nodes, never raw HTML). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)\s]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = `${key}-${i++}`
    if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>)
    else if (t.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!
      out.push(
        <a key={k} href={mm[2]} target="_blank" rel="noreferrer noopener">
          {mm[1]}
        </a>,
      )
    } else out.push(<em key={k}>{t.slice(1, -1)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ source, onToggleCheck }: { source: string; onToggleCheck?: (lineIndex: number) => void }) {
  const lines = source.split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: ReactNode[] } | null = null
  let code: string[] | null = null
  const flush = () => {
    if (list) {
      const L = list
      blocks.push(L.ordered ? <ol key={`l${blocks.length}`}>{L.items}</ol> : <ul key={`l${blocks.length}`}>{L.items}</ul>)
      list = null
    }
  }
  lines.forEach((line, idx) => {
    const k = `b${idx}`
    if (line.trim().startsWith('```')) {
      if (code) {
        blocks.push(<pre key={k}>{code.join('\n')}</pre>)
        code = null
      } else {
        flush()
        code = []
      }
      return
    }
    if (code) {
      code.push(line)
      return
    }
    let m: RegExpExecArray | null
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      flush()
      const level = m[1].length
      const Tag = (`h${level}`) as 'h1' | 'h2' | 'h3'
      blocks.push(<Tag key={k}>{inline(m[2], k)}</Tag>)
    } else if ((m = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(line))) {
      if (!list || list.ordered) {
        flush()
        list = { ordered: false, items: [] }
      }
      const done = m[1] !== ' '
      list.items.push(
        <li key={k} className="md-task">
          <input type="checkbox" checked={done} readOnly={!onToggleCheck} onChange={() => onToggleCheck?.(idx)} />
          <span className={done ? 'done' : undefined}>{inline(m[2], k)}</span>
        </li>,
      )
    } else if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) {
      if (!list || list.ordered) {
        flush()
        list = { ordered: false, items: [] }
      }
      list.items.push(<li key={k}>{inline(m[1], k)}</li>)
    } else if ((m = /^\s*\d+\.\s+(.*)$/.exec(line))) {
      if (!list || !list.ordered) {
        flush()
        list = { ordered: true, items: [] }
      }
      list.items.push(<li key={k}>{inline(m[1], k)}</li>)
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      flush()
      blocks.push(<blockquote key={k}>{inline(m[1], k)}</blockquote>)
    } else if (/^---+$/.test(line.trim())) {
      flush()
      blocks.push(<hr key={k} />)
    } else if (line.trim() === '') {
      flush()
    } else {
      flush()
      blocks.push(<p key={k}>{inline(line, k)}</p>)
    }
  })
  flush()
  if (code) blocks.push(<pre key="tail">{(code as string[]).join('\n')}</pre>)
  return <div className="md">{blocks}</div>
}
