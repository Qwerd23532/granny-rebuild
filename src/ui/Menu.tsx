import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ControlMap, DEFAULT_CONTROLS, DEFAULT_TOUCH_LAYOUT, DIFFICULTIES, DIFF_ORDER, SIZES, SIZE_ORDER, Settings } from '../game/config';
import { randomSeedName } from '../game/rng';
import { DiceIcon } from './Icons';
import Codex from './Codex';
import art from '../assets/menu.jpg';
import mansionArt from '../assets/mansion2.jpg';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onPlay: () => void;
}

const CONTROLS: [string, string][] = [
  ['W A S D', 'ходить'],
  ['Мышь / стрелки', 'смотреть'],
  ['Shift', 'бежать — быстро, но громко'],
  ['C', 'красться и ползти в люки (сидя)'],
  ['1–9 / колесо мыши', 'выбрать предмет в руке'],
  ['ЛКМ / E', 'взять, открыть дверь, спрятаться, лестницы (ловушки не мешают)'],
  ['ЛКМ с ключом или инструментом', 'применить выбранный предмет: замок, доски, люк, сундук, выход'],
  ['ПКМ / R', 'применить предмет в руке: съесть пирожок, бросить варенье, выстрелить — и обезвредить ловушку у прохода'],
  ['ЛКМ (удерж.)', 'освободиться из капкана (наведись на него)'],
  ['F', 'фонарик (в темноте)'],
  ['M', 'план этажа'],
  ['Esc', 'пауза'],
];

const CONTROL_LABELS: [keyof ControlMap, string][] = [
  ['forward', 'Вперёд'],
  ['backward', 'Назад'],
  ['left', 'Влево'],
  ['right', 'Вправо'],
  ['interact', 'Действие (E)'],
  ['use', 'Применить в руке (R)'],
  ['crouch', 'Красться / ползти'],
  ['flashlight', 'Фонарик'],
  ['sprint', 'Бежать'],
  ['map', 'План этажа'],
  ['pause', 'Пауза'],
];

function formatKey(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  const map: Record<string, string> = {
    ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
    AltLeft: 'Alt', AltRight: 'Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Space: 'Space', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
  };
  return map[code] ?? code;
}

function ControlsEditor({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const [capturing, setCapturing] = useState<keyof ControlMap | null>(null);

  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturing(null);
        return;
      }
      onChange({ ...settings, controls: { ...settings.controls, [capturing]: e.code } });
      setCapturing(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing, onChange, settings]);

  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-soft">Клавиши управления</legend>
      <div className="grid gap-1.5">
        {CONTROL_LABELS.map(([key, label]) => {
          const active = capturing === key;
          return (
            <div key={key} className="flex items-center justify-between gap-2 rounded-lg border-2 border-ink/20 bg-white/60 px-2.5 py-1.5">
              <span className="text-sm font-medium">{label}</span>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setCapturing(active ? null : key)}
                className={`min-h-[34px] min-w-[92px] rounded-md border-2 border-ink px-2 text-xs font-bold ${active ? 'bg-jam text-linen' : 'bg-white hover:bg-sun/40'}`}
              >
                {active ? 'Нажми клавишу…' : formatKey(settings.controls[key])}
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn !min-h-[36px] !px-3 text-xs" onClick={() => onChange({ ...settings, controls: DEFAULT_CONTROLS })}>
          Сбросить по умолчанию
        </button>
        <span className="text-xs text-ink-soft">Нажми на кнопку клавиши и затем нажми нужную клавишу. Esc — отмена.</span>
      </div>
    </fieldset>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-lg border-2 border-ink/20 bg-white/60 px-3 py-2 text-sm font-medium hover:bg-white">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-jam" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-bold">{label}</span>
        {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

function ControlsModal({ settings, onChange, onClose }: { settings: Settings; onChange: (s: Settings) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Настройка клавиш">
      <div className="scroll-soft max-h-[88vh] w-full max-w-[520px] overflow-y-auto rounded-xl border-2 border-ink bg-linen p-4 shadow-[4px_4px_0_#3a1e24] sm:p-5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-soft">Настройки · управление</p>
            <h2 className="title-jam text-3xl">Клавиши</h2>
          </div>
          <button type="button" className="btn !min-h-[36px] !px-3 text-xs" onClick={onClose}>Закрыть (Esc)</button>
        </div>
        <ControlsEditor settings={settings} onChange={onChange} />
      </div>
    </div>,
    document.body,
  );
}

function MobileControlsEditor({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState<keyof typeof settings.touchLayout | null>(null);
  const items = [['joystick', 'Джойстик'], ['leftClick', 'ЛКМ'], ['rightClick', 'ПКМ'], ['crouch', 'Присесть'], ['run', 'Бег']] as const;
  const update = (key: typeof items[number][0], field: 'x' | 'y' | 'size' | 'opacity', value: number) => {
    onChange({ ...settings, touchLayout: { ...settings.touchLayout, [key]: { ...settings.touchLayout[key], [field]: value } } });
  };
  const move = (key: typeof items[number][0], e: React.PointerEvent<HTMLButtonElement>) => {
    const parent = e.currentTarget.parentElement;
    if (!parent) return;
    const r = parent.getBoundingClientRect();
    const item = settings.touchLayout[key];
    const x = Math.max(3, Math.min(97, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.max(5, Math.min(95, ((e.clientY - r.top) / r.height) * 100));
    onChange({ ...settings, touchLayout: { ...settings.touchLayout, [key]: { ...item, x, y } } });
  };
  return <div className="grid gap-2 rounded-xl border-2 border-ink/25 bg-white/50 p-3">
    <button type="button" className="btn !min-h-[42px]" onClick={() => setOpen(v => !v)} aria-expanded={open}>
      {open ? 'Скрыть настройку кнопок' : 'Настроить кнопки перетаскиванием'}
    </button>
    {open && <>
      <p className="text-xs text-ink-soft">Перетаскивай элементы на схеме, чтобы менять их положение. Ниже можно настроить размер и прозрачность.</p>
      <div className="relative h-[260px] touch-none overflow-hidden rounded-xl border-2 border-ink/40 bg-[#29313b]">
        {items.map(([key, label]) => {
          const value = settings.touchLayout[key];
          return <button key={key} type="button" aria-label={label}
            onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(key); move(key, e); }}
            onPointerMove={e => { if (dragging === key && e.buttons) move(key, e); }}
            onPointerUp={() => { setDragging(null); }}
            onPointerCancel={() => setDragging(null)}
            className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[#e8d9bb] text-[10px] font-black text-[#33272a] shadow-lg ${dragging === key ? 'ring-4 ring-yellow-300' : ''}`}
            style={{ left: value.x + '%', top: value.y + '%', width: Math.min(90, Math.max(38, value.size * .62)), height: Math.min(90, Math.max(38, value.size * .62)), opacity: value.opacity }}>
            {label}
          </button>;
        })}
        <span className="pointer-events-none absolute bottom-1 left-1 text-[9px] text-white/60">СХЕМА ЭКРАНА</span>
      </div>
      {items.map(([key, label]) => {
        const value = settings.touchLayout[key];
        return <fieldset key={key} className="grid gap-1.5 rounded-lg border border-ink/20 bg-linen/70 p-2">
          <legend className="px-1 text-sm font-bold">{label}</legend>
          {([
            ['size', 'Размер', 44, 190, 2],
            ['opacity', 'Прозрачность', 0.15, 1, 0.05],
          ] as const).map(([field, title, min, max, step]) => <label key={field} className="grid gap-0.5 text-xs">
            <span className="flex justify-between"><span>{title}</span><b>{field === 'opacity' ? Math.round(value.opacity * 100) + '%' : value[field]}</b></span>
            <input className="range" type="range" min={min} max={max} step={step} value={value[field]} onChange={e => update(key, field, Number(e.target.value))} />
          </label>)}
        </fieldset>;
      })}
      <button type="button" className="btn !min-h-[38px] text-xs" onClick={() => onChange({ ...settings, touchLayout: DEFAULT_TOUCH_LAYOUT })}>Сбросить расположение</button>
    </>}
  </div>;
}

export function SettingsFields({ settings, onChange, inGame = false }: { settings: Settings; onChange: (s: Settings) => void; inGame?: boolean }) {
  const [keysOpen, setKeysOpen] = useState(false);
  return (
    <div className="grid gap-3">
      {!inGame && (
        <fieldset>
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-soft">Версия игры</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Версия игры">
            {([['1.0', 'Классика: дом и подвал'], ['1.1', 'Двор, сарай, чердак, темница, станция, поезд'], ['1.2', 'Пёс и варенье, факел и сейф, кирпич и земляные тоннели с плотом, люки на Кошмаре']] as const).map(([v, desc]) => {
              const on = settings.version === v;
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, version: v })}
                  className={`min-h-[48px] rounded-lg border-2 border-ink px-2.5 py-1.5 text-left text-sm font-bold leading-tight transition-colors ${on ? 'bg-jam text-linen shadow-[2px_2px_0_#3a1e24]' : 'bg-white/70 hover:bg-white'}`}>
                  Версия {v}
                  <span className={`mt-0.5 block text-[11px] font-medium ${on ? 'text-linen/85' : 'text-ink-soft'}`}>{desc}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {!inGame && <Toggle label="Темнота" hint="Почти кромешная ночь: фонарик (F) светит неглубоко и иногда барахлит." checked={settings.dark} onChange={(v) => onChange({ ...settings, dark: v })} />}
      <label className="grid gap-1 text-sm font-medium">
        <span className="flex justify-between"><span>Чувствительность мыши</span><span className="tabular-nums text-ink-soft">{settings.sens.toFixed(1)}×</span></span>
        <input className="range" type="range" min={0.3} max={2.5} step={0.1} value={settings.sens}
          onChange={(e) => onChange({ ...settings, sens: Number(e.target.value) })} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        <span className="flex justify-between"><span>Громкость</span><span className="tabular-nums text-ink-soft">{Math.round(settings.volume * 100)}%</span></span>
        <input className="range" type="range" min={0} max={1} step={0.05} value={settings.volume}
          onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })} />
      </label>
      {!inGame && <Toggle label="Бабка" hint="Снять галочку — и бабули не будет на любой сложности. Дом останется с замками, капканов не будет." checked={settings.granny} onChange={(v) => onChange({ ...settings, granny: v })} />}
      {!inGame && <Toggle label="Второй враг — дед" hint="Медленнее бабки, глухой, но видит далеко и стреляет из дробовика. Дробь не проходит сквозь стены и закрытые двери." checked={settings.grandpa} onChange={(v) => onChange({ ...settings, grandpa: v })} />}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
        <label className="flex min-h-[32px] items-center gap-2">
          <input type="checkbox" className="size-5 accent-jam" checked={settings.voice} onChange={(e) => onChange({ ...settings, voice: e.target.checked })} />
          Голос бабули
        </label>
        <label className="flex min-h-[32px] items-center gap-2">
          <input type="checkbox" className="size-5 accent-jam" checked={settings.minimap} onChange={(e) => onChange({ ...settings, minimap: e.target.checked })} />
          План этажа на экране
        </label>
        <label className="flex min-h-[32px] items-center gap-2">
          <input type="checkbox" className="size-5 accent-jam" checked={settings.routesHud} onChange={(e) => onChange({ ...settings, routesHud: e.target.checked })} />
          Окно побегов на экране
        </label>
      </div>
      {typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? <MobileControlsEditor settings={settings} onChange={onChange} /> : <button type="button" className="btn !min-h-[44px] text-sm" onClick={() => setKeysOpen(true)}>Настройка клавиш</button>}
      {keysOpen && <ControlsModal settings={settings} onChange={onChange} onClose={() => setKeysOpen(false)} />}
    </div>
  );
}

export default function Menu({ settings, onChange, onPlay }: Props) {
  const [tab, setTab] = useState<'none' | 'how' | 'opts'>('none');
  const [guide,setGuide]=useState(false);
  const isP2 = settings.part === 2;
  // При каждом открытии меню игра всегда начинается с первой части.
  useEffect(() => {
    if (settings.part !== 1) onChange({ ...settings, part: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const diff = DIFFICULTIES[settings.difficulty];
  const size = SIZES[settings.size];
  const seg = (on: boolean) => `min-h-[48px] rounded-lg border-2 border-ink px-2 py-1.5 text-center text-sm font-bold leading-tight transition-colors ${on ? 'bg-jam text-linen shadow-[2px_2px_0_#3a1e24]' : 'bg-white/70 hover:bg-white'}`;
  const sub = (on: boolean) => `mt-0.5 block text-[11px] font-medium ${on ? 'text-linen/85' : 'text-ink-soft'}`;

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${isP2 ? 'menu-dark bg-[#0d1620]' : 'bg-linen'}`}
    >
      <img src={art} alt="" aria-hidden
        className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-700 ${isP2 ? 'opacity-0' : 'opacity-100'}`} />
      <img src={mansionArt} alt="" aria-hidden
        className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-700 ${isP2 ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 transition-colors duration-700 ${isP2
        ? 'bg-gradient-to-r from-[#0d1620] via-[#0d1620]/80 to-transparent max-lg:from-[#0d1620]/95 max-lg:via-[#0d1620]/85 max-lg:to-[#0d1620]/50'
        : 'bg-gradient-to-r from-linen via-linen/75 to-transparent max-lg:from-linen/95 max-lg:via-linen/85 max-lg:to-linen/40'}`} />

      <div className="scroll-soft relative z-10 h-full overflow-y-auto">
        <main className={`flex min-h-full w-full max-w-[680px] flex-col justify-center gap-4 px-5 py-5 sm:px-10 ${isP2 ? 'text-[#e8e2d2]' : ''}`}>
          <header>
            <p className={`mb-1 text-xs font-bold uppercase tracking-[0.22em] ${isP2 ? 'text-[#c9a044]' : 'text-ink-soft'}`}>
              Granny Rebuild · Часть {isP2 ? '2' : '1'}
            </p>
            <h1 className="title-jam text-[clamp(3rem,10vw,6.4rem)] leading-[0.92]">
              {isP2 ? <>ЛЕСНОЙ<br />ОСОБНЯК</> : 'GRANNY REBUILD'}
            </h1>
            <p className={`mt-2 font-hand text-[clamp(1.3rem,3vw,1.8rem)] leading-tight ${isP2 ? 'text-[#c9a044]' : 'text-ink'}`}>
              {isP2 ? 'Особняк помнит каждого, кто в нём остался.' : 'Никто не уйдёт голодным.'}
            </p>
            <p className={`mt-1 max-w-[30rem] text-sm ${isP2 ? 'text-[#9fb0c0]' : 'text-ink-soft'}`}>
              {isP2
                ? 'Три этажа, крыша и катакомбы. Пять побегов, тайные рычаги, ловушки и ракетница. Часть выбирается кнопками ниже.'
                : 'Классика: дом бабули, двор, чердак, темница и станция. Выбери часть кнопками ниже — у каждой свой дом и свои побеги.'}
            </p>
          </header>

          <div className="part-picker" role="radiogroup" aria-label="Выбор части игры">
            {([1, 2] as const).map((p) => {
              const on = settings.part === p;
              return (
                <button key={p} type="button" role="radio" aria-checked={on}
                  onClick={() => onChange({ ...settings, part: p })}
                  className={`part-card ${on ? 'is-on' : ''} ${p === 2 ? 'is-two' : 'is-one'}`}>
                  <span className="part-num">{p}</span>
                  <span className="part-text">
                    <b>{p === 1 ? 'Дом бабули' : 'Лесной особняк'}</b>
                    <small>{p === 1 ? 'Двор · чердак · темница · станция' : '3 этажа · крыша · катакомбы · 5 побегов'}</small>
                  </span>
                  <span className="part-tick" aria-hidden>{on ? '●' : '○'}</span>
                </button>
              );
            })}
          </div>

          <section className="sticker overflow-hidden">
            <div className="gingham h-3 border-b-2 border-ink" />
            <div className="grid gap-4 p-4 sm:p-5">
              <fieldset>
                <legend className="mb-2 text-sm font-bold uppercase tracking-wider text-ink-soft">Сложность</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Сложность">
                  {DIFF_ORDER.map((id) => {
                    const d = DIFFICULTIES[id];
                    const on = id === settings.difficulty;
                    return (
                      <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, difficulty: id })} className={seg(on)}>
                        {d.name}
                        <span className={sub(on)}>{d.granny ? `${d.days} ${d.days === 1 ? 'день' : d.days < 5 ? 'дня' : 'дней'}` : 'без бабули'}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 min-h-[2.5em] text-sm text-ink-soft">{diff.desc}</p>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-bold uppercase tracking-wider text-ink-soft">{isP2 ? 'Особняк' : 'Дом'}</legend>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Размер дома">
                  {SIZE_ORDER.map((id) => {
                    const s = SIZES[id];
                    const on = id === settings.size;
                    return (
                      <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, size: id })} className={seg(on)}>
                        {s.name}
                        <span className={sub(on)}>{isP2
                          ? ({ small: '10×9 · компактный', medium: '13×9 · классический', large: '17×9 · огромный' } as Record<string, string>)[id]
                          : `${s.w}×${s.h} клеток`}</span>
                      </button>
                    );
                  })}
                </div>
                {settings.part === 1 && (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Версия дома">
                    {([['1.0', 'Старая версия: только дом и подвал'], ['1.1', 'Двор, сарай, чердак, темница, станция, поезд'], ['1.2', 'Пёс и варенье, факел и сейф, кирпич и земляные тоннели с плотом, люки на Кошмаре']] as const).map(([v, desc]) => {
                      const on = settings.version === v;
                      return (
                        <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, version: v })} className={seg(on)}>
                          Версия {v}{v === '1.2' ? ' ★' : ''}
                          <span className={sub(on)}>{desc}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {settings.part === 1 && (
                    <Toggle label="Второй этаж" hint={`Ещё ${size.w2}×${size.h2} клеток наверху. Подвал есть всегда.`} checked={settings.floor2} onChange={(v) => onChange({ ...settings, floor2: v })} />
                  )}
                  <Toggle label="Темнота" hint="Кромешная ночь и барахлящий фонарик (F)." checked={settings.dark} onChange={(v) => onChange({ ...settings, dark: v })} />
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Toggle label="Бабка" hint="Снять галочку — и на любой сложности её не будет." checked={settings.granny} onChange={(v) => onChange({ ...settings, granny: v })} />
                  <Toggle label="Второй враг — дед" hint="Глухой, но зоркий. Медленнее бабки, но стреляет дробью (пули застревают в стенах и дверях)." checked={settings.grandpa} onChange={(v) => onChange({ ...settings, grandpa: v })} />
                </div>
              </fieldset>

              <div>
                <label htmlFor="seed" className="mb-2 block text-sm font-bold uppercase tracking-wider text-ink-soft">Сид дома</label>
                <div className="flex gap-2">
                  <input id="seed" value={settings.seed} maxLength={28} placeholder="пусто — случайный дом" autoComplete="off" spellCheck={false}
                    onChange={(e) => onChange({ ...settings, seed: e.target.value })}
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border-2 border-ink bg-white px-3 font-bold uppercase tracking-wide placeholder:font-medium placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-soft/70" />
                  <button type="button" className="btn !px-3" onClick={() => onChange({ ...settings, seed: randomSeedName() })} aria-label="Случайный сид" title="Случайный сид">
                    <DiceIcon />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">Один сид при тех же сложности, размере и этажах — один и тот же дом.</p>
              </div>

              <button type="button" className="btn btn-jam !min-h-[56px] text-xl" onClick={onPlay}>
                {settings.part === 2 ? 'Войти в лесной особняк' : 'Проснуться у бабули'}
              </button>

              <div className="flex gap-2">
                <button type="button" className="btn flex-1 !min-h-[40px] text-sm" aria-expanded={tab === 'how'} onClick={() => setTab(tab === 'how' ? 'none' : 'how')}>Как играть</button>
                <button type="button" className="btn flex-1 !min-h-[40px] text-sm" aria-expanded={tab === 'opts'} onClick={() => setTab(tab === 'opts' ? 'none' : 'opts')}>Настройки</button>
                <button type="button" className="btn flex-1 !min-h-[40px] text-sm" onClick={()=>setGuide(true)}>Справочник</button>
              </div>

              {tab === 'how' && (
                <div className="pop grid gap-3 border-t-2 border-dashed border-ink/30 pt-4">
                  <p className="font-hand text-xl leading-snug">
                    {settings.part === 2
                      ? 'Ты очнулся в лесном особняке: 3 этажа, крыша и подвал. Пять путей побега — хватит любого одного.'
                      : 'Ты проснулся на даче. Выбраться можно тремя путями — хватит любого одного.'}
                  </p>
                  {settings.part === 2 ? (
                    <>
                      <ul className="grid gap-1 text-sm">
                        <li><b>Главная дверь (1 этаж, прихожая)</b> — снять навесной замок, оторвать доски, перекусить провод сигнализации, вставить ручку.</li>
                        <li><b>Заваленный проход (подвал)</b> — разбить кирпичную кладку молотком, открутить болты и перепилить цепь.</li>
                        <li><b>Крыша</b> — бронзовый ключ открывает люк с 3 этажа; наверху в сундуках доска-мостик и верёвочная лестница.</li>
                        <li><b>Тайный склеп</b> — слеза графини → кирка → канат.</li>
                        <li><b>Гидравлический лифт</b> — ключ из архива → шестерня → предохранитель в камере лифта.</li>
                      </ul>
                      <div className="rounded-lg border-2 border-ink bg-sun/35 px-3 py-2 text-xs leading-relaxed">
                        <b className="uppercase tracking-wider text-jam">Новое в части 2:</b> <b>арбалет деда</b> спрятан в тайнике за книжным шкафом на 2 этаже (ЛКМ/ПКМ — выстрел, оглушает бабку); <b>отмычка</b> вскрывает один любой замок или сундук без ключа; <b>дымовая шашка</b> (ПКМ) на несколько секунд оглушает бабку рядом, если бросить её под ноги. Запертые и заколоченные двери, завинченные люки, запертые сундуки, потайные комнаты за ковром, шкафом и старинными часами, люки под ковром и на кухне — всё это в особняке.
                      </div>
                    </>
                  ) : (
                    <ul className="grid gap-1 text-sm">
                      <li><b>Входная дверь</b> — снять замок, оторвать доски, перекусить сигнализацию.</li>
                      <li><b>Машина деда в гараже</b> — ключ зажигания, бензин, аккумулятор.</li>
                      <li><b>Подземный ход в подвале</b> — разбить кладку молотком, снять решётку.</li>
                      {settings.version !== '1.0' && <li><b>Паровоз деда на станции</b> — уголь, ключ машиниста и рычаг регулятора (в v1.2 могут лежать где угодно).</li>}
                      {settings.version === '1.2' && <li><b>Плот в земляных тоннелях (v1.2)</b> — найти потайной кирпич в темнице, отпереть люк ключом от канализации, прокопать земляные стены, собрать доски, канат и парус и уплыть по подземной реке!</li>}
                    </ul>
                  )}
                  {settings.version === '1.2' && (
                    <div className="rounded-lg border-2 border-ink bg-sun/35 px-3 py-2 text-xs leading-relaxed">
                      <b className="uppercase tracking-wider text-jam">Новое в версии 1.2:</b> во дворе бегает <b>пёс</b> — отвлекай его брошенной <b>банкой варенья</b> (ПКМ), и он побежит к остаткам банки (на Кошмаре вылизывает быстрее!); в <b>темнице</b> один из факелов опускается и открывает тайную комнату с <b>сейфом</b> (пароль записан на листочке в случайном месте дома, листочек остаётся лежать на месте); один кирпич в стене темницы чуть отличается — нажми на него, за стеной люк на замке, а за ним <b>земляные тоннели</b> с рекой и плотом (земляные стены и кучи земли прокапываются лопатой); а на сложности <b>Кошмар</b> Бабуля научилась пролезать в люки!
                    </div>
                  )}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                    {CONTROLS.map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt><kbd className="inline-block whitespace-nowrap rounded-md border-2 border-ink bg-white px-1.5 py-0.5 text-xs font-bold">{k}</kbd></dt>
                        <dd className="self-center">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <ul className="grid gap-1 text-sm text-ink-soft">
                    <li>• Между этажами — лестницы в коридорах. Бабуля по ним тоже ходит.</li>
                    <li>• Прятаться можно в шкафах и под кроватями. Ящики, сундуки и двери можно закрывать за собой.</li>
                    <li>• Если прицел стал красным без текста — рядом что-то необычное. Попробуй нажать ЛКМ или толкнуть телом.</li>
                    <li>• В руке — выбранный слот (цифры 1–9 или колесо). Ключи и инструменты — на ЛКМ; пирожок, варенье и арбалет — на ПКМ.</li>
                    <li>• Завинченные люки в стенах откручиваются отвёрткой (пролезать присев — C), доски сбиваются молотком, сундуки открываются ключами.</li>
                    <li>• Бабка расставляет капканы: зажми ЛКМ, держа прицел на капкане.</li>
                    <li>• Тёмные половицы скрипят. Крадись или найди мягкие тапочки.</li>
                  </ul>
                </div>
              )}
              {tab === 'opts' && (
                <div className="pop border-t-2 border-dashed border-ink/30 pt-4">
                  <SettingsFields settings={settings} onChange={onChange} />
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
      {guide && <Codex part={settings.part} onClose={()=>setGuide(false)}/>}
    </div>
  );
}
