/** 星象事務所場景：古典拱窗、星圖、立體書架、渾天儀與書桌，以細線繪製 */
export function StudioBackdrop() {
  const shelf = (x: number) => (
    <g transform={`translate(${x} 70)`} opacity=".75">
      <rect x="0" y="0" width="120" height="260" fill="none" stroke="currentColor" strokeWidth=".8" />
      {[52, 104, 156, 208].map((y) => <line key={y} x1="0" x2="120" y1={y} y2={y} stroke="currentColor" strokeWidth=".7" />)}
      {Array.from({ length: 22 }).map((_, i) => {
        const row = i % 4, col = Math.floor(i / 4)
        const w = 5 + ((i * 7) % 6), h = 28 + ((i * 13) % 16)
        return <rect key={i} x={6 + col * 19 + (i % 2) * 8} y={row * 52 + 52 - h} width={w} height={h} fill="currentColor" opacity={.08 + (i % 3) * .05} stroke="currentColor" strokeWidth=".4" />
      })}
    </g>
  )
  return (
    <svg viewBox="0 0 1400 460" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full text-lav pointer-events-none" aria-hidden>
      <defs>
        <radialGradient id="win" cx="50%" cy="40%" r="60%"><stop offset="0" stopColor="rgb(var(--gold))" stopOpacity=".16" /><stop offset="1" stopColor="rgb(var(--gold))" stopOpacity="0" /></radialGradient>
      </defs>
      {/* 拱窗與星圖 */}
      <g transform="translate(560 20)">
        <path d="M0 330 V120 A140 140 0 0 1 280 120 V330" fill="url(#win)" stroke="currentColor" strokeWidth="1" />
        <path d="M14 330 V124 A126 126 0 0 1 266 124 V330" fill="none" stroke="currentColor" strokeWidth=".5" />
        <line x1="140" y1="-6" x2="140" y2="330" stroke="currentColor" strokeWidth=".5" />
        <line x1="0" y1="170" x2="280" y2="170" stroke="currentColor" strokeWidth=".5" />
        <circle cx="140" cy="128" r="70" fill="none" stroke="rgb(var(--gold))" strokeWidth=".6" strokeDasharray="2 4" />
        <circle cx="140" cy="128" r="46" fill="none" stroke="rgb(var(--gold))" strokeWidth=".5" />
        {[[90, 90], [120, 70], [170, 84], [196, 120], [160, 160], [104, 150], [70, 200], [220, 210]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.4 : 2.2} fill="rgb(var(--gold))" />)}
        <path d="M90 90 L120 70 L170 84 L196 120 L160 160 L104 150 Z" fill="none" stroke="rgb(var(--gold))" strokeWidth=".5" opacity=".8" />
      </g>
      {shelf(70)}{shelf(200)}{shelf(1080)}{shelf(1210)}
      {/* 渾天儀 */}
      <g transform="translate(470 250)" stroke="rgb(var(--gold))" fill="none" strokeWidth=".8" opacity=".85">
        <circle r="38" /><ellipse rx="38" ry="12" transform="rotate(-20)" /><ellipse rx="12" ry="38" transform="rotate(25)" />
        <circle r="4" fill="rgb(var(--gold))" /><line x1="0" y1="38" x2="0" y2="80" /><path d="M-20 80 H20" />
      </g>
      {/* 懸浮資料 */}
      <g transform="translate(920 170)" stroke="currentColor" fill="none" strokeWidth=".6" opacity=".8">
        <rect x="0" y="0" width="70" height="46" rx="3" /><path d="M8 34 L22 22 L34 28 L50 12 L62 18" stroke="rgb(var(--gold))" />
        <rect x="40" y="-40" width="50" height="30" rx="3" /><line x1="48" y1="-30" x2="82" y2="-30" /><line x1="48" y1="-22" x2="72" y2="-22" />
      </g>
      {/* 地板與書桌線 */}
      <line x1="0" y1="400" x2="1400" y2="400" stroke="currentColor" strokeWidth=".8" />
      <line x1="0" y1="408" x2="1400" y2="408" stroke="currentColor" strokeWidth=".4" />
      {Array.from({ length: 16 }).map((_, i) => <line key={i} x1={700} y1={400} x2={-400 + i * 150} y2={470} stroke="currentColor" strokeWidth=".3" opacity=".6" />)}
    </svg>
  )
}

/** 角色工作站底座：古典書桌輪廓 */
export function Desk({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 260 46" className="w-full h-[40px]" aria-hidden>
      <path d="M6 10 H254 L246 18 H14 Z" fill="rgb(var(--surface))" stroke="rgb(var(--gold))" strokeWidth=".8" />
      <line x1="24" y1="18" x2="20" y2="44" stroke="rgb(var(--gold))" strokeWidth=".8" />
      <line x1="236" y1="18" x2="240" y2="44" stroke="rgb(var(--gold))" strokeWidth=".8" />
      <path d="M100 18 Q130 30 160 18" fill="none" stroke={color} strokeWidth="1" />
      <circle cx="130" cy="25" r="2.2" fill={color} />
    </svg>
  )
}
