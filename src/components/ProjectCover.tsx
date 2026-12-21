import type { Project } from '../types'

/** 專案封面：依主題生成原創星象紋樣 */
export function ProjectCover({ p, className }: { p: Project; className?: string }) {
  const c = p.cover.hue
  const seed = p.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0)
  const stars = Array.from({ length: 26 }, (_, i) => ({ x: ((seed * (i + 3) * 37) % 400), y: ((seed * (i + 7) * 53) % 160), r: (i % 4) * .4 + .5 }))
  return (
    <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`pc-${p.id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c} stopOpacity=".38" /><stop offset="1" stopColor={c} stopOpacity=".06" /></linearGradient>
      </defs>
      <rect width="400" height="160" fill={`url(#pc-${p.id})`} />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="rgb(var(--ink))" opacity=".35" />)}
      <g transform="translate(300 80)" fill="none" stroke="rgb(var(--ink))" strokeOpacity=".5" strokeWidth=".8">
        {p.cover.motif === 'orbit' && <><circle r="44" /><ellipse rx="70" ry="20" transform="rotate(-18)" /><circle r="6" fill={c} stroke="none" /><circle cx="62" cy="-22" r="3" fill="rgb(var(--ink))" /></>}
        {p.cover.motif === 'compass' && <><circle r="48" /><circle r="38" strokeDasharray="2 3" /><path d="M0 -56 L7 0 L0 56 L-7 0 Z" fill={c} fillOpacity=".5" /><path d="M-56 0 L0 6 L56 0 L0 -6 Z" /></>}
        {p.cover.motif === 'constellation' && <><path d="M-60 -30 L-20 -50 L20 -20 L60 -40 M20 -20 L10 30 L-40 40" /><>{[[-60, -30], [-20, -50], [20, -20], [60, -40], [10, 30], [-40, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={c} stroke="none" />)}</></>}
        {p.cover.motif === 'moon' && <><circle r="46" /><path d="M14 -44 A46 46 0 1 0 14 44 A34 34 0 1 1 14 -44 Z" fill={c} fillOpacity=".45" /></>}
        {p.cover.motif === 'prism' && <><path d="M0 -50 L44 30 L-44 30 Z" /><path d="M0 -50 L0 30 M-44 30 L22 -10" strokeOpacity=".3" /><path d="M44 30 L90 10 M44 30 L90 40" stroke={c} strokeWidth="2" /></>}
      </g>
    </svg>
  )
}
