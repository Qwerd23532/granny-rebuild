import * as THREE from 'three';
import { Batch, frameMatrix } from './batch';
import { FURN, DRAWERS, Furn } from './generator';
import { WH } from './config';
import { RNG } from './rng';

export const C = {
  WOOD: 0xc4935f, WOOD_D: 0x8f5d38, WOOD_L: 0xe8caa0, WHITE: 0xfffaf0, METAL: 0xb8c0c8, DARK: 0x3d3338,
  JAM: 0xa3123a, BRASS: 0xd9aa45, LEAF: 0x4f9a43, POT: 0xc8743c,
};
const BOOKS = [0x8c3b3b, 0x3b5f8c, 0x4f7a4a, 0xc9a14a, 0x6b4a7a, 0xd9d2c0, 0x2f5f5f, 0xa86a3d, 0xd98a9a];
const JARS = [C.JAM, 0xd9792b, 0x6a2c70, 0x9bbf6a, 0xe3b23c, 0xc23b3b];
const SOFA = [0x86a97c, 0xc0737c, 0x9288c0, 0xc9a66b];

export function drawBookshelf(B: Batch, M: THREE.Matrix4, rng: RNG, secret: boolean) {
  const b = (c: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => B.box('wood', c, x, y, z, sx, sy, sz, M);
  b(C.WOOD_D, -0.58, 1.0, 0, 0.04, 2.0, 0.35);
  b(C.WOOD_D, 0.58, 1.0, 0, 0.04, 2.0, 0.35);
  b(C.WOOD_D, 0, 1.98, 0, 1.2, 0.04, 0.35);
  b(C.WOOD_D, 0, 0.04, 0, 1.2, 0.08, 0.35);
  b(C.WOOD, 0, 1.0, -0.165, 1.16, 2.0, 0.02);
  const levels = [0.08, 0.465, 0.845, 1.225, 1.605];
  for (let i = 1; i < levels.length; i++) b(C.WOOD_D, 0, levels[i] - 0.015, 0, 1.12, 0.03, 0.33);
  levels.forEach((base, li) => {
    let x = -0.54;
    while (x < 0.5) {
      const w = 0.03 + rng.next() * 0.045;
      if (x + w > 0.55) break;
      if (rng.chance(0.08)) { x += 0.08; continue; }
      const h = 0.2 + rng.next() * 0.12;
      const special = secret && li === 2 && x > 0.1 && x < 0.2;
      if (special) B.box('flat', C.JAM, x + 0.03, base + 0.165, 0.09, 0.055, 0.33, 0.22, M, false);
      else B.box('flat', rng.pick(BOOKS), x + w / 2, base + h / 2, 0.02 + rng.next() * 0.03, w - 0.005, h, 0.2, M, false);
      x += special ? 0.06 : w;
    }
  });
}

export function drawFurniture(B: Batch, f: Furn, rng: RNG) {
  const M = frameMatrix(f.x, f.z, (f.rot * Math.PI) / 2);
  const b = (mat: string, c: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ao = true, ry = 0) =>
    B.box(mat, c, x, y, z, sx, sy, sz, M, ao, ry);
  const v = f.variant;
  switch (f.type) {
    case 'bed': {
      // кровать на ножках с просветом снизу (y = 0..0.28), чтобы можно было залезть под неё
      for (const sx of [-0.95, 0.95]) for (const sz of [-0.43, 0.43]) b('wood', C.WOOD_D, sx, 0.14, sz, 0.07, 0.28, 0.07);
      b('wood', C.WOOD_D, 0, 0.33, 0, 2.0, 0.1, 0.95);
      b('flat', C.WHITE, 0, 0.45, 0, 1.92, 0.16, 0.9, false);
      b('quilt', 0xffffff, 0.3, 0.48, 0, 1.3, 0.18, 0.94, false);
      b('wood', C.WOOD_D, -0.98, 0.66, 0, 0.05, 0.72, 0.95);
      b('wood', C.WOOD_D, 0.98, 0.52, 0, 0.05, 0.44, 0.95);
      B.sph('flat', C.BRASS, -0.98, 1.05, 0.44, 0.04, M, 1, false);
      B.sph('flat', C.BRASS, -0.98, 1.05, -0.44, 0.04, M, 1, false);
      b('flat', 0xffffff, -0.66, 0.6, 0, 0.5, 0.14, 0.62, false);
      b('flat', 0xffe9ef, -0.66, 0.73, 0, 0.42, 0.13, 0.5, false);
      b('flat', 0xffffff, -0.66, 0.85, 0, 0.3, 0.12, 0.36, false, 0.4);
      break;
    }
    case 'nightstand': {
      // корпус с настоящей нишей под ящик; фасад ящика закрывает нишу целиком
      const D = f.d - 0.02, cz = -0.01;
      b('wood', C.WOOD, 0, 0.142, cz, 0.49, 0.284, D);
      for (const sx of [-1, 1]) b('wood', C.WOOD, sx * 0.26, 0.265, cz, 0.03, 0.53, D);
      b('wood', C.WOOD_D, 0, 0.265, -f.d / 2 + 0.015, 0.49, 0.53, 0.03);
      b('wood', C.WOOD_D, 0, 0.142, f.d / 2 - 0.008, 0.46, 0.25, 0.016, false);
      b('wood', C.WOOD, 0, 0.565, 0, 0.55, 0.07, f.d);
      B.cyl('flat', C.BRASS, -0.14, 0.68, -0.06, 0.02, 0.05, 0.16, M, 8, false);
      B.cyl('glow', 0xffe6b0, -0.14, 0.82, -0.06, 0.06, 0.11, 0.14, M, 12, false);
      break;
    }
    case 'wardrobe': {
      b('wood', C.WOOD_D, 0, 1.05, 0, 1.2, 2.1, 0.62);
      for (const s of [-1, 1]) {
        b('wood', C.WOOD, s * 0.295, 1.1, 0.315, 0.56, 1.85, 0.02);
        b('wood', C.WOOD_D, s * 0.295, 1.1, 0.327, 0.4, 1.5, 0.008);
        B.sph('flat', C.BRASS, s * 0.05, 1.1, 0.34, 0.025, M, 1, false);
      }
      b('wood', C.WOOD_D, 0, 2.12, 0.02, 1.28, 0.06, 0.7);
      if (v % 2) { b('flat', 0x9c6b4a, 0.15, 2.26, 0, 0.6, 0.2, 0.4, false); b('flat', C.BRASS, 0.15, 2.26, 0.205, 0.1, 0.04, 0.01, false); }
      break;
    }
    case 'dresser': {
      const D = f.d - 0.02, cz = -0.01;
      b('wood', C.WOOD, 0, 0.015, cz, 1.04, 0.03, D);
      for (const sx of [-1, 1]) b('wood', C.WOOD, sx * 0.535, 0.425, cz, 0.03, 0.85, D);
      b('wood', C.WOOD_D, 0, 0.425, -f.d / 2 + 0.015, 1.04, 0.85, 0.03);
      b('wood', C.WOOD_D, 0, 0.48, cz, 1.04, 0.024, D);
      b('wood', C.WOOD, 0, 0.25, cz - 0.02, 1.04, 0.44, D - 0.06);
      // два нижних ящика — неподвижные фасады
      for (const [y, h] of [[0.14, 0.21], [0.358, 0.207]] as [number, number][]) {
        b('wood', C.WOOD_L, 0, y, f.d / 2 + 0.012, 1.07, h, 0.024, false);
        for (const hx of [-0.3, 0.3]) B.sph('flat', C.BRASS, hx, y, f.d / 2 + 0.036, 0.02, M, 1, false);
      }
      b('wood', C.WOOD, 0, 0.875, 0, 1.1, 0.05, f.d);
      B.cyl('flat', 0xffffff, -0.25, 0.905, 0, 0.2, 0.2, 0.008, M, 16, false);
      B.cyl('flat', 0x7fb5d6, -0.25, 1.0, 0, 0.04, 0.06, 0.2, M, 10, false);
      B.sph('flat', [0xe8537a, 0xf5c84c, 0xffffff][v % 3], -0.25, 1.16, 0, 0.075, M, 1, false);
      B.sph('flat', C.LEAF, -0.21, 1.11, 0.03, 0.05, M, 1, false);
      break;
    }
    case 'table': {
      b('wood', C.WOOD, 0, 0.73, 0, 1.3, 0.05, 0.85);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b('wood', C.WOOD_D, sx * 0.58, 0.36, sz * 0.36, 0.06, 0.72, 0.06);
      b('gingham', 0xffffff, 0, 0.762, 0, 1.36, 0.012, 0.9, false);
      B.cyl('flat', 0xffffff, -0.3, 0.775, 0.12, 0.17, 0.12, 0.02, M, 16, false);
      for (const [px, pz] of [[-0.36, 0.1], [-0.24, 0.16], [-0.3, 0.05], [-0.3, 0.12]]) B.sph('flat', 0xd99a3d, px, 0.81 + (pz === 0.12 ? 0.04 : 0), pz, 0.06, M, 0.5, false, 1.3);
      B.cyl('flat', C.BRASS, 0.05, 0.89, -0.2, 0.08, 0.1, 0.22, M, 12, false);
      B.cyl('flat', C.BRASS, 0.05, 1.03, -0.2, 0.03, 0.06, 0.06, M, 10, false);
      B.sph('flat', 0xffffff, 0.05, 1.1, -0.2, 0.05, M, 1, false);
      break;
    }
    case 'sofa': case 'armchair': {
      const col = SOFA[v % SOFA.length];
      const w = f.type === 'sofa' ? 1.9 : 0.85;
      b('fabric', col, 0, 0.22, 0.02, w, 0.44, 0.76);
      b('fabric', col, 0, 0.62, -0.3, w, 0.56, 0.2);
      for (const s of [-1, 1]) b('fabric', col, s * (w / 2 - 0.08), 0.42, 0.02, 0.16, 0.64, 0.76);
      if (f.type === 'sofa') {
        b('fabric', 0xf4ead8, -0.39, 0.48, 0.06, 0.74, 0.09, 0.6, false);
        b('fabric', 0xf4ead8, 0.39, 0.48, 0.06, 0.74, 0.09, 0.6, false);
        b('quilt', 0xffffff, 0.5, 0.7, -0.26, 0.6, 0.42, 0.3, false);
      } else {
        b('fabric', 0xf4ead8, 0, 0.48, 0.06, 0.5, 0.09, 0.6, false);
        b('flat', 0xffffff, 0, 0.86, -0.2, 0.4, 0.1, 0.02, false);
      }
      break;
    }
    case 'tv': {
      b('wood', C.WOOD_D, 0, 0.27, 0, 1.1, 0.54, 0.48);
      b('wood', C.WOOD, -0.27, 0.27, 0.243, 0.48, 0.42, 0.01);
      b('wood', C.WOOD, 0.27, 0.27, 0.243, 0.48, 0.42, 0.01);
      b('wood', 0x6b523f, 0, 0.8, 0, 0.72, 0.5, 0.42);
      B.quad('screen', 0xffffff, [-0.3, 0.61, 0.218, 0.16, 0.61, 0.218, 0.16, 0.99, 0.218, -0.3, 0.99, 0.218], [0, 0, 1, 0, 1, 1, 0, 1], M);
      B.cyl('flat', C.DARK, 0.26, 0.9, 0.215, 0.035, 0.035, 0.02, M, 10, false, Math.PI / 2);
      B.cyl('flat', C.DARK, 0.26, 0.76, 0.215, 0.035, 0.035, 0.02, M, 10, false, Math.PI / 2);
      b('flat', 0xffffff, 0, 1.056, 0.02, 0.5, 0.008, 0.34, false);
      B.sph('flat', 0xffffff, 0.14, 1.11, 0, 0.055, M, 1, false);
      B.sph('flat', 0xffffff, 0.14, 1.19, 0.01, 0.04, M, 1, false);
      B.cyl('flat', C.METAL, -0.2, 1.24, -0.05, 0.004, 0.004, 0.42, M, 5, false, 0, 0.5);
      B.cyl('flat', C.METAL, -0.02, 1.24, -0.05, 0.004, 0.004, 0.42, M, 5, false, 0, -0.5);
      break;
    }
    case 'bookshelf':
      drawBookshelf(B, M, rng, false);
      break;
    case 'counter': {
      const D = f.d - 0.02, cz = -0.01, K = 0xf5ead2, F = 0xf5e6bd;
      b('flat', 0xd8c9a6, 0, 0.04, cz - 0.03, 1.84, 0.08, D - 0.06);
      for (const sx of [-0.935, 0.935]) b('flat', K, sx, 0.43, cz, 0.03, 0.86, D);
      for (const sx of [-0.31, 0.31]) b('flat', K, sx, 0.47, cz, 0.03, 0.78, D);
      b('flat', K, 0, 0.47, -f.d / 2 + 0.015, 1.84, 0.78, 0.03);
      b('flat', K, -0.62, 0.62, cz, 0.59, 0.024, D);
      b('flat', K, -0.62, 0.34, cz - 0.02, 0.59, 0.52, D - 0.06);
      b('flat', K, 0.31, 0.47, cz - 0.02, 1.2, 0.78, D - 0.06);
      // неподвижные дверцы шкафчиков
      b('flat', F, -0.62, 0.344, f.d / 2 + 0.012, 0.6, 0.52, 0.024, false);
      b('flat', F, 0, 0.47, f.d / 2 + 0.012, 0.6, 0.77, 0.024, false);
      b('flat', F, 0.62, 0.47, f.d / 2 + 0.012, 0.6, 0.77, 0.024, false);
      B.sph('flat', C.JAM, -0.42, 0.52, f.d / 2 + 0.036, 0.02, M, 1, false);
      B.sph('flat', C.JAM, 0.22, 0.62, f.d / 2 + 0.036, 0.02, M, 1, false);
      B.sph('flat', C.JAM, 0.42, 0.62, f.d / 2 + 0.036, 0.02, M, 1, false);
      b('wood', C.WOOD_L, 0, 0.88, 0, 1.94, 0.04, 0.64);
      B.cyl('flat', 0x9bbf6a, -0.78, 1.02, -0.12, 0.08, 0.08, 0.24, M, 12, false);
      B.cyl('flat', C.BRASS, -0.78, 1.15, -0.12, 0.06, 0.06, 0.02, M, 12, false);
      b('wood', C.WOOD, 0.62, 0.98, -0.12, 0.4, 0.16, 0.26, false);
      B.sph('flat', 0xd6334c, 0.1, 0.98, -0.1, 0.09, M, 0.9, false);
      B.cyl('flat', 0xd6334c, 0.2, 1.0, -0.1, 0.012, 0.02, 0.1, M, 6, false, 0, -0.9);
      break;
    }
    case 'fridge': {
      const FR = 0xf7f3e8;
      b('flat', FR, 0, 0.875, -0.31, 0.72, 1.75, 0.04);
      b('flat', FR, -0.34, 0.875, -0.02, 0.04, 1.75, 0.62);
      b('flat', FR, 0.34, 0.875, -0.02, 0.04, 1.75, 0.62);
      b('flat', FR, 0, 1.73, -0.02, 0.72, 0.04, 0.62);
      b('flat', FR, 0, 0.06, -0.02, 0.72, 0.12, 0.62);
      for (const y of [0.6, 0.96, 1.3]) b('flat', 0xdcebf2, 0, y, -0.03, 0.64, 0.02, 0.52, false);
      B.cyl('flat', 0x9bbf6a, -0.18, 0.72, -0.1, 0.07, 0.07, 0.22, M, 10, false);
      B.cyl('flat', 0xf2c744, 0.12, 1.39, -0.1, 0.11, 0.11, 0.15, M, 12, false);
      b('flat', 0xd98a8a, 0.15, 0.64, -0.05, 0.22, 0.05, 0.08, false);
      break;
    }
    case 'stove': {
      b('flat', 0xfbf7ee, 0, 0.44, 0, 0.62, 0.88, 0.6);
      b('flat', 0x2e2a2c, 0, 0.89, 0, 0.62, 0.03, 0.6, false);
      b('flat', 0x3a3336, 0, 0.4, 0.308, 0.42, 0.3, 0.008, false);
      b('flat', C.METAL, 0, 0.6, 0.325, 0.44, 0.02, 0.02, false);
      for (const x of [-0.2, -0.07, 0.07, 0.2]) B.cyl('flat', C.DARK, x, 0.78, 0.318, 0.02, 0.02, 0.02, M, 8, false, Math.PI / 2);
      for (const [x, z] of [[-0.15, -0.14], [0.15, -0.14], [-0.15, 0.14], [0.15, 0.14]]) B.cyl('flat', 0x555056, x, 0.91, z, 0.09, 0.09, 0.012, M, 12, false);
      B.cyl('flat', 0xf2c744, -0.15, 1.0, -0.14, 0.12, 0.12, 0.17, M, 14, false);
      B.cyl('flat', 0xb0203a, -0.15, 1.088, -0.14, 0.108, 0.108, 0.004, M, 14, false);
      b('flat', 0xf2c744, -0.15, 1.05, -0.14, 0.32, 0.02, 0.04, false);
      break;
    }
    case 'bathtub': {
      const W = 0xfdfdfb;
      b('flat', W, 0, 0.14, 0, 1.7, 0.1, 0.75);
      b('flat', W, 0, 0.36, 0.345, 1.7, 0.44, 0.06);
      b('flat', W, 0, 0.36, -0.345, 1.7, 0.44, 0.06);
      b('flat', W, 0.82, 0.36, 0, 0.06, 0.44, 0.75);
      b('flat', W, -0.82, 0.36, 0, 0.06, 0.44, 0.75);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b('flat', C.BRASS, sx * 0.72, 0.045, sz * 0.28, 0.08, 0.09, 0.08, false);
      B.cyl('flat', C.METAL, -0.76, 0.7, 0, 0.02, 0.02, 0.26, M, 8, false);
      B.cyl('flat', C.METAL, -0.68, 0.82, 0, 0.018, 0.018, 0.18, M, 8, false, 0, Math.PI / 2);
      B.sph('flat', 0xffd23f, -0.3, 0.25, 0.08, 0.065, M, 0.85, false);
      B.sph('flat', 0xffd23f, -0.26, 0.32, 0.08, 0.04, M, 1, false);
      b('flat', 0xf08a2e, -0.21, 0.315, 0.08, 0.04, 0.012, 0.03, false);
      break;
    }
    case 'sink': {
      const W = 0xfdfdfb;
      b('flat', W, 0, 0.36, -0.05, 0.18, 0.72, 0.18);
      b('flat', W, 0, 0.78, 0, 0.6, 0.14, 0.45);
      b('flat', 0xd7e6ee, 0, 0.853, 0.02, 0.44, 0.006, 0.3, false);
      B.cyl('flat', C.METAL, 0, 0.93, -0.16, 0.015, 0.015, 0.16, M, 8, false);
      B.cyl('flat', C.METAL, 0, 1.0, -0.1, 0.013, 0.013, 0.13, M, 8, false, Math.PI / 2);
      b('wood', C.WOOD_L, 0, 1.55, -0.235, 0.56, 0.7, 0.02, false);
      b('flat', 0xd9f0fa, 0, 1.55, -0.222, 0.48, 0.62, 0.008, false);
      b('flat', W, 0, 1.15, -0.2, 0.5, 0.02, 0.1, false);
      B.cyl('flat', 0x7fd0a0, 0.15, 1.22, -0.2, 0.025, 0.025, 0.12, M, 8, false);
      break;
    }
    case 'toilet': {
      const W = 0xfdfdfb;
      b('flat', W, 0, 0.2, 0.05, 0.36, 0.4, 0.5);
      b('flat', 0xf1eadb, 0, 0.42, 0.06, 0.4, 0.04, 0.52, false);
      b('flat', W, 0, 0.62, -0.23, 0.42, 0.42, 0.18);
      B.cyl('flat', C.METAL, 0, 0.84, -0.23, 0.025, 0.025, 0.02, M, 8, false);
      break;
    }
    case 'jars': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b('wood', C.WOOD_L, sx * 0.77, 0.95, sz * 0.17, 0.05, 1.9, 0.05);
      [0.3, 0.76, 1.22, 1.68].forEach((y, si) => {
        b('wood', C.WOOD_L, 0, y, 0, 1.6, 0.03, 0.4);
        for (let x = -0.62; x < 0.7; x += 0.21) {
          if (si === 1 && x > 0.3 && x < 0.65) continue;
          if (rng.chance(0.12)) continue;
          const big = rng.chance(0.25);
          const r = big ? 0.085 : 0.062, h = big ? 0.26 : 0.16;
          const z = (rng.next() - 0.5) * 0.12;
          if (si === 3 && h > 0.2) continue;
          B.cyl('flat', rng.pick(JARS), x, y + 0.015 + h / 2, z, r, r, h, M, 10, false);
          B.cyl('flat', big ? C.BRASS : 0xfff4e0, x, y + 0.02 + h + 0.008, z, r * 0.92, r * 1.05, 0.025, M, 10, false);
        }
      });
      break;
    }
    case 'chest': {
      b('wood', C.WOOD_D, 0, 0.05, 0, 1.0, 0.1, 0.55);
      b('wood', C.WOOD_D, 0, 0.25, 0.26, 1.0, 0.3, 0.03);
      b('wood', C.WOOD_D, 0, 0.25, -0.26, 1.0, 0.3, 0.03);
      b('wood', C.WOOD_D, 0.485, 0.25, 0, 0.03, 0.3, 0.55);
      b('wood', C.WOOD_D, -0.485, 0.25, 0, 0.03, 0.3, 0.55);
      for (const s of [-1, 1]) b('flat', 0x6b6f76, s * 0.3, 0.2, 0.277, 0.06, 0.4, 0.01);
      break;
    }
    case 'coatrack': {
      b('wood', C.WOOD, 0, 1.7, -0.11, 1.0, 0.14, 0.03, false);
      for (const x of [-0.35, -0.1, 0.15, 0.4]) B.cyl('flat', C.BRASS, x, 1.7, -0.06, 0.012, 0.012, 0.08, M, 6, false, Math.PI / 2);
      b('fabric', 0x7a5a3a, -0.3, 1.2, -0.01, 0.38, 0.95, 0.2);
      b('fabric', [0xd77a9a, 0x7aa6d7, 0xe0b24a][v % 3], 0.1, 1.25, -0.03, 0.3, 0.82, 0.14);
      b('wood', C.WOOD, 0, 0.14, 0, 1.0, 0.04, 0.28);
      b('wood', C.WOOD, -0.47, 0.07, 0, 0.04, 0.14, 0.26);
      b('wood', C.WOOD, 0.47, 0.07, 0, 0.04, 0.14, 0.26);
      b('fabric', 0x8d8d88, 0.22, 0.31, 0, 0.11, 0.3, 0.15, false);
      b('fabric', 0x8d8d88, 0.37, 0.31, 0, 0.11, 0.3, 0.15, false);
      b('flat', 0x2e2a2c, -0.2, 0.19, 0.01, 0.1, 0.07, 0.22, false);
      b('flat', 0x2e2a2c, -0.33, 0.19, 0.01, 0.1, 0.07, 0.22, false);
      break;
    }
    case 'sewing': {
      b('wood', C.WOOD, 0, 0.74, 0, 1.0, 0.04, 0.5);
      b('flat', C.DARK, -0.42, 0.36, 0, 0.04, 0.72, 0.42);
      b('flat', C.DARK, 0.42, 0.36, 0, 0.04, 0.72, 0.42);
      b('flat', C.DARK, 0, 0.08, 0, 0.4, 0.03, 0.3);
      const K = 0x2a2628;
      b('flat', K, -0.15, 0.79, -0.05, 0.45, 0.06, 0.2, false);
      b('flat', K, 0.03, 0.9, -0.05, 0.08, 0.2, 0.12, false);
      b('flat', K, -0.15, 1.0, -0.05, 0.44, 0.08, 0.12, false);
      b('flat', K, -0.34, 0.93, -0.05, 0.07, 0.16, 0.1, false);
      b('flat', C.BRASS, -0.15, 1.0, 0.012, 0.3, 0.03, 0.005, false);
      B.cyl('flat', C.BRASS, 0.09, 0.96, -0.05, 0.07, 0.07, 0.02, M, 12, false, 0, Math.PI / 2);
      b('flat', 0xf2a7b5, -0.22, 0.765, 0.14, 0.4, 0.01, 0.2, false);
      B.sph('flat', C.JAM, 0.42, 0.81, -0.16, 0.05, M, 1, false);
      B.sph('flat', 0x4f8fd9, 0.33, 0.8, -0.18, 0.04, M, 1, false);
      break;
    }
    case 'plant': {
      // горшок до y=0.34, земля строго выше (y=0.352..0.376), ободок-тор вокруг — без совпадения граней
      B.cyl('flat', C.POT, 0, 0.17, 0, 0.195, 0.145, 0.34, M, 14);
      B.cyl('flat', 0x523928, 0, 0.364, 0, 0.172, 0.172, 0.024, M, 14, false);
      B.torus('flat', 0xb86532, 0, 0.365, 0, 0.196, 0.022, M, Math.PI / 2);
      B.cyl('flat', 0x7a5a3a, 0, 0.64, 0, 0.022, 0.03, 0.54, M, 6, false);
      B.sph('flat', C.LEAF, 0, 1.0, 0, 0.27, M, 1.1, false);
      B.sph('flat', 0x5fae52, 0.16, 0.84, 0.1, 0.17, M, 1, false);
      B.sph('flat', 0x438a3a, -0.14, 1.16, -0.05, 0.19, M, 1, false);
      for (const [fx, fy, fz, c] of [[0.05, 1.3, 0.04, 0xe8334f], [-0.15, 1.34, -0.03, 0xff7ea8], [0.12, 1.18, 0.14, 0xffd23f]] as [number, number, number, number][]) {
        B.sph('flat', c, fx, fy, fz, 0.055, M, 1, false);
      }
      break;
    }
    case 'desk': {
      b('wood', C.WOOD_D, 0, 0.74, 0, 1.3, 0.04, f.d);
      const D = f.d - 0.02, cz = -0.01;
      for (const lx of [-0.625, -0.215]) b('wood', C.WOOD_D, lx, 0.36, cz, 0.03, 0.72, D);
      b('wood', C.WOOD_D, -0.42, 0.06, cz, 0.38, 0.12, D);
      b('wood', C.WOOD_D, -0.42, 0.45, cz, 0.38, 0.02, D);
      b('wood', C.WOOD_D, -0.42, 0.36, -f.d / 2 + 0.015, 0.38, 0.72, 0.03);
      b('wood', C.WOOD, -0.42, 0.28, f.d / 2 + 0.012, 0.41, 0.312, 0.024, false);
      B.sph('flat', C.BRASS, -0.42, 0.28, f.d / 2 + 0.036, 0.018, M, 1, false);
      b('wood', C.WOOD_D, 0.6, 0.36, cz, 0.05, 0.72, D);
      b('wood', C.WOOD_D, 0.19, 0.06, cz, 0.78, 0.04, D, false);
      B.cyl('flat', C.BRASS, 0.08, 0.78, -0.18, 0.07, 0.08, 0.03, M, 10, false);
      B.cyl('flat', C.BRASS, 0.08, 0.9, -0.18, 0.012, 0.012, 0.24, M, 6, false);
      b('flat', 0x2f7d4f, 0.08, 1.03, -0.14, 0.26, 0.07, 0.13, false);
      b('glow', 0xfff3c4, 0.08, 0.992, -0.14, 0.22, 0.008, 0.1, false);
      b('flat', 0xffffff, 0.32, 0.765, 0.08, 0.22, 0.006, 0.3, false, 0.2);
      b('wood', C.WOOD_L, -0.42, 0.86, -0.14, 0.3, 0.2, 0.16, false);
      b('flat', 0xd9c9a0, -0.46, 0.87, -0.055, 0.16, 0.12, 0.004, false);
      break;
    }
    case 'clock': {
      b('wood', 0x6b4426, 0, 1.0, 0, 0.5, 2.0, 0.3);
      b('wood', 0x5a3a22, 0, 2.04, 0.02, 0.6, 0.08, 0.36, false);
      b('wood', 0x5a3a22, 0, 0.06, 0.03, 0.58, 0.12, 0.38, false);
      // циферблат с римскими цифрами
      B.quad('clockface', 0xffffff, [-0.21, 1.46, 0.158, 0.21, 1.46, 0.158, 0.21, 1.88, 0.158, -0.21, 1.88, 0.158], [0, 0, 1, 0, 1, 1, 0, 1], M);
      b('flat', 0x241913, 0, 0.85, 0.156, 0.28, 0.9, 0.012, false);
      b('flat', C.BRASS, 0, 0.96, 0.168, 0.014, 0.55, 0.006, false);
      B.cyl('flat', C.BRASS, 0, 0.68, 0.17, 0.065, 0.065, 0.014, M, 14, false, Math.PI / 2);
      break;
    }
    case 'boxes': {
      b('flat', 0xc9a877, -0.2, 0.2, 0, 0.45, 0.4, 0.5, true, 0.08);
      b('flat', 0xd4b483, -0.2, 0.58, 0, 0.36, 0.36, 0.36, false, 0.3);
      b('flat', 0xbf9a66, 0.24, 0.16, 0.03, 0.36, 0.32, 0.42, true, -0.1);
      b('flat', 0xe8d8b5, -0.2, 0.402, 0, 0.08, 0.004, 0.5, false, 0.08);
      break;
    }
    case 'workbench': {
      b('wood', C.WOOD_D, 0, 0.83, 0, 1.5, 0.06, f.d);
      const D = f.d - 0.02, cz = -0.01;
      for (const lx of [-0.71, -0.19]) b('wood', C.WOOD, lx, 0.4, cz, 0.03, 0.8, D);
      b('wood', C.WOOD, -0.45, 0.08, cz, 0.49, 0.16, D);
      b('wood', C.WOOD, -0.45, 0.52, cz, 0.49, 0.022, D);
      b('wood', C.WOOD_D, -0.45, 0.4, -f.d / 2 + 0.015, 0.49, 0.8, 0.03);
      b('wood', C.WOOD_L, -0.45, 0.3345, f.d / 2 + 0.012, 0.52, 0.341, 0.024, false);
      B.sph('flat', C.BRASS, -0.45, 0.3345, f.d / 2 + 0.036, 0.018, M, 1, false);
      b('wood', C.WOOD_D, 0.68, 0.4, cz, 0.07, 0.8, D);
      b('wood', C.WOOD_D, 0.26, 0.2, cz, 0.82, 0.04, 0.48, false);
      b('flat', 0x4a5560, 0.45, 0.93, -0.12, 0.2, 0.14, 0.16, false);
      b('flat', 0x8a949c, 0.45, 1.02, -0.12, 0.26, 0.04, 0.06, false);
      b('flat', 0xc23b3b, 0.05, 0.93, -0.12, 0.3, 0.14, 0.2, false);
      b('wood', C.WOOD_L, 0, 1.55, -f.d / 2 - 0.02, 1.4, 0.7, 0.02, false);
      b('flat', 0x8a949c, -0.4, 1.6, -f.d / 2 - 0.006, 0.05, 0.4, 0.012, false);
      b('flat', 0x8a6a45, -0.4, 1.38, -f.d / 2 - 0.004, 0.07, 0.14, 0.03, false);
      b('flat', 0x8a949c, 0.1, 1.62, -f.d / 2 - 0.006, 0.34, 0.05, 0.012, false);
      B.torus('flat', 0x4a5560, 0.45, 1.55, -f.d / 2 - 0.002, 0.1, 0.015, M);
      break;
    }
    case 'barrel': {
      B.cyl('wood', C.WOOD, 0, 0.475, 0, 0.3, 0.3, 0.95, M, 14);
      B.cyl('wood', C.WOOD_D, 0, 0.475, 0, 0.345, 0.345, 0.5, M, 14);
      for (const y of [0.14, 0.8]) B.cyl('flat', 0x5a6068, 0, y, 0, 0.325, 0.325, 0.05, M, 14, false);
      B.cyl('wood', C.WOOD_D, 0, 0.955, 0, 0.27, 0.27, 0.012, M, 14, false);
      break;
    }
    case 'boiler': {
      B.cyl('flat', 0xc65a3a, 0, 0.95, 0, 0.42, 0.42, 1.6, M, 16);
      B.sph('flat', 0xc65a3a, 0, 1.75, 0, 0.42, M, 0.4, false);
      B.cyl('flat', 0x4a5560, 0, 0.08, 0, 0.3, 0.36, 0.16, M, 12);
      B.cyl('flat', 0x8a949c, 0.28, 2.3, -0.2, 0.05, 0.05, 1.2, M, 8, false);
      B.cyl('flat', 0x8a949c, -0.3, 1.45, -0.34, 0.04, 0.04, 2.9, M, 8, false);
      B.cyl('flat', 0xfff6e0, 0, 1.25, 0.425, 0.09, 0.09, 0.02, M, 14, false, Math.PI / 2);
      b('flat', 0xc2183f, 0.01, 1.27, 0.44, 0.012, 0.07, 0.004, false);
      b('flat', 0x2e2a2c, 0, 0.6, 0.41, 0.26, 0.2, 0.03, false);
      b('beam', 0xff8a2a, 0, 0.6, 0.428, 0.18, 0.1, 0.004, false);
      break;
    }
    case 'stairs': {
      const n = 9, sw = 1.7 / n;
      for (let i = 0; i < n; i++) {
        const hh = (i + 1) * (WH / n);
        b('wood', i % 2 ? C.WOOD : C.WOOD_L, -0.85 + (i + 0.5) * sw, hh / 2, 0, sw, hh, 0.7);
        b('wood', C.WOOD_D, -0.85 + (i + 0.5) * sw, hh - 0.02, 0.36, sw + 0.01, 0.04, 0.03, false);
      }
      B.quad('hole', 0xffffff, [-0.5, WH - 0.045, -0.36, 0.86, WH - 0.045, -0.36, 0.86, WH - 0.045, 0.4, -0.5, WH - 0.045, 0.4], [0, 0, 1, 0, 1, 1, 0, 1], M);
      break;
    }
    case 'stairwell': {
      B.quad('hole', 0xffffff, [-0.8, 0.012, 0.3, 0.8, 0.012, 0.3, 0.8, 0.012, -0.33, -0.8, 0.012, -0.33], [0, 0, 1, 0, 1, 1, 0, 1], M);
      for (let i = 0; i < 4; i++) b('wood', [0xb98a5a, 0x8f6a44, 0x664a30, 0x40301f][i], -0.62 + i * 0.3, 0.016, 0, 0.28, 0.006, 0.6, false);
      for (const x of [-0.82, 0, 0.82]) b('wood', C.WOOD_D, x, 0.45, -0.3, 0.06, 0.9, 0.06);
      b('wood', C.WOOD_D, 0, 0.9, -0.3, 1.7, 0.06, 0.08, false);
      b('wood', C.WOOD_D, 0.82, 0.45, 0.3, 0.06, 0.9, 0.06);
      b('wood', C.WOOD_D, 0.82, 0.9, 0, 0.08, 0.06, 0.66, false);
      break;
    }
    case 'hatch': {
      B.quad('hole', 0xffffff, [-0.4, 0.01, 0.4, 0.4, 0.01, 0.4, 0.4, 0.01, -0.4, -0.4, 0.01, -0.4], [0, 0, 1, 0, 1, 1, 0, 1], M);
      b('wood', C.WOOD_D, 0, 0.012, 0.43, 0.92, 0.024, 0.06, false);
      b('wood', C.WOOD_D, 0, 0.012, -0.43, 0.92, 0.024, 0.06, false);
      b('wood', C.WOOD_D, 0.43, 0.012, 0, 0.06, 0.024, 0.8, false);
      b('wood', C.WOOD_D, -0.43, 0.012, 0, 0.06, 0.024, 0.8, false);
      break;
    }
    case 'ladder': {
      for (const x of [-0.24, 0.24]) b('wood', C.WOOD, x, WH / 2, 0, 0.05, WH, 0.06);
      for (let y = 0.3; y < WH - 0.1; y += 0.3) b('wood', C.WOOD_L, 0, y, 0, 0.5, 0.04, 0.04, false);
      B.quad('hole', 0xffffff, [-0.42, WH - 0.045, -0.12, 0.42, WH - 0.045, -0.12, 0.42, WH - 0.045, 0.7, -0.42, WH - 0.045, 0.7], [0, 0, 1, 0, 1, 1, 0, 1], M);
      b('wood', C.WOOD_D, 0, WH - 0.02, 0.72, 0.9, 0.04, 0.05, false);
      b('wood', C.WOOD_D, 0.44, WH - 0.02, 0.29, 0.05, 0.04, 0.86, false);
      b('wood', C.WOOD_D, -0.44, WH - 0.02, 0.29, 0.05, 0.04, 0.86, false);
      break;
    }
    case 'mannequin': {
      B.cyl('wood', C.WOOD_D, 0, 0.04, 0, 0.22, 0.25, 0.08, M, 12);
      B.cyl('wood', C.WOOD_D, 0, 0.52, 0, 0.035, 0.035, 0.9, M, 8);
      B.cyl('fabric', [0x8e5bd0, 0xd85a7a, 0x5d9a8c][v % 3], 0, 1.15, 0, 0.19, 0.26, 0.65, M, 12);
      B.sph('fabric', [0x8e5bd0, 0xd85a7a, 0x5d9a8c][v % 3], 0, 1.44, 0, 0.2, M, 0.75, false);
      B.cyl('flat', 0xf3e4d0, 0, 1.58, 0, 0.045, 0.05, 0.1, M, 8, false);
      B.sph('flat', 0xf3e4d0, 0, 1.71, 0, 0.115, M, 1.1, false);
      for (const s of [-1, 1]) B.sph('flat', 0x221a1f, s * 0.042, 1.72, 0.105, 0.018, M, 1, false);
      break;
    }
    case 'pillory': {
      // деревянные колодки темницы
      for (const x of [-0.72, 0.72]) b('wood', 0x5c3e26, x, 0.55, 0, 0.14, 1.1, 0.44);
      b('wood', 0x735032, 0, 1.0, 0, 1.66, 0.1, 0.34, false);
      b('wood', 0x855e3c, 0, 1.11, 0, 1.66, 0.08, 0.34, false);
      for (const [cx, r] of [[0, 0.11], [-0.42, 0.065], [0.42, 0.065]] as [number, number][]) {
        B.cyl('flat', 0x241a14, cx, 1.055, 0, r, r, 0.35, M, 10, false, Math.PI / 2);
      }
      b('flat', 0x454a52, -0.78, 1.06, 0, 0.06, 0.14, 0.38, false);
      b('flat', 0x454a52, 0.78, 1.06, 0, 0.06, 0.14, 0.38, false);
      b('wood', 0x5c3e26, 0, 0.05, 0, 1.6, 0.1, 0.52);
      break;
    }
    case 'stonebunk': {
      // каменная лежанка в темнице с рваным одеялом
      for (const x of [-0.76, 0.76]) b('flat', 0x4e5258, x, 0.22, 0, 0.24, 0.44, 0.78);
      b('flat', 0x62666d, 0, 0.48, 0, 1.9, 0.1, 0.85);
      b('fabric', 0x5a574f, 0.15, 0.55, 0.02, 1.35, 0.05, 0.78, false);
      b('fabric', 0x777064, -0.68, 0.58, 0, 0.38, 0.1, 0.55, false);
      break;
    }
    case 'bones': {
      for (let i = 0; i < 4; i++) {
        const a = i * 1.6 + 0.3;
        B.cyl('flat', 0xe8e0d0, Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.16, 0.024, 0.024, 0.42, M, 6, false, Math.PI / 2, a);
      }
      B.sph('flat', 0xefe7d6, 0.06, 0.11, 0.02, 0.11, M, 0.95, false);
      B.sph('flat', 0xefe7d6, 0.06, 0.08, 0.11, 0.065, M, 0.75, false);
      b('flat', 0x241d18, 0.02, 0.12, 0.12, 0.03, 0.028, 0.02, false);
      b('flat', 0x241d18, 0.1, 0.12, 0.12, 0.03, 0.028, 0.02, false);
      break;
    }
    case 'dollhouse': {
      // резной кукольный домик на столике
      b('wood', 0xf2d9c2, 0, 0.34, 0, 0.88, 0.04, 0.5);
      for (const sx of [-0.38, 0.38]) for (const sz of [-0.2, 0.2]) b('wood', 0xd6b08c, sx, 0.17, sz, 0.05, 0.34, 0.05);
      b('flat', 0xffeef5, 0, 0.64, 0, 0.76, 0.56, 0.38, false);
      b('flat', 0xd65a8a, 0, 0.98, 0, 0.86, 0.14, 0.46, false);
      b('flat', 0xb83c6b, 0, 1.09, 0, 0.6, 0.12, 0.32, false);
      b('flat', 0x9fd0e6, -0.22, 0.74, 0.194, 0.14, 0.16, 0.008, false);
      b('flat', 0x9fd0e6, 0.22, 0.74, 0.194, 0.14, 0.16, 0.008, false);
      b('flat', 0xc23b68, 0, 0.48, 0.194, 0.15, 0.22, 0.008, false);
      b('flat', 0x9a483a, 0.24, 1.16, -0.06, 0.1, 0.18, 0.1, false);
      break;
    }
    case 'dollshelf': {
      // витрина с фарфоровыми куклами, смотрящими вперёд
      for (const s of [-0.65, 0.65]) b('wood', 0xf3d6e2, s, 0.97, 0, 0.05, 1.94, 0.36);
      b('wood', 0xf3d6e2, 0, 1.94, 0, 1.35, 0.05, 0.36, false);
      b('wood', 0xffeef5, 0, 0.97, -0.17, 1.3, 1.92, 0.02, false);
      const dressCols = [0xe8537a, 0x7ab2e6, 0xf2c94c, 0xb49be8, 0x7fd0a0, 0xf08aa8];
      [0.14, 0.62, 1.1, 1.54].forEach((y, li) => {
        b('wood', 0xf3d6e2, 0, y, 0, 1.28, 0.035, 0.34, false);
        for (let i = 0; i < 3; i++) {
          const dx = -0.4 + i * 0.4;
          const dc = dressCols[(li * 3 + i + v) % dressCols.length];
          B.cyl('fabric', dc, dx, y + 0.13, 0.02, 0.04, 0.11, 0.22, M, 10, false);
          B.sph('flat', 0xfff0e6, dx, y + 0.29, 0.02, 0.062, M, 1, false);
          B.sph('flat', [0xf2c94c, 0x6b4426, 0x221a1f][(li + i) % 3], dx, y + 0.31, -0.01, 0.065, M, 0.9, false);
          for (const es of [-1, 1]) B.sph('flat', 0x161216, dx + es * 0.022, y + 0.295, 0.078, 0.011, M, 1, false);
        }
      });
      break;
    }
    case 'rockinghorse': {
      // старая деревянная лошадка-качалка
      for (const s of [-0.14, 0.14]) {
        b('wood', 0x8f5d38, 0, 0.06, s, 0.94, 0.04, 0.05, false);
        for (const lx of [-0.24, 0.24]) b('wood', 0xc99d6e, lx, 0.24, s, 0.05, 0.36, 0.05, false);
      }
      b('wood', 0xf2e3cc, 0, 0.46, 0, 0.62, 0.2, 0.24, false);
      b('flat', 0xc23b4a, 0, 0.56, 0, 0.26, 0.04, 0.26, false);
      b('wood', 0xf2e3cc, 0.28, 0.64, 0, 0.14, 0.28, 0.16, false, -0.35);
      b('wood', 0xf2e3cc, 0.37, 0.74, 0, 0.24, 0.14, 0.14, false, -0.2);
      for (const s of [-1, 1]) B.sph('flat', 0x1a1418, 0.42, 0.76, s * 0.072, 0.016, M, 1, false);
      b('flat', 0x5c3e26, -0.36, 0.44, 0, 0.14, 0.24, 0.08, false, 0.4);
      break;
    }
    case 'dolltea': {
      // чаепитие двух фарфоровых кукол в центре кукольной комнаты
      B.cyl('wood', 0xffeef5, 0, 0.7, 0, 0.46, 0.46, 0.04, M, 18, false);
      B.cyl('wood', 0xd6b08c, 0, 0.35, 0, 0.06, 0.14, 0.7, M, 10);
      B.sph('flat', 0xffb3c6, -0.05, 0.79, -0.04, 0.085, M, 0.9, false);
      for (const s of [-1, 1]) {
        B.cyl('flat', 0xffffff, s * 0.24, 0.75, 0, 0.04, 0.03, 0.05, M, 10, false);
        // стульчик и сидящая кукла
        b('wood', 0xf3d6e2, s * 0.62, 0.22, 0, 0.34, 0.44, 0.34, false);
        b('wood', 0xf3d6e2, s * 0.77, 0.56, 0, 0.05, 0.5, 0.34, false);
        B.cyl('fabric', s > 0 ? 0xe8537a : 0x7ab2e6, s * 0.58, 0.56, 0, 0.08, 0.15, 0.28, M, 10, false);
        B.sph('flat', 0xfff0e6, s * 0.58, 0.77, 0, 0.085, M, 1, false);
        B.sph('flat', s > 0 ? 0xf2c94c : 0x3a2418, s * 0.58, 0.8, 0, 0.09, M, 0.85, false);
        for (const es of [-1, 1]) B.sph('flat', 0x161216, s * 0.58 - s * 0.075, 0.78, es * 0.03, 0.014, M, 1, false);
      }
      break;
    }
    case 'gbed': {
      b('wood', 0x9a6b3f, 0, 0.12, 0, 1.9, 0.24, 0.9);
      b('flat', 0x5a3d25, 0, 0.252, 0, 1.78, 0.012, 0.78, false);
      break;
    }
    case 'scarecrow': {
      B.cyl('wood', C.WOOD_D, 0, 0.9, 0, 0.035, 0.04, 1.8, M, 8);
      B.cyl('wood', C.WOOD_D, 0, 1.35, 0, 0.03, 0.03, 1.2, M, 8, false, 0, Math.PI / 2);
      b('fabric', 0xc23b3b, 0, 1.15, 0, 0.5, 0.55, 0.22);
      b('fabric', 0x3f6fae, 0, 0.85, 0, 0.42, 0.22, 0.2, false);
      B.sph('flat', 0xe8a13a, 0, 1.62, 0, 0.17, M, 0.95, false);
      B.cyl('flat', 0x8a6a45, 0, 1.8, 0, 0.12, 0.26, 0.08, M, 12, false);
      B.cyl('flat', 0x8a6a45, 0, 1.88, 0, 0.1, 0.12, 0.14, M, 12, false);
      for (const s of [-1, 1]) {
        B.sph('flat', 0x2a2226, s * 0.06, 1.66, 0.15, 0.025, M, 1, false);
        b('fabric', 0xe8d27a, s * 0.62, 1.35, 0, 0.12, 0.1, 0.1, false);
      }
      b('flat', 0x2a2226, 0, 1.56, 0.155, 0.12, 0.02, 0.01, false);
      break;
    }
    case 'doghouse': {
      // полая собачья будка: можно заглянуть внутрь и увидеть предмет на полу
      b('wood', 0xa87644, 0, 0.03, 0, 0.94, 0.06, 1.04); // пол
      b('wood', 0xc9884e, 0, 0.38, -0.49, 0.94, 0.66, 0.06); // задняя стенка
      for (const s of [-0.44, 0.44]) b('wood', 0xc9884e, s, 0.38, 0, 0.06, 0.66, 1.04); // бока
      for (const s of [-0.33, 0.33]) b('wood', 0xc9884e, s, 0.38, 0.49, 0.28, 0.66, 0.06); // передние стойки по бокам входа
      b('wood', 0xc9884e, 0, 0.61, 0.49, 0.4, 0.2, 0.06, false); // перемычка над входом
      for (const s of [-1, 1]) {
        const r = new THREE.BoxGeometry(1.1, 0.05, 0.68);
        r.rotateX(s * 0.7);
        r.translate(0, 0.92, s * 0.26);
        B.add('flat', r, M, 0x8e3b32, false);
      }
      b('flat', 0x7a5230, 0, 0.64, 0.53, 0.38, 0.07, 0.015, false);
      // Миска: отдельная чаша и поверхность воды не пересекаются, чтобы текстура не мерцала.
      B.cyl('flat', 0x7a4a2a, 0.44, 0.055, 0.76, 0.105, 0.105, 0.035, M, 16, false);
      B.cyl('flat', 0x9aa5ad, 0.44, 0.077, 0.76, 0.082, 0.082, 0.012, M, 16, false);
      break;
    }
    case 'safe': {
      // Старинный банковский сейф «Бабушка»: тяжёлый корпус из тёмной воронёной стали,
      // латунная обвязка, заклёпки, ножки-опоры и тёплая подсветка внутри.
      const steel = 0x314b54, steelD = 0x243a41, steelL = 0x3d5c66, inner = 0x1a262b;
      // ножки-опоры и цоколь
      for (const sx of [-0.36, 0.36]) for (const sz of [-0.26, 0.26]) b('flat', 0x172025, sx, 0.05, sz, 0.13, 0.1, 0.13, false);
      b('flat', steelD, 0, 0.14, 0, 0.94, 0.1, 0.74, false);
      // корпус: свод, боковины, задняя стенка
      b('flat', steel, 0, 1.2, 0, 0.92, 0.16, 0.72, false);
      b('flat', steelL, 0, 1.275, 0, 0.82, 0.035, 0.62, false);
      for (const sx of [-0.41, 0.41]) b('flat', steel, sx, 0.68, 0, 0.1, 1.04, 0.72);
      b('flat', steel, 0, 0.68, -0.31, 0.72, 1.04, 0.1);
      // латунная обвязка лицевой рамки
      for (const sx of [-0.455, 0.455]) b('flat', C.BRASS, sx, 0.68, 0.352, 0.03, 1.04, 0.03, false);
      b('flat', C.BRASS, 0, 1.185, 0.352, 0.94, 0.03, 0.03, false);
      b('flat', C.BRASS, 0, 0.175, 0.352, 0.94, 0.03, 0.03, false);
      // заклёпки на рамке
      for (const sx of [-0.4, 0.4]) for (const sy of [0.25, 0.68, 1.11]) B.sph('flat', 0xd7b35a, sx, sy, 0.372, 0.021, M, 1, false);
      // внутренняя камера: тёмная сталь, латунная стенка, полка и фонарь
      b('flat', inner, 0, 0.68, -0.085, 0.66, 1.0, 0.02, false);
      for (const sx of [-0.31, 0.31]) b('flat', inner, sx, 0.68, 0.0, 0.03, 1.0, 0.56, false);
      b('flat', inner, 0, 1.17, 0.0, 0.62, 0.03, 0.56, false);
      b('flat', inner, 0, 0.19, 0.0, 0.62, 0.03, 0.56, false);
      b('flat', 0x8a6b32, 0, 0.68, -0.288, 0.58, 0.92, 0.012, false);
      b('flat', 0x6d8089, 0, 0.5, 0.0, 0.59, 0.035, 0.5, false);
      B.cyl('glow', 0xffe6b0, 0, 1.1, 0.02, 0.05, 0.05, 0.05, M, 10, false);
      break;
    }
    case 'bench': {
      for (const sx of [-0.7, 0.7]) b('flat', 0x3d3338, sx, 0.22, 0, 0.06, 0.44, 0.44);
      b('wood', C.WOOD, 0, 0.45, 0.02, 1.6, 0.05, 0.44);
      b('wood', C.WOOD, 0, 0.72, -0.2, 1.6, 0.18, 0.04);
      for (const sx of [-0.7, 0.7]) b('flat', 0x3d3338, sx, 0.62, -0.21, 0.05, 0.36, 0.03, false);
      break;
    }
    case 'm_fireplace': {
      const stone = 0x3d3a38, stoneL = 0x54504d, brickDark = 0x2b221e;
      b('flat', stone, 0, 0.08, 0.04, 1.6, 0.16, 0.65);
      for (const sx of [-0.64, 0.64]) {
        b('flat', stoneL, sx, 0.72, 0.05, 0.28, 1.12, 0.58);
        b('flat', stone, sx, 1.28, 0.07, 0.34, 0.08, 0.62);
      }
      b('flat', stoneL, 0, 1.24, 0.05, 1.05, 0.22, 0.58);
      b('wood', 0x2b1c14, 0, 1.38, 0.08, 1.68, 0.08, 0.68);
      b('flat', brickDark, 0, 0.65, -0.22, 1.02, 0.98, 0.12);
      for (let x = -0.38; x <= 0.38; x += 0.12) {
        B.cyl('flat', 0x1f1f22, x, 0.32, 0.18, 0.012, 0.012, 0.32, M, 6, false);
      }
      b('flat', 0x1f1f22, 0, 0.44, 0.18, 0.88, 0.03, 0.03, false);
      b('flat', 0x1c100a, -0.15, 0.22, -0.02, 0.55, 0.1, 0.14, false, 0.18);
      b('flat', 0x1c100a, 0.15, 0.24, -0.05, 0.52, 0.09, 0.12, false, -0.22);
      B.sph('glow', 0xff4d12, -0.05, 0.26, -0.02, 0.14, M, 1.4, false, 1.4, 0.8);
      B.sph('glow', 0xffa32b, 0.08, 0.28, -0.01, 0.1, M, 1.6, false, 1.2, 0.8);
      B.sph('glow', 0xffdf78, 0.02, 0.25, -0.02, 0.06, M, 1.8, false);
      break;
    }
    case 'm_armor': {
      const steel = 0x8a929a, steelD = 0x5a6169, brass = 0xc9a044;
      b('wood', 0x2b1c14, 0, 0.12, 0, 0.65, 0.24, 0.6);
      b('wood', 0x3d281c, 0, 0.23, 0, 0.68, 0.04, 0.63);
      for (const sx of [-0.14, 0.14]) {
        B.cyl('flat', steel, sx, 0.45, 0.02, 0.07, 0.08, 0.38, M, 8, false);
        b('flat', steelD, sx, 0.28, 0.06, 0.12, 0.08, 0.22);
        B.cyl('flat', steel, sx, 0.82, 0.01, 0.08, 0.09, 0.4, M, 8, false);
      }
      b('flat', steel, 0, 1.22, 0, 0.38, 0.48, 0.26);
      b('flat', brass, 0, 1.24, 0.132, 0.12, 0.18, 0.012, false);
      b('flat', steelD, 0, 1.01, 0, 0.34, 0.14, 0.24);
      for (const sx of [-0.26, 0.26]) {
        B.sph('flat', steelD, sx, 1.42, 0, 0.11, M, 1, false);
        B.cyl('flat', steel, sx, 1.15, 0.05, 0.06, 0.065, 0.44, M, 8, false, 0.2);
        b('flat', steelD, sx * 0.7, 0.92, 0.12, 0.08, 0.08, 0.1);
      }
      B.cyl('flat', steel, 0, 1.62, 0, 0.12, 0.12, 0.24, M, 10, false);
      b('flat', steelD, 0, 1.64, 0.08, 0.22, 0.14, 0.14);
      b('flat', 0x111214, 0, 1.66, 0.152, 0.16, 0.02, 0.01, false);
      b('flat', brass, 0, 1.76, 0, 0.02, 0.08, 0.22);
      B.cyl('flat', 0xbcc4cc, 0, 0.82, 0.18, 0.02, 0.01, 1.1, M, 6, false);
      b('flat', brass, 0, 1.34, 0.18, 0.26, 0.03, 0.04);
      B.sph('flat', brass, 0, 1.48, 0.18, 0.035, M, 1, false);
      b('flat', 0x7a1e28, -0.32, 1.05, 0.08, 0.03, 0.55, 0.38, false, 0.2);
      b('flat', brass, -0.322, 1.05, 0.08, 0.01, 0.22, 0.16, false, 0.2);
      break;
    }
    case 'm_sarcophagus': {
      // Полый каменный саркофаг: ступенчатый цоколь, четыре стенки, тёмная полость с костями.
      const stone = 0x2b2e33, stoneL = 0x3e4249, stoneD = 0x22252a, iron = 0x1c1f23, bone = 0xd9d2bd, boneD = 0xb8ad94;
      b('flat', stoneD, 0, 0.06, 0, 2.22, 0.12, 1.06);
      b('flat', stone, 0, 0.16, 0, 2.14, 0.09, 0.99);
      b('flat', stoneL, 0, 0.225, 0, 2.06, 0.035, 0.93, false);
      // дно и стенки (полость открыта сверху, крышка лежит на кромках y=0.80)
      b('flat', stoneD, 0, 0.28, 0, 1.98, 0.1, 0.86);
      for (const sz of [-0.395, 0.395]) b('flat', stone, 0, 0.55, sz, 1.98, 0.5, 0.09);
      for (const sx of [-0.93, 0.93]) b('flat', stone, sx, 0.55, 0, 0.12, 0.5, 0.7);
      // внутренний каменный пол и тёмная обкладка полости
      b('flat', 0x17181a, 0, 0.335, 0, 1.72, 0.03, 0.62, false);
      for (const sz of [-0.345, 0.345]) b('flat', 0x1d1f23, 0, 0.56, sz, 1.72, 0.44, 0.012, false);
      for (const sx of [-0.865, 0.865]) b('flat', 0x1d1f23, sx, 0.56, 0, 0.012, 0.44, 0.62, false);
      // истлевшая ткань под костями
      b('flat', 0x4a1e24, 0.18, 0.36, 0, 1.45, 0.025, 0.5, false);
      b('flat', 0x3d181e, 0.3, 0.375, 0.06, 1.1, 0.02, 0.36, false, 0.08);
      // череп с глазницами у изголовья
      B.sph('flat', bone, -0.62, 0.47, 0, 0.135, M, 0.88, false, 1.12, 0.92);
      B.box('flat', boneD, -0.48, 0.4, 0, 0.16, 0.07, 0.17, M, false);
      for (const sz of [-0.055, 0.055]) B.sph('flat', 0x14100e, -0.5, 0.5, sz, 0.028, M, 1, false);
      B.box('flat', 0x14100e, -0.47, 0.44, 0, 0.03, 0.035, 0.045, M, false);
      // позвоночник
      B.cyl('flat', boneD, -0.05, 0.42, 0, 0.024, 0.024, 1.05, M, 7, false, 0, Math.PI / 2);
      // рёбра: дуги из трёх сегментов поперёк тела
      for (const rx of [-0.28, -0.1, 0.08, 0.26]) {
        for (const side of [-1, 1]) {
          const seg = new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6);
          seg.rotateX(side * 0.85);
          seg.translate(rx, 0.47, side * 0.17);
          B.add('flat', seg, M, bone, false);
          const seg2 = new THREE.CylinderGeometry(0.013, 0.013, 0.2, 6);
          seg2.rotateX(side * 1.35);
          seg2.translate(rx, 0.42, side * 0.27);
          B.add('flat', seg2, M, boneD, false);
        }
      }
      // таз и бедренные кости
      B.box('flat', boneD, 0.48, 0.42, 0, 0.18, 0.09, 0.3, M, false);
      for (const sz of [-0.09, 0.09]) {
        B.cyl('flat', bone, 0.62, 0.41, sz, 0.022, 0.026, 0.42, M, 7, false, 0, Math.PI / 2);
        B.sph('flat', boneD, 0.82, 0.41, sz, 0.032, M, 1, false);
      }
      // резной поясок с зубчиками по кромке
      b('flat', stoneL, 0, 0.795, 0, 2.04, 0.05, 0.92, false);
      for (let x = -0.92; x <= 0.92; x += 0.16) {
        b('flat', stoneL, x, 0.825, 0.43, 0.09, 0.04, 0.05, false);
        b('flat', stoneL, x, 0.825, -0.43, 0.09, 0.04, 0.05, false);
      }
      // стрельчатые ниши с колонками по наружным граням
      for (const sz of [0.455, -0.455]) {
        for (const cx of [-0.62, 0, 0.62]) {
          b('flat', stoneD, cx, 0.53, sz, 0.3, 0.4, 0.03, false);
          for (const sgn of [-1, 1]) {
            const arc = new THREE.BoxGeometry(0.19, 0.035, 0.035);
            arc.rotateZ(sgn * 0.72);
            arc.translate(cx + sgn * 0.075, 0.735, sz + (sz > 0 ? 0.012 : -0.012));
            B.add('flat', arc, M, stoneL, false);
          }
          for (const sgn of [-1, 1]) b('flat', stoneL, cx + sgn * 0.155, 0.53, sz, 0.035, 0.42, 0.035, false);
        }
      }
      // кованые стяжки
      for (const cx of [-0.94, 0.94]) {
        b('flat', iron, cx, 0.53, 0, 0.05, 0.62, 0.9, false);
        for (const sz of [0.44, -0.44]) B.sph('flat', 0x39404a, cx, 0.53, sz, 0.026, M, 1, false);
      }
      // торцы: резной крест
      for (const sx of [-1.0, 1.0]) {
        b('flat', stoneD, sx, 0.53, 0, 0.035, 0.5, 0.72, false);
        b('flat', stoneL, sx, 0.58, 0, 0.05, 0.34, 0.11, false);
        b('flat', stoneL, sx, 0.66, 0, 0.05, 0.1, 0.36, false);
      }
      break;
    }
    case 'm_organ': {
      const mahogany = 0x2e1a12, gold = 0xd4af37, silver = 0xa8b2bc;
      b('wood', mahogany, 0, 0.6, 0, 1.8, 1.2, 0.85);
      b('wood', mahogany, 0, 1.22, 0.12, 1.8, 0.08, 0.55);
      b('flat', 0xf0ede4, 0, 0.82, 0.32, 1.2, 0.06, 0.24);
      for (let i = -8; i <= 8; i++) {
        if (i % 3 !== 0) b('flat', 0x111214, i * 0.06, 0.86, 0.28, 0.035, 0.04, 0.14, false);
      }
      const nPipes = 15;
      for (let p = 0; p < nPipes; p++) {
        const px = -0.7 + (p / (nPipes - 1)) * 1.4;
        const distFromCenter = Math.abs(p - (nPipes - 1) / 2) / ((nPipes - 1) / 2);
        // трубы не выше 2.65 м: раньше центральные упирались прямо в потолок
        const pipeH = 0.78 + (1 - distFromCenter) * 0.62;
        const mat = p % 2 === 0 ? gold : silver;
        B.cyl('flat', mat, px, 1.25 + pipeH / 2, -0.15, 0.045, 0.045, pipeH, M, 8, false);
      }
      break;
    }
    case 'm_astrolabe': {
      const brass = 0xd4af37, wood = 0x24140b;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const g = new THREE.CylinderGeometry(0.018, 0.024, 1.2, 6);
        g.rotateZ(0.28);
        g.rotateY(a);
        g.translate(Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22);
        B.add('wood', g, M, wood, false);
      }
      b('flat', brass, 0, 1.18, 0, 0.12, 0.14, 0.12);
      const tube = new THREE.CylinderGeometry(0.05, 0.07, 1.05, 12);
      tube.rotateX(0.4);
      tube.translate(0, 1.34, 0.1);
      B.add('flat', tube, M, brass, false);
      B.cyl('glass', 0x9ed2e6, 0, 1.54, 0.32, 0.065, 0.065, 0.02, M, 12, false, 0.4);
      break;
    }
    case 'm_cask': {
      const oak = 0x3d261a, iron = 0x242629;
      for (const sz of [-0.4, 0.4]) {
        b('wood', 0x2a180f, 0, 0.22, sz, 1.45, 0.44, 0.18);
      }
      B.cyl('wood', oak, 0, 0.88, 0, 0.68, 0.58, 1.25, M, 14, false, Math.PI / 2, 0);
      for (const z of [-0.5, -0.25, 0.25, 0.5]) {
        B.torus('flat', iron, 0, 0.88, z, 0.65, 0.022, M);
      }
      b('flat', C.BRASS, 0, 0.72, 0.65, 0.04, 0.08, 0.12, false);
      break;
    }
    case 'm_cauldron': {
      const iron = 0x232629;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.CylinderGeometry(0.022, 0.028, 0.45, 6);
        leg.rotateZ(0.25);
        leg.rotateY(a);
        leg.translate(Math.cos(a) * 0.28, 0.2, Math.sin(a) * 0.28);
        B.add('flat', leg, M, iron, false);
      }
      B.sph('flat', iron, 0, 0.52, 0, 0.42, M, 1, false);
      B.torus('flat', iron, 0, 0.76, 0, 0.38, 0.04, M, Math.PI / 2);
      B.cyl('glow', 0x33e66a, 0, 0.68, 0, 0.34, 0.34, 0.04, M, 12, false);
      B.sph('glow', 0x88ffaa, 0.12, 0.71, 0.08, 0.06, M, 1, false);
      B.sph('glow', 0x88ffaa, -0.14, 0.71, -0.06, 0.045, M, 1, false);
      break;
    }
    case 'm_draped': {
      const sheet = 0xe2ded4;
      b('flat', sheet, 0, 0.55, 0, 1.38, 1.08, 0.98, false);
      b('flat', 0xcfccc2, 0, 1.08, 0, 1.25, 0.14, 0.88, false);
      for (const [x, z] of [[-0.65, -0.45], [0.65, -0.45], [-0.65, 0.45], [0.65, 0.45]]) {
        b('flat', sheet, x, 0.25, z, 0.22, 0.5, 0.22, false);
      }
      break;
    }
    case 'well': case 'loco': case 'car': case 'raft': case 'mound': break;
  }
}

/** Подвижная часть контейнера: ящик, дверца или крышка */
export interface Mover {
  holder: THREE.Group;
  mover: THREE.Object3D;
  kind: 'drawer' | 'door' | 'lid';
  baseZ: number;
}

/** Подвижная часть контейнера: ящик без единого пересечения стенок, дверца или крышка */
export function buildMover(f: Furn, mats: Record<string, THREE.Material>): Mover | null {
  const sp = FURN[f.type];
  if (!sp.container) return null;
  const holder = new THREE.Group();
  holder.position.set(f.x, 0, f.z);
  holder.rotation.y = (f.rot * Math.PI) / 2;
  const mover = new THREE.Group();
  const B = new Batch();
  if (sp.container === 'drawer') {
    const ds = DRAWERS[f.type]!;
    // В коробке ящика: дно от y=0 до 0.018, стенки СТОЯТ НА дне (от 0.018 вверх), задняя стенка между боковыми с запасом
    const yWall = 0.018 + ds.hSide / 2;
    const wH = ds.hSide;
    const bw = ds.bw, dd = ds.dd;
    // дно, на нём стоят боковины, задняя стенка вставлена между боковинами — ни одной общей плоскости
    B.box('wood', C.WOOD_L, 0, 0.009, 0, bw, 0.018, dd, null, false);
    for (const s of [-1, 1]) B.box('wood', C.WOOD_L, s * (bw / 2 - 0.01), yWall, -0.012, 0.02, wH, dd - 0.028, null, false);
    B.box('wood', 0xd9b98c, 0, yWall, -dd / 2 + 0.01, bw - 0.06, wH, 0.02, null, false);
    // фасад перед передним торцом ящика и перед корпусом
    const col = f.type === 'counter' ? 0xf5e6bd : f.type === 'desk' ? C.WOOD : C.WOOD_L;
    const fmat = f.type === 'counter' ? 'flat' : 'wood';
    B.box(fmat, col, 0, ds.fy, dd / 2 + 0.012, ds.fw, ds.fh, 0.024, null, false);
    B.sph('flat', f.type === 'counter' ? C.JAM : C.BRASS, 0, ds.fy, dd / 2 + 0.036, 0.02, null, 1, false);
    mover.position.set(ds.dx, ds.y0, f.d / 2 - dd / 2);
  } else if (sp.container === 'door') {
    if (f.type === 'safe') {
      // Бронедверца сейфа: литая плита в тёмной стали, латунная окантовка, петли,
      // штурвал-крестовина справа и панель с кодовым диском и клавиатурой слева.
      mover.position.set(-0.36, 0.17, f.d / 2 - 0.05);
      const dw = 0.72, dh = 0.99;
      B.box('flat', 0x35505a, dw / 2, dh / 2, 0.05, dw, dh, 0.07, null, false);
      B.box('flat', 0x2a4048, dw / 2, dh / 2, 0.086, dw - 0.1, dh - 0.1, 0.012, null, false);
      for (const sy of [0.05, dh - 0.05]) B.box('flat', C.BRASS, dw / 2, sy, 0.05, dw - 0.02, 0.05, 0.08, null, false);
      for (const sx of [0.028, dw - 0.028]) B.box('flat', C.BRASS, sx, dh / 2, 0.05, 0.05, dh - 0.02, 0.08, null, false);
      for (const hy of [0.22, 0.77]) {
        B.cyl('flat', C.BRASS, 0.014, hy, 0.05, 0.03, 0.03, 0.12, null, 8, false);
        B.box('flat', 0x1d2b31, 0.055, hy, 0.092, 0.1, 0.055, 0.02, null, false);
      }
      // штурвал
      const wx = dw * 0.79, wy = dh * 0.5;
      B.torus('flat', C.BRASS, wx, wy, 0.108, 0.082, 0.018, null);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        const g = new THREE.BoxGeometry(0.155, 0.02, 0.02);
        g.rotateZ(a);
        g.translate(wx, wy, 0.108);
        B.add('flat', g, null, 0xd7b35a, false);
      }
      B.sph('flat', C.BRASS, wx, wy, 0.118, 0.032, null, 1, false);
      // панель кодового замка
      if (mats.safeFace) {
        const g = new THREE.PlaneGeometry(0.42, 0.42);
        g.translate(dw * 0.36, dh * 0.56, 0.095);
        B.add('safeFace', g, null, 0xffffff, false);
      }
      // табличка и скважина
      B.box('flat', C.BRASS, dw * 0.36, dh * 0.92, 0.095, 0.24, 0.05, 0.012, null, false);
      B.box('flat', 0x2a2226, dw * 0.36, dh * 0.12, 0.095, 0.05, 0.08, 0.012, null, false);
      B.sph('glow', 0xff3b4a, dw * 0.86, dh * 0.92, 0.1, 0.02, null, 1, false);
    } else {
      mover.position.set(-f.w / 2, 0, f.d / 2);
      B.box('flat', 0xf7f3e8, f.w / 2, f.h / 2 + 0.04, 0.04, f.w, f.h - 0.1, 0.05, null, false);
      B.box('flat', C.METAL, f.w - 0.08, 1.05, 0.08, 0.03, 0.34, 0.03, null, false);
      B.box('flat', C.JAM, 0.2, 1.4, 0.068, 0.08, 0.08, 0.006, null, false);
      B.box('flat', 0xf5c84c, 0.38, 1.25, 0.068, 0.07, 0.07, 0.006, null, false);
    }
  } else if (f.type === 'm_sarcophagus') {
    // Крышка саркофага: тяжёлая резная плита с лежащим изваянием рыцаря и гербом
    const lid = 0x44484f, lidL = 0x52565e, lidD = 0x33373d;
    mover.position.set(0, 0.83, -f.d / 2); // крышка на кромках стенок (y=0.82)
    B.box('flat', lidD, 0, 0.075, f.d / 2, f.w + 0.06, 0.15, f.d + 0.06, null, false);
    B.box('flat', lid, 0, 0.155, f.d / 2, f.w + 0.02, 0.045, f.d + 0.02, null, false);
    // фаска по периметру
    for (const sz of [-1, 1]) B.box('flat', lidL, 0, 0.185, f.d / 2 + sz * (f.d / 2 - 0.02), f.w - 0.06, 0.035, 0.06, null, false);
    // лежащее изваяние: подушка, голова в шлеме, скрещённые руки на мече, складки плаща
    B.box('flat', lidL, -0.82, 0.215, f.d / 2, 0.3, 0.075, 0.5, null, false);
    B.box('flat', lid, -0.62, 0.235, f.d / 2, 0.28, 0.12, 0.42, null, false);
    B.sph('flat', lidL, -0.52, 0.275, f.d / 2, 0.135, null, 1, false, 1.15, 1.15);
    B.box('flat', 0x2b2f34, -0.52, 0.315, f.d / 2, 0.2, 0.045, 0.13, null, false);
    B.box('flat', lidL, -0.52, 0.352, f.d / 2, 0.055, 0.075, 0.055, null, false);
    // торс и плащ со складками
    B.box('flat', lid, -0.1, 0.265, f.d / 2, 0.72, 0.16, 0.52, null, false);
    for (let i = -2; i <= 2; i++) {
      B.box('flat', lidD, -0.1 + i * 0.15, 0.342, f.d / 2 + i * 0.035, 0.055, 0.028, 0.46, null, false, i * 0.12);
    }
    // ноги в сапогах
    for (const sz of [-0.11, 0.11]) {
      B.box('flat', lid, 0.55, 0.245, f.d / 2 + sz, 0.72, 0.12, 0.14, null, false);
      B.box('flat', lidL, 0.92, 0.238, f.d / 2 + sz, 0.18, 0.1, 0.16, null, false);
    }
    // скрещённые руки на рукояти меча
    for (const s of [-1, 1]) B.box('flat', lidL, -0.12 + s * 0.16, 0.352, f.d / 2 + s * 0.1, 0.36, 0.05, 0.1, null, false, s * 0.5);
    B.box('flat', 0x6d727a, -0.12, 0.372, f.d / 2, 0.06, 0.045, 0.44, null, false);
    B.box('flat', 0x8a6a2c, -0.12, 0.375, f.d / 2 - 0.26, 0.06, 0.03, 0.2, null, false);
    // гербовый щит у ног
    B.box('flat', 0x2b2f34, 0.86, 0.245, f.d / 2, 0.26, 0.06, 0.3, null, false);
    B.box('flat', 0x7a1e28, 0.86, 0.278, f.d / 2, 0.18, 0.012, 0.22, null, false);
    B.box('flat', 0xd4af37, 0.86, 0.285, f.d / 2, 0.04, 0.012, 0.18, null, false);
    B.box('flat', 0xd4af37, 0.86, 0.285, f.d / 2, 0.14, 0.012, 0.035, null, false);
  } else {
    // крышка сундука на 6 мм выше стенок сундука (стенки доходят до y=0.40)
    mover.position.set(0, 0.412, -f.d / 2);
    B.box('wood', C.WOOD_D, 0, 0.075, f.d / 2, f.w - 0.006, 0.15, f.d - 0.006, null, false);
    for (const s of [-1, 1]) B.box('flat', 0x6b6f76, s * 0.3, 0.075, f.d / 2, 0.05, 0.158, f.d + 0.006, null, false);
    B.box('flat', C.BRASS, 0, 0.02, f.d + 0.012, 0.1, 0.1, 0.02, null, false);
  }
  mover.add(B.build(mats));
  holder.add(mover);
  return { holder, mover, kind: sp.container, baseZ: mover.position.z };
}

/** Машина деда: кузов и подвижные части (капот, фары, канистра) */
export function buildCar(mats: Record<string, THREE.Material>, body = 0x6fb7c9) {
  const group = new THREE.Group();
  const B = new Batch();
  const chrome = 0xd4d9dd, dark = 0x2a2d33, glass = 0x9fd0e6;
  B.box('flat', body, 0, 0.58, 0, 1.6, 0.5, 3.3, null);
  B.box('flat', body, 0, 1.08, -0.25, 1.46, 0.5, 1.7, null, false);
  B.box('flat', glass, 0, 1.1, 0.612, 1.3, 0.36, 0.02, null, false);
  B.box('flat', glass, 0, 1.1, -1.112, 1.3, 0.36, 0.02, null, false);
  for (const s of [-1, 1]) {
    B.box('flat', glass, s * 0.735, 1.1, -0.25, 0.02, 0.34, 1.4, null, false);
    B.box('flat', body, s * 0.74, 1.1, -0.25, 0.03, 0.4, 0.07, null, false);
    for (const z of [-1.05, 1.1]) {
      B.cyl('flat', dark, s * 0.78, 0.31, z, 0.31, 0.31, 0.2, null, 14, true, 0, Math.PI / 2);
      B.cyl('flat', chrome, s * 0.89, 0.31, z, 0.14, 0.14, 0.02, null, 10, false, 0, Math.PI / 2);
    }
    B.cyl('flat', 0xfff6d8, s * 0.55, 0.66, 1.655, 0.11, 0.11, 0.03, null, 12, false, Math.PI / 2);
    B.box('flat', 0xc2183f, s * 0.6, 0.66, -1.655, 0.22, 0.1, 0.02, null, false);
  }
  B.box('flat', chrome, 0, 0.4, 1.68, 1.66, 0.1, 0.08, null, false);
  B.box('flat', chrome, 0, 0.4, -1.68, 1.66, 0.1, 0.08, null, false);
  B.box('flat', dark, 0, 0.66, 1.656, 0.7, 0.14, 0.02, null, false);
  B.box('flat', dark, 0, 0.835, 1.15, 1.3, 0.01, 0.85, null, false);
  group.add(B.build(mats));
  const part = (fn: (b: Batch) => void, parent: THREE.Object3D = group) => {
    const b = new Batch();
    fn(b);
    const g = b.build(mats);
    parent.add(g);
    return g;
  };
  const hoodClosed = part((b) => b.box('flat', body, 0, 0.855, 1.15, 1.5, 0.035, 0.95, null, false));
  const hoodOpen = new THREE.Group();
  hoodOpen.position.set(0, 0.85, 0.68);
  hoodOpen.rotation.x = -0.95;
  part((b) => b.box('flat', body, 0, 0, 0.475, 1.5, 0.035, 0.95, null, false), hoodOpen);
  group.add(hoodOpen);
  const lights = part((b) => { for (const s of [-1, 1]) b.cyl('beam', 0xfff3b0, s * 0.55, 0.66, 1.675, 0.12, 0.12, 0.02, null, 12, false, Math.PI / 2); });
  const canister = part((b) => {
    b.box('flat', 0xd63a2f, -1.05, 0.17, -1.2, 0.14, 0.34, 0.26, null, false);
    b.box('flat', dark, -1.05, 0.36, -1.14, 0.05, 0.05, 0.08, null, false);
  });
  return { group, hoodOpen, hoodClosed, lights, canister };
}

/** Колодец во дворе: каменный борт, стойки, крыша, барабан, трос, ведро и съёмная ручка */
export function buildWell(mats: Record<string, THREE.Material>) {
  const group = new THREE.Group();
  const B = new Batch();
  // кольцо из 12 камней — полый колодец без сплошной крышки
  const N = 12, R = 0.56;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    B.box('wood', [0x9a9892, 0xb0ada6, 0x8d8a85][i % 3], Math.sin(a) * R, 0.5, Math.cos(a) * R, 0.33, 1.0, 0.28, null, true, a);
  }
  // каменный венец сверху (отдельная высота — нет мерцания со стенами)
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2;
    B.box('wood', 0x77746e, Math.sin(a) * (R + 0.02), 1.045, Math.cos(a) * (R + 0.02), 0.36, 0.09, 0.34, null, false, a);
  }
  // дно глубокой шахты (колодец внутри полый, видно как ведро поднимается снизу!)
  B.cyl('flat', 0x13171e, 0, 0.08, 0, 0.42, 0.42, 0.04, null, 16, false);
  // стойки и двускатная крыша
  for (const s of [-1, 1]) {
    B.box('wood', C.WOOD_D, s * 0.82, 1.12, 0, 0.1, 2.24, 0.1, null);
    B.box('wood', C.WOOD_D, 0, 2.22, s * 0.56, 1.9, 0.08, 0.08, null, false);
  }
  for (const s of [-1, 1]) {
    const r = new THREE.BoxGeometry(1.96, 0.06, 0.86);
    r.rotateX(s * 0.56);
    r.translate(0, 2.52, s * 0.35);
    B.add('wood', r, null, s > 0 ? 0xb54334 : 0xa23c2f, false);
  }
  B.box('wood', C.WOOD_D, 0, 2.74, 0, 2.02, 0.08, 0.08, null, false);
  // барабан на осях между стойками
  B.cyl('wood', C.WOOD, 0, 1.62, 0, 0.11, 0.11, 1.58, null, 12, false, 0, Math.PI / 2);
  B.cyl('flat', 0x5a6068, 0.73, 1.62, 0, 0.03, 0.03, 0.08, null, 8, false, 0, Math.PI / 2);
  group.add(B.build(mats));

  const ropeGeo = new THREE.CylinderGeometry(0.013, 0.013, 1, 6).translate(0, -0.5, 0);
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x9c7a4e });
  const rope = new THREE.Mesh(ropeGeo, ropeMat);
  // верёвка от барабана (y=1.62) до дужки ведра на дне (y=0.28 + 0.15 = 0.43)
  rope.position.set(0, 1.62, 0);
  rope.scale.y = 1.19;
  group.add(rope);

  const bucket = new THREE.Group();
  const BB = new Batch();
  BB.cyl('wood', 0xa87343, 0, 0, 0, 0.2, 0.16, 0.3, null, 12, false);
  for (const y of [-0.1, 0.09]) BB.cyl('flat', 0x4a5560, 0, y, 0, 0.2, 0.2, 0.03, null, 12, false);
  BB.cyl('flat', 0x3a5b78, 0, 0.11, 0, 0.18, 0.18, 0.01, null, 12, false);
  BB.torus('flat', 0x3a4048, 0, 0.15, 0, 0.19, 0.014, null);
  bucket.add(BB.build(mats));
  // ведро лежит в глубине колодца, ниже каменного борта (y=1.09)
  bucket.position.set(0, 0.28, 0);
  group.add(bucket);

  // ручка колодца (появляется после установки), вращается в плоскости YZ вокруг оси барабана
  const crank = new THREE.Group();
  const CB = new Batch();
  CB.box('flat', 0x7c8791, 0.06, 0, 0, 0.12, 0.06, 0.06, null, false);
  CB.box('flat', 0x7c8791, 0.08, -0.14, 0, 0.03, 0.28, 0.03, null, false);
  CB.cyl('wood', 0xd95f43, 0.15, -0.27, 0, 0.03, 0.03, 0.2, null, 10, false, 0, Math.PI / 2);
  crank.add(CB.build(mats));
  crank.position.set(0.8, 1.62, 0);
  crank.visible = false;
  group.add(crank);

  return { group, bucket, crank, rope };
}

/** Паровозик «Бабушкин экспресс»: котёл, будка машиниста, колёса, труба. Нос смотрит в +z. */
export function buildLoco(mats: Record<string, THREE.Material>) {
  const group = new THREE.Group();
  const B = new Batch();
  const body = 0x2f5d50, red = 0xc23b3b, black = 0x24272b, brass = C.BRASS, metal = 0x6b7580;
  // рама и буферы
  B.box('flat', black, 0, 0.62, 0, 1.6, 0.22, 5.2, null, false);
  B.box('flat', red, 0, 0.62, 2.66, 1.9, 0.18, 0.14, null, false);
  for (const s of [-1, 1]) B.cyl('flat', metal, s * 0.6, 0.62, 2.82, 0.1, 0.1, 0.18, null, 10, false, Math.PI / 2);
  // скотосбрасыватель
  const cow = new THREE.BoxGeometry(1.5, 0.05, 0.5);
  cow.rotateX(0.7);
  cow.translate(0, 0.38, 2.8);
  B.add('flat', cow, null, red, false);
  // колёса: три пары ведущих + маленькие передние
  for (const s of [-1, 1]) {
    for (const z of [-1.35, -0.25, 0.85]) {
      B.cyl('flat', red, s * 0.86, 0.5, z, 0.48, 0.48, 0.12, null, 18, false, 0, Math.PI / 2);
      B.cyl('flat', black, s * 0.93, 0.5, z, 0.2, 0.2, 0.04, null, 10, false, 0, Math.PI / 2);
    }
    B.cyl('flat', red, s * 0.84, 0.32, 2.05, 0.3, 0.3, 0.1, null, 14, false, 0, Math.PI / 2);
    B.box('flat', metal, s * 0.98, 0.5, -0.25, 0.04, 0.08, 2.3, null, false);
  }
  // котёл и дымовая коробка
  B.cyl('flat', body, 0, 1.38, 0.75, 0.68, 0.68, 3.4, null, 18, false, Math.PI / 2);
  B.cyl('flat', black, 0, 1.38, 2.5, 0.72, 0.72, 0.16, null, 18, false, Math.PI / 2);
  for (const z of [-0.2, 0.75, 1.7]) B.cyl('flat', brass, 0, 1.38, z, 0.7, 0.7, 0.05, null, 18, false, Math.PI / 2);
  B.cyl('flat', black, 0, 2.3, 1.95, 0.16, 0.22, 0.75, null, 12, false);
  B.cyl('flat', black, 0, 2.7, 1.95, 0.26, 0.17, 0.14, null, 12, false);
  B.sph('flat', brass, 0, 2.1, 0.9, 0.22, null, 0.85, false);
  B.cyl('flat', brass, 0, 2.18, 0.2, 0.08, 0.1, 0.32, null, 10, false);
  B.cyl('glow', 0xfff2b0, 0, 1.38, 2.6, 0.18, 0.18, 0.06, null, 14, false, Math.PI / 2);
  // будка машиниста
  B.box('flat', body, 0, 1.6, -1.65, 1.8, 1.9, 1.5, null);
  B.box('flat', red, 0, 2.62, -1.65, 2.05, 0.12, 1.75, null, false);
  for (const s of [-1, 1]) {
    B.box('flat', 0x9fd0e6, s * 0.902, 1.95, -1.6, 0.012, 0.55, 0.7, null, false);
    B.box('flat', brass, s * 0.905, 1.3, -1.65, 0.01, 0.06, 1.3, null, false);
  }
  B.box('flat', 0x9fd0e6, 0, 1.95, -0.894, 1.2, 0.5, 0.012, null, false);
  // тендер с углём
  B.box('flat', body, 0, 1.0, -3.0, 1.7, 1.1, 1.2, null);
  B.box('flat', 0x1a1a1c, 0, 1.58, -3.0, 1.5, 0.08, 1.0, null, false);
  for (let i = 0; i < 6; i++) B.sph('flat', 0x1a1a1c, -0.5 + (i % 3) * 0.5, 1.66, -3.25 + Math.floor(i / 3) * 0.5, 0.2, null, 0.6, false);
  for (const s of [-1, 1]) for (const z of [-3.3, -2.7]) B.cyl('flat', red, s * 0.84, 0.36, z, 0.32, 0.32, 0.1, null, 14, false, 0, Math.PI / 2);
  // табличка
  for (const s of [-1, 1]) B.box('flat', brass, s * 0.692, 1.38, 0.9, 0.012, 0.26, 0.9, null, false);
  group.add(B.build(mats));
  // дым из трубы (показывается при запуске)
  const smoke = new THREE.Group();
  const SB = new Batch();
  for (let i = 0; i < 5; i++) SB.sph('glow', 0xe8e4dc, Math.sin(i) * 0.2, 2.95 + i * 0.35, 1.95 - i * 0.25, 0.25 + i * 0.08, null, 0.8, false);
  smoke.add(SB.build(mats));
  smoke.visible = false;
  group.add(smoke);
  return { group, smoke };
}

/** Недостроенный плот деда на подземной реке в канализации (v1.2). Нос смотрит в +z. */
export function buildRaft(mats: Record<string, THREE.Material>) {
  const group = new THREE.Group();
  const B = new Batch();
  const logCol = 0x8a5f36;
  const logDark = 0x6e4525;
  // брёвна основания (передняя часть настила отсутствует — туда нужны доски!)
  for (const [i, lx] of [-0.95, -0.48, 0, 0.48, 0.95].entries()) {
    B.cyl('wood', i % 2 ? logDark : logCol, lx, 0.2, -0.35, 0.19, 0.21, 3.1, null, 12, false, Math.PI / 2);
  }
  for (const s of [-1, 1]) B.cyl('wood', logDark, s * 0.95, 0.22, 1.05, 0.17, 0.19, 0.75, null, 10, false, Math.PI / 2);
  // поперечные балки
  for (const z of [-1.45, -0.55, 0.35]) B.box('wood', 0x9a6b3f, 0, 0.36, z, 2.25, 0.12, 0.18, null, false);
  // кормовой фонарь на стойке
  B.cyl('wood', 0x6e4525, -1.02, 0.75, -1.52, 0.045, 0.055, 1.15, null, 8, false);
  B.box('flat', 0x2f353b, -1.02, 1.38, -1.52, 0.24, 0.09, 0.24, null, false);
  B.sph('glow', 0xffd98a, -1.02, 1.28, -1.52, 0.085, null, 1.25, false);
  // весло, прислонённое к балкам
  B.cyl('wood', 0xa87644, 0.82, 0.62, -0.95, 0.035, 0.04, 1.5, null, 8, false, 0, 0.55);
  B.box('flat', 0x8a5f36, 0.98, 0.18, -0.45, 0.05, 0.55, 0.24, null, false);
  group.add(B.build(mats));

  // 1) связка досок — настил передней части плота (появляется после установки raft_planks)
  const planksGroup = new THREE.Group();
  const PB = new Batch();
  for (let i = 0; i < 4; i++) PB.box('wood', i % 2 ? 0xc4935f : 0xb07a45, 0, 0.4, 0.72 + i * 0.27, 2.18, 0.09, 0.22, null, false);
  PB.box('wood', 0x9a6b3f, 0, 0.47, 0.78, 2.2, 0.05, 0.14, null, false);
  PB.box('wood', 0x9a6b3f, 0, 0.47, 1.55, 2.2, 0.05, 0.14, null, false);
  planksGroup.add(PB.build(mats));
  planksGroup.visible = false;
  group.add(planksGroup);

  // 2) канат — мотки верёвки и стяжки брёвен (появляется после raft_rope)
  const ropeGroup = new THREE.Group();
  const RB = new Batch();
  for (let i = 0; i < 3; i++) RB.torus('flat', 0xc9a45a, -0.72, 0.48 + i * 0.055, -1.05, 0.3 - i * 0.045, 0.038, null);
  for (const bx of [-0.95, -0.48, 0, 0.48, 0.95]) {
    RB.torus('flat', 0xb8934e, bx, 0.2, -0.55, 0.225, 0.028, null, Math.PI / 2);
    RB.torus('flat', 0xb8934e, bx, 0.2, 0.35, 0.225, 0.028, null, Math.PI / 2);
  }
  RB.torus('flat', 0xc9a45a, 0.78, 0.52, -0.25, 0.22, 0.035, null);
  ropeGroup.add(RB.build(mats));
  ropeGroup.visible = false;
  group.add(ropeGroup);

  // 3) парус на мачте (появляется после raft_sail)
  const sailGroup = new THREE.Group();
  const SB = new Batch();
  SB.cyl('wood', 0x6e4525, 0, 1.45, 0.95, 0.05, 0.065, 2.3, null, 10, false);
  SB.cyl('wood', 0x8a5f36, 0, 2.42, 1.55, 0.035, 0.035, 1.2, null, 8, false, Math.PI / 2);
  SB.cyl('wood', 0x8a5f36, 0, 0.72, 1.55, 0.035, 0.035, 1.2, null, 8, false, Math.PI / 2);
  SB.box('fabric', 0xf3e9d2, 0, 1.57, 1.55, 0.045, 1.62, 1.14, null, false);
  SB.box('fabric', 0xb3123a, 0, 1.57, 1.55, 0.055, 0.3, 1.16, null, false);
  SB.box('flat', 0xb3123a, 0.1, 2.62, 0.95, 0.32, 0.14, 0.03, null, false);
  SB.cyl('flat', 0xc9a45a, 0, 1.05, 1.05, 0.018, 0.018, 0.8, null, 6, false, 0.5, 0.35);
  sailGroup.add(SB.build(mats));
  sailGroup.visible = false;
  group.add(sailGroup);

  return { group, planksGroup, ropeGroup, sailGroup };
}

/** Дворовый пёс Дружок (v1.2): бежит за игроком по двору, отвлекается на брошенную банку варенья! */
export function buildDog() {
  const group = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color: 0x9c6236 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3b261c });
  const cream = new THREE.MeshLambertMaterial({ color: 0xebd0a4 });
  const collar = new THREE.MeshLambertMaterial({ color: 0xb3123a });
  const brass = new THREE.MeshLambertMaterial({ color: 0xd9aa45 });
  const tongueMat = new THREE.MeshLambertMaterial({ color: 0xe8537a });
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x161114 });

  // корпус (нос смотрит в +z!)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.78), coat);
  body.position.set(0, 0.48, 0);
  group.add(body);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.24), cream);
  chest.position.set(0, 0.44, 0.34);
  group.add(chest);
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.34), dark);
  patch.position.set(0, 0.62, -0.1);
  group.add(patch);
  // красный ошейник с бляшкой
  const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.08, 12).rotateX(Math.PI / 2), collar);
  colMesh.position.set(0, 0.59, 0.37);
  group.add(colMesh);
  const tag = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), brass);
  tag.position.set(0, 0.45, 0.44);
  group.add(tag);

  // подвижная голова (для лая и поедания варенья!)
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.42);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), coat);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.22), cream);
  snout.position.set(0, -0.05, 0.21);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), eyeMat);
  nose.position.set(0, -0.01, 0.32);
  head.add(nose);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.12), tongueMat);
  tongue.position.set(0, -0.12, 0.24);
  tongue.rotation.x = 0.4;
  head.add(tongue);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.12), dark);
    ear.position.set(s * 0.16, 0.1, -0.04);
    ear.rotation.z = s * -0.32;
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeMat);
    eye.position.set(s * 0.09, 0.05, 0.14);
    head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.03), cream);
    brow.position.set(s * 0.09, 0.1, 0.14);
    head.add(brow);
  }
  group.add(head);

  // виляющий хвост
  const tail = new THREE.Group();
  tail.position.set(0, 0.58, -0.39);
  const tailSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.36, 8), coat);
  tailSeg.position.set(0, 0.14, -0.08);
  tailSeg.rotation.x = -0.65;
  tail.add(tailSeg);
  group.add(tail);

  // 4 лапы с пивотами в плечах/бёдрах
  const legs: THREE.Group[] = [];
  const legSpecs: [number, number][] = [[-0.14, 0.26], [0.14, 0.26], [-0.14, -0.26], [0.14, -0.26]];
  for (const [lx, lz] of legSpecs) {
    const piv = new THREE.Group();
    piv.position.set(lx, 0.34, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.32, 8), coat);
    upper.position.y = -0.16;
    piv.add(upper);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.14), dark);
    paw.position.set(0, -0.31, 0.025);
    piv.add(paw);
    group.add(piv);
    legs.push(piv);
  }

  return { group, head, tail, legs };
}
