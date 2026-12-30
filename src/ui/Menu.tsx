import { useState } from 'react';
import { DIFFICULTIES, DIFF_ORDER, SIZES, SIZE_ORDER, Settings } from '../game/config';
import { randomSeedName } from '../game/rng';
import { DiceIcon } from './Icons';
import art from '../assets/menu.jpg';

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
  ['ЛКМ / E', 'взять, открыть, спрятаться, лестницы'],
  ['ЛКМ с ключом или инструментом', 'применить выбранный предмет: замок, доски, люк, сундук, выход'],
  ['ПКМ / R', 'применить выбранное в руке: пирожок съесть, варенье бросить, выстрелить из арбалета'],
  ['ЛКМ (удерж.)', 'освободиться из капкана (наведись на него)'],
  ['F', 'фонарик (в темноте)'],
  ['M', 'план этажа'],
  ['Esc', 'пауза'],
];

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-lg border-2 border-ink/20 bg-white/60 px-3 py-2 text-sm font-medium hover:bg-linen-dark">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-jam" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-bold">{label}</span>
        {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

export function SettingsFields({ settings, onChange, inGame = false }: { settings: Settings; onChange: (s: Settings) => void; inGame?: boolean }) {
  return (
    <div className="grid gap-3">
      {!inGame && (
        <fieldset>
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-soft">Версия игры</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Версия игры">
            {([['1.0', 'Классика: дом и подвал'], ['1.1', 'Двор, сарай, чердак, темница, станция'], ['1.2', 'Новая сокровищница с кодовым сейфом; на Кошмаре бабуля пролезает через люки']] as const).map(([v, desc]) => {
              const on = settings.version === v;
              return (
                <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, version: v })}
                  className={`min-h-[48px] rounded-lg border-2 border-ink px-2.5 py-1.5 text-left text-sm font-bold leading-tight transition-colors ${on ? 'bg-jam text-linen shadow-[2px_2px_0_#3a1e24]' : 'bg-white/70 hover:bg-linen-dark'}`}>
                  Версия {v}
                  <span className={`mt-0.5 block text-[11px] font-medium ${on ? 'text-linen/85' : 'text-ink-soft'}`}>{desc}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <fieldset className="grid gap-2">
        <legend className="text-xs font-bold uppercase tracking-wider text-ink-soft">Назначение клавиш</legend>
        <p className="text-xs text-ink-soft">Нажми на кнопку ниже, затем нажми новую клавишу на клавиатуре.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {([
            ['forward', 'Вперёд'], ['backward', 'Назад'], ['left', 'Влево'], ['right', 'Вправо'],
            ['sprint', 'Бежать'], ['crouch', 'Присесть'], ['interact', 'Взаимодействие'],
            ['use', 'Использовать предмет'], ['flashlight', 'Фонарик'], ['map', 'Карта'], ['pause', 'Пауза'],
          ] as const).map(([key, label]) => (
            <button key={key} type="button"
              onKeyDown={(e) => {
                e.preventDefault();
                if (e.code === 'Tab') return;
                onChange({ ...settings, controls: { ...settings.controls, [key]: e.code } });
              }}
              className="flex min-h-[42px] items-center justify-between gap-2 rounded-lg border-2 border-ink/30 bg-white/70 px-2.5 py-2 text-left text-xs font-bold hover:bg-linen-dark focus-visible:bg-sun">
              <span>{label}</span>
              <kbd className="rounded border border-ink/30 bg-linen px-1.5 py-1 text-[10px]">{settings.controls[key].replace('Key', '').replace('Digit', '')}</kbd>
            </button>
          ))}
        </div>
      </fieldset>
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
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
        <label className="flex min-h-[32px] items-center gap-2">
          <input type="checkbox" className="size-5 accent-jam" checked={settings.voice} onChange={(e) => onChange({ ...settings, voice: e.target.checked })} />
          Голос бабули
        </label>
        <label className="flex min-h-[32px] items-center gap-2">
          <input type="checkbox" className="size-5 accent-jam" checked={settings.minimap} onChange={(e) => onChange({ ...settings, minimap: e.target.checked })} />
          План этажа на экране
        </label>
      </div>
    </div>
  );
}

export default function Menu({ settings, onChange, onPlay }: Props) {
  const [tab, setTab] = useState<'none' | 'how' | 'opts'>('none');
  const diff = DIFFICULTIES[settings.difficulty];
  const size = SIZES[settings.size];
  const seg = (on: boolean) => `min-h-[48px] rounded-lg border-2 border-ink px-2 py-1.5 text-center text-sm font-bold leading-tight transition-colors ${on ? 'bg-jam text-linen shadow-[2px_2px_0_#3a1e24]' : 'bg-white/70 hover:bg-linen-dark'}`;
  const sub = (on: boolean) => `mt-0.5 block text-[11px] font-medium ${on ? 'text-linen/85' : 'text-ink-soft'}`;

  return (
    <div className="relative h-full w-full overflow-hidden bg-linen">
      <img src={art} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
      <div className="absolute inset-0 bg-gradient-to-r from-linen via-linen/75 to-transparent max-lg:from-linen/95 max-lg:via-linen/85 max-lg:to-linen/40" />

      <div className="scroll-soft relative z-10 h-full overflow-y-auto">
        <main className="flex min-h-full w-full max-w-[680px] flex-col justify-center gap-4 px-5 py-5 sm:px-10">
          <header>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.22em] text-ink-soft">солнечный хоррор · пародия на Granny</p>
            <h1 className="title-jam text-[clamp(3.4rem,11vw,7rem)]">БАБУЛЯ</h1>
            <p className="mt-1 font-hand text-[clamp(1.3rem,3vw,1.8rem)] leading-tight text-ink">Никто не уйдёт голодным.</p>
          </header>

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
                <legend className="mb-2 text-sm font-bold uppercase tracking-wider text-ink-soft">Дом</legend>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Размер дома">
                  {SIZE_ORDER.map((id) => {
                    const s = SIZES[id];
                    const on = id === settings.size;
                    return (
                      <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, size: id })} className={seg(on)}>
                        {s.name}
                        <span className={sub(on)}>{s.w}×{s.h} клеток</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Версия дома">
                  {([['1.0', 'Старая версия: только дом и подвал'], ['1.1', 'Двор, сарай, чердак, темница и тайники'], ['1.2', 'Собака, новые тайники; на Кошмаре бабуля пролезает через люки']] as const).map(([v, desc]) => {
                    const on = settings.version === v;
                    return (
                      <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange({ ...settings, version: v })} className={seg(on)}>
                        Версия {v}
                        <span className={sub(on)}>{desc}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Toggle label="Второй этаж" hint={`Ещё ${size.w2}×${size.h2} клеток наверху. Подвал есть всегда.`} checked={settings.floor2} onChange={(v) => onChange({ ...settings, floor2: v })} />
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

              <button type="button" className="btn btn-jam !min-h-[56px] text-xl" onClick={onPlay}>Проснуться у бабули</button>

              <div className="flex gap-2">
                <button type="button" className="btn flex-1 !min-h-[40px] text-sm" aria-expanded={tab === 'how'} onClick={() => setTab(tab === 'how' ? 'none' : 'how')}>Как играть</button>
                <button type="button" className="btn flex-1 !min-h-[40px] text-sm" aria-expanded={tab === 'opts'} onClick={() => setTab(tab === 'opts' ? 'none' : 'opts')}>Настройки</button>
              </div>

              {tab === 'how' && (
                <div className="pop grid gap-3 border-t-2 border-dashed border-ink/30 pt-4">
                  <p className="font-hand text-xl leading-snug">Ты проснулся на даче. Выбраться можно тремя путями — хватит любого одного.</p>
                  <ul className="grid gap-1 text-sm">
                    <li><b>Входная дверь</b> — снять замок, оторвать доски, перекусить сигнализацию.</li>
                    <li><b>Машина деда в гараже</b> — ключ зажигания, бензин, аккумулятор.</li>
                    <li><b>Подземный ход в подвале</b> — разбить кладку молотком, снять решётку.</li>
                  </ul>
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
    </div>
  );
}
