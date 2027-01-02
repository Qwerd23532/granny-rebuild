import { useCallback, useState } from 'react';
import { DEFAULT_SETTINGS, DIFFICULTIES, SIZES, Settings } from './game/config';
import { randomSeedName } from './game/rng';
import Menu from './ui/Menu';
import GameView from './ui/GameView';

const KEY = 'babulya.settings.v2';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const s = { ...DEFAULT_SETTINGS, ...saved, controls: { ...DEFAULT_SETTINGS.controls, ...(saved.controls || {}) }, touchLayout: { ...DEFAULT_SETTINGS.touchLayout, ...(saved.touchLayout || {}), joystick: { ...DEFAULT_SETTINGS.touchLayout.joystick, ...(saved.touchLayout?.joystick || {}) }, leftClick: { ...DEFAULT_SETTINGS.touchLayout.leftClick, ...(saved.touchLayout?.leftClick || {}) }, rightClick: { ...DEFAULT_SETTINGS.touchLayout.rightClick, ...(saved.touchLayout?.rightClick || {}) }, crouch: { ...DEFAULT_SETTINGS.touchLayout.crouch, ...(saved.touchLayout?.crouch || {}) }, run: { ...DEFAULT_SETTINGS.touchLayout.run, ...(saved.touchLayout?.run || {}) } } } as Settings;
      s.part = 1; // меню всегда стартует с первой части — вторая открывается кликом по правой половине экрана
      if (!DIFFICULTIES[s.difficulty]) s.difficulty = 'normal';
      if (!SIZES[s.size]) s.size = 'medium';
      if (s.version !== '1.0' && s.version !== '1.1' && s.version !== '1.2') s.version = '1.2';
      s.grandpa = !!s.grandpa;
      s.granny = s.granny !== false;
      return s;
    }
  } catch { /* настройки по умолчанию */ }
  return DEFAULT_SETTINGS;
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(load);
  const [run, setRun] = useState<{ id: number; seed: string } | null>(null);

  const update = useCallback((s: Settings) => {
    setSettings(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим */ }
  }, []);

  const play = () => setRun({ id: Date.now(), seed: settings.seed.trim().toUpperCase() || randomSeedName() });

  if (!run) return <Menu settings={settings} onChange={update} onPlay={play} />;

  return (
    <GameView
      key={run.id}
      settings={{ ...settings, seed: run.seed }}
      onSettings={(s) => update({ ...s, seed: settings.seed })}
      onMenu={() => setRun(null)}
      onRestart={(newSeed) => setRun({ id: Date.now(), seed: newSeed ? randomSeedName() : run.seed })}
    />
  );
}
