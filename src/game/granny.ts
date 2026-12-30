import * as THREE from 'three';
import { CS, Difficulty } from './config';
import { House, Edge, Furn, Link, bfs, edgeFrame, DIRS, edgeOf } from './generator';
import { Physics } from './physics';

export type GState = 'patrol' | 'investigate' | 'chase' | 'search' | 'stunned';
export type LineKind = 'spot' | 'lost' | 'hear' | 'idle' | 'jam' | 'catch' | 'hide' | 'tv' | 'stun' | 'angry' | 'hatch';

export const LINES: Record<LineKind, string[]> = {
  spot: ['Ага! Вот ты где, внучок!', 'А ну стой! Ты суп не доел!', 'Куда без шапки?!', 'Стоять! Пирожки сами себя не съедят!', 'Я всё вижу, я в очках!'],
  lost: ['И куда он подевался?..', 'Выходи, пирожки стынут!', 'Ничего, проголодается — сам придёт.', 'Внучо-ок! Ау-у!'],
  hear: ['Кто там шумит?', 'Это ты, внучок?', 'Опять по дому шастает...', 'Половицы скрипят... неспроста.'],
  idle: ['Ох, давление...', 'Внучок, иди кушать!', 'Сейчас сериал начнётся...', 'Худенький какой, одни глаза...', 'Надо бы ещё варенья закатать.'],
  jam: ['Кто трогал моё варенье?!', 'Моё малиновое!!!', 'Это на зиму было!'],
  catch: ['Попался! Марш за стол!', 'Никуда ты не поедешь!', 'Совсем исхудал! Садись, ешь!', 'Сначала первое, второе и компот!', 'Шапку надень и ложись спать!'],
  hide: ['А в шкафу у нас кто сидит?..', 'Моль, что ли, завелась? Проверю-ка шкаф.'],
  tv: ['Кто включил телевизор?! Электричество нынче дорогое!', 'Опять этот ящик орёт!'],
  stun: ['Ой! Кто стреляет в бабушку?!', 'Ай! Прямо в лоб!', 'Ох... звёздочки...'],
  angry: ['Ну всё, внучок. Доигрался.', 'Дедов арбалет?! Вот я тебя скалкой!', 'Без сладкого останешься! Навсегда!'],
  hatch: ['Думал, в люк залезешь — и спасёшься?!', 'От бабули и в вентиляции не спрячешься!', 'Сейчас пролезу... ох, спина!', 'Никакие люки от меня не помогут!'],
};

export interface GrannyWorld {
  house: House;
  version: '1.0' | '1.1' | '1.2';
  physics: Physics;
  diff: Difficulty;
  player: { x: number; z: number; crouch: boolean; hidden: Furn | null };
  openEdge(e: Edge, sign: number, byGranny: boolean): void;
  onGrannyHatch?(link: Link): void;
  grannyCrawl?(): void;
  say(kind: LineKind, who?: Granny): void;
  onCatch(): void;
  grannyStep(): void;
  dropTrap(x: number, z: number): void;
  fireShotgun(g: Granny): void;
  /** расстояние с учётом этажей */
  dist(ax: number, az: number, bx: number, bz: number): number;
  /** насколько хорошо бабка видит игрока (темнота, фонарик) */
  visionMul(): number;
}

export class Granny {
  group = new THREE.Group();
  x = 0;
  z = 0;
  yaw = 0;
  state: GState = 'patrol';
  alert = 0;
  sees = false;
  knowsHide = false;
  headY = 1.38;
  disabled = false;
  stunT = 0;
  isGrandpa: boolean;
  gunCd = 2.5;
  aimT = 0;
  private trapCd = 18;

  private path: number[] = [];
  private pi = 0;
  private tx = 0;
  private tz = 0;
  private exact = true;
  private hasTarget = false;
  private wait = 1.5;
  private time = 0;
  private lastSeen = -99;
  private lastKnown = { x: 0, z: 0 };
  private repath = 0;
  private percT = 0;
  private smoothT = 0;
  private doorWait = 0;
  private climbT = 0;
  private climbTo = -1;
  private crawlMode = false;
  private crawlAnimT = 0;
  private ventStepT = 0;
  private stuckT = 0;
  private stuckN = 0;
  private lastPos = { x: 0, z: 0 };
  private searchLeft = 0;
  private checked = false;
  private stepAcc = 0;
  private idleT = 20;
  private lastSay = -99;
  private phase = 0;
  private moving = false;
  private scare = false;
  private darkEyes = false;

  private body = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private stars = new THREE.Group();
  private footL!: THREE.Mesh;
  private footR!: THREE.Mesh;
  private mouth!: THREE.Mesh;
  private pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1216 });

  constructor(private w: GrannyWorld, kind: 'granny' | 'grandpa' = 'granny') {
    this.isGrandpa = kind === 'grandpa';
    this.buildModel();
    this.reset();
  }

  private buildModel() {
    if (this.isGrandpa) { this.buildGrandpaModel(); return; }
    const L = (c: number, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
    const skin = L(0xf0c7ad), dress = L(0x9460b0), apron = L(0xfff4e6), scarf = L(0xd6334c, { side: THREE.DoubleSide });
    const dark = L(0x3a2f35), wood = L(0xd9a86a), slipper = L(0xf08aa8), white = L(0xffffff), hair = L(0xdcdce4);
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      p.add(mesh);
      return mesh;
    };
    const b = this.body;
    add(b, new THREE.CylinderGeometry(0.17, 0.34, 0.98, 14), dress, 0, 0.6, 0);
    add(b, new THREE.SphereGeometry(0.23, 12, 10).scale(1, 0.85, 0.9), dress, 0, 1.1, 0);
    const ap = add(b, new THREE.BoxGeometry(0.32, 0.62, 0.03), apron, 0, 0.62, 0.262);
    ap.rotation.x = -0.17;
    add(b, new THREE.BoxGeometry(0.36, 0.05, 0.03), apron, 0, 0.94, 0.2);
    for (const [x, y] of [[-0.08, 0.7], [0.07, 0.55], [-0.03, 0.42], [0.1, 0.78]]) add(b, new THREE.SphereGeometry(0.022, 6, 5), L(0xe8537a), x, y, 0.262 + (0.62 - y) * 0.17);
    const h = this.head;
    h.position.set(0, this.headY, 0.04);
    add(h, new THREE.SphereGeometry(0.16, 14, 12), skin);
    add(h, new THREE.SphereGeometry(0.182, 16, 12, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9), scarf, 0, 0.01, -0.01);
    add(h, new THREE.SphereGeometry(0.05, 8, 6), scarf, 0, -0.16, 0.1);
    add(h, new THREE.SphereGeometry(0.06, 8, 6).scale(1.5, 0.4, 0.5), hair, 0, 0.128, 0.105);
    for (const s of [-1, 1]) {
      add(h, new THREE.SphereGeometry(0.036, 10, 8), white, s * 0.062, 0.02, 0.128);
      add(h, new THREE.SphereGeometry(0.016, 8, 6), this.pupilMat, s * 0.062, 0.02, 0.16);
      add(h, new THREE.TorusGeometry(0.05, 0.007, 6, 16), dark, s * 0.062, 0.02, 0.152);
      const br = add(h, new THREE.BoxGeometry(0.07, 0.014, 0.012), hair, s * 0.062, 0.088, 0.148);
      br.rotation.z = s * -0.38;
    }
    add(h, new THREE.BoxGeometry(0.03, 0.007, 0.007), dark, 0, 0.025, 0.158);
    add(h, new THREE.SphereGeometry(0.03, 8, 6), L(0xe3ad92), 0, -0.02, 0.158);
    this.mouth = add(h, new THREE.BoxGeometry(0.1, 0.014, 0.012), L(0x7a1028), 0, -0.082, 0.138);
    add(h, new THREE.BoxGeometry(0.07, 0.01, 0.006), white, 0, -0.078, 0.146);
    // звёздочки над головой при оглушении
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      add(this.stars, new THREE.OctahedronGeometry(0.045), starMat, Math.cos(a) * 0.24, 0.26, Math.sin(a) * 0.24);
    }
    this.stars.visible = false;
    h.add(this.stars);
    b.add(h);
    const armG = new THREE.CylinderGeometry(0.05, 0.042, 0.5, 8).translate(0, -0.25, 0);
    for (const [arm, s] of [[this.armL, -1], [this.armR, 1]] as [THREE.Group, number][]) {
      arm.position.set(s * 0.25, 1.2, 0);
      add(arm, armG, dress);
      add(arm, new THREE.SphereGeometry(0.055, 8, 6), skin, 0, -0.53, 0);
      arm.rotation.z = s * 0.12;
      b.add(arm);
    }
    const pin = new THREE.Group();
    pin.position.set(0, -0.55, 0.04);
    pin.rotation.x = Math.PI / 2 - 0.3;
    add(pin, new THREE.CylinderGeometry(0.038, 0.038, 0.4, 10), wood, 0, 0.15, 0);
    add(pin, new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), wood, 0, 0.15, 0);
    this.armR.add(pin);
    this.footL = add(b, new THREE.BoxGeometry(0.12, 0.07, 0.24), slipper, -0.1, 0.035, 0.05);
    this.footR = add(b, new THREE.BoxGeometry(0.12, 0.07, 0.24), slipper, 0.1, 0.035, 0.05);
    this.group.add(b);
  }

  private buildGrandpaModel() {
    const L = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const skin = L(0xe4bfa2), card = L(0x54748c), shirt = L(0xf2eee4), trouser = L(0x4a433f), hair = L(0xd8d6cf), cap = L(0x6a5746), dark = L(0x2b2528);
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      p.add(mesh);
      return mesh;
    };
    const b = this.body;
    for (const s of [-1, 1]) add(b, new THREE.BoxGeometry(0.16, 0.55, 0.18), trouser, s * 0.1, 0.31, 0);
    add(b, new THREE.BoxGeometry(0.5, 0.72, 0.32), card, 0, 0.88, 0);
    add(b, new THREE.BoxGeometry(0.18, 0.66, 0.02), shirt, 0, 0.9, 0.165);
    for (let y = 0.66; y < 1.15; y += 0.12) add(b, new THREE.SphereGeometry(0.014, 6, 4), dark, 0.05, y, 0.18);
    const h = this.head;
    h.position.set(0, this.headY + 0.02, 0.03);
    add(h, new THREE.SphereGeometry(0.165, 14, 12), skin);
    add(h, new THREE.SphereGeometry(0.13, 12, 10).scale(1, 0.85, 0.7), hair, 0, -0.075, 0.095); // борода
    add(h, new THREE.BoxGeometry(0.1, 0.035, 0.03), hair, 0, -0.04, 0.155);
    for (const s of [-1, 1]) {
      add(h, new THREE.SphereGeometry(0.032, 10, 8), L(0xffffff), s * 0.06, 0.03, 0.13);
      add(h, new THREE.SphereGeometry(0.016, 8, 6), this.pupilMat, s * 0.06, 0.03, 0.158);
      add(h, new THREE.TorusGeometry(0.047, 0.007, 6, 14), dark, s * 0.06, 0.03, 0.155);
      add(h, new THREE.BoxGeometry(0.075, 0.02, 0.016), hair, s * 0.06, 0.095, 0.145).rotation.z = s * -0.28;
    }
    add(h, new THREE.SphereGeometry(0.033, 8, 6), L(0xd9a88c), 0, -0.01, 0.165);
    this.mouth = add(h, new THREE.BoxGeometry(0.08, 0.016, 0.012), L(0x5d2c2c), 0, -0.075, 0.16);
    // кепка
    add(h, new THREE.CylinderGeometry(0.16, 0.175, 0.11, 12), cap, 0, 0.155, 0);
    add(h, new THREE.BoxGeometry(0.22, 0.025, 0.14), cap, 0, 0.12, 0.14);
    b.add(h);
    const armG = new THREE.CylinderGeometry(0.055, 0.048, 0.5, 8).translate(0, -0.25, 0);
    for (const [arm, s] of [[this.armL, -1], [this.armR, 1]] as [THREE.Group, number][]) {
      arm.position.set(s * 0.29, 1.18, 0);
      add(arm, armG, card);
      add(arm, new THREE.SphereGeometry(0.052, 8, 6), skin, 0, -0.52, 0);
      b.add(arm);
    }
    // дробовик поперёк рук
    const gun = new THREE.Group();
    gun.position.set(0.02, -0.52, 0.12);
    add(gun, new THREE.BoxGeometry(0.09, 0.11, 0.32), cap, 0, -0.02, -0.1);
    add(gun, new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8).rotateX(Math.PI / 2), L(0x3b4048), -0.02, 0.02, 0.28);
    add(gun, new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8).rotateX(Math.PI / 2), L(0x3b4048), 0.02, 0.02, 0.28);
    gun.rotation.x = 0.2;
    this.armR.add(gun);
    this.footL = add(b, new THREE.BoxGeometry(0.14, 0.08, 0.25), dark, -0.1, 0.04, 0.04);
    this.footR = add(b, new THREE.BoxGeometry(0.14, 0.08, 0.25), dark, 0.1, 0.04, 0.04);
    this.group.add(b);
  }

  reset() {
    const c = this.w.house.grannyCell;
    [this.x, this.z] = this.center(c);
    this.state = 'patrol';
    this.alert = 0;
    this.sees = false;
    this.knowsHide = false;
    this.hasTarget = false;
    this.wait = 2.5;
    this.lastSeen = -99;
    this.climbT = 0;
    this.crawlMode = false;
    this.crawlAnimT = 0;
    this.ventStepT = 0;
    this.stunT = 0;
    this.stars.visible = false;
    this.gunCd = 2.5;
    this.aimT = 0;
    this.trapCd = 16;
    this.setScare(false);
    this.sync();
  }

  setScare(on: boolean) {
    this.scare = on;
    this.pupilMat.color.set(on ? 0xff1030 : this.darkEyes ? 0xff5a3a : 0x1a1216);
    this.mouth.scale.set(on ? 1.15 : 1, on ? 7 : 1, 1);
    this.mouth.position.y = on ? -0.1 : -0.082;
  }

  /** В темноте глаза бабки светятся */
  setDark(on: boolean) {
    this.darkEyes = on;
    this.setScare(this.scare);
  }

  get cellNow() {
    return this.cell(this.x, this.z);
  }
  get level() {
    return this.w.house.cellLevel[this.cellNow];
  }

  private cell(x: number, z: number) {
    const h = this.w.house;
    return Math.min(h.h - 1, Math.max(0, Math.floor(z / CS))) * h.w + Math.min(h.w - 1, Math.max(0, Math.floor(x / CS)));
  }
  private center(c: number): [number, number] {
    return [((c % this.w.house.w) + 0.5) * CS, (Math.floor(c / this.w.house.w) + 0.5) * CS];
  }

  private setTarget(x: number, z: number) {
    this.tx = x;
    this.tz = z;
    this.hasTarget = true;
    const h = this.w.house;
    const from = this.cellNow, to = this.cell(x, z);
    const { dist, prev } = bfs(h, from, 'granny', to);
    let goal = to;
    this.exact = true;
    if (dist[to] < 0) {
      let bd = Infinity;
      goal = from;
      for (let i = 0; i < dist.length; i++) {
        if (dist[i] < 0) continue;
        const [cx, cz] = this.center(i);
        const d = Math.hypot(cx - x, cz - z);
        if (d < bd) { bd = d; goal = i; }
      }
      this.exact = false;
    }
    this.path = [];
    for (let c = goal; c >= 0; c = prev[c]) this.path.push(c);
    this.path.reverse();
    this.pi = Math.min(1, this.path.length - 1);
    this.smoothT = 0;
  }

  private edgeBetween(a: number, b: number): Edge | undefined {
    const h = this.w.house;
    const ax = a % h.w, az = Math.floor(a / h.w), bx = b % h.w, bz = Math.floor(b / h.w);
    for (let d = 0; d < 4; d++) if (ax + DIRS[d][0] === bx && az + DIRS[d][1] === bz) return h.edges.get(edgeOf(ax, az, d));
    return undefined;
  }

  private canUseHatches(): boolean {
    return !this.isGrandpa && this.w.version === '1.2' && this.w.diff.id === 'extreme';
  }

  private findLinkBetween(a: number, b: number): Link | undefined {
    const ls = this.w.house.linkAt.get(a);
    return ls?.find((l) => l.a === b || l.b === b);
  }

  private isStairs(a: number, b: number): boolean {
    const l = this.findLinkBetween(a, b);
    return !!l && l.kind === 'stairs';
  }

  private isHatch(a: number, b: number): Link | undefined {
    const l = this.findLinkBetween(a, b);
    if (!l || l.kind !== 'hatch') return undefined;
    if (l.lockedBy && !l.unlocked) return undefined;
    // Опущенная лестница на чердак и открытый люк в темницу доступны Бабуле на любой сложности
    if (l.grannyOk && l.found) return l;
    if (!this.canUseHatches()) return undefined;
    return l;
  }

  private isCrawlEdge(a: number, b: number): Edge | undefined {
    if (!this.canUseHatches()) return undefined;
    const e = this.edgeBetween(a, b);
    return e && (e.type === 'vent' || e.type === 'grate') ? e : undefined;
  }

  private walkSpeed() { return this.isGrandpa ? this.w.diff.grannyWalk * 0.68 : this.w.diff.grannyWalk; }
  private chaseSpeed() { return this.isGrandpa ? this.w.diff.grannyChase * 0.72 : this.w.diff.grannyChase; }
  private viewRange() { return this.isGrandpa ? Math.max(15, this.w.diff.viewDist * 1.15) : this.w.diff.viewDist; }

  /** true — дошла до цели */
  private follow(dt: number, speed: number): boolean {
    this.moving = false;
    if (this.doorWait > 0) { this.doorWait -= dt; return false; }
    const ph = this.w.physics;
    const cur = this.cellNow;
    const last = this.path.length - 1;
    if (this.pi > 0 && this.pi <= last) {
      const prevCell = this.path[this.pi - 1], nextCell = this.path[this.pi];
      if (this.isStairs(prevCell, nextCell)) {
        // лестница на другой этаж
        this.climbT = 1.1;
        this.climbTo = nextCell;
        this.crawlMode = false;
        return false;
      }
      const hatch = this.isHatch(prevCell, nextCell);
      if (hatch && Math.hypot(this.x - this.center(prevCell)[0], this.z - this.center(prevCell)[1]) < 0.72) {
        // v1.2 Кошмар: бабка залезает в люк и пролезает на другой этаж!
        this.climbT = 1.4;
        this.climbTo = nextCell;
        this.crawlMode = true;
        this.crawlAnimT = 2.6;
        this.w.onGrannyHatch?.(hatch);
        this.w.grannyCrawl?.();
        if (this.w.dist(this.x, this.z, this.w.player.x, this.w.player.z) < 15) this.say('hatch', true);
        return false;
      }
      const crawlE = this.isCrawlEdge(prevCell, nextCell);
      if (crawlE && !this.crawlMode) {
        const fr = edgeFrame(crawlE);
        if (Math.hypot(fr.x - this.x, fr.z - this.z) < 1.45) {
          if (crawlE.type === 'grate' && !crawlE.open) {
            crawlE.locked = false;
            const side = (this.x - fr.x) * fr.nx + (this.z - fr.z) * fr.nz > 0 ? 1 : -1;
            this.w.openEdge(crawlE, side, true);
          }
          this.crawlMode = true;
          this.ventStepT = 0.85;
          this.crawlAnimT = 2.3;
          this.w.grannyCrawl?.();
          if (this.w.dist(this.x, this.z, this.w.player.x, this.w.player.z) < 15) this.say('hatch', true);
          return false;
        }
      }
    }
    if (this.ventStepT > 0) {
      this.ventStepT -= dt;
      this.crawlMode = true;
      if (this.ventStepT <= 0) {
        const targetCell = this.pi <= last ? this.path[this.pi] : cur;
        [this.x, this.z] = this.center(targetCell);
        this.pi = Math.min(last, this.pi + 1);
        this.w.grannyStep();
      }
      return false;
    }
    if (this.pi <= last) {
      const a = this.pi > 0 ? this.path[this.pi - 1] : cur;
      const e = this.edgeBetween(a, this.path[this.pi]);
      if (e && (e.type === 'door' || e.type === 'locked' || e.type === 'shelf' || e.type === 'carpet' || e.type === 'boarded' || e.type === 'clockpass' || e.type === 'fridgepass') && !e.open && !e.locked) {
        const fr = edgeFrame(e);
        if (Math.hypot(fr.x - this.x, fr.z - this.z) < 1.6) {
          const side = (this.x - fr.x) * fr.nx + (this.z - fr.z) * fr.nz > 0 ? 1 : -1;
          this.w.openEdge(e, side, true);
          this.doorWait = 0.45;
          return false;
        }
      }
    }
    this.smoothT -= dt;
    if (this.smoothT <= 0 && !this.crawlMode) {
      this.smoothT = 0.2;
      for (let j = Math.min(last, this.pi + 3); j > this.pi; j--) {
        if (this.pi > 0 && (this.isHatch(this.path[this.pi - 1], this.path[this.pi]) || this.isCrawlEdge(this.path[this.pi - 1], this.path[this.pi]))) break;
        const [wx, wz] = this.center(this.path[j]);
        if (Math.abs(wx - this.x) + Math.abs(wz - this.z) < 12 && ph.walkClear(this.x, this.z, wx, wz, 0.3)) { this.pi = j; break; }
      }
    }
    let wx: number, wz: number, final = false;
    if (this.pi >= last && (!this.exact || cur === this.path[last] || ph.walkClear(this.x, this.z, this.tx, this.tz, 0.28))) {
      final = true;
      if (this.exact) { wx = this.tx; wz = this.tz; } else [wx, wz] = this.center(this.path[last]);
    } else [wx, wz] = this.center(this.path[Math.min(this.pi, last)]);
    const dx = wx - this.x, dz = wz - this.z, d = Math.hypot(dx, dz);
    if (d < (final ? 0.4 : 0.28)) {
      if (final) { this.crawlMode = false; return true; }
      this.pi++;
      if (this.pi > last) this.crawlMode = false;
      return false;
    }
    const step = Math.min(d, (this.crawlMode ? speed * 0.85 : speed) * dt);
    const ox = this.x, oz = this.z;
    this.x += (dx / d) * step;
    this.z += (dz / d) * step;
    ph.resolve(this, 0.27, this.crawlMode);
    const moved = Math.hypot(this.x - ox, this.z - oz);
    this.stepAcc += moved;
    this.phase += moved * 5.2;
    this.moving = true;
    const ty = Math.atan2(dx, dz);
    let dy = ty - this.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * Math.min(1, dt * 9);
    this.stuckT += dt;
    if (this.stuckT > 1.2) {
      if (Math.hypot(this.x - this.lastPos.x, this.z - this.lastPos.z) < 0.2) {
        this.stuckN++;
        if (this.stuckN >= 2) { [this.x, this.z] = this.center(cur); this.stuckN = 0; }
        this.setTarget(this.tx, this.tz);
        if (final && !this.exact) return true;
        if (final && this.stuckN === 0) return true;
      } else this.stuckN = 0;
      this.stuckT = 0;
      this.lastPos.x = this.x;
      this.lastPos.z = this.z;
    }
    return false;
  }

  private canSee(): boolean {
    const p = this.w.player;
    if (p.hidden) return this.knowsHide;
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
    const vm = this.isGrandpa ? 1.05 : this.w.visionMul();
    if (d > this.viewRange() * vm * (p.crouch ? 0.7 : 1)) return false;
    if (d > 1.7 && (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d < (this.isGrandpa ? -0.05 : 0.3)) return false;
    return this.w.physics.los(this.x, this.z, p.x, p.z, p.crouch ? 0.75 : 1.5);
  }

  private say(kind: LineKind, force = false) {
    if (!force && this.time - this.lastSay < 5) return;
    this.lastSay = this.time;
    this.w.say(kind, this);
  }

  hear(x: number, z: number, r: number, kind: LineKind = 'hear') {
    if (this.isGrandpa || this.disabled || this.state === 'chase' || this.state === 'stunned' || this.scare) return;
    if (this.w.dist(x, z, this.x, this.z) > r) return;
    this.lastKnown.x = x;
    this.lastKnown.z = z;
    this.state = 'investigate';
    this.wait = 0;
    this.alert = Math.max(this.alert, 0.45);
    this.setTarget(x, z);
    this.say(kind, kind !== 'hear');
  }

  /** Игрок залез в шкаф: видела ли она это? */
  onPlayerHide() {
    this.knowsHide = !this.disabled && this.state === 'chase' && this.time - this.lastSeen < 1.1;
  }

  /** Игрок ушёл на другой этаж у неё на глазах — она знает, куда */
  followTo(x: number, z: number) {
    if (this.state !== 'chase') return;
    this.lastKnown.x = x;
    this.lastKnown.z = z;
    this.lastSeen = this.time - 1;
    this.repath = 0;
  }

  /** Попадание из арбалета */
  stun(t: number) {
    if (this.disabled || this.scare) return;
    this.state = 'stunned';
    this.stunT = t;
    this.alert = 0;
    this.sees = false;
    this.knowsHide = false;
    this.climbT = 0;
    this.ventStepT = 0;
    this.crawlMode = false;
    this.crawlAnimT = 0;
    this.stars.visible = true;
    this.say('stun', true);
  }

  private toSearch() {
    this.state = 'search';
    this.searchLeft = 2;
    this.checked = false;
    this.wait = 0;
    this.knowsHide = false;
    this.setTarget(this.lastKnown.x, this.lastKnown.z);
    this.say('lost');
  }

  private pickNear(x: number, z: number, maxD: number): boolean {
    const h = this.w.house;
    const { dist } = bfs(h, this.cellNow, 'granny');
    const c: number[] = [];
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < 1 || h.blocked[i]) continue;
      const [cx, cz] = this.center(i);
      if (Math.hypot(cx - x, cz - z) <= maxD) c.push(i);
    }
    if (!c.length) return false;
    const [cx, cz] = this.center(c[Math.floor(Math.random() * c.length)]);
    this.setTarget(cx + (Math.random() - 0.5) * 0.6, cz + (Math.random() - 0.5) * 0.6);
    return true;
  }

  update(dt: number) {
    if (this.disabled) return;
    this.time += dt;
    const p = this.w.player, diff = this.w.diff;
    this.gunCd = Math.max(0, this.gunCd - dt);
    if (!this.isGrandpa && this.state === 'patrol' && this.w.dropTrap) {
      this.trapCd -= dt;
      if (this.trapCd <= 0) {
        this.trapCd = diff.id === 'easy' ? 38 + Math.random() * 14 : diff.id === 'hard' ? 20 + Math.random() * 8 : diff.id === 'extreme' ? 14 + Math.random() * 6 : 25 + Math.random() * 10;
        if (this.moving) this.w.dropTrap(this.x, this.z);
      }
    }

    if (this.state === 'stunned') {
      this.stunT -= dt;
      this.moving = false;
      if (this.stunT <= 0) {
        this.stunT = 0;
        this.stars.visible = false;
        this.state = 'search';
        this.searchLeft = 2;
        this.checked = false;
        this.hasTarget = false;
        this.wait = 1.2;
        this.lastKnown.x = this.x;
        this.lastKnown.z = this.z;
        this.say('angry', true);
      }
      this.animate(dt);
      this.sync();
      return;
    }
    if (this.crawlAnimT > 0 && this.climbT <= 0 && this.ventStepT <= 0) {
      this.crawlAnimT = Math.max(0, this.crawlAnimT - dt);
      if (this.crawlAnimT <= 0) this.crawlMode = false;
    }
    if (this.climbT > 0) {
      this.climbT -= dt;
      this.moving = false;
      if (this.climbT <= 0) {
        [this.x, this.z] = this.center(this.climbTo);
        this.lastPos.x = this.x;
        this.lastPos.z = this.z;
        this.stuckT = 0;
        if (this.hasTarget) this.setTarget(this.tx, this.tz);
        this.w.grannyStep();
      }
      this.animate(dt);
      this.sync();
      return;
    }

    const d = Math.hypot(p.x - this.x, p.z - this.z);
    this.percT -= dt;
    if (this.percT <= 0) { this.percT = 0.1; this.sees = this.canSee(); }
    if (this.sees) {
      this.lastSeen = this.time;
      this.lastKnown.x = p.x;
      this.lastKnown.z = p.z;
      if (this.state !== 'chase') {
        this.alert += dt * diff.detectRate * (1 + 3 * (1 - Math.min(1, d / diff.viewDist)));
        if (this.alert >= 1 || d < 2) {
          this.state = 'chase';
          this.repath = 0;
          this.say('spot', true);
        }
      }
    } else if (this.state !== 'chase') this.alert = Math.max(0, this.alert - dt * 0.35);

    this.moving = false;
    if (this.isGrandpa && this.climbT <= 0) {
      if (this.aimT > 0) {
        this.aimT += dt;
        const ty = Math.atan2(p.x - this.x, p.z - this.z);
        let dy = ty - this.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        this.yaw += dy * Math.min(1, dt * 10);
        if (this.aimT >= 0.95) {
          this.aimT = 0;
          this.gunCd = diff.id === 'hard' || diff.id === 'extreme' ? 4.2 : 5.5;
          this.w.fireShotgun(this);
        }
        this.animate(dt);
        this.sync();
        return;
      }
      if (this.gunCd <= 0 && this.sees && d < 15) {
        this.aimT = 0.01;
        this.say('hear', true);
      }
    }
    switch (this.state) {
      case 'chase': {
        this.alert = 1;
        const since = this.time - this.lastSeen;
        if ((p.hidden && !this.knowsHide && since > 0.5) || since > diff.loseTime) { this.toSearch(); break; }
        const tx = since < 0.9 ? p.x : this.lastKnown.x, tz = since < 0.9 ? p.z : this.lastKnown.z;
        this.repath -= dt;
        if (this.repath <= 0) { this.repath = 0.3; this.setTarget(tx, tz); }
        if (this.follow(dt, this.chaseSpeed()) && since > 0.9) this.toSearch();
        break;
      }
      case 'investigate':
        if (this.follow(dt, this.walkSpeed() * 1.25)) {
          this.state = 'search';
          this.searchLeft = 1;
          this.checked = false;
          this.hasTarget = false;
          this.wait = 2.2;
        }
        break;
      case 'search':
        if (this.wait > 0) {
          this.wait -= dt;
          this.yaw += Math.sin(this.time * 2.2) * dt * 1.6;
          if (!this.checked && p.hidden && d < 6 && this.wait < 1) {
            this.checked = true;
            if (Math.random() < diff.checkHide) {
              this.knowsHide = true;
              this.state = 'chase';
              this.lastSeen = this.time;
              this.repath = 0;
              this.say('hide', true);
            }
          }
          break;
        }
        if (!this.hasTarget) {
          if (this.searchLeft-- <= 0 || !this.pickNear(this.lastKnown.x, this.lastKnown.z, 5.5)) {
            this.state = 'patrol';
            this.hasTarget = false;
            this.wait = 0.5;
          }
        } else if (this.follow(dt, this.walkSpeed() * 1.15)) {
          this.hasTarget = false;
          this.wait = 1.8;
        }
        break;
      case 'patrol':
        this.idleT -= dt;
        if (this.idleT <= 0) { this.idleT = 22 + Math.random() * 25; this.say('idle'); }
        if (this.wait > 0) {
          this.wait -= dt;
          this.yaw += Math.sin(this.time * 1.7) * dt * 1.1;
          break;
        }
        if (!this.hasTarget) {
          const hunt = Math.random() < diff.hunt;
          if (!(hunt && this.pickNear(p.x, p.z, 6)) && !this.pickNear(this.x, this.z, 999)) this.wait = 1;
        } else if (this.follow(dt, this.walkSpeed())) {
          this.hasTarget = false;
          this.wait = 0.8 + Math.random() * 2;
        }
        break;
    }

    if (this.stepAcc > 0.8) { this.stepAcc = 0; this.w.grannyStep(); }
    if (!p.hidden && d < 0.95 && (this.state === 'chase' || this.sees) && this.w.physics.los(this.x, this.z, p.x, p.z, 1.5)) this.w.onCatch();
    else if (p.hidden && this.knowsHide && this.state === 'chase' && d < 1.45) this.w.onCatch();
    this.animate(dt);
    this.sync();
  }

  headPos(out: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.head.getWorldPosition(out);
  }

  placeAt(x: number, z: number) { this.x = x; this.z = z; this.sync(); }

  faceTo(x: number, z: number) {
    this.yaw = Math.atan2(x - this.x, z - this.z);
    this.sync();
  }

  animate(dt: number) {
    const stunned = this.state === 'stunned';
    const chase = (this.state === 'chase' || this.scare) && !stunned;
    const crawling = !stunned && (this.crawlAnimT > 0 || this.ventStepT > 0 || (this.climbT > 0 && this.crawlAnimT > 0));
    const sw = Math.sin(this.phase);
    const amp = this.moving ? 1 : 0;
    this.footL.position.z = 0.05 + sw * 0.13 * amp;
    this.footR.position.z = 0.05 - sw * 0.13 * amp;
    const targetY = crawling ? -0.48 + Math.abs(sw) * 0.03 : Math.abs(sw) * 0.03 * amp;
    this.body.position.y += (targetY - this.body.position.y) * Math.min(1, dt * 9);
    const lean = crawling ? 0.92 : stunned ? -0.22 + Math.sin(this.time * 3) * 0.06 : this.scare ? 0.1 : chase ? 0.2 : 0.09;
    this.body.rotation.x += (lean - this.body.rotation.x) * Math.min(1, dt * 7);
    this.body.rotation.z = stunned ? Math.sin(this.time * 2.3) * 0.08 : 0;
    this.armL.rotation.x = this.isGrandpa ? -1.35 + (this.aimT > 0 ? -0.15 : 0) : stunned ? 0.2 : sw * 0.5 * amp;
    if (this.isGrandpa) { this.armL.rotation.z = -0.25; this.armR.rotation.z = 0.28; }
    const raise = this.isGrandpa ? -1.4 + (this.aimT > 0 ? Math.sin(this.time * 40) * 0.04 : 0) : stunned ? 0.3 : this.scare ? -2.7 + Math.sin(this.time * 30) * 0.12 : chase ? -2.3 + Math.sin(this.phase * 2) * 0.25 : -sw * 0.5 * amp - 0.25;
    this.armR.rotation.x += (raise - this.armR.rotation.x) * Math.min(1, dt * 10);
    const look = this.scare || stunned ? 0 : !this.moving ? Math.sin(this.time * 0.9) * 0.55 : 0;
    this.head.rotation.y += (look - this.head.rotation.y) * Math.min(1, dt * 4);
    this.head.rotation.z = this.scare ? Math.sin(this.time * 40) * 0.08 : stunned ? Math.sin(this.time * 4) * 0.25 : 0;
    if (stunned) this.stars.rotation.y += dt * 5;
    if (this.scare) this.time += dt;
  }

  private sync() {
    const lv = this.w.house.levels[this.level];
    this.group.position.set(this.x, lv ? lv.y : 0, this.z);
    this.group.rotation.y = this.yaw;
  }
}
