import * as THREE from 'three';
import { WH } from './config';
import { RNG } from './rng';
import type { RoomType } from './generator';

type G = CanvasRenderingContext2D;

function mk(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

let aniso = 4;
/** На программном рендере (без видеокарты) анизотропная фильтрация обходится слишком дорого */
export function setTextureQuality(soft: boolean) {
  aniso = soft ? 2 : 4;
}

function tex(c: HTMLCanvasElement, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function speckle(g: G, w: number, h: number, n: number, rng: RNG, light = 0.05, dark = 0.05) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(255,255,255,${light * rng.next()})` : `rgba(60,30,10,${dark * rng.next()})`;
    g.fillRect(rng.next() * w, rng.next() * h, 1 + rng.next() * 2, 1 + rng.next() * 2);
  }
}

export interface WallStyle {
  base: string;
  accent: string;
  accent2: string;
  pattern:
    | 'stripes' | 'flowers' | 'dots' | 'diamonds' | 'hearts' | 'tile' | 'planks' | 'brick' | 'blocks' | 'glass' | 'stone' | 'nursery' | 'earth'
    // --- часть 2: готические текстуры стен особняка ---
    | 'damask' | 'rococo' | 'antler_planks' | 'ivy_stone' | 'bookcase' | 'stone_gothic' | 'alchemy' | 'clockwork' | 'crypt_stone' | 'celestial' | 'planks_dark' | 'tile_dark';
  wainscot?: string;
  floor: 'wood' | 'woodDark' | 'tileY' | 'tileB' | 'concrete' | 'grass' | 'cobble' | 'dirt' | 'parquet' | 'checker' | 'slate' | 'carpetOrnate';
}

export const ROOM_STYLE: Record<RoomType, WallStyle> = {
  hall: { base: '#fbefd0', accent: '#f1d99a', accent2: '#e9c46a', pattern: 'stripes', wainscot: '#f7f3e6', floor: 'wood' },
  bedroom: { base: '#d6ecfa', accent: '#ffffff', accent2: '#f5c84c', pattern: 'flowers', floor: 'wood' },
  guest: { base: '#ffe3cf', accent: '#ffffff', accent2: '#f08a5d', pattern: 'flowers', floor: 'wood' },
  granny: { base: '#fbdbe6', accent: '#e8537a', accent2: '#7fb069', pattern: 'flowers', floor: 'woodDark' },
  kitchen: { base: '#fff3b8', accent: '#f7d154', accent2: '#ffffff', pattern: 'dots', wainscot: 'tile', floor: 'tileY' },
  living: { base: '#d9f0dc', accent: '#b9e0bf', accent2: '#f4e9c1', pattern: 'diamonds', floor: 'wood' },
  bath: { base: '#d3f1f4', accent: '#ffffff', accent2: '#8fd6de', pattern: 'tile', floor: 'tileB' },
  storage: { base: '#f4efe4', accent: '#e2d8c3', accent2: '#cfc2a8', pattern: 'planks', floor: 'woodDark' },
  study: { base: '#f3e6c8', accent: '#d8b77a', accent2: '#b98b4e', pattern: 'stripes', wainscot: '#c79a63', floor: 'woodDark' },
  sewing: { base: '#e8e0fa', accent: '#c7b6f2', accent2: '#ffffff', pattern: 'dots', floor: 'wood' },
  secret: { base: '#fff8ea', accent: '#c2183f', accent2: '#e8537a', pattern: 'hearts', floor: 'woodDark' },
  garage: { base: '#e6e2d8', accent: '#d3cec1', accent2: '#bcb6a8', pattern: 'planks', floor: 'concrete' },
  bhall: { base: '#a39a8e', accent: '#c9805f', accent2: '#b56c4d', pattern: 'brick', floor: 'concrete' },
  cellar: { base: '#a39a8e', accent: '#c48a62', accent2: '#b07750', pattern: 'brick', floor: 'concrete' },
  boiler: { base: '#8f8c88', accent: '#b9b4ad', accent2: '#a7a29b', pattern: 'brick', floor: 'concrete' },
  workshop: { base: '#a39a8e', accent: '#d2a070', accent2: '#c08e60', pattern: 'brick', floor: 'woodDark' },

  attic: { base: '#e5c99e', accent: '#d1b080', accent2: '#b8925e', pattern: 'planks', floor: 'woodDark' },
  dungeon: { base: '#3d3f44', accent: '#5c6066', accent2: '#6e7278', pattern: 'stone', floor: 'cobble' },
  vault: { base: '#f6e2c4', accent: '#e9c99a', accent2: '#c2183f', pattern: 'brick', floor: 'woodDark' },
  doll: { base: '#ffeef5', accent: '#f5c6da', accent2: '#b7daf5', pattern: 'nursery', wainscot: '#fff8fc', floor: 'wood' },
  station: { base: '#d9d2c2', accent: '#c9c0ab', accent2: '#e5c84b', pattern: 'blocks', floor: 'concrete' },
  shed: { base: '#c97456', accent: '#b76348', accent2: '#a4553d', pattern: 'planks', floor: 'woodDark' },
  yard: { base: '#f4e6c8', accent: '#eadab6', accent2: '#d9c49a', pattern: 'planks', floor: 'grass' },
  saferoom: { base: '#4a3d42', accent: '#73575e', accent2: '#d9aa45', pattern: 'blocks', floor: 'concrete' },
  sewer: { base: '#6d4c33', accent: '#7f5b3d', accent2: '#4a3122', pattern: 'earth', floor: 'dirt' },
  river: { base: '#4c3728', accent: '#5c4531', accent2: '#33241a', pattern: 'earth', floor: 'dirt' },

  // --- часть 2: готический лесной особняк (полностью новые текстуры и палитра) ---
  m_foyer: { base: '#3a121c', accent: '#5c1928', accent2: '#8a283c', pattern: 'damask', wainscot: '#241410', floor: 'checker' },
  m_hunting: { base: '#2c1e14', accent: '#3b291a', accent2: '#8a6532', pattern: 'antler_planks', wainscot: '#1d120a', floor: 'parquet' },
  m_ballroom: { base: '#1a1c22', accent: '#d4af37', accent2: '#ffd700', pattern: 'rococo', wainscot: '#2b2d36', floor: 'parquet' },
  m_gallery: { base: '#33121d', accent: '#4a1727', accent2: '#b89240', pattern: 'damask', wainscot: '#200a12', floor: 'carpetOrnate' },
  m_greenhouse: { base: '#18241c', accent: '#253d2c', accent2: '#41664a', pattern: 'ivy_stone', floor: 'cobble' },
  m_library: { base: '#2b1b12', accent: '#422818', accent2: '#8f5c2a', pattern: 'bookcase', wainscot: '#1e1109', floor: 'parquet' },
  m_dining: { base: '#2b2c30', accent: '#3d3f45', accent2: '#8a202a', pattern: 'stone_gothic', floor: 'cobble' },
  m_alchemy: { base: '#1e2420', accent: '#2c382f', accent2: '#4d7553', pattern: 'alchemy', floor: 'slate' },
  m_clocktower: { base: '#261f1b', accent: '#3b3028', accent2: '#b88a42', pattern: 'clockwork', wainscot: '#1a1410', floor: 'parquet' },
  m_crypt: { base: '#16171b', accent: '#24252a', accent2: '#383a42', pattern: 'crypt_stone', floor: 'cobble' },
  m_winevault: { base: '#261814', accent: '#3b241e', accent2: '#522f27', pattern: 'brick', floor: 'dirt' },
  m_armory: { base: '#23252a', accent: '#353840', accent2: '#626875', pattern: 'stone_gothic', floor: 'cobble' },
  m_observatory: { base: '#0d131f', accent: '#162238', accent2: '#d4af37', pattern: 'celestial', floor: 'checker' },
  m_mansard: { base: '#2e241f', accent: '#40322b', accent2: '#59453b', pattern: 'planks_dark', floor: 'woodDark' },
  m_terrace: { base: '#22252c', accent: '#323742', accent2: '#4a5161', pattern: 'stone', floor: 'slate' },
  m_chamber: { base: '#2a1433', accent: '#421d52', accent2: '#c9a044', pattern: 'damask', wainscot: '#1a0b20', floor: 'parquet' },
  m_billiards: { base: '#13261b', accent: '#1d3b2a', accent2: '#9a7b45', pattern: 'damask', wainscot: '#1f130b', floor: 'parquet' },
  m_secret: { base: '#1c1818', accent: '#2e2525', accent2: '#b3123a', pattern: 'crypt_stone', floor: 'cobble' },
  m_catacombs: { base: '#1a1816', accent: '#262320', accent2: '#3d3832', pattern: 'stone', floor: 'dirt' },
  m_bedroom: { base: '#1a222e', accent: '#263345', accent2: '#8fa5bf', pattern: 'damask', wainscot: '#121821', floor: 'parquet' },
  m_corridor: { base: '#291b14', accent: '#3d261b', accent2: '#a87a3b', pattern: 'damask', wainscot: '#1c110b', floor: 'parquet' },
  m_laundry: { base: '#242a2d', accent: '#323c41', accent2: '#52636a', pattern: 'tile_dark', floor: 'concrete' },
  m_roof: { base: '#22252c', accent: '#323742', accent2: '#4a5161', pattern: 'stone', floor: 'slate' },
  m_archive: { base: '#2a1e14', accent: '#4c3220', accent2: '#c6a85c', pattern: 'bookcase', floor: 'parquet' },
  m_mirrorhall: { base: '#252b34', accent: '#52677a', accent2: '#9edce5', pattern: 'rococo', floor: 'checker' },
  m_ice: { base: '#1c3544', accent: '#365d70', accent2: '#a0e4e7', pattern: 'stone', floor: 'slate' },
  m_lift: { base: '#292b2e', accent: '#4b4e54', accent2: '#bd8d3b', pattern: 'clockwork', floor: 'slate' },
};

/** Обои на всю высоту стены: 1.2 м × WH */
export function wallTexture(st: WallStyle): THREE.CanvasTexture {
  const [c, g] = mk(256, 512);
  const rng = new RNG(st.base + st.pattern);
  const sx = 256 / 1.2, sy = 512 / WH;
  g.fillStyle = st.base;
  g.fillRect(0, 0, 256, 512);
  g.save();
  g.scale(sx, sy);
  const wrap = (x: number, fn: (x: number) => void) => { fn(x); fn(x - 1.2); fn(x + 1.2); };
  if (st.pattern === 'stripes') {
    for (let x = 0; x < 1.2; x += 0.15) {
      g.fillStyle = st.accent;
      g.fillRect(x + 0.03, 0, 0.06, WH);
      g.fillStyle = st.accent2;
      g.fillRect(x + 0.11, 0, 0.008, WH);
    }
  } else if (st.pattern === 'flowers') {
    let row = 0;
    for (let y = 0.12; y < WH; y += 0.24, row++) {
      for (let x = row % 2 ? 0.15 : 0; x < 1.2; x += 0.3) {
        wrap(x + 0.075, (px) => {
          g.fillStyle = st.accent;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2 + row;
            g.beginPath();
            g.arc(px + Math.cos(a) * 0.028, y + Math.sin(a) * 0.028, 0.02, 0, 7);
            g.fill();
          }
          g.fillStyle = st.accent2;
          g.beginPath();
          g.arc(px, y, 0.014, 0, 7);
          g.fill();
        });
      }
    }
  } else if (st.pattern === 'dots') {
    let row = 0;
    for (let y = 0.08; y < WH; y += 0.16, row++) {
      for (let x = row % 2 ? 0.1 : 0; x < 1.2; x += 0.2) {
        wrap(x + 0.05, (px) => {
          g.fillStyle = row % 3 === 0 ? st.accent2 : st.accent;
          g.beginPath();
          g.arc(px, y, 0.022, 0, 7);
          g.fill();
        });
      }
    }
  } else if (st.pattern === 'diamonds') {
    g.lineWidth = 0.012;
    let row = 0;
    for (let y = 0; y < WH + 0.4; y += 0.2, row++) {
      for (let x = row % 2 ? 0.15 : 0; x < 1.35; x += 0.3) {
        g.strokeStyle = st.accent;
        g.beginPath();
        g.moveTo(x, y - 0.18); g.lineTo(x + 0.13, y); g.lineTo(x, y + 0.18); g.lineTo(x - 0.13, y); g.closePath();
        g.stroke();
        g.fillStyle = st.accent2;
        g.beginPath();
        g.arc(x, y, 0.018, 0, 7);
        g.fill();
      }
    }
  } else if (st.pattern === 'hearts') {
    let row = 0;
    for (let y = 0.1; y < WH; y += 0.2, row++) {
      for (let x = row % 2 ? 0.12 : 0; x < 1.2; x += 0.24) {
        wrap(x + 0.06, (px) => {
          g.fillStyle = row % 2 ? st.accent2 : st.accent;
          g.beginPath();
          g.arc(px - 0.016, y, 0.018, 0, 7);
          g.arc(px + 0.016, y, 0.018, 0, 7);
          g.fill();
          g.beginPath();
          g.moveTo(px - 0.033, y + 0.006); g.lineTo(px, y + 0.05); g.lineTo(px + 0.033, y + 0.006);
          g.fill();
        });
      }
    }
  } else if (st.pattern === 'tile') {
    for (let y = 0; y < WH; y += 0.2) for (let x = 0; x < 1.2; x += 0.2) {
      g.fillStyle = rng.chance(0.12) ? st.accent2 : rng.chance(0.5) ? st.base : st.accent;
      g.globalAlpha = 0.55;
      g.fillRect(x + 0.006, y + 0.006, 0.188, 0.188);
      g.globalAlpha = 1;
    }
    g.strokeStyle = 'rgba(120,160,170,0.35)';
    g.lineWidth = 0.008;
    for (let y = 0; y <= WH; y += 0.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke(); }
    for (let x = 0; x <= 1.2; x += 0.2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, WH); g.stroke(); }
  } else if (st.pattern === 'planks') {
    for (let x = 0; x < 1.2; x += 0.2) {
      g.fillStyle = rng.chance(0.5) ? st.accent : st.base;
      g.globalAlpha = 0.6;
      g.fillRect(x, 0, 0.2, WH);
      g.globalAlpha = 1;
      g.fillStyle = st.accent2;
      g.fillRect(x, 0, 0.008, WH);
    }
  }
  if (st.pattern === 'brick') {
    let row = 0;
    for (let y = 0; y < WH; y += 0.1, row++) {
      for (let x = row % 2 ? -0.15 : 0; x < 1.2; x += 0.3) {
        g.fillStyle = rng.chance(0.3) ? st.accent2 : st.accent;
        g.fillRect(x + 0.006, y + 0.006, 0.288, 0.088);
      }
    }
  }
  if (st.pattern === 'blocks') {
    for (let y = 0.08; y < WH; y += 0.42) {
      for (let x = 0; x < 1.2; x += 0.6) {
        g.fillStyle = rng.chance(0.5) ? st.base : st.accent;
        g.fillRect(x + 0.008, y + 0.008, 0.584, 0.404);
      }
    }
    const by = WH - 1.05;
    g.fillStyle = st.accent2;
    g.fillRect(0, by, 1.2, 0.13);
    g.fillStyle = '#3a3a3a';
    for (let x = -0.2; x < 1.4; x += 0.18) {
      g.beginPath(); g.moveTo(x, by); g.lineTo(x + 0.09, by); g.lineTo(x - 0.04, by + 0.13); g.lineTo(x - 0.13, by + 0.13); g.fill();
    }
  }
  if (st.pattern === 'glass') {
    g.fillStyle = st.accent;
    g.fillRect(0, 0, 1.2, WH);
    for (let y = 0; y < WH; y += 0.6) for (let x = 0; x < 1.2; x += 0.6) {
      g.fillStyle = rng.chance(0.5) ? st.base : st.accent;
      g.fillRect(x + 0.02, y + 0.02, 0.56, 0.56);
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 0.03;
      g.beginPath(); g.moveTo(x + 0.08, y + 0.42); g.lineTo(x + 0.4, y + 0.1); g.stroke();
    }
    g.strokeStyle = '#f8fbf6';
    g.lineWidth = 0.035;
    for (let y = 0; y <= WH; y += 0.6) { g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke(); }
    for (let x = 0; x <= 1.2; x += 0.6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, WH); g.stroke(); }
  }
  if (st.pattern === 'stone') {
    // средневековая каменная кладка для темницы: разной ширины блоки, швы и сырость у пола
    g.fillStyle = '#2e3034';
    g.fillRect(0, 0, 1.2, WH);
    const cols = ['#565a61', '#636870', '#4d5157', '#6a6d73', '#525855'];
    let y = 0, row = 0;
    while (y < WH) {
      const rh = 0.22 + (row % 3) * 0.045;
      let x = row % 2 ? -0.18 : 0;
      while (x < 1.2) {
        const bw = 0.26 + rng.next() * 0.22;
        const col = cols[rng.int(0, cols.length - 1)];
        g.fillStyle = col;
        g.fillRect(x + 0.012, y + 0.012, bw - 0.024, rh - 0.024);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 0.014, y + 0.014, bw - 0.028, 0.022);
        g.fillStyle = 'rgba(15,18,22,0.18)';
        g.fillRect(x + 0.014, y + rh - 0.03, bw - 0.028, 0.018);
        if (y > WH - 0.9 && rng.chance(0.45)) {
          g.fillStyle = 'rgba(58,86,52,0.34)';
          g.fillRect(x + 0.02, y + rh - 0.08, bw * 0.6, 0.07);
        }
        x += bw;
      }
      y += rh;
      row++;
    }
    // тёмный каменный цоколь вместо белого плинтуса
    g.fillStyle = '#36393f';
    g.fillRect(0, WH - 0.16, 1.2, 0.16);
    g.fillStyle = '#222429';
    g.fillRect(0, WH - 0.165, 1.2, 0.015);
    g.fillStyle = '#3a2c22';
    g.fillRect(0, 0, 1.2, 0.09);
  }
  if (st.pattern === 'earth') {
    // земляной тоннель: слоистый грунт, мелкие камни, корни и потёки
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    let row = 0;
    for (let y = -0.1; y < WH + 0.2; y += 0.16, row++) {
      g.fillStyle = row % 2 ? st.accent : st.accent2;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 1.2; x += 0.12) {
        g.lineTo(x, y + Math.sin((x + row * 0.37) * 9) * 0.028);
      }
      g.lineTo(1.2, y + 0.05);
      g.lineTo(0, y + 0.05);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
    }
    // камешки и корни
    for (let i = 0; i < 60; i++) {
      const x = rng.next() * 1.2, y = rng.next() * WH;
      if (rng.chance(0.6)) {
        g.fillStyle = rng.chance(0.5) ? '#8a6a4c' : '#3d2a1c';
        g.beginPath();
        g.ellipse(x, y, 0.018 + rng.next() * 0.022, 0.012 + rng.next() * 0.016, rng.next() * 3, 0, 7);
        g.fill();
      } else {
        g.strokeStyle = 'rgba(52,34,22,0.65)';
        g.lineWidth = 0.008 + rng.next() * 0.008;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 0.06, y + 0.1, x - 0.03, y + 0.22);
        g.stroke();
      }
    }
    // тёмный сырой цоколь и нависающий сверху пласт
    g.fillStyle = 'rgba(30,20,14,0.55)';
    g.fillRect(0, 0, 1.2, 0.14);
    g.fillStyle = 'rgba(24,15,10,0.6)';
    g.fillRect(0, WH - 0.22, 1.2, 0.22);
  }
  if (st.pattern === 'nursery') {
    for (let x = 0; x < 1.2; x += 0.2) {
      g.fillStyle = (Math.round(x / 0.2) % 2 === 0) ? st.accent : st.accent2;
      g.globalAlpha = 0.45;
      g.fillRect(x, 0, 0.1, WH);
      g.globalAlpha = 1;
    }
    let row = 0;
    for (let y = 0.16; y < WH - 1.05; y += 0.3, row++) {
      for (let x = row % 2 ? 0.15 : 0; x < 1.2; x += 0.3) {
        wrap(x + 0.05, (px) => {
          g.fillStyle = row % 2 ? '#e377a6' : '#7ab2e6';
          g.beginPath(); g.moveTo(px, y); g.lineTo(px - 0.032, y - 0.02); g.lineTo(px - 0.032, y + 0.02); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(px, y); g.lineTo(px + 0.032, y - 0.02); g.lineTo(px + 0.032, y + 0.02); g.closePath(); g.fill();
          g.fillStyle = '#fff5fa'; g.beginPath(); g.arc(px, y, 0.01, 0, 7); g.fill();
        });
      }
    }
  }
  if (st.pattern === 'damask') {
    let row = 0;
    for (let y = 0.14; y < WH + 0.3; y += 0.32, row++) {
      for (let x = (row % 2 ? 0.16 : 0); x < 1.3; x += 0.32) {
        wrap(x, (px) => {
          g.fillStyle = st.accent;
          g.beginPath();
          g.moveTo(px, y - 0.1);
          g.quadraticCurveTo(px + 0.09, y - 0.02, px + 0.02, y + 0.09);
          g.quadraticCurveTo(px, y + 0.12, px - 0.02, y + 0.09);
          g.quadraticCurveTo(px - 0.09, y - 0.02, px, y - 0.1);
          g.fill();
          g.fillStyle = st.accent2;
          g.beginPath();
          g.arc(px, y, 0.022, 0, 7);
          g.fill();
          g.beginPath();
          g.moveTo(px, y - 0.05);
          g.lineTo(px + 0.02, y + 0.04);
          g.lineTo(px - 0.02, y + 0.04);
          g.closePath();
          g.fill();
          g.strokeStyle = st.accent;
          g.lineWidth = 0.012;
          g.beginPath();
          g.arc(px - 0.06, y, 0.035, 0, 3.14);
          g.stroke();
          g.beginPath();
          g.arc(px + 0.06, y, 0.035, 3.14, 6.28);
          g.stroke();
        });
      }
    }
  }
  if (st.pattern === 'rococo') {
    for (let y = 0.2; y < WH - 0.2; y += 0.7) {
      for (let x = 0.1; x < 1.1; x += 0.5) {
        g.strokeStyle = st.accent;
        g.lineWidth = 0.016;
        g.strokeRect(x, y, 0.4, 0.54);
        g.strokeStyle = st.accent2;
        g.lineWidth = 0.008;
        g.strokeRect(x + 0.03, y + 0.03, 0.34, 0.48);
        g.fillStyle = st.accent2;
        for (const [cx, cy] of [[x, y], [x + 0.4, y], [x, y + 0.54], [x + 0.4, y + 0.54]]) {
          g.beginPath(); g.arc(cx, cy, 0.025, 0, 7); g.fill();
        }
      }
    }
  }
  if (st.pattern === 'antler_planks') {
    for (let x = 0; x < 1.2; x += 0.24) {
      g.fillStyle = (Math.round(x / 0.24) % 2 === 0) ? st.base : st.accent;
      g.fillRect(x, 0, 0.24, WH);
      g.fillStyle = 'rgba(20,12,6,0.6)';
      g.fillRect(x, 0, 0.012, WH);
      for (let y = 0.2; y < WH; y += 0.6) {
        g.fillStyle = '#1c1815';
        g.beginPath(); g.arc(x + 0.12, y, 0.014, 0, 7); g.fill();
      }
    }
    g.strokeStyle = st.accent2;
    g.lineWidth = 0.014;
    for (let y = 0.45; y < WH; y += 0.8) for (let x = 0.24; x < 1.2; x += 0.48) {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x - 0.08, y - 0.12, x - 0.14, y - 0.18);
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 0.08, y - 0.12, x + 0.14, y - 0.18);
      g.stroke();
    }
  }
  if (st.pattern === 'ivy_stone') {
    g.fillStyle = '#222822';
    g.fillRect(0, 0, 1.2, WH);
    for (let y = 0; y < WH; y += 0.2) {
      g.strokeStyle = 'rgba(10,15,10,0.5)';
      g.lineWidth = 0.012;
      g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke();
    }
    g.strokeStyle = '#233825';
    g.lineWidth = 0.016;
    for (let ix = 0.15; ix < 1.2; ix += 0.35) {
      g.beginPath();
      g.moveTo(ix, WH);
      g.quadraticCurveTo(ix + 0.08, WH * 0.6, ix - 0.04, WH * 0.3);
      g.quadraticCurveTo(ix - 0.1, WH * 0.15, ix + 0.02, 0);
      g.stroke();
      g.fillStyle = rng.chance(0.5) ? st.accent : st.accent2;
      for (let ly = 0.1; ly < WH; ly += 0.18) {
        g.beginPath();
        g.arc(ix + Math.sin(ly * 7) * 0.06, ly, 0.035, 0, 7);
        g.fill();
      }
    }
  }
  if (st.pattern === 'bookcase') {
    g.fillStyle = '#24140b';
    g.fillRect(0, 0, 1.2, WH);
    const bookColors = ['#8a2323', '#243b59', '#244d2d', '#8c6b24', '#422442', '#332b26', '#734120'];
    for (let y = 0.1; y < WH - 0.1; y += 0.34) {
      g.fillStyle = '#4a2c1a';
      g.fillRect(0, y + 0.28, 1.2, 0.04);
      g.fillStyle = '#1c0e06';
      g.fillRect(0, y + 0.32, 1.2, 0.012);
      let bx = 0.02;
      while (bx < 1.18) {
        const bw = 0.03 + rng.next() * 0.04;
        const bh = 0.22 + rng.next() * 0.05;
        g.fillStyle = rng.pick(bookColors);
        g.fillRect(bx, y + 0.28 - bh, bw, bh);
        if (rng.chance(0.6)) {
          g.fillStyle = '#d4af37';
          g.fillRect(bx + 0.005, y + 0.28 - bh + 0.04, bw - 0.01, 0.008);
          g.fillRect(bx + 0.005, y + 0.28 - bh + 0.08, bw - 0.01, 0.008);
        }
        bx += bw + 0.004;
      }
    }
  }
  if (st.pattern === 'stone_gothic') {
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    for (let y = 0; y < WH; y += 0.28) {
      g.strokeStyle = '#18191c';
      g.lineWidth = 0.014;
      g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke();
    }
    for (let y = 0; y < WH; y += 0.28) {
      const off = (Math.round(y / 0.28) % 2) * 0.28;
      for (let x = off; x < 1.2; x += 0.56) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 0.28); g.stroke();
      }
    }
    g.fillStyle = st.accent2;
    g.fillRect(0, 0.06, 1.2, 0.08);
    for (let x = 0.08; x < 1.2; x += 0.24) {
      g.fillStyle = '#d4af37';
      g.beginPath();
      g.moveTo(x, 0.07);
      g.lineTo(x + 0.05, 0.07);
      g.lineTo(x + 0.05, 0.11);
      g.lineTo(x + 0.025, 0.135);
      g.lineTo(x, 0.11);
      g.closePath();
      g.fill();
    }
  }
  if (st.pattern === 'alchemy') {
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    g.strokeStyle = st.accent2;
    g.lineWidth = 0.01;
    for (let y = 0.6; y < WH - 0.4; y += 1.1) for (let x = 0.3; x < 1.2; x += 0.6) {
      g.beginPath(); g.arc(x, y, 0.16, 0, 7); g.stroke();
      g.beginPath(); g.arc(x, y, 0.12, 0, 7); g.stroke();
      g.beginPath();
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        const px = x + Math.cos(a) * 0.12, py = y + Math.sin(a) * 0.12;
        if (p === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
    }
  }
  if (st.pattern === 'clockwork') {
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    g.strokeStyle = st.accent2;
    g.fillStyle = st.accent;
    for (const [gx, gy, gr] of [[0.3, 0.7, 0.22], [0.8, 1.1, 0.28], [0.35, 1.6, 0.18], [0.9, 2.1, 0.24]]) {
      g.lineWidth = 0.022;
      g.beginPath(); g.arc(gx, gy, gr, 0, 7); g.stroke();
      const teeth = 12;
      for (let t = 0; t < teeth; t++) {
        const a = (t / teeth) * Math.PI * 2;
        g.fillRect(gx + Math.cos(a) * gr - 0.015, gy + Math.sin(a) * gr - 0.015, 0.03, 0.03);
      }
      g.beginPath(); g.arc(gx, gy, 0.04, 0, 7); g.fill();
    }
  }
  if (st.pattern === 'crypt_stone') {
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    for (let y = 0; y < WH; y += 0.35) {
      g.strokeStyle = '#0e0f12';
      g.lineWidth = 0.018;
      g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke();
      const off = (Math.round(y / 0.35) % 2) * 0.3;
      for (let x = off; x < 1.2; x += 0.6) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 0.35); g.stroke();
      }
    }
    g.fillStyle = st.accent2;
    for (let y = 0.35; y < WH; y += 0.7) for (let x = 0.3; x < 1.2; x += 0.6) {
      g.fillRect(x - 0.015, y - 0.08, 0.03, 0.16);
      g.fillRect(x - 0.06, y - 0.04, 0.12, 0.03);
    }
  }
  if (st.pattern === 'celestial') {
    g.fillStyle = st.base;
    g.fillRect(0, 0, 1.2, WH);
    g.strokeStyle = 'rgba(212,175,55,0.45)';
    g.lineWidth = 0.006;
    for (let i = 0; i < 24; i++) {
      const x1 = rng.next() * 1.2, y1 = rng.next() * WH;
      const x2 = x1 + (rng.next() - 0.5) * 0.3, y2 = y1 + (rng.next() - 0.5) * 0.3;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.fillStyle = st.accent2;
      g.beginPath(); g.arc(x1, y1, 0.012, 0, 7); g.fill();
      g.beginPath(); g.arc(x2, y2, 0.012, 0, 7); g.fill();
    }
    g.fillStyle = st.accent2;
    for (let y = 0.4; y < WH; y += 0.9) for (let x = 0.2; x < 1.2; x += 0.5) {
      g.beginPath();
      g.arc(x, y, 0.045, 0.4, 4.8);
      g.quadraticCurveTo(x + 0.01, y, x + Math.cos(0.4) * 0.045, y + Math.sin(0.4) * 0.045);
      g.fill();
    }
  }
  if (st.pattern === 'planks_dark') {
    for (let x = 0; x < 1.2; x += 0.15) {
      g.fillStyle = rng.chance(0.5) ? st.base : st.accent;
      g.fillRect(x, 0, 0.15, WH);
      g.fillStyle = '#1c1512';
      g.fillRect(x, 0, 0.01, WH);
    }
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 0.008;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0.2, 0.2); g.stroke();
    g.beginPath(); g.moveTo(1.2, 0); g.lineTo(1.0, 0.2); g.stroke();
  }
  if (st.pattern === 'tile_dark') {
    for (let y = 0; y < WH; y += 0.15) for (let x = 0; x < 1.2; x += 0.15) {
      g.fillStyle = (Math.round((x + y) / 0.15) % 2 === 0) ? st.base : st.accent;
      g.fillRect(x + 0.004, y + 0.004, 0.142, 0.142);
    }
    g.strokeStyle = '#1a1f22';
    g.lineWidth = 0.008;
    for (let y = 0; y <= WH; y += 0.15) { g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke(); }
    for (let x = 0; x <= 1.2; x += 0.15) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, WH); g.stroke(); }
  }
  // панель снизу
  if (st.wainscot) {
    const top = WH - 1.05;
    if (st.wainscot === 'tile') {
      g.fillStyle = '#fffdf6';
      g.fillRect(0, top, 1.2, 1.05);
      g.strokeStyle = 'rgba(190,170,110,0.5)';
      g.lineWidth = 0.008;
      for (let y = top; y <= WH; y += 0.15) { g.beginPath(); g.moveTo(0, y); g.lineTo(1.2, y); g.stroke(); }
      for (let x = 0; x <= 1.2; x += 0.15) { g.beginPath(); g.moveTo(x, top); g.lineTo(x, WH); g.stroke(); }
      g.fillStyle = '#f2b632';
      g.fillRect(0, top - 0.03, 1.2, 0.04);
    } else {
      g.fillStyle = st.wainscot;
      g.fillRect(0, top, 1.2, 1.05);
      g.fillStyle = 'rgba(80,50,20,0.12)';
      for (let x = 0; x < 1.2; x += 0.3) { g.fillRect(x, top + 0.08, 0.012, 0.9); g.fillRect(x + 0.288, top + 0.08, 0.012, 0.9); }
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.fillRect(0, top - 0.02, 1.2, 0.05);
      g.fillStyle = 'rgba(80,50,20,0.15)';
      g.fillRect(0, top + 0.03, 1.2, 0.012);
    }
  }
  // плинтус и карниз (кроме каменной темницы — у неё свой цоколь)
  if (st.pattern !== 'stone') {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, WH - 0.1, 1.2, 0.1);
    g.fillStyle = 'rgba(90,60,30,0.25)';
    g.fillRect(0, WH - 0.105, 1.2, 0.012);
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 1.2, 0.07);
    g.fillStyle = 'rgba(90,60,30,0.18)';
    g.fillRect(0, 0.07, 1.2, 0.01);
  }
  g.restore();
  // мягкое затенение у пола и потолка
  let gr = g.createLinearGradient(0, 0, 0, 70);
  gr.addColorStop(0, 'rgba(70,45,20,0.14)');
  gr.addColorStop(1, 'rgba(70,45,20,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 70);
  gr = g.createLinearGradient(0, 400, 0, 512);
  gr.addColorStop(0, 'rgba(70,45,20,0)');
  gr.addColorStop(1, 'rgba(70,45,20,0.2)');
  g.fillStyle = gr;
  g.fillRect(0, 400, 256, 112);
  speckle(g, 256, 512, 500, rng, 0.06, 0.03);
  return tex(c);
}

export function woodFloor(dark: boolean): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('floor' + dark);
  const base = dark ? [176, 124, 78] : [222, 178, 120];
  const pw = 512 / 12;
  for (let i = 0; i < 12; i++) {
    let x = -rng.next() * 300;
    while (x < 512) {
      const len = 180 + rng.next() * 260;
      const v = 0.86 + rng.next() * 0.22;
      g.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`;
      g.fillRect(x, i * pw, len, pw);
      g.fillStyle = 'rgba(70,40,15,0.35)';
      g.fillRect(x, i * pw, 2, pw);
      for (let k = 0; k < 5; k++) {
        g.fillStyle = `rgba(90,50,20,${0.05 + rng.next() * 0.07})`;
        g.fillRect(x + 4, i * pw + 3 + rng.next() * (pw - 6), len - 8, 1);
      }
      x += len;
    }
    g.fillStyle = 'rgba(60,35,12,0.4)';
    g.fillRect(0, i * pw, 512, 1.5);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, i * pw + 2, 512, 1.5);
  }
  return tex(c);
}

export function tileFloor(a: string, b: string): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG(a + b);
  const n = 8, s = 512 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = (x + y) % 2 ? a : b;
    g.fillRect(x * s, y * s, s, s);
    g.fillStyle = `rgba(255,255,255,${0.1 + rng.next() * 0.12})`;
    g.fillRect(x * s + 3, y * s + 3, s - 6, 5);
  }
  g.strokeStyle = 'rgba(110,100,90,0.45)';
  g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke();
  }
  return tex(c);
}

export function concreteFloor(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  const rng = new RNG('concrete');
  g.fillStyle = '#b9b5ad';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(255,255,255,${rng.next() * 0.12})` : `rgba(40,35,30,${rng.next() * 0.14})`;
    g.fillRect(rng.next() * 256, rng.next() * 256, 1 + rng.next() * 3, 1 + rng.next() * 3);
  }
  g.strokeStyle = 'rgba(60,55,50,0.35)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  g.strokeStyle = 'rgba(50,45,40,0.3)';
  g.lineWidth = 1;
  g.beginPath(); g.moveTo(30, 60); g.lineTo(90, 110); g.lineTo(120, 190); g.lineTo(180, 230); g.stroke();
  return tex(c);
}

/** Утоптанная земля в подземных тоннелях канализации */
export function dirtFloor(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  const rng = new RNG('dirt-floor');
  g.fillStyle = '#6a4a32';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = rng.next() * 256, y = rng.next() * 256, r = 8 + rng.next() * 34;
    g.fillStyle = rng.chance(0.5) ? `rgba(120,88,58,${0.10 + rng.next() * 0.2})` : `rgba(60,40,26,${0.10 + rng.next() * 0.22})`;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.5 + rng.next() * 0.5), rng.next() * 3, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(226,200,160,${rng.next() * 0.16})` : `rgba(34,22,14,${rng.next() * 0.22})`;
    g.fillRect(rng.next() * 256, rng.next() * 256, 1 + rng.next() * 2, 1 + rng.next() * 2);
  }
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * 256, y = rng.next() * 256, r = 1.5 + rng.next() * 3.5;
    g.fillStyle = rng.chance(0.5) ? '#8a6a4c' : '#3d2a1c';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.7, rng.next() * 3, 0, 7);
    g.fill();
  }
  // влажные потёки и следы
  g.strokeStyle = 'rgba(40,28,18,0.28)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  return tex(c);
}

/** Тёмный дубовый паркет «ёлочка» для готического особняка */
export function parquetFloor(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('parquet');
  g.fillStyle = '#22130b';
  g.fillRect(0, 0, 512, 512);
  const colors = ['#3a1f12', '#442617', '#2e180d', '#4e2c1a', '#341c0f'];
  const pw = 28, ph = 84;
  for (let y = -ph; y < 512 + ph; y += ph / 2) {
    for (let x = -ph; x < 512 + ph; x += ph) {
      const col = colors[rng.int(0, colors.length - 1)];
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillStyle = col;
      g.fillRect(2, 2, pw - 4, ph - 4);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(3, 3, pw - 6, 4);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(2, ph - 5, pw - 4, 3);
      g.restore();
    }
  }
  speckle(g, 512, 512, 1200, rng, 0.04, 0.08);
  return tex(c);
}

/** Чёрно-белый диагональный шахматный мрамор */
export function marbleCheckerFloor(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('marble-checker');
  const n = 6, s = 512 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const black = (x + y) % 2 === 0;
    g.fillStyle = black ? '#1a1c20' : '#e8e4dc';
    g.fillRect(x * s, y * s, s, s);
    g.strokeStyle = black ? 'rgba(255,255,255,0.12)' : 'rgba(120,110,100,0.22)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x * s + 8, y * s + rng.next() * s);
    g.quadraticCurveTo(x * s + s / 2, y * s + rng.next() * s, x * s + s - 8, y * s + rng.next() * s);
    g.stroke();
    g.strokeStyle = 'rgba(40,40,40,0.45)';
    g.lineWidth = 2;
    g.strokeRect(x * s + 1, y * s + 1, s - 2, s - 2);
  }
  return tex(c);
}

/** Тёмные сланцевые каменные плиты */
export function slateFloor(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('slate-stone');
  g.fillStyle = '#1e2126';
  g.fillRect(0, 0, 512, 512);
  const cols = ['#2c3038', '#343842', '#262930', '#3a404a'];
  const n = 8, s = 512 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = rng.pick(cols);
    g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(x * s + 4, y * s + 4, s - 8, 4);
    if (rng.chance(0.25)) {
      g.fillStyle = 'rgba(42,70,48,0.25)';
      g.fillRect(x * s + 3, y * s + s - 8, s - 6, 5);
    }
  }
  speckle(g, 512, 512, 1400, rng, 0.05, 0.1);
  return tex(c);
}

/** Рубиновый готический бархатный ковёр с золотым орнаментом */
export function carpetOrnateFloor(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('carpet-ornate');
  g.fillStyle = '#4a0e18';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) {
    g.fillStyle = '#5c1421';
    g.fillRect(x + 4, y + 4, 56, 56);
    g.strokeStyle = '#c9a044';
    g.lineWidth = 2;
    g.strokeRect(x + 12, y + 12, 40, 40);
    g.fillStyle = '#d4af37';
    g.beginPath(); g.arc(x + 32, y + 32, 6, 0, 7); g.fill();
  }
  g.strokeStyle = '#9a7b2c';
  g.lineWidth = 4;
  g.strokeRect(4, 4, 504, 504);
  speckle(g, 512, 512, 1500, rng, 0.03, 0.06);
  return tex(c);
}

/** Панорама ночного хвойного леса: обёртывается цилиндром вокруг особняка (видно из окон) */
export function pineForestTex(): THREE.CanvasTexture {
  const [c, g] = mk(1024, 256);
  const rng = new RNG('pine-forest');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#141f30');
  sky.addColorStop(0.5, '#2b4257');
  sky.addColorStop(1, '#15222c');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 170; i++) {
    g.fillStyle = `rgba(226,236,255,${0.12 + rng.next() * 0.5})`;
    g.fillRect(rng.next() * 1024, rng.next() * 140, 1 + rng.next() * 2, 1 + rng.next() * 2);
  }
  // луна
  g.fillStyle = 'rgba(226,236,255,0.9)';
  g.beginPath(); g.arc(780, 52, 26, 0, 7); g.fill();
  g.fillStyle = '#2b4257';
  g.beginPath(); g.arc(792, 44, 24, 0, 7); g.fill();
  // три плана сосен: дальние светлее, ближние темнее
  const bands = [
    { base: 252, h: 118, col: '#2b4252', step: 24 },
    { base: 258, h: 148, col: '#1d3140', step: 30 },
    { base: 266, h: 188, col: '#0d1a22', step: 38 },
  ];
  for (const b of bands) {
    for (let x = -24; x < 1060; x += b.step) {
      const h = b.h * (0.55 + rng.next() * 0.8);
      const w = h * 0.32;
      const cx = x + rng.range(-7, 7);
      g.fillStyle = b.col;
      g.fillRect(cx - w * 0.04, b.base - h * 0.18, w * 0.08, h * 0.18);
      for (let t = 1; t <= 5; t++) {
        const ty = b.base - h + (h * t) / 6;
        const tw = (w * t) / 6;
        g.beginPath();
        g.moveTo(cx, ty - h * 0.14);
        g.lineTo(cx + tw / 2, ty + h * 0.1);
        g.lineTo(cx - tw / 2, ty + h * 0.1);
        g.closePath();
        g.fill();
      }
    }
  }
  const fog = g.createLinearGradient(0, 190, 0, 256);
  fog.addColorStop(0, 'rgba(122,152,172,0)');
  fog.addColorStop(1, 'rgba(122,152,172,0.5)');
  g.fillStyle = fog;
  g.fillRect(0, 190, 1024, 66);
  return tex(c);
}

export function grassTile(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  const rng = new RNG('yard-grass');
  g.fillStyle = '#8bc864';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(66,138,44,${0.08 + rng.next() * 0.25})` : `rgba(210,240,140,${0.08 + rng.next() * 0.25})`;
    g.fillRect(rng.next() * 256, rng.next() * 256, 2, 3);
  }
  for (let i = 0; i < 24; i++) {
    g.fillStyle = rng.chance(0.5) ? '#fff7c4' : '#ffffff';
    g.fillRect(rng.next() * 256, rng.next() * 256, 4, 4);
  }
  return tex(c);
}

export function woodGrain(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  const rng = new RNG('grain');
  g.fillStyle = '#f2ebe2';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(90,55,25,${0.05 + rng.next() * 0.12})`;
    g.lineWidth = 0.6 + rng.next() * 1.6;
    const y = rng.next() * 256, a = rng.next() * 8 - 4;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + a, 170, y - a, 256, y);
    g.stroke();
  }
  return tex(c);
}

export function fabricTex(): THREE.CanvasTexture {
  const [c, g] = mk(128, 128);
  const rng = new RNG('fabric');
  g.fillStyle = '#f4f0ea';
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) {
    g.fillStyle = `rgba(${(x + y) % 8 ? '60,40,30' : '255,255,255'},${0.05 + rng.next() * 0.1})`;
    g.fillRect(x, y, 4, 4);
  }
  return tex(c);
}

/** Тот самый ковёр, который висит на стене */
export function carpetTex(variant: number): THREE.CanvasTexture {
  const [c, g] = mk(256, 320);
  const pal = [
    ['#a3182f', '#f3d9a4', '#1f3a5f', '#d9792b'],
    ['#7a1f3d', '#f1e3c0', '#2f5d50', '#e0a23a'],
    ['#8c2a1c', '#f5e6c8', '#3b2f5c', '#c9972e'],
  ][variant % 3];
  const q = (fn: () => void) => {
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      g.save();
      g.translate(128, 160);
      g.scale(sx, sy);
      fn();
      g.restore();
    }
  };
  g.fillStyle = pal[0];
  g.fillRect(0, 0, 256, 320);
  g.fillStyle = pal[2];
  g.fillRect(10, 10, 236, 300);
  g.fillStyle = pal[1];
  g.fillRect(18, 18, 220, 284);
  g.fillStyle = pal[0];
  g.fillRect(30, 30, 196, 260);
  q(() => {
    g.fillStyle = pal[3];
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(8 + i * 16, 136); g.lineTo(16 + i * 16, 128); g.lineTo(24 + i * 16, 136); g.lineTo(16 + i * 16, 144); g.fill(); }
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(104, 8 + i * 16); g.lineTo(112, 16 + i * 16); g.lineTo(104, 24 + i * 16); g.lineTo(96, 16 + i * 16); g.fill(); }
    g.fillStyle = pal[1];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(0, 92); g.fill();
    g.fillStyle = pal[2];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(44, 0); g.lineTo(0, 64); g.fill();
    g.fillStyle = pal[3];
    g.beginPath(); g.moveTo(0, 0); g.lineTo(24, 0); g.lineTo(0, 36); g.fill();
    g.fillStyle = pal[1];
    g.beginPath(); g.moveTo(84, 110); g.lineTo(60, 110); g.lineTo(84, 76); g.fill();
    g.fillStyle = pal[2];
    g.beginPath(); g.arc(52, 70, 9, 0, 7); g.fill();
    g.fillStyle = pal[3];
    g.beginPath(); g.arc(52, 70, 4, 0, 7); g.fill();
    g.fillRect(70, 20, 6, 6);
    g.fillRect(20, 100, 6, 6);
  });
  const rng = new RNG('carpet' + variant);
  speckle(g, 256, 320, 1500, rng, 0.08, 0.1);
  return tex(c, false);
}

export function quiltTex(): THREE.CanvasTexture {
  const [c, g] = mk(128, 128);
  const rng = new RNG('quilt');
  const cols = ['#f2a7b5', '#f7d774', '#a8d8c8', '#b9c7f0', '#f4b183', '#ffffff', '#d85a7a', '#8cc084'];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = cols[(x * 3 + y * 5 + rng.int(0, 2)) % cols.length];
    g.fillRect(x * 32, y * 32, 32, 32);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.setLineDash([3, 3]);
    g.strokeRect(x * 32 + 3, y * 32 + 3, 26, 26);
  }
  return tex(c);
}

export function ginghamTex(): THREE.CanvasTexture {
  const [c, g] = mk(64, 64);
  g.fillStyle = '#fffaf2';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(200,35,65,0.5)';
  g.fillRect(0, 0, 32, 64);
  g.fillRect(0, 0, 64, 32);
  const t = tex(c);
  t.repeat.set(4, 3);
  return t;
}

export function leatherDoorTex(): THREE.CanvasTexture {
  const [c, g] = mk(256, 512);
  g.fillStyle = '#7b4a2f';
  g.fillRect(0, 0, 256, 512);
  g.strokeStyle = 'rgba(40,20,10,0.5)';
  g.lineWidth = 3;
  for (let i = -8; i < 16; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 512, 512); g.stroke();
    g.beginPath(); g.moveTo(i * 64 + 512, 0); g.lineTo(i * 64, 512); g.stroke();
  }
  g.fillStyle = '#e3bd62';
  for (let y = 0; y <= 512; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x <= 256; x += 64) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  const rng = new RNG('leather');
  speckle(g, 256, 512, 900, rng, 0.08, 0.12);
  return tex(c, false);
}

/** Атлас картин 3×2 */
export function picturesTex(): THREE.CanvasTexture {
  const [c, g] = mk(768, 512);
  const cell = (i: number, fn: () => void) => {
    g.save();
    g.translate((i % 3) * 256, Math.floor(i / 3) * 256);
    g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
    fn();
    g.restore();
  };
  // 0: пейзаж
  cell(0, () => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#9fd8f5'); gr.addColorStop(0.6, '#e9f7ff');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(190, 60, 26, 0, 7); g.fill();
    g.fillStyle = '#8cc56a'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 170); g.quadraticCurveTo(90, 120, 256, 180); g.lineTo(256, 256); g.fill();
    g.fillStyle = '#5fa04c'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 210); g.quadraticCurveTo(140, 170, 256, 220); g.lineTo(256, 256); g.fill();
    g.fillStyle = '#f7efe0'; g.fillRect(60, 150, 50, 36);
    g.fillStyle = '#c2413b'; g.beginPath(); g.moveTo(52, 152); g.lineTo(85, 124); g.lineTo(118, 152); g.fill();
  });
  // 1: кот
  cell(1, () => {
    g.fillStyle = '#f6d9a8'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#e58a3a';
    g.beginPath(); g.ellipse(128, 150, 70, 62, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(66, 120); g.lineTo(74, 60); g.lineTo(112, 96); g.fill();
    g.beginPath(); g.moveTo(190, 120); g.lineTo(182, 60); g.lineTo(144, 96); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(102, 140, 15, 0, 7); g.arc(154, 140, 15, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(102, 140, 4, 12, 0, 0, 7); g.ellipse(154, 140, 4, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#d6566b'; g.beginPath(); g.moveTo(120, 166); g.lineTo(136, 166); g.lineTo(128, 176); g.fill();
  });
  // 2: портрет бабули в молодости
  cell(2, () => {
    g.fillStyle = '#cfe0c7'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#8a5aa8'; g.beginPath(); g.ellipse(128, 260, 90, 80, 0, 0, 7); g.fill();
    g.fillStyle = '#f0cdb0'; g.beginPath(); g.ellipse(128, 120, 46, 56, 0, 0, 7); g.fill();
    g.fillStyle = '#c2183f'; g.beginPath(); g.arc(128, 104, 56, Math.PI, 0); g.lineTo(184, 150); g.lineTo(170, 104); g.lineTo(86, 104); g.lineTo(72, 150); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(110, 124, 4, 0, 7); g.arc(146, 124, 4, 0, 7); g.fill();
    g.strokeStyle = '#8b2b3b'; g.lineWidth = 4; g.beginPath(); g.arc(128, 136, 24, 0.2, Math.PI - 0.2); g.stroke();
  });
  // 3: натюрморт с пирожками
  cell(3, () => {
    g.fillStyle = '#f3e3c3'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#b7814d'; g.fillRect(0, 180, 256, 76);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(128, 186, 90, 18, 0, 0, 7); g.fill();
    g.fillStyle = '#d99a3d';
    for (const [x, y] of [[90, 170], [130, 160], [168, 172], [112, 146], [150, 144]]) { g.beginPath(); g.ellipse(x, y, 28, 14, 0.2, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(120,60,10,0.35)';
    for (const [x, y] of [[90, 170], [130, 160], [168, 172]]) { g.beginPath(); g.ellipse(x, y + 4, 22, 6, 0.2, 0, 7); g.fill(); }
  });
  // 4, 5: вышивки
  const sampler = (bg: string, fg: string, lines: string[]) => {
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    g.fillStyle = fg;
    for (let i = 0; i < 16; i++) {
      if (i % 2 === 0) { g.fillRect(16 + i * 14, 18, 8, 8); g.fillRect(16 + i * 14, 230, 8, 8); g.fillRect(18, 16 + i * 14, 8, 8); g.fillRect(230, 16 + i * 14, 8, 8); }
    }
    g.font = 'bold 30px Rubik, Arial, sans-serif';
    g.textAlign = 'center';
    lines.forEach((l, i) => g.fillText(l, 128, 128 - (lines.length - 1) * 20 + i * 40 + 10));
  };
  cell(4, () => sampler('#fff7e6', '#c2183f', ['КУШАЙ,', 'ВНУЧОК']));
  cell(5, () => sampler('#fff7e6', '#c2183f', ['ВЫХОДА', 'НЕТ', '♥']));
  return tex(c, false);
}

export function noiseTex(): THREE.CanvasTexture {
  const [c, g] = mk(64, 64);
  const d = g.createImageData(64, 64);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  const t = tex(c);
  t.magFilter = THREE.NearestFilter;
  return t;
}

export function grassTex(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  const rng = new RNG('grass');
  g.fillStyle = '#86c45a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(60,130,40,${rng.next() * 0.4})` : `rgba(190,230,120,${rng.next() * 0.4})`;
    g.fillRect(rng.next() * 256, rng.next() * 256, 2, 4);
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = rng.chance(0.5) ? '#fff6c2' : '#ffffff';
    g.fillRect(rng.next() * 256, rng.next() * 256, 3, 3);
  }
  const t = tex(c);
  t.repeat.set(40, 40);
  return t;
}

export function sunPatchTex(): THREE.CanvasTexture {
  const [c, g] = mk(64, 64);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#fff';
  g.fillRect(6, 6, 24, 52);
  g.fillRect(34, 6, 24, 52);
  g.filter = 'blur(2px)';
  g.drawImage(c, 0, 0);
  return tex(c, false);
}

/** Табличка с надписью (станция, указатели) */
export function signTexture(text: string, bg = '#2f5d50', fg = '#fff8ec'): THREE.CanvasTexture {
  const [c, g] = mk(512, 128);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg;
  g.font = 'bold 58px Rubik, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  return tex(c, false);
}

/** Каменные плиты пола в темнице */
export function cobbleFloor(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const rng = new RNG('cobble');
  g.fillStyle = '#2b2e33';
  g.fillRect(0, 0, 512, 512);
  const cols = ['#4d5056', '#585c63', '#45484e', '#525754', '#5f6268'];
  const rows = 8, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -32 : 0;
    while (x < 512) {
      const w = 52 + rng.next() * 44;
      g.fillStyle = cols[rng.int(0, cols.length - 1)];
      g.fillRect(x + 4, r * rh + 4, w - 8, rh - 8);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 5, r * rh + 5, w - 10, 6);
      if (rng.chance(0.28)) {
        g.fillStyle = 'rgba(58,92,48,0.32)';
        g.fillRect(x + 4, r * rh + rh - 12, w * 0.45, 7);
      }
      x += w;
    }
  }
  speckle(g, 512, 512, 1800, rng, 0.05, 0.1);
  return tex(c);
}

/** Подробный старинный циферблат для напольных и настенных часов */
export function clockFaceTex(): THREE.CanvasTexture {
  const [c, g] = mk(512, 512);
  const cx = 256, cy = 256;
  // латунный квадратный щиток с узорными уголками
  g.fillStyle = '#6f4b27';
  g.fillRect(0, 0, 512, 512);
  const bg = g.createRadialGradient(cx, cy, 30, cx, cy, 245);
  bg.addColorStop(0, '#c79a44');
  bg.addColorStop(0.7, '#9e722d');
  bg.addColorStop(1, '#5d3e1a');
  g.fillStyle = bg;
  g.fillRect(14, 14, 484, 484);
  g.strokeStyle = '#e7c36a';
  g.lineWidth = 5;
  g.strokeRect(22, 22, 468, 468);
  // декоративные завитки по углам
  for (const [qx, qy] of [[58, 58], [454, 58], [58, 454], [454, 454]]) {
    g.fillStyle = '#dfba5d';
    g.beginPath(); g.arc(qx, qy, 26, 0, 7); g.fill();
    g.fillStyle = '#6e4b1c';
    g.beginPath(); g.arc(qx, qy, 13, 0, 7); g.fill();
  }
  // сам циферблат: состаренная слоновая кость
  g.fillStyle = '#4f3518';
  g.beginPath(); g.arc(cx, cy, 222, 0, 7); g.fill();
  const dial = g.createRadialGradient(cx - 25, cy - 25, 20, cx, cy, 212);
  dial.addColorStop(0, '#fffbf0');
  dial.addColorStop(0.78, '#f2e4c2');
  dial.addColorStop(1, '#d3ba8a');
  g.fillStyle = dial;
  g.beginPath(); g.arc(cx, cy, 210, 0, 7); g.fill();
  // внешняя минутная шкала и внутреннее кольцо
  g.strokeStyle = '#2d1e15';
  g.lineWidth = 4;
  g.beginPath(); g.arc(cx, cy, 200, 0, 7); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, 186, 0, 7); g.stroke();
  g.beginPath(); g.arc(cx, cy, 118, 0, 7); g.stroke();
  g.strokeStyle = '#b4873a';
  g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, 110, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    g.strokeStyle = '#2d1e15';
    g.lineWidth = major ? 5 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (major ? 182 : 188), cy + Math.sin(a) * (major ? 182 : 188));
    g.lineTo(cx + Math.cos(a) * 199, cy + Math.sin(a) * 199);
    g.stroke();
  }
  // римские цифры
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#241710';
  g.font = 'bold 34px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    g.save();
    g.translate(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150);
    g.rotate(a + Math.PI / 2);
    g.fillText(romans[i], 0, 0);
    g.restore();
  }
  // резные стрелки: 23:59
  const drawHand = (ang: number, len: number, w: number) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    g.fillStyle = '#1b1412';
    g.beginPath();
    g.moveTo(-w, 26); g.lineTo(-w * 0.65, -len + 26); g.lineTo(0, -len);
    g.lineTo(w * 0.65, -len + 26); g.lineTo(w, 26); g.closePath();
    g.fill();
    g.restore();
  };
  drawHand(-0.08, 128, 10); // часовая почти на XII
  drawHand(-0.18, 174, 7);  // минутная на 59
  // центральная латунная шляпка
  g.fillStyle = '#d4aa48';
  g.beginPath(); g.arc(cx, cy, 18, 0, 7); g.fill();
  g.strokeStyle = '#3a2410'; g.lineWidth = 3; g.stroke();
  return tex(c, false);
}

/** Панель кодового замка для дверцы сейфа */
export function safeFaceTex(): THREE.CanvasTexture {
  const [c, g] = mk(256, 256);
  // тёмная сталь с вертикальным градиентом и заклёпками
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#2f4650');
  bg.addColorStop(0.55, '#25373f');
  bg.addColorStop(1, '#1b2a31');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  // латунная окантовка панели
  g.strokeStyle = '#c99a3c';
  g.lineWidth = 7;
  g.strokeRect(9, 9, 238, 238);
  g.strokeStyle = 'rgba(255,232,170,0.55)';
  g.lineWidth = 2;
  g.strokeRect(17, 17, 222, 222);
  for (const [rx, ry] of [[28, 28], [228, 28], [28, 228], [228, 228]]) {
    g.fillStyle = '#c99a3c';
    g.beginPath(); g.arc(rx, ry, 6.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,240,190,0.7)';
    g.beginPath(); g.arc(rx - 2, ry - 2, 2.4, 0, 7); g.fill();
  }
  // фирменная табличка
  g.fillStyle = '#d7b35a';
  g.fillRect(56, 30, 144, 30);
  g.fillStyle = '#3a2b10';
  g.font = 'bold 17px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('БАБУЛЯ-СЕЙФ', 128, 46);
  // большой кодовый диск слева
  const dx = 78, dy = 150;
  g.fillStyle = '#1d2b31';
  g.beginPath(); g.arc(dx, dy, 52, 0, 7); g.fill();
  g.strokeStyle = '#c99a3c'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#d7b35a';
  g.beginPath(); g.arc(dx, dy, 39, 0, 7); g.fill();
  g.fillStyle = '#2a2011';
  g.beginPath(); g.arc(dx, dy, 33, 0, 7); g.fill();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    g.strokeStyle = i % 5 === 0 ? '#ffe9a8' : 'rgba(255,233,168,0.45)';
    g.lineWidth = i % 5 === 0 ? 2.6 : 1.2;
    g.beginPath();
    g.moveTo(dx + Math.cos(a) * (i % 5 === 0 ? 26 : 29), dy + Math.sin(a) * (i % 5 === 0 ? 26 : 29));
    g.lineTo(dx + Math.cos(a) * 34, dy + Math.sin(a) * 34);
    g.stroke();
  }
  g.fillStyle = '#e8c055';
  g.beginPath(); g.arc(dx, dy, 11, 0, 7); g.fill();
  g.fillStyle = '#2a2011';
  g.beginPath(); g.arc(dx, dy, 4, 0, 7); g.fill();
  // указатель-риска над диском
  g.fillStyle = '#b3123a';
  g.beginPath(); g.moveTo(dx, dy - 56); g.lineTo(dx - 7, dy - 42); g.lineTo(dx + 7, dy - 42); g.closePath(); g.fill();
  // клавиатура справа
  g.fillStyle = '#0f1a1e';
  g.fillRect(148, 78, 88, 152);
  g.strokeStyle = '#c99a3c'; g.lineWidth = 3; g.strokeRect(148, 78, 88, 152);
  g.fillStyle = '#3ee07f';
  g.fillRect(158, 88, 68, 24);
  g.fillStyle = '#0b2a16';
  g.font = 'bold 17px monospace';
  g.fillText('----', 192, 101);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 3; col++) {
    const kx = 158 + col * 23, ky = 120 + r * 26;
    g.fillStyle = '#39464e';
    g.fillRect(kx, ky, 20, 20);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(kx, ky, 20, 4);
    g.fillStyle = '#fff5df';
    g.font = 'bold 12px sans-serif';
    g.fillText(String((r * 3 + col + 1) % 10), kx + 10, ky + 11);
  }
  // тень по краю
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 252);
  return tex(c, false);
}

/** Тканая изнанка для оборотной стороны ковров */
export function burlapTex(): THREE.CanvasTexture {
  const [c, g] = mk(128, 128);
  const rng = new RNG('burlap');
  g.fillStyle = '#6f5946';
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) {
    g.fillStyle = (x + y) % 8 === 0 ? 'rgba(255,240,210,0.08)' : 'rgba(30,20,10,0.14)';
    g.fillRect(x, y, 4, 4);
  }
  speckle(g, 128, 128, 500, rng, 0.05, 0.08);
  return tex(c);
}
