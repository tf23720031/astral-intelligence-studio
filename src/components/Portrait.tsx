import { cn } from '../lib/utils'
import type { Member } from '../types'

type Variant = 'full' | 'bust' | 'chibi' | 'avatar' | 'sheet' | 'cutout'

/** 莓寶 GPT Dot 預留形象：原創星點徽記，非角色立繪 */
function DotPlaceholder({ member, variant }: { member: Member; variant: Variant }) {
  const small = variant === 'avatar'
  return (
    <div className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden"
      style={{ background: `radial-gradient(120% 90% at 50% 20%, ${member.palette.primary}33, transparent 60%), radial-gradient(80% 60% at 70% 90%, ${member.palette.accent}40, transparent 70%)` }}>
      <svg viewBox="0 0 100 100" className={small ? 'w-[70%] h-[70%]' : 'w-[56%] max-w-[180px]'} aria-hidden>
        <circle cx="50" cy="50" r="40" fill="none" stroke={member.palette.primary} strokeWidth=".8" strokeDasharray="1 2.5" />
        <circle cx="50" cy="50" r="26" fill={member.palette.primary} opacity=".18" />
        <path d="M58 30a22 22 0 1 0 0 40a17 17 0 1 1 0-40z" fill={member.palette.primary} opacity=".85" />
        {[[22, 28], [78, 24], [82, 66], [24, 74], [50, 12]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 4 ? 2 : 1.3} fill={member.palette.accent} />)}
        <path d="M22 28 L50 12 L78 24 M82 66 L24 74" stroke={member.palette.accent} strokeWidth=".4" fill="none" />
      </svg>
      {!small && (
        <div className="mt-3 text-center">
          <div className="font-display italic text-[15px]" style={{ color: member.palette.primary }}>Portrait reserved</div>
          <div className="text-[11.5px] text-muted mt-0.5">預留形象・可於成員頁上傳替換</div>
        </div>
      )}
    </div>
  )
}

export function Portrait({ member, variant = 'bust', className, imgClassName, framed = true }: { member: Member; variant?: Variant; className?: string; imgClassName?: string; framed?: boolean }) {
  const src = member.customPortrait ?? member.portraits[variant] ?? member.portraits.bust ?? member.portraits.full
  const fit = variant === 'full' || variant === 'chibi' || variant === 'sheet' || variant === 'cutout' ? 'object-contain' : 'object-cover object-top'
  return (
    <div className={cn('relative overflow-hidden', framed && 'portrait-frame', className)}>
      {src ? (
        <img src={src} alt={`${member.name} 角色形象（${variant}）`} draggable={false} loading="lazy"
          className={cn('portrait-img w-full h-full select-none', fit, imgClassName)} />
      ) : (
        <DotPlaceholder member={member} variant={variant} />
      )}
    </div>
  )
}

export function Avatar({ member, size = 32, ring = true, className }: { member: Member; size?: number; ring?: boolean; className?: string }) {
  return (
    <div className={cn('relative shrink-0 rounded-full', className)} style={{ width: size, height: size, boxShadow: ring ? `0 0 0 1.5px rgb(var(--surface)), 0 0 0 2.5px ${member.palette.primary}` : undefined }}>
      <Portrait member={member} variant="avatar" className="w-full h-full rounded-full bg-[#F3EFE8]" />
    </div>
  )
}
