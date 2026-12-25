/** Weather illustrations drawn as SVG. */
export function WxIcon({ kind, night, size = 84 }: { kind: string; night?: boolean; size?: number }) {
  const cloud = (x = 0, y = 0, dark = false) => (
    <g transform={`translate(${x} ${y})`}>
      <path d="M22 62a14 14 0 0 1-1-28 20 20 0 0 1 38-6 15 15 0 0 1 5 34z" fill={dark ? 'url(#wc2)' : 'url(#wc)'} />
      <path d="M22 62a14 14 0 0 1-9-24c-1 12 8 18 20 18h40c-3 4-6 6-9 6z" fill="#5f7ea8" opacity=".45" />
    </g>)
  const sun = night
    ? <path d="M66 14a20 20 0 1 0 12 32A17 17 0 0 1 66 14z" fill="#e9eefb" />
    : <g><circle cx="62" cy="28" r="22" fill="#ffc36b" opacity=".25" /><circle cx="62" cy="28" r="14" fill="#ffcf80" /></g>
  const flake = (x: number, y: number, s = 1) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${s})`} stroke="#d9efff" strokeWidth="1.600" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-6V6M-2-4.500 0-2.500 2-4.500M-2 4.500 0 2.500 2 4.500" fill="none" />)}</g>
  const drop = (x: number, y: number) => <path key={x} d={`M${x} ${y}l-4 11`} stroke="#6fb8f5" strokeWidth="3" strokeLinecap="round" />
  return (
    <svg viewBox="0 0 90 92" width={size} height={size} aria-hidden>
      <defs><linearGradient id="wc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f3f8ff" /><stop offset="1" stopColor="#a9bfdc" /></linearGradient><linearGradient id="wc2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9cae2" /><stop offset="1" stopColor="#6c86ab" /></linearGradient></defs>
      {kind === 'clear' && <g transform="translate(-17 16) scale(1)">{sun}</g>}
      {kind === 'partly' && <>{sun}{cloud(0, 8)}</>}
      {kind === 'cloud' && <>{cloud(14, -4, true)}{cloud(-3, 8)}</>}
      {kind === 'fog' && <>{cloud(2, -6)}{[64, 73, 82].map((y, i) => <path key={y} d={`M${14 + i * 5} ${y}h${56 - i * 9}`} stroke="#b9cae2" strokeWidth="3.500" strokeLinecap="round" opacity=".8" />)}</>}
      {kind === 'rain' && <>{cloud(3, -6, true)}{drop(28, 64)}{drop(43, 68)}{drop(58, 64)}</>}
      {kind === 'snow' && <>{cloud(3, -6)}{flake(25, 70)}{flake(43, 78, 0.85)}{flake(61, 70)}</>}
      {kind === 'ice' && <>{cloud(3, -6, true)}{drop(28, 64)}{flake(45, 74)}{drop(62, 64)}</>}
      {kind === 'storm' && <>{cloud(3, -6, true)}<path d="M46 56 34 74h10l-4 15 16-21H46l5-12z" fill="#ffd27a" /></>}
    </svg>
  )
}

export function Compass({ dir, kt, gust, size = 170, unit = 'km/h' }: { dir: number; kt: number; gust?: number; size?: number; unit?: string }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Wind from ${Math.round(dir)} degrees at ${Math.round(kt)} ${unit}`}>
      <circle cx="100" cy="100" r="84" fill="rgb(5 12 26 / .5)" stroke="rgb(142 184 235 / .25)" />
      {Array.from({ length: 72 }, (_, i) => <line key={i} x1="100" x2="100" y1="19" y2={i % 18 === 0 ? 31 : i % 6 === 0 ? 27 : 23} stroke="#9db2cf" strokeWidth={i % 18 ? 1 : 2} opacity={i % 6 ? 0.45 : 0.9} transform={`rotate(${i * 5} 100 100)`} />)}
      {['N', 'E', 'S', 'W'].map((l, i) => { const a = (i * Math.PI) / 2; return <text key={l} x={100 + 57 * Math.sin(a)} y={105 - 57 * Math.cos(a)} textAnchor="middle" fontSize="15" fill={i ? '#9db2cf' : '#fff'}>{l}</text> })}
      <g transform={`rotate(${dir} 100 100)`} style={{ transition: 'transform .6s' }}><path d="M100 78 90 14l10 7 10-7z" fill="#7cc8ff" /><path d="M100 122v52" stroke="#7cc8ff" strokeWidth="3" strokeLinecap="round" opacity=".55" /></g>
      <circle cx="100" cy="100" r="31" fill="#0b1a30" stroke="rgb(142 184 235 / .3)" />
      <text x="100" y="105" textAnchor="middle" fontSize="25" fill="#e9f1fc">{Math.round(kt)}</text>
      <text x="100" y="120" textAnchor="middle" fontSize="11" fill="#9db2cf">{gust ? `gust ${Math.round(gust)}` : unit}</text>
    </svg>
  )
}
