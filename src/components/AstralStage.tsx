import { useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Sparkles } from 'lucide-react'
import type { Member } from '../types'
import { useTransient } from '../store/useTransient'
import { useStudio } from '../store/useStudio'
import { StateDot } from './ui'
import { STATE_LABEL } from '../lib/labels'
import { cn } from '../lib/utils'

/** 舞台座位：左 Gemini（背影）、中 GPT（前景）、右 Claude */
const SEAT: Record<string, { left: string; h: string; z: number; depth: number; shard: string; shardBox: string; tag: string; chibi: string; para: number }> = {
  gemini: { left: '20%', h: '90%', z: 20, depth: 14, shard: 'poly-shard-b', shardBox: 'left-[6%] top-[14%] w-[26%] h-[70%] -rotate-6', tag: 'left-[4%] bottom-[22%]', chibi: 'left-[29%] top-[30%]', para: .22 },
  gpt: { left: '50%', h: '97%', z: 30, depth: 26, shard: 'poly-shard-a', shardBox: 'left-[37%] top-[6%] w-[26%] h-[78%] rotate-3', tag: 'left-[61%] bottom-[38%]', chibi: 'left-[62%] top-[22%]', para: .08 },
  claude: { left: '80%', h: '91%', z: 20, depth: 18, shard: 'poly-shard-c', shardBox: 'right-[6%] top-[12%] w-[26%] h-[72%] rotate-6', tag: 'right-[3%] bottom-[24%]', chibi: 'right-[4%] top-[18%]', para: .18 },
}

/** 去背立繪原始比例（寬/高），確保不變形 */
const RATIO: Record<string, number> = { gpt: 537 / 1654, gemini: 459 / 1661, claude: 523 / 1575 }

const POLYS = [
  { c: 'poly-diamond', s: 'left-[9%] top-[10%] w-5 h-5', col: 'gold', d: 0 },
  { c: 'poly-tri', s: 'left-[33%] top-[8%] w-4 h-4', col: 'lav', d: 1.2 },
  { c: 'poly-hex', s: 'right-[34%] top-[20%] w-6 h-6', col: 'gold', d: 2.1 },
  { c: 'poly-diamond', s: 'right-[10%] top-[8%] w-3 h-3', col: 'lav', d: .6 },
  { c: 'poly-tri', s: 'left-[44%] bottom-[30%] w-3 h-3', col: 'gold', d: 3 },
  { c: 'poly-hex', s: 'left-[14%] bottom-[40%] w-3.5 h-3.5', col: 'lav', d: 1.8 },
  { c: 'poly-diamond', s: 'right-[22%] bottom-[44%] w-4 h-4', col: 'gold', d: 2.6 },
]

const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 37.7) % 100, y: (i * 23.3 + 7) % 70, s: i % 5 === 0 ? 3 : 2, d: (i * .37) % 3 }))

function Character({ m }: { m: Member }) {
  const openChat = useTransient((s) => s.openChat)
  const seat = SEAT[m.id]
  const active = ['working', 'thinking', 'researching', 'meeting'].includes(m.state)
  const src = m.customPortrait ?? m.portraits.cutout ?? m.portraits.full
  if (!seat || !src) return null
  const depth = (k: number): CSSProperties => ({ transform: `translate3d(calc(var(--mx, 0) * ${k}px), calc(var(--my, 0) * ${k * .5}px), 0)` })
  return (
    <>
      {/* 多邊形碎片背板：內嵌角色原畫，緩慢變形 */}
      <div className={cn('absolute pointer-events-none', seat.shardBox)} style={{ zIndex: 5 }} data-parallax={seat.para * 1.6}>
        <div className="w-full h-full transition-transform duration-300 ease-out" style={depth(seat.depth * .4)}>
          <div className={cn('w-full h-full anim-morph overflow-hidden', seat.shard)} style={{ animationDelay: `${seat.depth * -.4}s`, background: `linear-gradient(160deg, ${m.palette.primary}, ${m.palette.deep})` }}>
            {m.portraits.full && <img src={m.portraits.full} alt="" aria-hidden draggable={false} className="w-full h-full object-cover opacity-45 mix-blend-luminosity scale-110" />}
            <div className="absolute inset-0" style={{ background: `linear-gradient(0deg, ${m.palette.deep}cc, transparent 60%)` }} />
          </div>
        </div>
        <div className={cn('absolute -inset-3 border pointer-events-none', seat.shard)} style={{ borderColor: `${m.palette.primary}` }} />
      </div>

      {/* 去背立繪：突破碎片框，隨滑鼠與捲動產生深度 */}
      {m.live2d.hidden ? (
        <div className="absolute bottom-[12%] -translate-x-1/2 chip bg-surface/90" style={{ left: seat.left, zIndex: seat.z }}>{m.name} 的角色已隱藏</div>
      ) : (
        <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ height: seat.h, zIndex: seat.z }} data-parallax={seat.para}>
          <div className="absolute bottom-0 h-full -translate-x-1/2" style={{ left: seat.left, aspectRatio: RATIO[m.id] ?? .33 }}><div className="h-full transition-transform duration-300 ease-out" style={depth(seat.depth)}>
            <div className={cn('h-full', m.live2d.animationsEnabled && 'anim-float')} style={{ animationDelay: `${seat.depth * -.3}s` }}>
              <div className={cn('absolute inset-x-[10%] bottom-[8%] h-[40%] rounded-full blur-3xl transition-opacity duration-700', active ? 'opacity-70 anim-glow' : 'opacity-30')} style={{ background: m.palette.primary }} />
              <button onClick={() => openChat(m.id)} aria-label={`開啟 ${m.name} 對話`}
                className="relative h-full w-full pointer-events-auto group/char outline-none focus-visible:ring-2 ring-gold/60 rounded-xl"
                style={{ transform: `scale(${m.live2d.scale})`, transformOrigin: 'bottom center' }}>
                <img src={src} alt={`${m.name} 全身立繪（去背）`} draggable={false}
                  className={cn('h-full w-full object-contain select-none cutout-shadow transition duration-500 group-hover/char:-translate-y-2 group-hover/char:brightness-110',
                    m.state === 'offline' && 'grayscale opacity-60', m.state === 'waiting_quota' && 'opacity-80')} />
                <span className="absolute top-[8%] left-1/2 -translate-x-1/2 opacity-0 group-hover/char:opacity-100 transition chip bg-surface border-gold/60 text-ink"><MessageCircle size={11} />對話</span>
              </button>
            </div>
          </div></div>
        </div>
      )}

      {/* Q 版貼紙 */}
      {m.portraits.chibi && !m.live2d.hidden && (
        <div className={cn('absolute hidden md:block w-[7%] min-w-[54px] max-w-[96px] pointer-events-none', seat.chibi)} style={{ zIndex: seat.z + 5 }} data-parallax={-seat.para}>
          <img src={m.portraits.chibi} alt="" aria-hidden draggable={false} className="w-full anim-wobble drop-shadow-[0_8px_10px_rgba(0,0,0,.25)]" style={{ animationDelay: `${seat.depth * -.2}s` }} />
        </div>
      )}

      {/* 名牌：斜切多邊形標籤 */}
      <div className={cn('absolute hidden sm:block', seat.tag)} style={{ zIndex: 40 }} data-reveal="clip">
        <Link to={`/team/${m.id}`} className="block group/tag">
          <div className="poly-tag pr-6 pl-3 py-1.5 text-white" style={{ background: m.palette.deep }}>
            <div className="font-display italic text-[11px] leading-none opacity-80">{m.codename}</div>
            <div className="font-serif text-[17px] leading-tight group-hover/tag:text-gold transition">{m.name}</div>
          </div>
          <div className="poly-tag mt-1 pl-3 pr-5 h-6 flex items-center gap-1.5 text-[11px] bg-surface/95 text-ink w-fit"><StateDot state={m.state} />{STATE_LABEL[m.state]}</div>
        </Link>
      </div>
    </>
  )
}

export function AstralStage({ members }: { members: Member[] }) {
  const ref = useRef<HTMLElement>(null)
  const rm = useStudio((s) => s.ui.reducedMotion)
  const core = ['gemini', 'gpt', 'claude'].map((id) => members.find((m) => m.id === id)).filter(Boolean) as Member[]
  const onMove = (e: React.MouseEvent) => {
    if (rm || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    ref.current.style.setProperty('--mx', String(((e.clientX - r.left) / r.width - .5) * -1))
    ref.current.style.setProperty('--my', String(((e.clientY - r.top) / r.height - .5) * -1))
  }
  const reset = () => { ref.current?.style.setProperty('--mx', '0'); ref.current?.style.setProperty('--my', '0') }
  const names = ['GPT', 'Gemini', 'Claude', '盧西安 Lucian', 'Astral Intelligence Studio', '星穹事務所']

  return (
    <section ref={ref} onMouseMove={onMove} onMouseLeave={reset} data-parallax-root data-no-reveal aria-label="星穹舞台：AI 成員工作現場"
      className="relative overflow-hidden rounded-[18px] border border-line/70 stage-sky h-[520px] sm:h-[600px] xl:h-[680px] mb-6 shadow-paper">
      <div className="absolute inset-0 grid-lines" />

      {/* 星點 */}
      {STARS.map((s, i) => <span key={i} className="absolute rounded-full bg-gold anim-twinkle" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />)}

      {/* 巨大描邊字與直書 */}
      <div className="absolute inset-x-0 top-[4%] text-center pointer-events-none select-none" data-parallax=".5">
        <div className="font-display text-outline leading-none tracking-[.08em] text-[clamp(84px,15vw,250px)]">ASTRAL</div>
      </div>
      <div className="absolute left-4 top-[24%] hidden lg:block font-serif text-[13px] text-muted writing-vertical select-none" data-parallax="-.3">星穹事務所・三席工作站</div>
      <div className="absolute right-4 top-[16%] hidden lg:block font-display italic text-[12px] text-muted select-none [writing-mode:vertical-rl]" data-parallax="-.2">Intelligence Studio — Est. MMXXVI</div>

      {/* 渾天儀軌道 */}
      <div className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[min(78vw,760px)] aspect-square pointer-events-none"><div className="relative w-full h-full" data-spin="40">
        <svg viewBox="0 0 400 400" className="w-full h-full anim-spin text-gold" aria-hidden>
          <circle cx="200" cy="200" r="196" fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth=".6" />
          <circle cx="200" cy="200" r="160" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth=".6" className="anim-dash" />
          <ellipse cx="200" cy="200" rx="196" ry="70" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth=".6" transform="rotate(-18 200 200)" />
          {Array.from({ length: 24 }).map((_, i) => { const a = (i / 24) * Math.PI * 2; return <line key={i} x1={200 + Math.cos(a) * 188} y1={200 + Math.sin(a) * 188} x2={200 + Math.cos(a) * (i % 6 ? 192 : 180)} y2={200 + Math.sin(a) * (i % 6 ? 192 : 180)} stroke="currentColor" strokeOpacity=".6" strokeWidth=".8" /> })}
          <circle cx="396" cy="200" r="4" fill="currentColor" />
          <circle cx="40" cy="200" r="2.5" fill="currentColor" />
        </svg>
        <svg viewBox="0 0 400 400" className="absolute inset-[14%] w-[72%] h-[72%] anim-spin-rev text-lav" aria-hidden>
          <polygon points="200,10 380,200 200,390 20,200" fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth=".8" />
          <polygon points="200,60 330,200 200,340 70,200" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth=".6" />
          <circle cx="200" cy="10" r="4" fill="currentColor" />
        </svg>
      </div></div>

      {/* 漂浮多邊形 */}
      {POLYS.map((p, i) => <span key={i} className={cn('absolute anim-float-r', p.c, p.s)} style={{ background: `rgb(var(--${p.col}) / .7)`, animationDelay: `${p.d}s`, zIndex: 35 }} />)}

      {core.map((m) => <Character key={m.id} m={m} />)}

      {/* 地平線與倒影 */}
      <div className="absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-bg/90 to-transparent pointer-events-none" style={{ zIndex: 32 }} />

      <div className="absolute top-5 right-5" style={{ zIndex: 45 }}>
        <span className="chip bg-surface/85" title="目前為靜態去背立繪，Live2D 模型尚未載入"><Sparkles size={11} />靜態立繪・Live2D 預留</span>
      </div>

      {/* 底部跑馬燈 */}
      <div className="absolute inset-x-0 bottom-0 h-9 flex items-center overflow-hidden bg-ink text-bg/90" style={{ zIndex: 46 }}>
        <div className="flex whitespace-nowrap anim-marquee will-change-transform">
          {[0, 1].map((k) => (
            <div key={k} className="flex items-center" aria-hidden={k === 1}>
              {Array.from({ length: 3 }).flatMap((_, r) => names.map((n, i) => (
                <span key={`${r}-${i}`} className="flex items-center gap-6 px-6 font-display italic text-[15px] tracking-wide">
                  {n}<span className="poly-diamond w-2 h-2 bg-gold inline-block" />
                </span>
              )))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
