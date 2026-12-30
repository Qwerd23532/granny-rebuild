import { CS } from './config';

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  h: number;
  solid: boolean;
  sight: boolean;
  active: boolean;
  crouchPass: boolean;
  wall: boolean;
  ref: unknown;
}

function segBox(x0: number, z0: number, x1: number, z1: number, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  if (Math.abs(dx) < 1e-9) {
    if (x0 < minX || x0 > maxX) return false;
  } else {
    let a = (minX - x0) / dx, b = (maxX - x0) / dx;
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (z0 < minZ || z0 > maxZ) return false;
  } else {
    let a = (minZ - z0) / dz, b = (maxZ - z0) / dz;
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return false;
  }
  return true;
}

export class Physics {
  list: Collider[] = [];
  private cells: Collider[][] = [];
  constructor(private w: number, private h: number) {
    for (let i = 0; i < w * h; i++) this.cells.push([]);
  }

  add(minX: number, maxX: number, minZ: number, maxZ: number, h: number, o: Partial<Collider> = {}, pad = 0.6): Collider {
    const c: Collider = { minX, maxX, minZ, maxZ, h, solid: true, sight: true, active: true, crouchPass: false, wall: false, ref: null, ...o };
    this.list.push(c);
    const x0 = Math.max(0, Math.floor((minX - pad) / CS)), x1 = Math.min(this.w - 1, Math.floor((maxX + pad) / CS));
    const z0 = Math.max(0, Math.floor((minZ - pad) / CS)), z1 = Math.min(this.h - 1, Math.floor((maxZ + pad) / CS));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.cells[z * this.w + x].push(c);
    return c;
  }

  private near(x: number, z: number): Collider[] {
    const cx = Math.min(this.w - 1, Math.max(0, Math.floor(x / CS)));
    const cz = Math.min(this.h - 1, Math.max(0, Math.floor(z / CS)));
    return this.cells[cz * this.w + cx];
  }

  /** Выталкивает круг из стен и мебели */
  resolve(p: { x: number; z: number }, r: number, crouch: boolean) {
    const list = this.near(p.x, p.z);
    for (let iter = 0; iter < 3; iter++) {
      for (const c of list) {
        if (!c.active || !c.solid) continue;
        if (c.crouchPass && crouch) continue;
        const nx = p.x < c.minX ? c.minX : p.x > c.maxX ? c.maxX : p.x;
        const nz = p.z < c.minZ ? c.minZ : p.z > c.maxZ ? c.maxZ : p.z;
        const dx = p.x - nx, dz = p.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          p.x += (dx / d) * (r - d);
          p.z += (dz / d) * (r - d);
        } else {
          const l = p.x - c.minX, rr = c.maxX - p.x, t = p.z - c.minZ, b = c.maxZ - p.z;
          const m = Math.min(l, rr, t, b);
          if (m === l) p.x = c.minX - r;
          else if (m === rr) p.x = c.maxX + r;
          else if (m === t) p.z = c.minZ - r;
          else p.z = c.maxZ + r;
        }
      }
    }
  }

  /** true, если линия взгляда свободна */
  los(x0: number, z0: number, x1: number, z1: number, minH: number): boolean {
    for (const c of this.list) {
      if (!c.active || !c.sight || c.h < minH) continue;
      if (segBox(x0, z0, x1, z1, c.minX, c.maxX, c.minZ, c.maxZ)) return false;
    }
    return true;
  }

  /** true, если кругу радиуса r ничего не мешает пройти по отрезку */
  walkClear(x0: number, z0: number, x1: number, z1: number, r: number): boolean {
    for (const c of this.list) {
      if (!c.active || !c.solid) continue;
      if (segBox(x0, z0, x1, z1, c.minX - r, c.maxX + r, c.minZ - r, c.maxZ + r)) return false;
    }
    return true;
  }

  /** Есть ли стена между точками (для взаимодействия) */
  wallBetween(x0: number, z0: number, x1: number, z1: number, ignore: unknown): boolean {
    for (const c of this.list) {
      if (!c.active || !c.wall || (ignore && c.ref === ignore)) continue;
      if (segBox(x0, z0, x1, z1, c.minX, c.maxX, c.minZ, c.maxZ)) return true;
    }
    return false;
  }

  /** Находится ли круг в лазе (нельзя встать) */
  inCrawl(x: number, z: number, r: number): boolean {
    for (const c of this.near(x, z)) {
      if (!c.crouchPass) continue;
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
    }
    return false;
  }

  /** Длина луча до ближайшего препятствия достаточной высоты (стены, закрытые двери, мебель) */
  raycast(x0: number, z0: number, dx: number, dz: number, max: number, minH = 1.2): { d: number; hit: boolean } {
    let best = max, hit = false;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    for (const c of this.list) {
      if (!c.active || (!c.solid && !c.wall) || c.h < minH) continue;
      let t0 = 0, t1 = best;
      let ok = true;
      for (const [p, v, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]] as [number, number, number, number][]) {
        if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) ok = false; continue; }
        let a = (lo - p) / v, b = (hi - p) / v;
        if (a > b) { const t = a; a = b; b = t; }
        if (a > t0) t0 = a;
        if (b < t1) t1 = b;
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 >= 0 && t0 < best) { best = t0; hit = true; }
    }
    return { d: best, hit };
  }

  /** Есть ли рядом лаз/люк, в который можно пролезть только присев */
  crawlNear(x: number, z: number, margin: number): boolean {
    for (const c of this.near(x, z)) {
      if (!c.crouchPass || !c.active) continue;
      if (x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin) return true;
    }
    return false;
  }

  /** Первая точка, где отрезок упирается в стену (для броска банки) */
  march(x0: number, z0: number, dx: number, dz: number, max: number): [number, number] {
    let x = x0, z = z0;
    for (let t = 0.25; t <= max; t += 0.25) {
      const nx = x0 + dx * t, nz = z0 + dz * t;
      for (const c of this.near(nx, nz)) {
        if (!c.active || !c.wall) continue;
        if (nx > c.minX - 0.1 && nx < c.maxX + 0.1 && nz > c.minZ - 0.1 && nz < c.maxZ + 0.1) return [x, z];
      }
      x = nx;
      z = nz;
    }
    return [x, z];
  }
}
