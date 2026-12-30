import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Col = THREE.ColorRepresentation;

const tmpColor = new THREE.Color();

/** Собирает много примитивов в несколько мешей — по одному на материал. */
export class Batch {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  /** метка группы (например, комната): геометрия с разными метками не сливается — так работает отсечение невидимого */
  tag = '';

  add(mat: string, g: THREE.BufferGeometry, m: THREE.Matrix4 | null | undefined, color: Col = 0xffffff, ao = false) {
    if (m) g.applyMatrix4(m);
    const pos = g.attributes.position;
    const n = pos.count;
    const col = new Float32Array(n * 3);
    tmpColor.set(color);
    for (let i = 0; i < n; i++) {
      const f = ao ? 0.7 + 0.3 * Math.min(1, Math.max(0, pos.getY(i)) / 0.8) : 1;
      col[i * 3] = tmpColor.r * f;
      col[i * 3 + 1] = tmpColor.g * f;
      col[i * 3 + 2] = tmpColor.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const key = this.tag ? `${mat}|${this.tag}` : mat;
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key)!.push(g);
  }

  box(mat: string, color: Col, x: number, y: number, z: number, sx: number, sy: number, sz: number, m?: THREE.Matrix4 | null, ao = true, ry = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.add(mat, g, m, color, ao);
  }

  cyl(mat: string, color: Col, x: number, y: number, z: number, rTop: number, rBot: number, h: number, m?: THREE.Matrix4 | null, seg = 12, ao = true, rx = 0, rz = 0) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    this.add(mat, g, m, color, ao);
  }

  sph(mat: string, color: Col, x: number, y: number, z: number, r: number, m?: THREE.Matrix4 | null, sy = 1, ao = true, sx = 1, sz = 1) {
    const g = new THREE.SphereGeometry(r, 12, 9);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    this.add(mat, g, m, color, ao);
  }

  torus(mat: string, color: Col, x: number, y: number, z: number, r: number, tube: number, m?: THREE.Matrix4 | null, rx = 0, arc = Math.PI * 2) {
    const g = new THREE.TorusGeometry(r, tube, 6, 14, arc);
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    this.add(mat, g, m, color, false);
  }

  /** Четырёхугольник: точки против часовой стрелки, если смотреть с лицевой стороны */
  quad(mat: string, color: Col, p: number[], uv: number[], m?: THREE.Matrix4 | null) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
    const ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2];
    const bx = p[6] - p[0], by = p[7] - p[1], bz = p[8] - p[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    const nrm = new Float32Array(12);
    for (let i = 0; i < 4; i++) { nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l; }
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.add(mat, g, m, color, false);
  }

  build(mats: Record<string, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(merged, mats[key.split('|')[0]] ?? mats.flat);
      mesh.matrixAutoUpdate = false;
      mesh.userData.tag = key.split('|')[1] ?? '';
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

export function frameMatrix(x: number, z: number, rotY: number, y = 0): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
}
