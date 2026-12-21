import { useMemo } from 'react'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const TOKEN = /(\/\/[^\n]*|#[^\n]*)|('[^'\n]*'|"[^"\n]*"|`[^`\n]*`)|\b(const|let|var|function|return|import|from|export|if|else|for|while|new|class|async|await|def|interface|type)\b|\b(\d+(?:\.\d+)?)\b/g
function highlight(code: string) {
  let out = '', last = 0
  for (const m of code.matchAll(TOKEN)) {
    out += esc(code.slice(last, m.index))
    const cls = m[1] ? 'tok-c' : m[2] ? 'tok-s' : m[3] ? 'tok-k' : 'tok-n'
    out += `<span class="${cls}">${esc(m[0])}</span>`
    last = m.index! + m[0].length
  }
  return out + esc(code.slice(last))
}

function inline(s: string, hl?: string) {
  let t = esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="underline decoration-gold">$1</a>')
  if (hl) {
    const re = new RegExp(`(${hl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    t = t.replace(/(>[^<]*<|^[^<]*<|>[^<]*$|^[^<]*$)/g, (seg) => seg.replace(re, '<mark class="bg-gold/40 rounded px-0.5">$1</mark>'))
  }
  return t
}

export function renderMarkdown(src: string, hl?: string): string {
  const lines = src.split('\n')
  const out: string[] = []
  let i = 0
  while (i < lines.length) {
    const l = lines[i]
    if (l.startsWith('```')) {
      const buf: string[] = []; i++
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++])
      i++; out.push(`<pre><code>${highlight(buf.join('\n'))}</code></pre>`); continue
    }
    if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|[\s:-|]+\|\s*$/.test(lines[i + 1])) {
      const cells = (r: string) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
      const head = cells(l); i += 2
      const rows: string[][] = []
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]))
      out.push(`<div class="overflow-x-auto"><table><thead><tr>${head.map((h) => `<th>${inline(h, hl)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c, hl)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)
      continue
    }
    const h = l.match(/^(#{1,3})\s+(.*)/)
    if (h) { out.push(`<h3>${inline(h[2], hl)}</h3>`); i++; continue }
    if (l.startsWith('> ')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].startsWith('> ')) buf.push(lines[i++].slice(2))
      out.push(`<blockquote>${inline(buf.join(' '), hl)}</blockquote>`); continue
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const buf: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*[-*]\s+/, ''))
      out.push(`<ul>${buf.map((b) => `<li>${inline(b, hl)}</li>`).join('')}</ul>`); continue
    }
    if (/^\s*\d+\.\s+/.test(l)) {
      const buf: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*\d+\.\s+/, ''))
      out.push(`<ol>${buf.map((b) => `<li>${inline(b, hl)}</li>`).join('')}</ol>`); continue
    }
    if (l.trim() === '') { i++; continue }
    out.push(`<p>${inline(l, hl)}</p>`); i++
  }
  return out.join('')
}

export function Markdown({ text, highlight: hl, className }: { text: string; highlight?: string; className?: string }) {
  const html = useMemo(() => renderMarkdown(text, hl), [text, hl])
  return <div className={`md text-[13.5px] leading-relaxed ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
}
