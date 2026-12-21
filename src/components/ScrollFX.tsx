import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useStudio } from '../store/useStudio'

gsap.registerPlugin(ScrollTrigger)

/**
 * 全站捲動動畫引擎（GSAP ScrollTrigger）
 * - data-reveal="up|left|right|clip|scale|tilt"：進入視窗時揭露
 * - data-parallax="0.3"：捲動視差（正值較慢、負值反向）
 * - data-spin="90"：隨捲動旋轉角度
 * - data-count：數字由 0 計數到目前值
 * - main 中的頂層 .card 會自動以批次方式淡入
 * 「降低動態效果」開啟時全部停用。
 */
const FROM: Record<string, gsap.TweenVars> = {
  up: { y: 48, opacity: 0 },
  left: { x: -60, opacity: 0 },
  right: { x: 60, opacity: 0 },
  scale: { scale: .86, opacity: 0 },
  tilt: { y: 40, rotate: -4, opacity: 0, transformOrigin: '0% 100%' },
  clip: { clipPath: 'polygon(0 0, 0 0, 0 100%, 0 100%)' },
}

export function ScrollFX() {
  const loc = useLocation()
  const rm = useStudio((s) => s.ui.reducedMotion)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (rm) return
    let ctx: gsap.Context | null = null
    const timer = window.setTimeout(() => {
      const main = document.querySelector('main')
      if (!main) return
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('[data-reveal]', main).forEach((el) => {
          const kind = el.dataset.reveal || 'up'
          const to: gsap.TweenVars = kind === 'clip' ? { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)' } : { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }
          gsap.fromTo(el, FROM[kind] ?? FROM.up, {
            ...to, duration: kind === 'clip' ? 1.1 : .9, ease: 'power3.out', delay: Number(el.dataset.revealDelay ?? 0),
            clearProps: kind === 'clip' ? 'clipPath' : 'transform,opacity',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          })
        })
        gsap.utils.toArray<HTMLElement>('[data-parallax]', main).forEach((el) => {
          const f = Number(el.dataset.parallax)
          gsap.to(el, { yPercent: f * -40, ease: 'none', scrollTrigger: { trigger: el.closest('[data-parallax-root]') ?? el, start: 'top bottom', end: 'bottom top', scrub: .6 } })
        })
        gsap.utils.toArray<HTMLElement>('[data-spin]', main).forEach((el) => {
          gsap.to(el, { rotate: Number(el.dataset.spin), ease: 'none', scrollTrigger: { trigger: el.closest('[data-parallax-root]') ?? el, start: 'top bottom', end: 'bottom top', scrub: 1 } })
        })
        gsap.utils.toArray<HTMLElement>('[data-count]', main).forEach((el) => {
          const end = Number(el.textContent?.replace(/[^\d.]/g, '') || 0)
          if (!Number.isFinite(end) || end === 0) return
          const o = { v: 0 }
          gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true }, onUpdate: () => { el.textContent = String(Math.round(o.v)) } })
        })
        // 自動揭露頂層卡片（排除已有 data-reveal、巢狀卡片與看板拖曳區）
        const cards = gsap.utils.toArray<HTMLElement>('.card', main).filter((c) => !c.hasAttribute('data-reveal') && !c.parentElement?.closest('.card,[data-reveal],[data-no-reveal]'))
        ScrollTrigger.batch(cards, {
          start: 'top 94%', once: true,
          onEnter: (els) => gsap.fromTo(els, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .07, ease: 'power3.out', clearProps: 'transform,opacity' }),
        })
      }, main)
      ScrollTrigger.refresh()
    }, 380)
    return () => { window.clearTimeout(timer); ctx?.revert() }
  }, [loc.pathname, rm])

  // 頂部捲動進度條
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const on = () => { const h = document.documentElement; const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); el.style.transform = `scaleX(${p})` }
    on(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [loc.pathname])

  return <div ref={bar} aria-hidden className="scroll-progress fixed top-0 left-0 right-0 h-[2px] z-[80] bg-gradient-to-r from-lav via-gold to-gold pointer-events-none" />
}
