import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { cn } from '../lib/utils'
import { SOURCE_LABEL, SOURCE_TONE, STATE_LABEL, STATE_TONE } from '../lib/labels'
import type { DataSource, MemberState } from '../types'

/* 原創星象紋章：用於裝飾與空狀態 */
export function Sigil({ size = 64, className, spin = false }: { size?: number; className?: string; spin?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={cn('text-gold', className)} aria-hidden>
      <g className={spin ? 'anim-orbit origin-center' : ''} style={{ transformOrigin: '50px 50px' }}>
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth=".6" strokeDasharray="1 3" />
        <ellipse cx="50" cy="50" rx="46" ry="16" fill="none" stroke="currentColor" strokeWidth=".7" opacity=".7" transform="rotate(-24 50 50)" />
        <circle cx="90" cy="34" r="2" fill="currentColor" />
      </g>
      <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth=".8" />
      <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth=".4" opacity=".6" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line key={i} x1="50" y1="20" x2="50" y2={i % 3 === 0 ? 25 : 22.5} stroke="currentColor" strokeWidth=".7" transform={`rotate(${i * 30} 50 50)`} />
      ))}
      <path d="M50 33 L53 47 L67 50 L53 53 L50 67 L47 53 L33 50 L47 47 Z" fill="currentColor" opacity=".9" />
    </svg>
  )
}

export function Corner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('w-5 h-5 text-gold/70', className)} aria-hidden>
      <path d="M1 12 V3 a2 2 0 0 1 2 -2 H12" fill="none" stroke="currentColor" strokeWidth=".8" />
      <path d="M4 9 V5 a1 1 0 0 1 1 -1 H9" fill="none" stroke="currentColor" strokeWidth=".6" />
      <circle cx="2.5" cy="2.5" r="1" fill="currentColor" />
    </svg>
  )
}

export function SectionTitle({ eyebrow, title, action, className }: { eyebrow?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-end justify-between gap-3 mb-3', className)}>
      <div>
        {eyebrow && <div className="eyebrow leading-none mb-1">{eyebrow}</div>}
        <h3 className="h-title text-[15px] font-medium">{title}</h3>
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ eyebrow, title, desc, actions }: { eyebrow: string; title: string; desc?: string; actions?: ReactNode }) {
  return (
    <header className="relative flex flex-wrap items-end justify-between gap-4 mb-7 pt-2" data-parallax-root>
      {/* 描邊英文大字與漂浮多邊形（裝飾） */}
      <div className="absolute -top-4 right-0 font-display italic text-[clamp(48px,7vw,104px)] leading-none text-outline opacity-60 select-none pointer-events-none whitespace-nowrap hidden md:block" data-parallax=".35" aria-hidden>{eyebrow}</div>
      <span className="absolute right-[18%] -top-1 w-4 h-4 poly-diamond bg-gold/60 anim-float-r pointer-events-none" aria-hidden />
      <span className="absolute right-[30%] top-8 w-2.5 h-2.5 poly-tri bg-lav anim-float-r pointer-events-none" style={{ animationDelay: '-3s' }} aria-hidden />
      <div className="relative">
        <div className="flex items-center gap-2 mb-1"><span className="w-6 h-px bg-gold" /><span className="eyebrow">{eyebrow}</span></div>
        <h1 className="font-serif text-[26px] md:text-[32px] tracking-wide leading-tight" data-reveal="clip">{title}</h1>
        {desc && <p className="text-muted text-[13px] mt-1.5 max-w-2xl leading-relaxed" data-reveal="up" data-reveal-delay=".1">{desc}</p>}
      </div>
      {actions && <div className="relative flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

export function StateDot({ state, withLabel = false, className }: { state: MemberState; withLabel?: boolean; className?: string }) {
  const live = ['working', 'thinking', 'researching', 'meeting'].includes(state)
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[12px]', className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', STATE_TONE[state], live && 'anim-pulse')} />
      {withLabel && STATE_LABEL[state]}
    </span>
  )
}

export function SourceBadge({ source, className }: { source: DataSource; className?: string }) {
  return <span className={cn('chip border', SOURCE_TONE[source], className)}>{SOURCE_LABEL[source]}</span>
}

export function DemoStamp({ className }: { className?: string }) {
  return <span className={cn('chip border-lav/70 text-lav', className)} title="此區塊為前端模擬資料">示範資料</span>
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label className={cn('inline-flex items-center gap-2 select-none', disabled ? 'opacity-40' : 'cursor-pointer')}>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative w-9 h-5 rounded-full border transition', checked ? 'bg-ink border-ink' : 'bg-raised border-line')}>
        <span className={cn('absolute top-[2px] w-3.5 h-3.5 rounded-full transition-all', checked ? 'left-[18px] bg-gold' : 'left-[2px] bg-silver')} />
      </button>
      {label && <span className="text-[13px]">{label}</span>}
    </label>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex gap-1 border-b border-line/70 overflow-x-auto scroll-thin', className)} role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cn('relative px-3 h-9 text-[13px] whitespace-nowrap transition', value === t.id ? 'text-ink' : 'text-muted hover:text-ink')}>
          {t.label}
          {value === t.id && <motion.span layoutId={`tab-${tabs.map((x) => x.id).join('')}`} className="absolute left-2 right-2 -bottom-px h-[2px] bg-gold rounded-full" />}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange, size = 'md' }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex rounded-full border border-line bg-raised/60 p-0.5">
      {options.map((o) => (
        <button key={o.id} onClick={() => onChange(o.id)}
          className={cn('rounded-full transition', size === 'sm' ? 'px-2.5 h-6 text-[11.5px]' : 'px-3 h-7 text-[12.5px]', value === o.id ? 'bg-ink text-bg' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, children, width = 560, footer, eyebrow }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: ReactNode; width?: number; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[8vh] overflow-y-auto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
          <motion.div role="dialog" aria-modal aria-label={title}
            initial={{ y: 16, opacity: 0, scale: .985 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="relative card card-ornament w-full shadow-lift" style={{ maxWidth: width }}>
            <div className="flex items-start justify-between px-6 pt-5 pb-3">
              <div>
                {eyebrow && <div className="eyebrow">{eyebrow}</div>}
                <h2 className="font-serif text-[19px] tracking-wide">{title}</h2>
              </div>
              <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="關閉"><X size={16} /></button>
            </div>
            <div className="hairline mx-6" />
            <div className="px-6 py-4 max-h-[68vh] overflow-y-auto scroll-thin">{children}</div>
            {footer && <div className="px-6 pb-5 pt-1 flex justify-end gap-2">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="block text-[12px] text-muted mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-muted/80 mt-1">{hint}</span>}
    </label>
  )
}

export function EmptyState({ title, desc, action, compact }: { title: string; desc?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-14')}>
      <Sigil size={compact ? 40 : 64} className="opacity-60 mb-3" />
      <div className="font-serif text-[15px]">{title}</div>
      {desc && <p className="text-muted text-[12.5px] mt-1 max-w-sm">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md', className)} />
}

export function Bar({ value, color = 'rgb(var(--gold))', className, height = 6, warn }: { value: number | null; color?: string; className?: string; height?: number; warn?: boolean }) {
  return (
    <div className={cn('relative w-full rounded-full bg-ink/[.07] overflow-hidden', className)} style={{ height }}>
      {value != null ? (
        <motion.div className="absolute inset-y-0 left-0 rounded-full" initial={false} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ type: 'spring', stiffness: 80, damping: 20 }} style={{ background: warn ? 'rgb(var(--danger))' : color }} />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(135deg, rgb(var(--line)/.6) 0 4px, transparent 4px 8px)' }} />
      )}
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="font-display text-[26px] leading-none mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-[11.5px] text-muted mt-1">{sub}</div>}
    </div>
  )
}

export function Confirm({ open, title, body, confirmText = '確認', danger, onConfirm, onClose }: { open: boolean; title: string; body: ReactNode; confirmText?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title} width={440}
      footer={<><button className="btn" onClick={onClose}>取消</button><button className={cn('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={() => { onConfirm(); onClose() }}>{confirmText}</button></>}>
      <div className="text-[13.5px] leading-relaxed text-ink/85">{body}</div>
    </Modal>
  )
}
