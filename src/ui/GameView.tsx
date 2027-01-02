import { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES, ITEM_INFO, ItemKind, ROUTES, RouteId, Settings } from '../game/config';
import { Game, HudState } from '../game/game';
import { DogIcon, EyeIcon, ItemIcon } from './Icons';
import { SettingsFields } from './Menu';
import Codex from './Codex';

interface Props {
  settings: Settings;
  onSettings: (s: Settings) => void;
  onMenu: () => void;
  onRestart: (newSeed: boolean) => void;
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ROUTE_SHORT: Record<RouteId, string> = { door: 'Дверь', car: 'Машина', tunnel: 'Подвал', train: 'Поезд', raft: 'Плот', roof: 'Крыша', crypt: 'Склеп', lift: 'Лифт' };
const SHORT_USE: Partial<Record<ItemKind, string>> = {
  jam: 'ПКМ — бросить', pie: 'ПКМ — съесть', crossbow: 'ПКМ — выстрел',
  smoke: 'ПКМ — бросить (оглушает рядом)', lockpick: 'ЛКМ по двери/сундуку',
  bell: 'ПКМ — бросить (звон-приманка)', gem: 'ЛКМ по статуе в склепе',
  oil: 'ПКМ — смазать дверь/люк', bronze_key: 'ЛКМ по люку на крыше',
  scissors:'ПКМ по растяжке', flaregun:'ПКМ — выстрел', flare:'Боеприпас ракетницы', salt:'ПКМ по газовой плите', lens:'ЛКМ по зеркалу', board:'ПКМ по провалу', candle:'ПКМ — зажечь', charm:'ПКМ — активировать',
  screwdriver: 'ЛКМ по люку', chestkey: 'ЛКМ по сундуку', hammer: 'ЛКМ по доскам',
  shovel: 'ЛКМ по грядке, куче и земляной стене', crank: 'ЛКМ по колодцу', depot_key: 'ЛКМ по люку', sewer_key: 'ЛКМ по люку',
  raft_planks: 'ЛКМ по плоту', raft_rope: 'ЛКМ по плоту', raft_sail: 'ЛКМ по плоту',
};
const WIN_TEXT: Record<RouteId, string> = {
  door: 'Ты выскочил за калитку. Бабуля машет вслед платочком и кричит: «Пирожки в дорогу возьми!» Ты не оборачиваешься.',
  car: 'Мотор чихнул, взревел — и дедовы «Жигули» вынесли тебя сквозь ворота. В зеркале заднего вида бабуля грозит скалкой.',
  tunnel: 'Ты вылез из подземного хода посреди огорода, весь в паутине и кирпичной пыли. В доме гремят кастрюли. Беги.',
  train: 'Паровоз деда дал протяжный гудок, вышиб ворота тоннеля и вынес тебя на свет. Где-то позади бабуля бежит по шпалам с половником и кричит: «Шарфик! Шарфик надень!»',
  raft: 'Ты оттолкнулся от причала, и плот с парусом поплыл по подземной реке в темноту. Вода шумит, фонарь качается — а впереди, кажется, свет!',
  roof: 'Верёвочная лестница качнулась под ногами. Ты соскользнул с крыши особняка в ночной лес — позади в окне ещё долго горел свет... и раздавалось сердитое «ПИРОЖКИ!»',
  lift: 'Кабина скрипнула, шестерни провернулись — и лифт увёз тебя в лесной тоннель. Бабуля осталась наверху, у закрытой решётки.',
  crypt: 'Ты спустился по канату в заброшенный подземный колодец. Каменная плита с грохотом упала за спиной, и в тишине остался только твой шаг. Ты вышел к реке — и ушёл.',
};

function SafeModal({ game, hasNote }: { game: Game; hasNote: boolean }) {
  const [digits, setDigits] = useState('');
  const [err, setErr] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const press = (d: string) => {
    setErr(false);
    setDigits((prev) => (prev.length >= 4 ? prev : prev + d));
  };
  const back = () => { setErr(false); setDigits((prev) => prev.slice(0, -1)); };
  const clear = () => { setErr(false); setDigits(''); };
  const submit = () => {
    if (digits.length < 4) { setErr(true); setShakeKey((k) => k + 1); return; }
    const ok = game.submitSafeCode(digits);
    if (!ok) {
      setErr(true);
      setShakeKey((k) => k + 1);
      setDigits('');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code.startsWith('Numpad') ? e.code.replace('Numpad', 'Digit') : e.code;
      if (code.startsWith('Digit') && code.length === 6) {
        e.preventDefault();
        press(code[5]);
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Overlay tone="jam">
      <div key={shakeKey} className={`grid gap-4 ${err ? 'safe-shake' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-soft">Темница · секретная комната</p>
            <h2 className="title-jam text-4xl sm:text-5xl">Кодовый сейф</h2>
          </div>
          <button type="button" className="btn !min-h-[36px] !px-3 text-xs" onClick={() => game.closeSafe()}>Отойти (Esc)</button>
        </div>

        <div className="rounded-xl border-2 border-ink bg-[#2f363e] p-4 text-linen shadow-[inset_0_2px_0_rgba(255,255,255,0.14)]">
          <div className="mb-3 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#d9aa45]">
            <span>Сейф «Дача-1»</span>
            <span className={err ? 'text-[#ff6a7a]' : 'text-[#8ef0b0]'}>{err ? 'НЕВЕРНЫЙ КОД' : 'ВВЕДИ 4 ЦИФРЫ'}</span>
          </div>
          <div className="grid grid-cols-4 gap-2.5" aria-label="Введённый пароль">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`grid h-14 place-items-center rounded-lg border-2 font-mono text-3xl font-bold ${
                err ? 'border-[#ff596c] bg-[#4b1d24] text-[#ffd4d9]' : digits[i] ? 'border-sun bg-[#19221d] text-sun' : 'border-[#5a6470] bg-[#1c2127] text-[#6d7782]'
              }`}>
                {digits[i] ?? '•'}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button key={n} type="button" className="btn !min-h-[48px] text-xl tabular-nums" onClick={() => press(n)}>{n}</button>
          ))}
          <button type="button" className="btn !min-h-[48px] text-sm" onClick={clear}>Сброс</button>
          <button type="button" className="btn !min-h-[48px] text-xl tabular-nums" onClick={() => press('0')}>0</button>
          <button type="button" className="btn !min-h-[48px] text-lg" onClick={back} aria-label="Стереть последнюю цифру">←</button>
        </div>

        <button type="button" className="btn btn-jam !min-h-[50px] text-base" onClick={submit}>Открыть сейф</button>
        <p className="text-center text-xs text-ink-soft">
          {hasNote
            ? 'Вспомни 4 цифры с найденного листочка (можно набирать с клавиатуры).'
            : 'Подсказка: листочек с паролем спрятан где-то в доме, подвале или во дворе.'}
        </p>
      </div>
    </Overlay>
  );
}

function NoteModal({ game, code }: { game: Game; code: string }) {
  const spaced = code.split('').join('   ');
  return (
    <Overlay tone="sun">
      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <span className="rounded-md border-2 border-ink bg-sun px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Находка · листочек</span>
          <span className="text-xs font-bold text-ink-soft">v1.2 · Тайна темницы</span>
        </div>
        <div className="note-paper -rotate-[0.8deg] rounded-xl border-2 border-ink px-5 py-5 shadow-[4px_4px_0_#3a1e24]">
          <p className="font-hand text-xl leading-snug text-ink">
            «Записала пароль от железного сейфа в темнице, чтобы дед опять не перепутал. Внуку не показывать! Особенно если полезет к факелам!»
          </p>
          <div className="my-4 rounded-lg border-2 border-dashed border-jam/60 bg-white/75 py-3 text-center">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink-soft">Пароль от сейфа</div>
            <div className="mt-1 font-hand text-5xl font-bold tracking-widest text-jam">{spaced}</div>
          </div>
          <p className="text-right font-hand text-lg text-ink-soft">— Бабуля ♥</p>
        </div>
        <p className="text-center text-xs text-ink-soft">Запомни эти 4 цифры и введи их в сейфе за потайным факелом в темнице. Листочек останется лежать там, где ты его нашёл.</p>
        <button type="button" className="btn btn-jam !min-h-[48px] text-base" onClick={() => game.closeNote()}>Запомнить и продолжить</button>
      </div>
    </Overlay>
  );
}

function Minimap({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      const cv = ref.current;
      if (!cv) return;
      const h = game.house;
      const L = h.levels[game.level];
      if (!L) return;
      let maxZ = 0;
      for (const r of h.rooms) if (r.level === L.id) maxZ = Math.max(maxZ, r.y + r.h);
      const LH = Math.max(L.h, maxZ);
      const s = Math.floor(Math.min(176 / L.w, 150 / LH));
      const W = L.w * s + 8, H = LH * s + 8;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`; }
      const g = cv.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.setTransform(dpr, 0, 0, dpr, (4 - L.ox * s) * dpr, 4 * dpr);
      const p = game.player;
      const pc = Math.min(h.h - 1, Math.max(0, Math.floor(p.z / 2.4))) * h.w + Math.min(h.w - 1, Math.max(0, Math.floor(p.x / 2.4)));
      const cur = h.cellRoom[pc];
      for (const r of h.rooms) {
        if (!r.visited || r.level !== L.id) continue;
        g.fillStyle = r.type === 'river' ? '#8fd0e6' : r.id === cur ? '#ffe9a8' : r.type === 'yard' ? '#cfe8b0' : r.secret ? '#f7c6d2' : r.hall ? '#fffaf0' : r.type === 'sewer' ? '#e8c9a4' : '#f3e6c6';
        g.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
      }
      g.lineCap = 'round';
      const ink = '#3a1e24';
      for (const e of h.edges.values()) {
        if (h.rooms[e.a >= 0 ? e.a : e.b].level !== L.id || e.type === 'pass') continue;
        const va = e.a >= 0 && h.rooms[e.a].visited, vb = e.b >= 0 && h.rooms[e.b].visited;
        if (!va && !vb) continue;
        const x0 = e.cx * s, y0 = e.cz * s, x1 = e.o === 'H' ? x0 + s : x0, y1 = e.o === 'H' ? y0 : y0 + s;
        const seg = (a: number, b: number, col: string, w: number) => {
          g.strokeStyle = col; g.lineWidth = w;
          g.beginPath(); g.moveTo(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a); g.lineTo(x0 + (x1 - x0) * b, y0 + (y1 - y0) * b); g.stroke();
        };
        const secret = e.type === 'shelf' || e.type === 'carpet' || e.type === 'vent' || e.type === 'clockpass' || e.type === 'fridgepass' || e.type === 'torchpass' || e.type === 'brickpass';
        if (e.type === 'wall' || e.type === 'window' || e.type === 'railgate' || e.type === 'riverpass' || (secret && !e.found)) seg(0, 1, ink, 2);
        else {
          seg(0, 0.28, ink, 2); seg(0.72, 1, ink, 2);
          if (e.type === 'locked' && e.locked && e.keyKind) seg(0.3, 0.7, ITEM_INFO[e.keyKind].color, 4);
          else if (e.type === 'exit' || e.type === 'garage' || e.type === 'tunnel') seg(0.2, 0.8, '#4f9a43', 5);
          else if (secret) { g.setLineDash([2, 3]); seg(0.3, 0.7, '#b3123a', 2); g.setLineDash([]); }
        }
      }
      // лестницы и люки
      for (const l of h.links) {
        if (!l.found) continue;
        for (const [c, up] of [[l.a, false], [l.b, true]] as [number, boolean][]) {
          if (h.cellLevel[c] !== L.id || !h.rooms[h.cellRoom[c]].visited) continue;
          const mx = ((c % h.w) + 0.5) * s, my = (Math.floor(c / h.w) + 0.5) * s, d = up ? -1 : 1;
          g.fillStyle = l.kind === 'stairs' ? '#3f7fd9' : '#b3123a';
          g.strokeStyle = '#fff'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(mx, my + d * 4.5); g.lineTo(mx + 4.5, my - d * 3.5); g.lineTo(mx - 4.5, my - d * 3.5); g.closePath(); g.fill(); g.stroke();
        }
      }
      // v1.2: дворовый пёс на плане 1 этажа
      const dp = game.dogPos();
      if (dp && dp.level === L.id) {
        const dx = (dp.x / 2.4) * s, dy = (dp.z / 2.4) * s;
        g.fillStyle = dp.state === 'eating' || dp.state === 'to_jam' ? '#b3123a' : dp.state === 'chase' ? '#e6552e' : '#9c6236';
        g.strokeStyle = '#fff'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(dx, dy, 4, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      const px = (p.x / 2.4) * s, py = (p.z / 2.4) * s;
      g.save();
      g.translate(px, py);
      g.rotate(-p.yaw);
      g.fillStyle = '#b3123a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5); g.closePath(); g.fill(); g.stroke();
      g.restore();
    };
    draw();
    const id = window.setInterval(draw, 140);
    return () => clearInterval(id);
  }, [game]);
  return <canvas ref={ref} className="block" aria-label="План этажа" />;
}

function TouchControls({ game, settings }: { game: Game; settings: Settings }) {
  const stick = useRef<{ id: number; x: number; y: number } | null>(null);
  const lookP = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const layout = settings.touchLayout;
  const stop = () => { stick.current = null; game.setMove(0, 0); setKnob({ x: 0, y: 0 }); };
  const buttonStyle = (item: typeof layout.leftClick) => ({ position: 'absolute' as const, left: item.x + '%', top: item.y + '%', width: item.size, height: item.size, opacity: item.opacity, touchAction: 'none' as const });
  const buttonClass = 'pointer-events-auto grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-linen text-xs font-black text-ink shadow-[2px_2px_0_#3a1e24] active:bg-sun select-none';
  return (
    <div className="pointer-events-none absolute inset-0 z-0 select-none">
      <div className="pointer-events-auto absolute right-0 top-0 h-[68%] w-[55%] touch-none" onPointerDown={(e) => { lookP.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const l = lookP.current; if (!l || l.id !== e.pointerId) return; game.look((e.clientX - l.x) * 2, (e.clientY - l.y) * 2); l.x = e.clientX; l.y = e.clientY; }} onPointerUp={() => { lookP.current = null; }} onPointerCancel={() => { lookP.current = null; }} />
      <div className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-[3px] border-white/60 bg-slate-900/25 shadow-[inset_0_0_18px_rgba(0,0,0,.25)]" style={{ left: layout.joystick.x + '%', top: layout.joystick.y + '%', width: layout.joystick.size, height: layout.joystick.size, opacity: layout.joystick.opacity, touchAction: 'none' }} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); stick.current = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2 }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const p = stick.current; if (!p || p.id !== e.pointerId) return; const radius = layout.joystick.size * .34; let dx = (e.clientX - p.x) / radius, dy = (e.clientY - p.y) / radius; const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; } if (len < .12) { dx = 0; dy = 0; } game.setMove(dx, dy); setKnob({ x: dx * radius, y: dy * radius }); }} onPointerUp={stop} onPointerCancel={stop}>
        <div className="absolute left-1/2 top-1/2 size-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80 bg-jam shadow-md" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
      </div>
      <button type="button" className={buttonClass} style={buttonStyle(layout.leftClick)} onPointerDown={(e) => { e.stopPropagation(); game.interact(); }} aria-label="Левая кнопка мыши">ЛКМ</button>
      <button type="button" className={buttonClass} style={buttonStyle(layout.rightClick)} onPointerDown={(e) => { e.stopPropagation(); game.useSelected(); }} aria-label="Правая кнопка мыши">ПКМ</button>
      <button type="button" className={buttonClass} style={buttonStyle(layout.crouch)} onPointerDown={(e) => { e.stopPropagation(); game.toggleCrouch(); }} aria-label="Присесть">Сесть</button>
      <button type="button" className={buttonClass} style={buttonStyle(layout.run)} onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); game.setRun(true); }} onPointerUp={() => game.setRun(false)} onPointerCancel={() => game.setRun(false)} onPointerLeave={() => game.setRun(false)} aria-label="Бег">Бег</button>
      <button type="button" className="pointer-events-auto absolute right-4 top-4 grid size-11 place-items-center rounded-full border-2 border-ink bg-linen/85 font-bold text-ink shadow" onClick={() => game.pause()} aria-label="Пауза">Ⅱ</button>
      <button type="button" className="pointer-events-auto absolute right-4 top-16 grid size-11 place-items-center rounded-full border-2 border-ink bg-linen/85 text-[10px] font-bold text-ink shadow" onClick={() => game.toggleFlash()} aria-label="Фонарик">Свет</button>
    </div>
  );
}

function Overlay({ children, tone = 'light' }: { children: React.ReactNode; tone?: 'light' | 'jam' | 'sun' }) {
  const bg = tone === 'jam' ? 'bg-jam-dark/55' : tone === 'sun' ? 'bg-white/80' : 'bg-linen/60';
  return (
    <div className={`scroll-soft absolute inset-0 z-30 flex overflow-y-auto p-4 backdrop-blur-[3px] ${bg}`}>
      <div className="sticker pop m-auto w-full max-w-[540px] overflow-hidden text-ink">
        <div className="gingham h-3 border-b-2 border-ink" />
        <div className="grid gap-4 p-5 sm:p-7">{children}</div>
      </div>
    </div>
  );
}

function Stats({ hud }: { hud: HudState }) {
  const rows: [string, string][] = [
    ['Сид', hud.seed], ['Версия', hud.version], ['Сложность', hud.diffName], ['Дом', hud.sizeName],
    ['Время', fmt(hud.time)], ...(hud.granny ? [['День', `${Math.min(hud.day, hud.maxDays)} из ${hud.maxDays}`] as [string, string]] : []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="rounded-lg border-2 border-ink/25 bg-white/60 px-3 py-2">
          <dt className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">{k}</dt>
          <dd className="break-all font-bold tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function RouteList({ hud, big = false }: { hud: HudState; big?: boolean }) {
  return (
    <ul className={big ? 'grid gap-1' : 'grid gap-[3px]'} data-testid="route-list">
      {hud.routes.map((r) => {
        const ready = r.needs.every((n) => n.done);
        return (
          <li key={r.id} className="flex items-center gap-1">
            <span className={`${big ? 'w-32 text-sm' : 'w-[46px] text-[11px]'} shrink-0 font-bold leading-none ${ready ? 'text-grass' : ''}`}>{big ? ROUTES[r.id].name : ROUTE_SHORT[r.id]}</span>
            <span className="flex gap-0.5">
              {r.needs.map((n) => (
                <span key={n.kind} title={`${ITEM_INFO[n.kind].name}${n.done ? ' — использовано' : n.have ? ' — у тебя' : ''}`}
                  className={`grid ${big ? 'size-6' : 'size-5'} place-items-center rounded border-2 ${n.done ? 'border-ink bg-grass/80' : n.have ? 'border-ink bg-sun' : 'border-ink/25 bg-white/60 opacity-70'}`}>
                  <ItemIcon kind={n.kind} size={big ? 16 : 13} />
                </span>
              ))}
            </span>
            {big && <span className="text-xs text-ink-soft">{ROUTES[r.id].where}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export default function GameView({ settings, onSettings, onMenu, onRestart }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(settings.minimap);
  const [copied, setCopied] = useState(false);
  const [guide,setGuide]=useState(false);
  const initial = useRef(settings);
  const phaseRef = useRef<string>('intro');
  const [touch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);

  useEffect(() => {
    let g: Game | null = null;
    try {
      g = new Game(canvasRef.current!, initial.current, setHud);
      setGame(g);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    return () => { g?.dispose(); setGame(null); };
  }, []);

  useEffect(() => { game?.applySettings(settings); }, [game, settings]);
  useEffect(() => { setShowMap(settings.minimap); }, [settings.minimap]);
  useEffect(() => {
    if (!hud) return;
    phaseRef.current = hud.phase;
    if (hud.phase !== 'playing') document.querySelectorAll('.scroll-soft').forEach((el) => { el.scrollTop = 0; });
  }, [hud?.phase]);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const ph = phaseRef.current;
      if (e.code === settings.controls.map && ph === 'playing') setShowMap((v) => !v);
      else if (e.code === 'Enter') {
        if (ph === 'intro') game?.begin();
        else if (ph === 'paused') game?.resume();
        else if (ph === 'caught') game?.wake();
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [game, settings.controls.map]);

  const ph = hud?.phase ?? 'intro';
  const playing = ph === 'playing';
  const diff = DIFFICULTIES[settings.difficulty];
  const dark = !!hud?.dark;
  const dogBadge = hud && playing && hud.dogState !== 'none' && (hud.dogState !== 'patrol' || hud.room.includes('двор') || hud.room.includes('Двор') || hud.room === 'Сарай');

  const copySeed = () => {
    if (!hud) return;
    void navigator.clipboard?.writeText(hud.seed).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };

  return (
    <div className={`relative h-full w-full overflow-hidden ${dark ? 'hud-dark bg-[#060914]' : 'bg-[#bfe4fa]'}`}>
      <canvas ref={canvasRef} className={`block h-full w-full ${ph === 'scare' ? 'shake' : ''}`} />

      {error && (
        <Overlay>
          <h2 className="title-jam text-5xl">Ой.</h2>
          <p>Не получилось запустить 3D: {error}. Проверь, что в браузере включён WebGL.</p>
          <button type="button" className="btn" onClick={onMenu}>В меню</button>
        </Overlay>
      )}

      {hud && game && (
        <>
          <div className={`vignette ${hud.mode === 'chase' && playing ? 'vignette-chase' : ''}`}
            style={{ opacity: !playing ? 0 : hud.mode === 'chase' ? undefined : Math.max(0, Math.min(0.5, (7 - hud.near) / 9)) }} />
          {hud.hidden && playing && <div className={hud.hideKind === 'bed' ? 'under-bed' : 'slats'} />}
          {hud.fadeId > 0 && <div key={hud.fadeId} className="fade-flash" />}

          {(playing || ph === 'paused') && (
            <div className={`pointer-events-none absolute inset-0 z-10 ${ph === 'paused' ? 'opacity-30' : ''}`}>
              {/* день, этаж и комната */}
              <div className={`absolute left-3 top-3 grid justify-items-start gap-1.5 sm:left-4 sm:top-4 ${touch ? "hidden" : ""}`}>
                <div className="sticker flex items-center gap-2 px-3 py-1.5 text-ink">
                  {hud.granny ? (
                    <>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">День</span>
                      <span className="flex gap-1" aria-label={`День ${hud.day} из ${hud.maxDays}`}>
                        {Array.from({ length: hud.maxDays }, (_, i) => (
                          <span key={i} className={`size-3.5 rounded-full border-2 border-ink ${i < hud.day - 1 ? 'bg-ink/30' : i === hud.day - 1 ? 'bg-jam' : 'bg-white'}`} />
                        ))}
                      </span>
                    </>
                  ) : <span className="text-[11px] font-bold uppercase tracking-wider text-grass">Бабули нет дома</span>}
                  <span className="border-l-2 border-ink/20 pl-2 text-xs font-bold tabular-nums">{fmt(hud.time)}</span>
                </div>
                <div className="hud-text px-1 text-sm font-bold">{hud.level !== hud.room ? `${hud.level} · ` : ""}{hud.room}</div>
                {hud.crouch && <div className="hud-text px-1 text-xs font-bold uppercase tracking-wider text-grass">крадёшься — тихо</div>}
                {hud.dark && <div className={`hud-text px-1 text-xs font-bold ${hud.flashDead ? 'text-jam' : ''}`}>Фонарик: {hud.flashDead ? 'барахлит!' : hud.light ? 'включён' : 'выключен'} (F)</div>}
                {hud.boost > 0 && <div className="rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-xs font-bold text-ink">Пирожок: бег без усталости {Math.ceil(hud.boost)} с</div>}
                {hud.candle > 0 && <div className="rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-xs font-bold text-ink">Свеча горит: {Math.ceil(hud.candle)} с</div>}
                {hud.charm > 0 && <div className="rounded-full border-2 border-ink bg-[#8e5bd0] px-2 py-0.5 text-xs font-bold text-white">Оберег: тихо · {Math.ceil(hud.charm)} с</div>}
              </div>

              {/* глаз бабули */}
              {hud.granny && (
                <div className="absolute left-1/2 top-3 grid -translate-x-1/2 justify-items-center gap-0.5 sm:top-4">
                  <div className={`transition-opacity ${hud.alert > 0.03 || hud.mode !== 'calm' ? 'opacity-100' : 'opacity-0'} ${hud.mode === 'chase' ? 'eye-blink' : ''}`}>
                    <EyeIcon open={hud.mode === 'chase' ? 1 : hud.alert} size={44} />
                  </div>
                  {hud.stunned > 0 && <div className="rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-sm font-bold text-ink">Бабуля оглушена: {Math.ceil(hud.stunned)} с</div>}
                  {hud.mode === 'chase' && <div className="rounded-full border-2 border-ink bg-jam px-3 py-0.5 text-sm font-bold uppercase tracking-wider text-linen">Бабуля тебя видит — беги!</div>}
                  {hud.mode === 'hear' && <div className="rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-sm font-bold text-ink">Бабуля что-то услышала…</div>}
                  {dogBadge && hud.dogState === 'chase' && (
                    <div className="mt-1 flex items-center gap-1.5 rounded-full border-2 border-ink bg-[#f4a236] px-3 py-0.5 text-xs font-bold text-ink shadow-[2px_2px_0_#3a1e24]">
                      <DogIcon size={15} /> Пёс гонится за тобой! Брось варенье (ПКМ)
                    </div>
                  )}
                  {dogBadge && hud.dogState === 'to_jam' && (
                    <div className="mt-1 flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-xs font-bold text-ink shadow-[2px_2px_0_#3a1e24]">
                      <DogIcon size={15} /> Пёс бежит к остаткам банки варенья!
                    </div>
                  )}
                  {dogBadge && hud.dogState === 'eating' && (
                    <div className="mt-1 flex items-center gap-1.5 rounded-full border-2 border-ink bg-grass px-3 py-0.5 text-xs font-bold text-linen shadow-[2px_2px_0_#3a1e24]">
                      <DogIcon size={15} /> Пёс уплетает варенье ({Math.ceil(hud.dogJamLeft)} с)
                    </div>
                  )}
                </div>
              )}
              {!touch && !hud.granny && dogBadge && hud.dogState !== 'patrol' && (
                <div className="absolute left-1/2 top-12 -translate-x-1/2">
                  <div className={`flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-0.5 text-xs font-bold shadow-[2px_2px_0_#3a1e24] ${
                    hud.dogState === 'eating' ? 'bg-grass text-linen' : 'bg-sun text-ink'
                  }`}>
                    <DogIcon size={15} />
                    {hud.dogState === 'chase' && 'Пёс бежит за тобой! Брось варенье (ПКМ)'}
                    {hud.dogState === 'to_jam' && 'Пёс бежит к банке варенья!'}
                    {hud.dogState === 'eating' && `Пёс уплетает варенье (${Math.ceil(hud.dogJamLeft)} с)`}
                  </div>
                </div>
              )}

              {/* пути побега и карта */}
              <div className={`absolute right-3 top-3 grid max-w-[54vw] justify-items-end gap-2 sm:right-4 sm:top-4 ${touch ? "hidden" : ""}`}>
                {settings.routesHud && (
                  <div className="sticker px-2.5 py-2 text-ink">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-ink-soft">Пути побега — любой</div>
                    <RouteList hud={hud} />
                  </div>
                )}
                {showMap && <div className="sticker hidden p-1 sm:block"><Minimap game={game} /></div>}
              </div>

              {/* прицел и подсказка: на тайных местах прицел просто становится красным, без текста */}
              {playing && !hud.hidden && (
                <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-100 ${
                  hud.prompt
                    ? (touch ? 'size-3.5 border-jam bg-jam/85 shadow-[0_0_8px_rgba(179,18,58,0.85)]' : hud.canUse ? 'size-5 border-jam bg-linen/60' : 'size-5 border-ink/70 bg-linen/40')
                    : hud.redAim
                      ? 'size-3.5 border-jam bg-jam/85 shadow-[0_0_8px_rgba(179,18,58,0.85)]'
                      : hud.hasBow
                        ? 'size-3 border-jam bg-transparent'
                        : 'size-1.5 border-ink bg-linen'
                }`} />
              )}
              {playing && !touch && hud.prompt && !hud.trapCaught && (
                <div className="absolute left-1/2 top-[calc(50%+34px)] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border-2 border-ink bg-linen/95 px-3 py-1 text-center text-sm font-bold text-ink shadow-[2px_2px_0_#3a1e24]">
                  {hud.canUse && !touch && <kbd className="rounded border-2 border-ink bg-white px-1.5 text-xs">E</kbd>}
                  {hud.prompt}
                </div>
              )}

              {/* подсказки по управлению */}
              {playing && !touch && (
                <div className="absolute bottom-4 left-4 hidden w-[240px] gap-1.5 text-[11px] leading-snug text-ink md:grid">
                  {!hud.locked && hud.time > 1.5 && (
                    <div className="rounded-lg border-2 border-ink bg-sun px-2 py-1 font-bold">Мышь не захвачена — кликни по экрану. Можно тянуть с зажатой кнопкой или смотреть стрелками.</div>
                  )}
                  {hud.time < 60 && (
                    <div className="rounded-lg border-2 border-ink/40 bg-linen/85 px-2 py-1.5 font-medium">
                      <b>WASD</b> ходить · <b>Shift</b> бег · <b>C</b> красться<br />
                      <b>1–9</b>/колесо — предмет в руку · <b>ЛКМ</b>/<b>E</b> — применить<br />
                      <b>ПКМ</b>/<b>R</b> — пирожок, варенье, арбалет · <b>F</b> фонарик · <b>M</b> карта
                    </div>
                  )}
                </div>
              )}

              {touch && playing && (
                <div className="pointer-events-none absolute left-2 top-2 z-30 grid gap-1">
                  <div className="sticker flex items-center gap-1.5 px-2 py-1 text-ink">
                    {hud.granny ? (
                      <span className="flex gap-1" aria-label={`День ${hud.day} из ${hud.maxDays}`}>
                        {Array.from({ length: hud.maxDays }, (_, i) => (
                          <span key={i} className={`size-2.5 rounded-full border-2 border-ink ${i < hud.day - 1 ? 'bg-ink/30' : i === hud.day - 1 ? 'bg-jam' : 'bg-white'}`} />
                        ))}
                      </span>
                    ) : <span className="text-[10px] font-bold uppercase text-grass">без бабки</span>}
                    <span className="border-l-2 border-ink/20 pl-1.5 text-[11px] font-bold tabular-nums">{fmt(hud.time)}</span>
                  </div>
                  <div className="hud-text max-w-[58vw] truncate px-1 text-[11px] font-bold">{hud.level} · {hud.room}</div>
                  <div className="flex items-center gap-1.5 px-1">
                    <span className="hud-text text-[9px] font-bold uppercase tracking-wider">бег</span>
                    <div className="h-2.5 w-24 overflow-hidden rounded-full border-2 border-ink bg-linen/80">
                      <div className={`h-full transition-[width] duration-150 ${hud.stamina < 0.3 ? 'bg-jam' : 'bg-sun'}`} style={{ width: `${hud.stamina * 100}%` }} />
                    </div>
                  </div>
                </div>
              )}
              {/* сенсор: инвентарь и подсказки сверху, низ отдан стика и кнопок */}
              {touch && playing && (
                <div className="pointer-events-none absolute inset-x-0 top-[86px] z-30 grid justify-items-center gap-1.5 px-2">
                  {hud.prompt && !hud.trapCaught && (
                    <div className={`max-w-[94vw] rounded-full border-2 px-3 py-1 text-center text-[12px] font-bold leading-tight shadow-[2px_2px_0_#3a1e24] ${hud.canUse ? 'border-ink bg-linen/95 text-ink' : 'border-ink/60 bg-linen/85 text-ink-soft'}`}>
                      {hud.prompt}
                    </div>
                  )}
                  {hud.inv.length > 0 && (
                    <div className="scroll-soft pointer-events-auto flex max-w-[96vw] items-center gap-1.5 overflow-x-auto rounded-xl border-2 border-ink bg-linen/92 px-2 py-1.5 shadow-[2px_2px_0_#3a1e24]">
                      {hud.inv.map((it, i) => (
                        <button key={it.kind} type="button" onClick={() => game.selectSlot(i)}
                          className={`relative grid size-10 shrink-0 place-items-center rounded-lg border-2 text-ink ${i === hud.sel ? 'border-jam bg-sun' : 'border-ink/25 bg-white/70'}`}
                          aria-label={ITEM_INFO[it.kind].name}>
                          <ItemIcon kind={it.kind} size={26} />
                          {it.n > 1 && <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border-2 border-ink bg-sun text-[11px] font-bold">{it.n}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                  {hud.inv.length > 0 && (
                    <div className="max-w-[94vw] truncate rounded-full border-2 border-ink bg-linen/90 px-3 py-0.5 text-[11px] font-bold text-ink">
                      {ITEM_INFO[hud.inv[hud.sel]?.kind ?? hud.inv[0].kind].name} · {SHORT_USE[hud.inv[hud.sel]?.kind ?? hud.inv[0].kind] ?? 'ЛКМ — применить'}
                    </div>
                  )}
                  {hud.trapCaught && (
                    <div className="grid w-[min(88vw,360px)] gap-1 rounded-xl border-2 border-ink bg-linen px-3 py-1.5 text-ink">
                      <p className="text-center text-[11px] font-bold uppercase text-jam">Капкан! Зажми ЛКМ, наведясь на него</p>
                      <div className="h-3 w-full overflow-hidden rounded-full border-2 border-ink bg-white">
                        <div className="h-full bg-grass" style={{ width: `${Math.min(100, hud.trapProgress * 100)}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* низ: реплики, сообщения, выносливость, инвентарь */}
              <div className={`absolute inset-x-0 bottom-3 grid justify-items-center gap-2 px-3 sm:bottom-4 ${touch ? 'hidden' : ''}`}>
                {!touch && hud.sub && playing && !hud.trapCaught && (
                  <div className="toast max-w-[min(92vw,640px)] rounded-xl border-2 border-ink bg-jam px-4 py-1.5 text-center font-hand text-[1.35rem] leading-tight text-linen shadow-[3px_3px_0_#3a1e24]">
                    <span className="mr-1.5 text-sm font-bold uppercase tracking-wider opacity-80" style={{ fontFamily: 'var(--font-sans)' }}>Бабуля:</span>«{hud.sub}»
                  </div>
                )}
                {!touch && hud.msg && playing && !hud.trapCaught && (
                  <div key={hud.msgId} className="toast max-w-[min(92vw,600px)] rounded-xl border-2 border-ink bg-linen/95 px-3.5 py-1.5 text-center text-sm font-bold text-ink shadow-[2px_2px_0_#3a1e24]">{hud.msg}</div>
                )}
                <div className={`flex items-center gap-3 ${touch ? "hidden" : ""}`}>
                  <div className="flex items-center gap-1.5" title="Шум">
                    <span className="hud-text text-[10px] font-bold uppercase tracking-wider">шум</span>
                    <span className="flex items-end gap-0.5">
                      {[0.08, 0.3, 0.55, 0.8].map((t, i) => (
                        <span key={t} className={`w-1.5 rounded-sm border border-ink ${hud.noise > t ? 'bg-jam' : 'bg-linen/80'}`} style={{ height: 6 + i * 4 }} />
                      ))}
                    </span>
                  </div>
                  <div className="h-3 w-36 overflow-hidden rounded-full border-2 border-ink bg-linen/80 sm:w-48" role="meter" aria-label="Выносливость" aria-valuenow={Math.round(hud.stamina * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full transition-[width] duration-150 ease-linear ${hud.stamina < 0.3 ? 'bg-jam' : 'bg-sun'}`} style={{ width: `${hud.stamina * 100}%` }} />
                  </div>
                  <span className="hud-text text-[10px] font-bold uppercase tracking-wider">бег</span>
                </div>
                <div className={`sticker flex relative z-30 min-h-[52px] min-w-[220px] max-w-[94vw] flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 text-ink`}>
                  {hud.inv.length === 0 && !touch && <span className="px-3 text-xs font-medium text-ink-soft">Карманы пусты — 1–9 и колесо выбирают слот</span>}
                  {hud.inv.map((it, i) => (
                    <button key={it.kind} type="button" className={`pointer-events-auto relative grid size-10 place-items-center rounded-lg border-2 text-ink ${i === hud.sel ? 'border-jam bg-sun shadow-[0_0_0_2px_#fbf3e0]' : 'border-ink/25 bg-white/70'} ${it.kind === 'crossbow' && hud.reload > 0 ? 'opacity-60' : ''}`} title={ITEM_INFO[it.kind].name} onClick={() => game.selectSlot(i)}>
                      <ItemIcon kind={it.kind} />
                      <span className="absolute -bottom-1 -left-1 grid size-4 place-items-center rounded border border-ink bg-linen text-[9px] font-bold">{i < 9 ? i + 1 : '•'}</span>
                      {it.n > 1 && <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border-2 border-ink bg-sun text-[11px] font-bold">{it.n}</span>}
                    </button>
                  ))}
                </div>
                {hud.inv.length > 0 && <div className="rounded-full border-2 border-ink bg-linen/90 px-3 py-0.5 text-xs font-bold text-ink">В руке: {ITEM_INFO[hud.inv[hud.sel]?.kind ?? hud.inv[0].kind].name} · {SHORT_USE[hud.inv[hud.sel]?.kind ?? hud.inv[0].kind] ?? 'ЛКМ — применить'}{hud.inv[hud.sel]?.kind === 'crossbow' ? ` (болтов: ${hud.bolts})` : hud.inv[hud.sel]?.kind === 'flaregun' ? ` (ракет: ${hud.flares})` : ''}</div>}
                {hud.trapCaught && (
                  <div className="grid w-[min(88vw,420px)] justify-items-center gap-1 rounded-xl border-2 border-ink bg-linen px-4 py-2 text-ink shadow-[3px_3px_0_#3a1e24]">
                    {!touch && <p className="text-center text-sm font-bold uppercase text-jam">Ты в капкане! Наведись на него и зажми ЛКМ</p>}
                    <div className="h-4 w-full overflow-hidden rounded-full border-2 border-ink bg-white">
                      <div className="h-full bg-grass transition-[width] duration-75" style={{ width: `${Math.min(100, hud.trapProgress * 100)}%` }} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {touch && playing && <TouchControls game={game} settings={settings} />}

          {ph === 'scare' && (
            <div className="pointer-events-none absolute inset-0 z-20">
              <div className="splat" style={{ left: '-6%', top: '-10%', width: '34vmin', height: '30vmin' }} />
              <div className="splat" style={{ right: '-8%', top: '8%', width: '30vmin', height: '34vmin', animationDelay: '0.12s' }} />
              <div className="splat" style={{ left: '4%', bottom: '-12%', width: '40vmin', height: '32vmin', animationDelay: '0.22s' }} />
              <div className="splat" style={{ right: '6%', bottom: '-8%', width: '26vmin', height: '26vmin', animationDelay: '0.3s' }} />
              <p className="absolute inset-x-0 bottom-[12%] px-4 text-center font-hand text-[clamp(1.8rem,5vw,3.2rem)] leading-tight text-linen" style={{ textShadow: '0 3px 0 #3a1e24, 0 0 18px rgba(58,30,36,.8)' }}>«{hud.catchLine}»</p>
            </div>
          )}
          {ph === 'escape' && <div className={`pointer-events-none absolute inset-0 z-20 ${hud.secretWon ? 'bg-white whiteout-loco' : hud.wonRoute === 'tunnel' ? 'blackout' : hud.wonRoute === 'car' ? 'bg-white whiteout-slow' : 'bg-white whiteout'}`} />}

          {ph === 'intro' && (
            <Overlay>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-soft">{settings.part===2?'ЧАСТЬ 2 · ЛЕСНОЙ ОСОБНЯК':`v${hud.version}`} · {diff.name} · {hud.sizeName} · сид {hud.seed}</p>
                <h2 className="title-jam mt-1 text-6xl">{hud.dark ? 'Ночь 1' : 'День 1'}</h2>
              </div>
              <p className="font-hand text-[1.35rem] leading-snug">
                {settings.part===2
                  ? 'Ты очнулся в своей комнате лесного особняка. Снаружи — густой лес, внутри — тайные двери, ловушки и пять путей побега. Бабка всё ещё здесь.'
                  : hud.granny ? 'Ты приехал к бабуле «на выходные». Это было в мае. На окнах решётки, входная дверь заколочена, а бабуля ходит по дому со скалкой и очень хочет, чтобы ты поел.' : 'Бабуля ушла на рынок и заперла тебя в доме. Времени сколько угодно: исследуй этажи, тайники и подвал — и найди, как выбраться.'}
              </p>
              <div>
                <p className="mb-1.5 text-sm"><b>Пути побега</b> — хватит любого одного. Ты сейчас: <b>{hud.level}</b>.</p>
                <RouteList hud={hud} big />
              </div>
              <ul className="grid gap-1 text-sm">
                {hud.granny && <li><b>Не шуми:</b> бег и скрипучие половицы слышны через стены. <kbd className="rounded border-2 border-ink bg-white px-1 text-xs font-bold">C</kbd> — красться. Дней: {hud.maxDays}.</li>}
                {hud.granny && <li><b>Арбалет</b> оглушает бабулю на {diff.stun} с. Выбери его в слоте и стреляй на R.</li>}
                {hud.grandpa && <li><b>В доме есть дед:</b> он медленнее бабки и глухой, но зоркий и стреляет из дробовика. Прячься за стенами, дверями и мебелью!</li>}
                <li><b>В руке — выбранный слот</b> (цифры или колесо). Ключи и инструменты применяются на <b>ЛКМ</b> по замку, двери, люку или сундуку. Пирожок, варенье и арбалет — на <b>ПКМ</b>.</li>
                <li><b>Капканы:</b> зажми ЛКМ, наведясь на капкан. В люк в стене пролезай присев (<b>C</b>).{hud.version === '1.2' && hud.diffName === 'Кошмар' && hud.granny ? ' Осторожно: на Кошмаре в v1.2 Бабуля тоже пролезает через люки!' : ''}</li>
                {settings.part===1 && hud.version !== '1.0' && <li>Если прицел стал красным без подписи — исследуй это место. В доме и во дворе много неожиданных находок.</li>}
                {settings.part===1 && hud.version === '1.2' && <li><b>Новое в v1.2:</b> во дворе пёс (отвлекай <b>банкой варенья</b> на ПКМ); в темнице один из факелов открывает комнату с <b>сейфом</b> (ищи листочек с паролем — он остаётся лежать на месте!); один кирпич в стене темницы чуть отличается — нажми на него и найди люк в <b>канализацию</b> с плотом!</li>}
                {hud.dark && <li><b>Кромешная темнота:</b> фонарик включается на <kbd className="rounded border-2 border-ink bg-white px-1 text-xs font-bold">F</kbd>.{hud.granny ? ' Выключишь — тебя труднее заметить.' : ''}</li>}
              </ul>
              <button type="button" className="btn btn-jam !min-h-[52px] text-lg" onClick={() => game.begin()}>Встать с кровати</button>
              <p className="text-center text-xs text-ink-soft">{touch ? 'Слева — стик, справа — обзор и кнопки.' : 'Мышь захватится игрой. Esc — пауза.'}</p>
            </Overlay>
          )}

          {guide && <Codex part={settings.part} onClose={()=>setGuide(false)}/>}
          {ph === 'safe' && <SafeModal game={game} hasNote={hud.hasSafeNote} />}

          {ph === 'note' && <NoteModal game={game} code={game.safeCode} />}

          {ph === 'paused' && (
            <Overlay>
              <h2 className="title-jam text-6xl">Пауза</h2>
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-ink/25 bg-white/60 px-3 py-2 text-sm">
                <span className="min-w-0"><span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">Сид · {hud.diffName} · {hud.sizeName}</span><br /><b className="break-all">{hud.seed}</b></span>
                <button type="button" className="btn !min-h-[36px] shrink-0 !px-3 text-xs" onClick={copySeed}>{copied ? 'Скопировано' : 'Копировать'}</button>
              </div>
              <RouteList hud={hud} big />
              <button type="button" className="btn text-sm" onClick={()=>setGuide(true)}>Справочник: предметы, секреты и ловушки</button>
              <SettingsFields settings={settings} onChange={onSettings} inGame />
              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" className="btn btn-jam sm:col-span-3" onClick={() => game.resume()}>Продолжить</button>
                <button type="button" className="btn text-sm sm:col-span-2" onClick={() => onRestart(false)}>Заново (тот же дом)</button>
                <button type="button" className="btn text-sm" onClick={onMenu}>В меню</button>
              </div>
            </Overlay>
          )}

          {ph === 'caught' && (
            <Overlay tone="jam">
              <h2 className="title-jam text-6xl">Попался!</h2>
              <p className="font-hand text-2xl leading-snug">«{hud.catchLine}»</p>
              <p className="text-sm">Бабуля накормила тебя тремя тарелками борща и уложила спать. Наступил <b>день {hud.day} из {hud.maxDays}</b>. Всё найденное осталось при тебе.</p>
              <button type="button" className="btn btn-jam !min-h-[52px] text-lg" onClick={() => game.wake()}>Проснуться</button>
            </Overlay>
          )}

          {ph === 'lost' && (
            <Overlay tone="jam">
              <h2 className="title-jam text-5xl sm:text-6xl">Ты остался навсегда</h2>
              <p className="font-hand text-2xl leading-snug">Дни кончились. Теперь ты живёшь у бабули, весишь сто двадцать кило и знаешь все сериалы. Зато сыт.</p>
              <Stats hud={hud} />
              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" className="btn btn-jam" onClick={() => onRestart(false)}>Ещё раз</button>
                <button type="button" className="btn" onClick={() => onRestart(true)}>Новый дом</button>
                <button type="button" className="btn" onClick={onMenu}>В меню</button>
              </div>
            </Overlay>
          )}

          {ph === 'won' && hud.raftWon && (
            <Overlay tone="sun">
              <div className="rounded-lg border-2 border-ink bg-[#24598a] px-3 py-1.5 text-center text-xs font-bold uppercase tracking-[0.24em] text-linen">Побег v1.2 · По подземной реке</div>
              <h2 className="title-jam text-4xl sm:text-5xl" style={{ color: '#24598a' }}>Речной пирожок</h2>
              <p className="font-hand text-[1.25rem] leading-snug">
                Ты оттолкнулся от причала, и плот с парусом поплыл по подземной реке в темноту. Вода шумит, фонарь качается — а впереди, кажется, свет! Где-то позади дворовый пёс лает вслед, а бабуля кричит: «Внучок, вернись, пирожки стынут!»
              </p>
              <p className="font-hand text-[1.2rem] leading-snug">
                Ты раскрыл секреты обновления 1.2: перехитрил пса малиновым вареньем, опустил потайной факел в темнице, подобрал пароль к сейфу, нашёл потайной кирпич и уплыл на плоту из канализации!
              </p>
              <Stats hud={hud} />
              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" className="btn btn-jam" onClick={() => onRestart(true)}>Новый дом</button>
                <button type="button" className="btn" onClick={() => onRestart(false)}>Тот же дом</button>
                <button type="button" className="btn" onClick={onMenu}>В меню</button>
              </div>
            </Overlay>
          )}

          {ph === 'won' && hud.secretWon && !hud.raftWon && (
            <Overlay tone="sun">
              <div className="rounded-lg border-2 border-ink bg-[#2f5d50] px-3 py-1.5 text-center text-xs font-bold uppercase tracking-[0.24em] text-linen">Секретная концовка · тайный побег</div>
              <h2 className="title-jam text-4xl sm:text-5xl" style={{ color: '#2f5d50' }}>Бабушкин экспресс</h2>
              <p className="font-hand text-[1.25rem] leading-snug">
                Паровоз деда дал протяжный гудок, вышиб ворота тоннеля и вынес тебя на свет. Где-то позади бабуля бежит по шпалам с половником и кричит: «Шарфик! Шарфик надень!»
              </p>
              <p className="font-hand text-[1.2rem] leading-snug">
                Ты нашёл всё: чердак, темницу под полом, хранилище варенья, кукольную комнату и станцию, о которой не знал даже дед. Такое удаётся одному внуку из тысячи.
              </p>
              <Stats hud={hud} />
              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" className="btn btn-jam" onClick={() => onRestart(true)}>Новый дом</button>
                <button type="button" className="btn" onClick={() => onRestart(false)}>Тот же дом</button>
                <button type="button" className="btn" onClick={onMenu}>В меню</button>
              </div>
            </Overlay>
          )}

          {ph === 'won' && !hud.secretWon && (
            <Overlay tone="sun">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-soft">Путь побега: {ROUTES[hud.wonRoute ?? 'door'].name}</p>
                <h2 className="title-jam mt-1 text-6xl" style={{ color: '#4f8f35' }}>Сбежал!</h2>
              </div>
              <p className="font-hand text-2xl leading-snug">{WIN_TEXT[hud.wonRoute ?? 'door']}</p>
              <Stats hud={hud} />
              <div className="grid gap-2 sm:grid-cols-3">
                <button type="button" className="btn btn-jam" onClick={() => onRestart(true)}>Новый дом</button>
                <button type="button" className="btn" onClick={() => onRestart(false)}>Тот же дом</button>
                <button type="button" className="btn" onClick={onMenu}>В меню</button>
              </div>
            </Overlay>
          )}
        </>
      )}
    </div>
  );
}
