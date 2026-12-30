import { ITEM_INFO, ItemKind } from '../game/config';

export function ItemIcon({ kind, size = 30 }: { kind: ItemKind; size?: number }) {
  const c = ITEM_INFO[kind].color;
  const ink = '#3a1e24';
  const common = { width: size, height: size, viewBox: '0 0 32 32', 'aria-hidden': true } as const;
  const rod = (d: string, col: string, w = 3.4) => (
    <>
      <path d={d} fill="none" stroke={ink} strokeWidth={w + 3} strokeLinecap="round" />
      <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" />
    </>
  );
  if (kind.startsWith('key_') || kind === 'master' || kind === 'car_key' || kind === 'shed_key' || kind === 'loco_key' || kind === 'depot_key' || kind === 'sewer_key') {
    return (
      <svg {...common}>
        {rod('M15 16h14M24 16v6M28.5 16v4', c, 3.5)}
        {kind === 'car_key'
          ? <rect x="2.5" y="9" width="13" height="14" rx="3" fill="#23262b" stroke={ink} strokeWidth="1.6" />
          : <><circle cx="9" cy="16" r="6" fill="none" stroke={ink} strokeWidth="6.5" /><circle cx="9" cy="16" r="6" fill="none" stroke={c} strokeWidth="3.5" /></>}
        {kind === 'master' && <path d="M6 24l-3 6h7l-1-6z" fill="#b3123a" stroke={ink} strokeWidth="1.2" />}
        {kind === 'loco_key' && <rect x="3" y="10" width="11" height="12" rx="2" fill="#2f5d50" stroke={ink} strokeWidth="1.4" />}
        {kind === 'depot_key' && <path d="M4 24h9v6H4z" fill="#fff4e0" stroke={ink} strokeWidth="1.2" />}
        {kind === 'sewer_key' && <path d="M3 22l5 2 5-2-2 6H5z" fill="#2f6f5f" stroke={ink} strokeWidth="1.3" />}
      </svg>
    );
  }
  switch (kind) {
    case 'crowbar':
      return <svg {...common}>{rod('M5 28L23 8c3-3.5 6-2 5 2', c)}<path d="M5 28l3-3.4" stroke="#d6334c" strokeWidth="3.5" strokeLinecap="round" /></svg>;
    case 'cutters':
      return (
        <svg {...common}>
          {rod('M6 28l10-12M26 28L16 16', c, 4)}
          {rod('M16 16l-5-11M16 16l5-11', '#9aa5ad', 2.6)}
          <circle cx="16" cy="16" r="2.4" fill={ink} />
        </svg>
      );
    case 'handle':
      return (
        <svg {...common}>
          <rect x="5" y="5" width="9" height="22" rx="3" fill="#b08a3e" stroke={ink} strokeWidth="1.6" />
          {rod('M9.5 13h13c3 0 4 2 4 4', c, 3.5)}
        </svg>
      );
    case 'gas':
      return (
        <svg {...common}>
          <path d="M21 9l4-4" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M10 9V5.5h8V9" fill="none" stroke={ink} strokeWidth="1.8" />
          <rect x="7" y="9" width="18" height="19" rx="3" fill={c} stroke={ink} strokeWidth="1.6" />
          <path d="M11.5 14l9 9M20.5 14l-9 9" stroke="#fff4e0" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'battery':
      return (
        <svg {...common}>
          <rect x="8" y="6" width="5" height="4.5" fill="#d6334c" stroke={ink} strokeWidth="1.4" />
          <rect x="19" y="6" width="5" height="4.5" fill="#3f7fd9" stroke={ink} strokeWidth="1.4" />
          <rect x="4" y="10" width="24" height="17" rx="2.5" fill={c} stroke={ink} strokeWidth="1.6" />
          <path d="M8 18.5h5M10.5 16v5M19 18.5h5" stroke="#fff4e0" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'spark':
      return (
        <svg {...common}>
          <rect x="13" y="3" width="6" height="11" rx="2" fill={c} stroke={ink} strokeWidth="1.5" />
          <path d="M10.5 14h11l-1.5 5h-8z" fill="#9aa5ad" stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="13.5" y="19" width="5" height="6" fill="#c7ced4" stroke={ink} strokeWidth="1.4" />
          <path d="M16 25v4h3.5" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'hammer':
      return (
        <svg {...common}>
          {rod('M8 27L19 12', c, 3.2)}
          <path d="M12 8l10-4 6 6-9 5z" fill="#7c8791" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'wrench':
      return (
        <svg {...common}>
          {rod('M7 26L19 13', c, 3.6)}
          <path d="M19 5a6.2 6.2 0 1 0 8 8l-4.2 1-3.8-3.8z" fill={c} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'saw':
      return (
        <svg {...common}>
          <path d="M11 10l18 9-1.5 4-2.5-1.5-1 2.5-2.5-1.8-1 2.3-2.5-2-1 2.2-2.5-2-1 2-3-3.2z" fill={c} stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M3 9l8-3 3.5 7.5L8 17z" fill="#d6813a" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'crossbow':
      return (
        <svg {...common}>
          {rod('M6 26L23 9', c, 3.2)}
          {rod('M11 5c9-1 16 7 16 16', '#7c8791', 2.2)}
          <path d="M11 5L27 21" stroke={ink} strokeWidth="1.2" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...common}>
          {rod('M7 25L21 11', '#d9c9a0', 2)}
          <circle cx="23.5" cy="8.5" r="4.6" fill={c} stroke={ink} strokeWidth="1.6" />
          <path d="M5 21l-1.5 7.5L11 27z" fill="#fff4e0" stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case 'pie':
      return (
        <svg {...common}>
          <path d="M3 21c0-8 6-13.5 13-13.5S29 13 29 21z" fill={c} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 16.5l2 3M15.5 13l1 4M22 15.5l-1.2 3" stroke="#8f5c14" strokeWidth="1.7" strokeLinecap="round" />
          <rect x="2" y="21" width="28" height="3.8" rx="1.9" fill="#fff4e0" stroke={ink} strokeWidth="1.4" />
        </svg>
      );
    case 'crank':
      return <svg {...common}><path d="M6 25h12V11h10" fill="none" stroke={ink} strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M6 25h12V11h10" fill="none" stroke="#7c8791" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="28" cy="11" r="4.5" fill={c} stroke={ink} strokeWidth="1.6" /></svg>;
    case 'coal':
      return <svg {...common}><path d="M7 28c-2-8 1-15 9-17 8 2 11 9 9 17z" fill="#8a7a5c" stroke={ink} strokeWidth="1.6" /><path d="M12 11l4-5 4 5" fill="none" stroke={ink} strokeWidth="1.6" /><circle cx="13" cy="19" r="2.6" fill="#1e1c1d" /><circle cx="19" cy="22" r="2.4" fill="#1e1c1d" /><circle cx="16" cy="15" r="2" fill="#1e1c1d" /></svg>;
    case 'regulator':
      return <svg {...common}><rect x="5" y="22" width="16" height="6" rx="2" fill="#4a5560" stroke={ink} strokeWidth="1.5" /><path d="M13 22L22 7" stroke={ink} strokeWidth="5.5" strokeLinecap="round" /><path d="M13 22L22 7" stroke="#9aa5ad" strokeWidth="2.8" strokeLinecap="round" /><circle cx="23" cy="6" r="4" fill={c} stroke={ink} strokeWidth="1.5" /></svg>;
    case 'screwdriver':
      return <svg {...common}><path d="M6 26L16 16" stroke={ink} strokeWidth="8" strokeLinecap="round" /><path d="M6 26L16 16" stroke="#f2b632" strokeWidth="5" strokeLinecap="round" /><path d="M16 16L27 5" stroke={ink} strokeWidth="5" strokeLinecap="round" /><path d="M16 16L27 5" stroke="#9aa5ad" strokeWidth="2.5" strokeLinecap="round" /></svg>;
    case 'chestkey':
      return <svg {...common}><circle cx="9" cy="16" r="5.5" fill="none" stroke={ink} strokeWidth="5.5" /><circle cx="9" cy="16" r="5.5" fill="none" stroke={c} strokeWidth="2.8" /><path d="M14 16h14M25 16v5" stroke={ink} strokeWidth="5.5" strokeLinecap="round" /><path d="M14 16h14M25 16v5" stroke={c} strokeWidth="2.8" strokeLinecap="round" /></svg>;
    case 'shovel':
      return (
        <svg {...common}>
          {rod('M6 8l13 13', c, 3)}
          {rod('M4 10l4-4', c, 2.8)}
          <path d="M17 19l8 2 2 8-8-2z" fill="#6b747d" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'safe_note':
      return (
        <svg {...common}>
          <path d="M6 4h15l5 5v19H6z" fill={c} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M21 4v5h5" fill="#efe0a8" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M10 13h12M10 18h12M10 23h8" stroke="#8ab4cf" strokeWidth="1.2" />
          <path d="M11 12.5l2.5 6M15.5 12.5c2 0 2.5 2 0 3.5s-2 3.5 0 3.5M20 13.5l2 4.5" stroke="#b3123a" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'raft_planks':
      return (
        <svg {...common}>
          <g stroke={ink} strokeWidth="1.5" strokeLinejoin="round">
            <path d="M4 10h24l-1.5 5H5.5z" fill="#c4935f" />
            <path d="M5 16h24l-1.5 5H6.5z" fill="#a87644" />
            <path d="M6 22h24l-1.5 5H7.5z" fill="#b07a45" />
          </g>
          <path d="M9 9.5v18M23 9.5v18" stroke="#8a6a3d" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="9" cy="18" r="1.4" fill="#4a5560" stroke={ink} strokeWidth="0.8" />
          <circle cx="23" cy="18" r="1.4" fill="#4a5560" stroke={ink} strokeWidth="0.8" />
        </svg>
      );
    case 'raft_rope':
      return (
        <svg {...common}>
          <circle cx="15" cy="17" r="9" fill="none" stroke={ink} strokeWidth="5.2" />
          <circle cx="15" cy="17" r="9" fill="none" stroke={c} strokeWidth="2.8" />
          <circle cx="15" cy="17" r="5.2" fill="none" stroke={ink} strokeWidth="4.4" />
          <circle cx="15" cy="17" r="5.2" fill="none" stroke="#b8934e" strokeWidth="2.2" />
          <path d="M22 23c3 2 5 1 6-1" fill="none" stroke={ink} strokeWidth="4.4" strokeLinecap="round" />
          <path d="M22 23c3 2 5 1 6-1" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'raft_sail':
      return (
        <svg {...common}>
          <path d="M5 8c7-3 15-3 22 0v16c-7 3-15 3-22 0z" fill={c} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M5 15c7-2.4 15-2.4 22 0" fill="none" stroke="#b3123a" strokeWidth="3" />
          <path d="M8 10.5c5-1.8 11-1.8 16 0M8 21.5c5 1.8 11 1.8 16 0" fill="none" stroke="#c9b68a" strokeWidth="1.2" />
          <path d="M4 8v16M28 8v16" stroke="#8a5f36" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'map':
      return (
        <svg {...common}>
          <path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z" fill={c} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 5v19M20 8v19" stroke={ink} strokeWidth="1" opacity=".45" />
          <path d="M22 12.5l4 4M26 12.5l-4 4" stroke="#c2183f" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <rect x="8" y="11" width="16" height="17" rx="4" fill={c} stroke={ink} strokeWidth="1.6" />
          <rect x="11" y="16" width="10" height="7" rx="1.5" fill="#fff4e0" />
          <path d="M6.5 7.5c3-2 16-2 19 0l-1 5h-17z" fill="#fff4e0" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function EyeIcon({ open, size = 34 }: { open: number; size?: number }) {
  const h = 2 + open * 9;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <path d={`M3 20 Q20 ${20 - h * 1.7} 37 20 Q20 ${20 + h * 1.7} 3 20Z`} fill="#fffaf0" stroke="#3a1e24" strokeWidth="2.4" strokeLinejoin="round" />
      {open > 0.15 && <circle cx="20" cy="20" r={Math.min(6, h * 0.75)} fill={open > 0.95 ? '#b3123a' : '#3a1e24'} />}
    </svg>
  );
}

export function DogIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 7l3 3v7a4 4 0 0 0 8 0v-7l3-3-2-2-3 2h-4L7 5z" fill="#a86838" stroke="#3a1e24" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="10" cy="12" r="1.2" fill="#3a1e24" />
      <circle cx="14" cy="12" r="1.2" fill="#3a1e24" />
      <ellipse cx="12" cy="15" rx="2" ry="1.4" fill="#3a1e24" />
      <path d="M8 18.5h8" stroke="#b3123a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function DiceIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" fill="#fffaf0" stroke="#3a1e24" strokeWidth="2" />
      {[[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="#b3123a" />)}
    </svg>
  );
}
