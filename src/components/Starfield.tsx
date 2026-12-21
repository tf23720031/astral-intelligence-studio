import { useEffect, useRef } from 'react'
import { useStudio } from '../store/useStudio'

/** 背景星塵與星軌：低密度、低對比，不影響閱讀；降低動態效果時僅繪製靜態星點 */
export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)
  const { theme, reducedMotion, starfield } = useStudio((s) => s.ui)

  useEffect(() => {
    const cv = ref.current
    if (!cv || !starfield) return
    const ctx = cv.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0, h = 0, raf = 0
    const dark = theme === 'dark'
    const starColor = dark ? '233,229,220' : '120,112,140'
    const gold = dark ? '207,182,141' : '188,161,124'
    type S = { x: number; y: number; r: number; tw: number; sp: number }
    let stars: S[] = []
    const trails: { x: number; y: number; vx: number; vy: number; life: number }[] = []

    const resize = () => {
      w = cv.clientWidth; h = cv.clientHeight
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round((w * h) / (dark ? 5200 : 9000))
      stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.1 + .2, tw: Math.random() * Math.PI * 2, sp: Math.random() * .015 + .004 }))
    }
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      // 遠方星軌弧線
      ctx.strokeStyle = `rgba(${gold},${dark ? .09 : .12})`; ctx.lineWidth = .6
      const cx = w * .82, cy = -h * .15
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx, cy, h * (.55 + i * .16), Math.PI * .55, Math.PI * .98); ctx.stroke() }
      for (const s of stars) {
        const a = reducedMotion ? .5 : .35 + Math.sin(s.tw + t * s.sp * .06) * .3
        ctx.fillStyle = `rgba(${starColor},${a * (dark ? .9 : .55)})`
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill()
      }
      if (!reducedMotion) {
        if (Math.random() < .0025 && trails.length < 2) trails.push({ x: Math.random() * w * .7 + w * .2, y: Math.random() * h * .3, vx: -2.2, vy: 1.1, life: 1 })
        for (let i = trails.length - 1; i >= 0; i--) {
          const tr = trails[i]
          const g = ctx.createLinearGradient(tr.x, tr.y, tr.x - tr.vx * 30, tr.y - tr.vy * 30)
          g.addColorStop(0, `rgba(${gold},${.55 * tr.life})`); g.addColorStop(1, `rgba(${gold},0)`)
          ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.lineTo(tr.x - tr.vx * 30, tr.y - tr.vy * 30); ctx.stroke()
          tr.x += tr.vx; tr.y += tr.vy; tr.life -= .008
          if (tr.life <= 0) trails.splice(i, 1)
        }
        raf = requestAnimationFrame(draw)
      }
    }
    resize()
    const ro = new ResizeObserver(() => { resize(); if (reducedMotion) draw(0) })
    ro.observe(cv)
    raf = requestAnimationFrame(draw)
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(draw) }
    document.addEventListener('visibilitychange', vis)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [theme, reducedMotion, starfield])

  if (!starfield) return null
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 w-full h-full z-0" />
}
