import * as THREE from 'three';
import { CS, WH, DIFFICULTIES, SIZES, Difficulty, ITEM_INFO, ItemKind, Settings, ROUTES, ROUTE_ORDER, ROUTE_ORDER_11, ROUTE_ORDER_12, ROUTE_ORDER_MANSION, RouteId, LOUD_ITEMS } from './config';
import { generateHouse, House, Edge, Furn, Item, TrapDef, edgeFrame, DIRS, edgeOf, ExitDef, Link, bfs } from './generator';
import { generateMansion } from './mansion';
import { buildHouse, Built, makeItemMesh, makeJamRemainsMesh } from './builder';
import { buildDog } from './furniture';
import { setTextureQuality } from './textures';
import { Granny, LINES, LineKind, GrannyWorld } from './granny';
import { Physics } from './physics';
import { Sound } from './audio';

export type Phase = 'intro' | 'playing' | 'paused' | 'safe' | 'note' | 'scare' | 'caught' | 'escape' | 'won' | 'lost';

export interface HudState {
  phase: Phase;
  day: number;
  maxDays: number;
  prompt: string | null;
  canUse: boolean;
  redAim: boolean;
  inv: { kind: ItemKind; n: number }[];
  sel: number;
  stamina: number;
  msg: string | null;
  msgId: number;
  sub: string | null;
  alert: number;
  mode: 'calm' | 'hear' | 'chase';
  hidden: boolean;
  hideKind: 'wardrobe' | 'bed' | null;
  crouch: boolean;
  room: string;
  level: string;
  routes: { id: RouteId; needs: { kind: ItemKind; done: boolean; have: boolean }[] }[];
  time: number;
  catchLine: string;
  noise: number;
  seed: string;
  diffName: string;
  sizeName: string;
  near: number;
  locked: boolean;
  granny: boolean;
  grandpa: boolean;
  dark: boolean;
  light: boolean;
  flashDead: boolean;
  version: '1.0' | '1.1' | '1.2';
  fadeId: number;
  hasBow: boolean;
  bolts: number;
  flares: number;
  reload: number;
  stunned: number;
  boost: number;
  candle: number;
  charm: number;
  wonRoute: RouteId | null;
  trapCaught: boolean;
  trapProgress: number;
  secretWon: boolean;
  raftWon: boolean;
  dogState: 'none' | 'patrol' | 'chase' | 'to_jam' | 'eating';
  dogJamLeft: number;
  safeOpened: boolean;
  hasSafeNote: boolean;
}

interface TrapObj { id: number; x: number; z: number; lv: number; armed: boolean; done: boolean; group: THREE.Group; pick: THREE.Mesh; jawL: THREE.Object3D; jawR: THREE.Object3D; openT: number }
interface JamDrop { x: number; z: number; lv: number; ttl: number; eaten: boolean; mesh: THREE.Object3D }
interface DogObj {
  group: THREE.Group;
  head: THREE.Object3D;
  tail: THREE.Object3D;
  legs: THREE.Object3D[];
  x: number;
  z: number;
  yaw: number;
  level: number;
  homeX: number;
  homeZ: number;
  state: 'patrol' | 'chase' | 'to_jam' | 'eating';
  jamTarget: JamDrop | null;
  eatT: number;
  barkCd: number;
  eatSndCd: number;
  patrolX: number;
  patrolZ: number;
  patrolWait: number;
  phase: number;
}

const FNAME: Record<string, string> = {
  nightstand: 'тумбочку', dresser: 'комод', counter: 'ящик стола', fridge: 'холодильник', chest: 'сундук', desk: 'ящик стола',
  workbench: 'ящик верстака', safe: 'сейф', m_sarcophagus: 'саркофаг', m_draped: 'укрытие',
};
const EMPTY = ['Пусто. Только нафталин.', 'Носки. Вязаные. Колючие.', 'Старые квитанции за свет.', 'Пусто.', 'Пакет с пакетами.', 'Пуговицы. Сотни пуговиц.', 'Ржавые гвозди и изолента.'];
const EMPTY_FRIDGE = ['Холодец. Он смотрит на тебя.', 'Кастрюля борща на неделю.', 'Только маринованные огурцы.'];
const BOOKS = ['Просто книги. «Справочник огородника».', 'Пыльные тома. Ничего интересного.', '«1000 рецептов из кабачков». Жуть.', 'Подшивка журнала «Здоровье» за 1987 год.'];
const PICKUP_HINT: Partial<Record<ItemKind, string>> = {
  jam: ' — выбери в руке и нажми ПКМ, чтобы бросить',
  pie: ' — выбери в руке и съешь на ПКМ',
  crossbow: ' — выбери в руке и стреляй на ПКМ',
  bolt: ' — заряд для арбалета',
  bronze_key: ' — отпирает люк на крыше особняка (ЛКМ, ключ в руке)',
  bell: ' — брось (ПКМ): звон несколько секунд привлекает бабку в точку падения',
  gem: ' — слеза графини: вставляется в глаз статуи в склепе (ЛКМ)',
  oil: ' — наведи на дверь или люк и нажми ПКМ: петли станут бесшумными',
  plank: ' — доска-мостик для пролома на террасе крыши',
  rope_ladder: ' — верёвочная лестница по стене особняка вниз',
  lockpick: ' — вскрывает один любой замок или сундук без ключа (ЛКМ, одноразово)',
  smoke: ' — дымовая шашка: ПКМ бросить, чтобы оглушить бабку рядом',
  candle: ' — зажги на ПКМ: 25 секунд ровного света',
  charm: ' — активируй на ПКМ: 15 секунд тишины и бега без усталости',
  board: ' — ПКМ по провалу в полу: доска ляжет вдоль прохода',
  pickaxe: ' — разбивает каменную плиту в склепе',
  rope: ' — канат для спуска в тайном ходе',
  scissors: ' — ПКМ по растяжке: перерезают леску; многоразовые',
  flaregun: ' — ракетница: ПКМ, оглушение дольше арбалета; нужны сигнальные ракеты',
  flare: ' — боеприпас для ракетницы',
  lift_key: ' — открывает камеру лифта', gear:' — шестерня для гидравлического лифта', fuse:' — предохранитель лифта',
  lens:' — кварцевая линза: активирует зеркало в секретной галерее', salt:' — нейтрализует газовую плиту (ПКМ)',
  screwdriver: ' — откручивает винтовые люки (ЛКМ)',
  chestkey: ' — открывает один сундук (ЛКМ)',
  hammer: ' — сбивает доски (ЛКМ)',
  shed_key: ' — открывает дверь сарая во дворе (ЛКМ, ключ в руке)',
  crank: ' — ставится на колодец во дворе (ЛКМ), чтобы поднять ведро',
  coal: ' — топливо для старого паровоза',
  loco_key: ' — ключ, которым заводят паровоз',
  regulator: ' — рычаг, без которого паровоз не тронется',
  depot_key: ' — отпирает запертый люк (ЛКМ, ключ в руке)',
  shovel: ' — раскапывает грядки во дворе и кучи земли в канализации (ЛКМ)',
  safe_note: ' — пароль для сейфа в темнице (читается на месте, в инвентарь не берётся)',
  raft_planks: ' — доски для настила недостроенного плота в канализации',
  raft_rope: ' — канат, чтобы стянуть брёвна плота',
  raft_sail: ' — парус для плота на подземной реке',
  sewer_key: ' — отпирает замок люка в потайной комнате темницы (ЛКМ, ключ в руке)',
};
const GPA_LINES: Partial<Record<LineKind, string[]>> = {
  spot: ['Стоять, шельма!', 'Вот и попался, голубчик.', 'Сбился с дорожки — сейчас я тебя найду.', 'А ты шустрый.'],
  lost: ['Куда скрылся?..', 'Ладно, сам выйдешь — за капканом.', 'Спрячься-хитрец.'],
  hear: ['Стой. Слышу!', 'Стоять, внучок!', 'Не дёргайся.'],
  idle: ['Хм... варенье...', 'Ох, колени...', 'Ружьё при мне.'],
  catch: ['Дробовик не промахнулся!', 'Пороху у меня хватает.', 'Попался на мушку!'],
  stun: ['Вот засада...', 'Кто у старика отобрал прицел?'],
  angry: ['Сейчас я разозлился!', 'Погоди... вот проснусь!'],
};
const CENTER = new THREE.Vector2(0, 0);
const EYE = 1.6, EYE_CROUCH = 0.62, EYE_BED = 0.24, R = 0.28, FLASH = 14, TRAP_TIME = 2.0;

export class Game {
  house: House;
  get version(): '1.0' | '1.1' | '1.2' { return this.settings.version; }
  diff: Difficulty;
  physics: Physics;
  phase: Phase = 'intro';
  player = { x: 0, z: 0, yaw: 0, pitch: 0, eye: EYE, crouch: false, hidden: null as Furn | null, stamina: 1, tired: false };
  granny: Granny;
  grandpa: Granny | null = null;
  day = 1;
  time = 0;
  level = 0;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private built: Built;
  private sound = new Sound();
  private flash: THREE.SpotLight;
  private flashFill: THREE.PointLight;
  private hand: THREE.Group;
  private handKind: ItemKind | null = null;
  private handMats: Record<string, THREE.Material> | null = null;
  private handBaseY = -0.2;
  private crawlHint = false;
  private flashOn = true;
  private flashGlitchT = 26;
  private flashWarnT = 0;
  private flashDeadT = 0;
  private fridgeScrapeT = 0;
  private inspected = new Set<number>();
  private raf = 0;
  private last = 0;
  private keys: Record<string, boolean> = {};
  private locked = false;
  private drag = false;
  private holding = false;
  private touchMove = { x: 0, y: 0 };
  private touchRun = false;
  private vx = 0;
  private vz = 0;
  private bob = 0;
  private stepAcc = 0;
  private cell = -1;
  private inv: ItemKind[] = [];
  private order: ItemKind[] = [];
  private sel = 0;
  private exitDone: Record<RouteId, Set<ItemKind>> = { door: new Set(), car: new Set(), tunnel: new Set(), train: new Set(), raft: new Set(), roof: new Set(), crypt: new Set(), lift: new Set() };
  private escDef: ExitDef | null = null;
  private escV = 0;
  private wonRoute: RouteId | null = null;
  private target: Record<string, unknown> | null = null;
  private ray = new THREE.Raycaster();
  private frameN = 0;
  private msg: string | null = null;
  private msgId = 0;
  private msgT = 0;
  private sub: string | null = null;
  private subT = 0;
  private catchLine = '';
  private scareEnemy: Granny;
  private dogScare = false;
  private safeNoteKnown = false;
  private noiseLevel = 0;
  private hudT = 0;
  private hbT = 0;
  private scareT = 0;
  private hideYaw = 0;
  private tvT = 0;
  private creakT = 0;
  private reloadT = 0;
  private boostT = 0;
  private candleT = 0;
  private charmT = 0;
  /** Часть 2: после обвала, удара маятника или газа приходится ползти (бег недоступен) */
  private slowT = 0;
  private fadeId = 0;
  private roomName = '';
  private thrown: { mesh: THREE.Object3D; t: number; fx: number; fy: number; fz: number; tx: number; tz: number; lv: number; smoke?: boolean; decoy?: 'bell' | 'gem' }[] = [];
  /** Часть 2: звонящие приманки (колокола) — привлекают бабку в точку падения */
  private ringers: { x: number; z: number; lv: number; left: number; acc: number }[] = [];
  private jamDrops: JamDrop[] = [];
  private dog: DogObj | null = null;
  private dogSlowT = 0;
  private bolts: { mesh: THREE.Object3D; from: THREE.Vector3; dir: THREE.Vector3; range: number; t: number; hit: boolean; kind?: 'bolt'|'flare' }[] = [];
  private trapInside = new Set<number>();
  private pellets: { line: THREE.Line; t: number }[] = [];
  private traps: TrapObj[] = [];
  private trapped: TrapObj | null = null;
  private trapProgress = 0;
  private wellHasCrank = false;
  private wellRaising = false;
  private wellRaised = false;
  private wellT = 0;
  private locoDone = new Set<ItemKind>();
  private locoEsc = false;
  private raftEsc = false;
  private secretWon = false;
  private locoWhistled = false;
  private outdoors = false;
  private visitedSecretLevels = new Set<number>();
  private trapPlateMat = new THREE.MeshLambertMaterial({ color: 0x3f4752 });
  private trapJawMat = new THREE.MeshLambertMaterial({ color: 0x9aa5ad });
  private disposed = false;
  private tmpV = new THREE.Vector3();
  private portals: Edge[][] = [];
  private frameMs = 16;
  private frameCount = 0;
  private pixelRatio = 1;
  private cleanup: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private settings: Settings, private onHud: (h: HudState) => void) {
    this.diff = DIFFICULTIES[settings.difficulty];
    this.house = settings.part === 2
      ? generateMansion(settings.seed, this.diff, settings.size)
      : generateHouse(settings.seed, this.diff, SIZES[settings.size], settings.floor2, settings.version !== '1.0', settings.version === '1.2');
    let soft = false;
    try {
      const probe = document.createElement('canvas').getContext('webgl');
      const ext = probe?.getExtension('WEBGL_debug_renderer_info');
      if (probe && ext) soft = /swiftshader|llvmpipe|software|basic render/i.test(String(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL)));
      probe?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { /* не страшно */ }
    setTextureQuality(soft);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !soft, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.scene.background = new THREE.Color(0xbfe4fa);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.12, 120);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    // приглушённый, менее дальний фонарик с узким лучом
    this.flash = new THREE.SpotLight(0xfff0d4, 0, 13.5, 0.44, 0.72, 1.45);
    this.flash.position.set(0.1, -0.06, 0.02);
    this.flash.target.position.set(0, -0.04, -1);
    this.flashFill = new THREE.PointLight(0xffe8c4, 0, 2.4, 1.5);
    this.flashFill.position.set(0, -0.2, -0.3);
    this.camera.add(this.flash, this.flash.target, this.flashFill);

    this.built = buildHouse(this.house, this.diff.id === 'easy' || this.diff.id === 'peaceful');
    this.physics = this.built.physics;
    this.scene.add(this.built.root);
    if (settings.version === '1.2' && this.house.yard) this.createDog();
    // предмет в руке: показываем выбранный в инвентаре слот
    this.hand = new THREE.Group();
    this.hand.visible = false;
    this.camera.add(this.hand);

    this.portals = this.house.rooms.map(() => []);
    for (const e of this.house.edges.values()) {
      if (e.a < 0 || e.b < 0 || e.type === 'wall') continue;
      this.portals[e.a].push(e);
      this.portals[e.b].push(e);
    }
    this.granny = new Granny(this.makeWorld('granny'), 'granny');
    this.granny.disabled = !this.diff.granny || !settings.granny;
    this.scene.add(this.granny.group);
    this.scareEnemy = this.granny;
    if (settings.grandpa && this.diff.granny) this.enableGrandpa(true);
    this.sound.voice = settings.voice;
    this.sound.setVolume(settings.volume);
    this.spawn();
    this.applyLighting();
    this.bind();
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    this.emit();
  }

  private makeWorld(kind: 'granny' | 'grandpa'): GrannyWorld {
    const self = this;
    return {
      get house() { return self.house; },
      get version() { return self.settings.version; },
      physics: this.physics,
      diff: this.diff,
      get player() { return self.player; },
      openEdge: (e, sign) => this.openEdge(e, sign, true),
      onGrannyHatch: (link) => this.onGrannyHatch(link),
      grannyCrawl: () => { this.sound.climb(); },
      say: (kindLine, who) => this.say(kindLine, who, kind === 'grandpa'),
      onCatch: () => this.onCatch(this.grandpa && kind === 'grandpa' ? this.grandpa : this.granny),
      grannyStep: () => { const e = kind === 'grandpa' ? this.grandpa : this.granny; if (e) this.sound.grannyStep(this.dist(e.x, e.z, this.player.x, this.player.z), this.pan(e)); },
      dist: (ax, az, bx, bz) => this.dist(ax, az, bx, bz),
      visionMul: () => this.visionMul(),
      dropTrap: (x, z) => this.dropTrap(x, z),
      fireShotgun: (g) => this.fireShotgun(g),
    };
  }

  private onGrannyHatch(link: Link) {
    const lo = this.built.links[link.id];
    link.found = true;
    if (lo?.cover) lo.cover.visible = false;
    if (link.cover === 'rope') {
      if (lo?.deployed) lo.deployed.visible = true;
      if (lo?.collider) lo.collider.active = true;
    }
    if (lo?.lid) lo.lid.rotation.x = -1.35;
    if (lo?.hole) lo.hole.visible = true;
  }

  private enableGrandpa(initial = false) {
    if (this.grandpa || !this.diff.granny) return;
    this.grandpa = new Granny(this.makeWorld('grandpa'), 'grandpa');
    // ставим деда подальше от старта, на 1 этаже в незапертой комнате
    const h = this.house;
    const dist = bfs(h, h.start.cell, 'granny').dist;
    let best = -1, bd = -1;
    for (let c = 0; c < h.w * h.h; c++) {
      const r = h.cellRoom[c];
      if (r < 0 || h.cellLevel[c] !== 0 || h.blocked[c]) continue;
      const rm = h.rooms[r];
      if (rm.locked || rm.secret || rm.type === 'garage' || rm.type === 'yard' || rm.type === 'shed') continue;
      if (dist[c] > bd) { bd = dist[c]; best = c; }
    }
    if (best < 0) best = h.grannyCell;
    const gx = ((best % h.w) + 0.5) * CS, gz = (Math.floor(best / h.w) + 0.5) * CS;
    this.grandpa.placeAt(gx, gz);
    if (!initial) this.grandpa.reset();
    this.grandpa.placeAt(gx, gz);
    this.scene.add(this.grandpa.group);
    this.say0('В доме появился дед. Он глухой, но зоркий — берегись дробовика!');
  }

  private disableGrandpa() {
    if (!this.grandpa) return;
    this.scene.remove(this.grandpa.group);
    this.grandpa.disabled = true;
    this.grandpa = null;
  }

  // ------------------------------------------------------------ ввод
  private bind() {
    const on = (t: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => t.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (this.phase === 'note' && (e.code === 'Escape' || e.code === 'Enter' || e.code === this.settings.controls.interact)) {
        e.preventDefault();
        this.closeNote();
        return;
      }
      if (this.phase === 'safe' && e.code === 'Escape') {
        e.preventDefault();
        this.closeSafe();
        return;
      }
      if (this.phase !== 'playing') return;
      const controls = this.settings.controls;
      if ([controls.forward, controls.backward, controls.left, controls.right, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      const code = e.code.startsWith('Numpad') ? e.code.replace('Numpad', 'Digit') : e.code;
      if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        if (n >= 1 && n <= 9) this.selectSlot(n - 1);
        return;
      }
      if (e.code === controls.interact) this.interact();
      else if (e.code === controls.use) this.useSelected();
      else if (e.code === controls.crouch) this.toggleCrouch();
      else if (e.code === controls.flashlight) this.toggleFlash();
      else if (e.code === controls.pause || e.code === 'Escape') this.pause();
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys[e.code] = false; });
    on(window, 'wheel', (e: WheelEvent) => {
      if (this.phase !== 'playing' || !e.deltaY) return;
      e.preventDefault();
      this.cycleSlot(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    on(window, 'blur', () => { this.keys = {}; this.holding = false; });
    on(document, 'visibilitychange', () => { if (document.hidden) this.pause(); });
    on(window, 'resize', () => this.resize());
    on(document, 'pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked && this.phase === 'playing') this.pause();
    });
    on(document, 'mousemove', (e: MouseEvent) => {
      if (this.phase !== 'playing') return;
      if (this.locked || this.drag) this.look(e.movementX, e.movementY);
    });
    on(this.canvas, 'mousedown', (e: MouseEvent) => {
      if (this.phase !== 'playing') return;
      if (!this.locked) { this.lock(); this.drag = true; }
      if (e.button === 0) {
        this.target = this.findTarget();
        if (this.trapped || this.target?.kind === 'trap') this.holding = true;
        else this.interact();
      } else if (e.button === 2) this.useSelected();
    });
    on(window, 'mouseup', () => { this.drag = false; this.holding = false; });
    on(this.canvas, 'contextmenu', (e: Event) => e.preventDefault());
  }

  private lock() {
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    try {
      const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* тянем мышью */ }
  }

  look(dx: number, dy: number) {
    const s = 0.0022 * this.settings.sens;
    const p = this.player;
    dx = Math.max(-250, Math.min(250, dx));
    dy = Math.max(-250, Math.min(250, dy));
    p.yaw -= dx * s;
    p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch - dy * s));
    if (p.hidden) {
      const underBed = p.hidden.type === 'bed';
      let d = p.yaw - this.hideYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const lim = underBed ? 1.05 : 0.8;
      p.yaw = this.hideYaw + Math.max(-lim, Math.min(lim, d));
      p.pitch = underBed ? Math.max(-0.18, Math.min(0.42, p.pitch)) : Math.max(-0.5, Math.min(0.5, p.pitch));
    }
  }
  setMove(x: number, y: number) { this.touchMove.x = x; this.touchMove.y = y; }
  setRun(b: boolean) { this.touchRun = b; }
  setHold(b: boolean) { this.holding = b; }
  applySettings(s: Settings) {
    const prev = this.settings;
    const darkChanged = s.dark !== prev.dark;
    const gpChanged = s.grandpa !== prev.grandpa;
    const grChanged = s.granny !== prev.granny;
    this.settings = s;
    this.sound.setVolume(s.volume);
    this.sound.voice = s.voice;
    if (darkChanged) { this.flashOn = true; this.applyLighting(); }
    if (gpChanged) { if (s.grandpa) this.enableGrandpa(true); else this.disableGrandpa(); }
    if (grChanged) {
      const on = s.granny && this.diff.granny;
      this.granny.disabled = !on;
      if (on) {
        this.granny.reset();
        this.say0('Бабуля вернулась в дом!');
      } else {
        this.say0(s.granny ? 'На этой сложности бабули нет.' : 'Бабуля выключена — гуляй спокойно.');
      }
    }
  }

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private applyLighting() {
    const dark = this.settings.dark;
    const lv = this.house.levels[this.level];
    const kind = lv ? lv.kind : 'ground';
    const roomT = this.cell >= 0 ? this.house.rooms[this.house.cellRoom[this.cell]]?.type : undefined;
    const outdoors = roomT === 'yard' || roomT === 'm_roof';
    const under = kind === 'base' || kind === 'dungeon' || kind === 'station' || kind === 'vault' || kind === 'sewer';
    const L = this.built.lights, m = this.built.mats;
    L.ambient.color.set(dark ? 0x1c2545 : kind === 'dungeon' ? 0xc2ccd8 : kind === 'base' ? 0xffe6c8 : kind === 'station' ? 0xf0e6d0 : kind === 'vault' ? 0xffe2d0 : kind === 'sewer' ? 0xbcd8c8 : kind === 'attic' ? 0xffedd0 : 0xffffff);
    L.ambient.intensity = dark ? 0.032 : kind === 'dungeon' ? 1.12 : kind === 'base' ? 1.5 : kind === 'station' ? 1.7 : kind === 'vault' ? 1.8 : kind === 'sewer' ? 1.35 : kind === 'attic' ? 2.0 : outdoors ? 2.3 : 2.15;
    L.hemi.intensity = dark ? 0.015 : kind === 'dungeon' ? 0.2 : under ? 0.28 : 0.65;
    L.sun.intensity = dark ? 0.008 : kind === 'dungeon' ? 0.1 : under ? 0.18 : outdoors ? 1.15 : 0.95;
    (this.scene.background as THREE.Color).set(roomT === 'm_roof' ? 0x182b3a : dark ? 0x010208 : under ? 0x16120f : 0xbfe4fa);
    (m.glow as THREE.MeshBasicMaterial).color.setScalar(dark ? 0.05 : 1);
    (m.sun as THREE.MeshBasicMaterial).opacity = dark ? 0.0 : 0.38;
    (m.screen as THREE.MeshBasicMaterial).color.set(dark ? 0x3b454e : 0xb8c8d0);
    const lit = dark && this.flashOn && this.flashDeadT <= 0;
    this.flash.intensity = lit ? FLASH : 0;
    this.flashFill.intensity = lit ? 0.35 : 0;
    for (const tl of this.built.torchLights) tl.intensity = dark ? 1.1 : 3.2;
    this.sound.night = dark;
    this.granny.setDark(dark);
    this.grandpa?.setDark(dark);
  }

  // ------------------------------------------------------------ фазы
  begin() {
    if (this.phase !== 'intro') return;
    this.sound.init();
    this.sound.mode = 'calm';
    this.phase = 'playing';
    this.lock();
    this.say0(this.settings.dark ? 'Темно, как в погребе. Фонарик — на F.' : 'Выбирай предметы цифрами и колёсиком. Ищи путь наружу.');
    this.emit();
  }
  pause() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys = {};
    this.holding = false;
    this.sound.suspend();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.emit();
  }
  resume() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.sound.init();
    this.lock();
    this.emit();
  }
  wake() {
    if (this.phase !== 'caught') return;
    this.spawn();
    this.granny.reset();
    this.grandpa?.reset();
    if (this.dog) {
      this.dog.x = this.dog.homeX;
      this.dog.z = this.dog.homeZ;
      this.dog.state = 'patrol';
      this.dog.jamTarget = null;
      this.dog.eatT = 0;
      this.dog.barkCd = 0;
      this.dog.group.position.set(this.dog.x, this.house.levels[this.dog.level].y, this.dog.z);
    }
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    this.phase = 'playing';
    this.sound.init();
    this.sound.mode = 'calm';
    this.lock();
    this.say0(`День ${this.day}. Бабуля уложила тебя спать и подоткнула одеяло.`);
    this.emit();
  }

  private spawn() {
    const p = this.player, s = this.house.start;
    p.x = s.x; p.z = s.z; p.yaw = s.yaw; p.pitch = 0; p.crouch = false; p.hidden = null; p.eye = EYE; p.stamina = 1; p.tired = false;
    this.vx = this.vz = 0;
    this.trapped = null;
    this.trapProgress = 0;
    this.cell = -1;
    this.trackCell();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const c of this.cleanup) c();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.sound.dispose();
    this.built.dispose();
    this.trapPlateMat.dispose();
    this.trapJawMat.dispose();
    this.renderer.dispose();
  }

  get safeCode(): string { return this.house.safe?.code ?? '0000'; }
  get hasSafeNote(): boolean { return this.safeNoteKnown; }

  openNote() {
    if (this.phase !== 'playing') return;
    this.safeNoteKnown = true;
    this.phase = 'note';
    this.keys = {};
    this.holding = false;
    this.sound.paper();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.emit();
  }

  closeNote() {
    if (this.phase !== 'note') return;
    this.phase = 'playing';
    this.lock();
    this.emit();
  }

  private openSafe() {
    if (this.phase !== 'playing' || !this.house.safe || this.house.safe.opened) return;
    this.phase = 'safe';
    this.keys = {};
    this.holding = false;
    this.sound.keypadBeep(true);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.emit();
  }

  closeSafe() {
    if (this.phase !== 'safe') return;
    this.phase = 'playing';
    this.lock();
    this.emit();
  }

  submitSafeCode(code: string): boolean {
    if (!this.house.safe || this.house.safe.opened) return false;
    if (code.trim() !== this.house.safe.code) {
      this.sound.wrongCode();
      return false;
    }
    this.house.safe.opened = true;
    const f = this.house.furniture[this.house.safe.furn];
    const c = this.built.containers.get(f.id);
    f.opened = true;
    if (c) c.target = 1;
    if (f.item >= 0 && !this.built.items[f.item].item.taken) {
      const obj = this.built.items[f.item];
      obj.item.hidden = false;
      obj.group.visible = true;
      obj.pick.userData.enabled = true;
    }
    this.sound.safeOpen();
    this.phase = 'playing';
    this.lock();
    this.say0('Щёлкнули стальные ригели! Сейф открыт — забирай предмет внутри!');
    this.emit();
    return true;
  }

  dogPos(): { x: number; z: number; level: number; state: DogObj['state'] } | null {
    if (!this.dog || this.settings.version !== '1.2') return null;
    return { x: this.dog.x, z: this.dog.z, level: this.dog.level, state: this.dog.state };
  }

  private createDog() {
    const house = this.house;
    const kennel = house.furniture.find((f) => f.type === 'doghouse');
    const yardRoom = kennel ? house.rooms[kennel.room] : house.rooms.find((r) => r.type === 'yard');
    if (!yardRoom) return;
    const level = yardRoom.level;
    const a = kennel ? (kennel.rot * Math.PI) / 2 : 0;
    const startX = kennel ? kennel.x + Math.sin(a) * 1.15 : (yardRoom.x + yardRoom.w * 0.5) * CS;
    const startZ = kennel ? kennel.z + Math.cos(a) * 1.15 : (yardRoom.y + yardRoom.h * 0.5) * CS;
    const model = buildDog();
    const probe = { x: startX, z: startZ };
    this.physics.resolve(probe, 0.36, false);
    model.group.position.set(probe.x, house.levels[level].y, probe.z);
    model.group.rotation.y = a;
    this.built.levelGroups[level].add(model.group);
    this.dog = {
      group: model.group,
      head: model.head,
      tail: model.tail,
      legs: model.legs,
      x: probe.x,
      z: probe.z,
      yaw: a,
      level,
      homeX: probe.x,
      homeZ: probe.z,
      state: 'patrol',
      jamTarget: null,
      eatT: 0,
      barkCd: 0,
      eatSndCd: 0,
      patrolX: probe.x,
      patrolZ: probe.z,
      patrolWait: 1.5,
      phase: 0,
    };
  }

  private clampDogToYard(dog: DogObj) {
    const y = this.house.yard;
    if (!y) return;
    const minX = y.x0 * CS + 0.45;
    const maxX = (y.x0 + y.w) * CS - 0.45;
    const minZ = y.z0 * CS - 0.95; // позволяет подбегать прямо к задней двери дома!
    const maxZ = (y.z0 + y.h) * CS - 0.45;
    dog.x = Math.max(minX, Math.min(maxX, dog.x));
    dog.z = Math.max(minZ, Math.min(maxZ, dog.z));
  }

  private attractDogToJam(x: number, z: number, lv: number, drop: JamDrop) {
    const dog = this.dog;
    if (!dog || this.settings.version !== '1.2' || lv !== dog.level) return;
    const y = this.house.yard;
    if (!y) return;
    // пёс чует варенье, если банка разбилась во дворе или прямо у задней двери
    const inYardZone = x >= y.x0 * CS - 1.2 && x <= (y.x0 + y.w) * CS + 1.2 && z >= (y.z0 - 1.5) * CS && z <= (y.z0 + y.h + 1.0) * CS;
    if (!inYardZone && Math.hypot(x - dog.x, z - dog.z) > 9.5) return;
    dog.jamTarget = drop;
    dog.state = 'to_jam';
    dog.eatT = 0;
    this.sound.dogHappyBark(this.dist(dog.x, dog.z, this.player.x, this.player.z), this.pan({ x: dog.x, z: dog.z } as Granny));
    this.say0('Пёс почуял малиновое варенье — он бросил погоню и бежит к остаткам банки!');
  }

  private updateDog(dt: number) {
    const dog = this.dog;
    if (!dog || this.settings.version !== '1.2' || this.phase !== 'playing') return;
    if (this.dogSlowT > 0) this.dogSlowT = Math.max(0, this.dogSlowT - dt);
    dog.barkCd = Math.max(0, dog.barkCd - dt);
    dog.eatSndCd = Math.max(0, dog.eatSndCd - dt);

    // обновляем время жизни остатков банок варенья
    for (let i = this.jamDrops.length - 1; i >= 0; i--) {
      const d = this.jamDrops[i];
      if (d.eaten) continue;
      d.ttl -= dt;
      if (d.ttl <= 0) {
        d.eaten = true;
        d.mesh.visible = false;
        if (dog.jamTarget === d) { dog.jamTarget = null; if (dog.state !== 'eating') dog.state = 'patrol'; }
      }
    }

    const p = this.player;
    const panDog = () => this.pan({ x: dog.x, z: dog.z } as Granny);
    let movedDist = 0;

    if (dog.state === 'eating') {
      dog.eatT -= dt;
      // активно виляет хвостом и уплетает остатки варенья из банки
      dog.tail.rotation.y = Math.sin(this.time * 20) * 0.55;
      dog.head.rotation.x = 0.52 + Math.sin(this.time * 12) * 0.22;
      dog.legs.forEach((l) => { l.rotation.x *= 0.85; });
      if (dog.eatSndCd <= 0) {
        dog.eatSndCd = 2.6;
        this.sound.dogEat(this.dist(dog.x, dog.z, p.x, p.z), panDog());
      }
      if (dog.eatT <= 0) {
        if (dog.jamTarget) {
          dog.jamTarget.eaten = true;
          dog.jamTarget.mesh.visible = false;
        }
        dog.jamTarget = null;
        dog.state = 'patrol';
        dog.patrolWait = 1.0;
      }
      dog.group.position.set(dog.x, this.house.levels[dog.level].y, dog.z);
      return;
    }

    if (dog.state === 'to_jam' && dog.jamTarget && !dog.jamTarget.eaten) {
      const dx = dog.jamTarget.x - dog.x, dz = dog.jamTarget.z - dog.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.58) {
        dog.state = 'eating';
        dog.eatT = this.diff.id === 'extreme' ? 6 : this.diff.id === 'hard' ? 9 : this.diff.id === 'normal' ? 12 : this.diff.id === 'easy' ? 16 : 20;
        dog.eatSndCd = 0.2;
        dog.yaw = Math.atan2(dx, dz);
        this.say0('Пёс добрался до разбитой банки и с наслаждением лижет варенье!');
      } else {
        const step = Math.min(d, 4.15 * dt);
        const ox = dog.x, oz = dog.z;
        dog.x += (dx / d) * step;
        dog.z += (dz / d) * step;
        this.physics.resolve(dog, 0.34, false);
        this.clampDogToYard(dog);
        movedDist = Math.hypot(dog.x - ox, dog.z - oz);
        dog.yaw = Math.atan2(dx, dz);
      }
    } else {
      // если игрок во дворе (или у задней двери) — пёс замечает его и бежит за ним!
      const playerInYard = this.level === dog.level && !p.hidden && (this.outdoors || (dog.state === 'chase' && p.z > (this.house.houseH - 0.6) * CS));
      if (playerInYard) {
        if (dog.state !== 'chase') {
          dog.state = 'chase';
          if (dog.barkCd <= 0) {
            dog.barkCd = 2.4;
            this.sound.dogBark(this.dist(dog.x, dog.z, p.x, p.z), panDog());
            this.say0('Дворовый пёс заметил тебя и бежит следом! Кинь банку варенья (ПКМ), чтобы отвлечь!');
          }
        }
        const dx = p.x - dog.x, dz = p.z - dog.z, d = Math.hypot(dx, dz);
        if (d > 0.78) {
          const step = Math.min(d - 0.7, 3.35 * dt);
          const ox = dog.x, oz = dog.z;
          dog.x += (dx / d) * step;
          dog.z += (dz / d) * step;
          this.physics.resolve(dog, 0.34, false);
          this.clampDogToYard(dog);
          movedDist = Math.hypot(dog.x - ox, dog.z - oz);
          dog.yaw = Math.atan2(dx, dz);
        }
        // если пёс догнал игрока во дворе — это поимка, как у Бабули: потерян день!
        if (d < 0.95) {
          this.beginDogCatch();
          return;
        }
      } else {
        // патрулирует двор возле будки
        dog.state = 'patrol';
        if (dog.patrolWait > 0) {
          dog.patrolWait -= dt;
        } else {
          const dx = dog.patrolX - dog.x, dz = dog.patrolZ - dog.z, d = Math.hypot(dx, dz);
          if (d < 0.35) {
            dog.patrolWait = 1.6 + Math.random() * 2.5;
            const y = this.house.yard!;
            dog.patrolX = (y.x0 + 1 + Math.random() * Math.max(1, y.w - 2)) * CS;
            dog.patrolZ = (y.z0 + 1 + Math.random() * Math.max(1, y.h - 2)) * CS;
          } else {
            const step = Math.min(d, 1.35 * dt);
            const ox = dog.x, oz = dog.z;
            dog.x += (dx / d) * step;
            dog.z += (dz / d) * step;
            this.physics.resolve(dog, 0.34, false);
            this.clampDogToYard(dog);
            movedDist = Math.hypot(dog.x - ox, dog.z - oz);
            dog.yaw = Math.atan2(dx, dz);
          }
        }
      }
    }

    // анимация бега, лап, головы и хвоста
    dog.group.position.set(dog.x, this.house.levels[dog.level].y + Math.abs(Math.sin(dog.phase)) * (movedDist > 0.002 ? 0.05 : 0), dog.z);
    dog.group.rotation.y = dog.yaw;
    if (movedDist > 0.002) {
      dog.phase += movedDist * 7.8;
      const sw = Math.sin(dog.phase);
      dog.legs[0].rotation.x = sw * 0.68;
      dog.legs[1].rotation.x = sw * 0.56;
      dog.legs[2].rotation.x = -sw * 0.68;
      dog.legs[3].rotation.x = -sw * 0.56;
      dog.head.rotation.x = -0.06 + Math.abs(sw) * 0.08;
      dog.tail.rotation.y = Math.sin(this.time * 11) * 0.38;
    } else {
      dog.legs.forEach((l) => { l.rotation.x *= 0.85; });
      dog.head.rotation.x *= 0.88;
      dog.tail.rotation.y = Math.sin(this.time * 5) * 0.25;
    }
  }

  // ------------------------------------------------------------ расстояния и свет
  private levelY() { return this.house.levels[this.level]?.y ?? 0; }
  private local(x: number, z: number): [number, number, number] {
    const h = this.house;
    const cx = Math.min(h.w - 1, Math.max(0, Math.floor(x / CS))), cz = Math.min(h.h - 1, Math.max(0, Math.floor(z / CS)));
    const lv = h.cellLevel[cz * h.w + cx];
    if (lv < 0) return [x, z, 0];
    const L = h.levels[lv], L0 = h.levels[0];
    return [x - L.ox * CS + ((L0.w - L.w) * CS) / 2, z + ((L0.h - L.h) * CS) / 2, L.y];
  }
  dist(ax: number, az: number, bx: number, bz: number): number {
    const a = this.local(ax, az), b = this.local(bx, bz);
    return Math.hypot(a[0] - b[0], a[1] - b[1]) + Math.abs(a[2] - b[2]) * 1.6;
  }
  visionMul(): number {
    const lit = this.flashOn && this.flashDeadT <= 0;
    return this.settings.dark ? (lit ? 0.72 : 0.22) : 1;
  }

  // ------------------------------------------------------------ сообщения и звук
  private say0(m: string) { this.msg = m; this.msgId++; this.msgT = 3.6; }
  say(kind: LineKind, who?: Granny, forGrandpa = false) {
    const gp = who ? who.isGrandpa : forGrandpa;
    const custom = gp ? GPA_LINES[kind] : undefined;
    const lines = custom ?? LINES[kind];
    const line = lines[Math.floor(Math.random() * lines.length)];
    if (kind === 'catch') this.catchLine = line;
    this.sub = line;
    this.subT = 3.4;
    const speaker = who ?? this.granny;
    this.sound.speak(line, this.dist(speaker.x, speaker.z, this.player.x, this.player.z), this.pan(speaker), gp ? 0.4 : 0.55);
  }
  private pan(speaker: Granny): number {
    const p = this.player;
    const a = this.local(speaker.x, speaker.z), b = this.local(p.x, p.z);
    const dx = a[0] - b[0], dz = a[1] - b[1], d = Math.hypot(dx, dz) || 1;
    return (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / d;
  }

  private noise(x: number, z: number, r: number, kind: LineKind = 'hear') {
    const rr = this.charmT > 0 && kind === 'hear' ? r * 0.3 : r;
    this.granny.hear(x, z, rr * this.diff.hearing, kind);
    // дед глухой — он игнорирует шум (реализовано в его hear)
    this.noiseLevel = Math.max(this.noiseLevel, Math.min(1, r / 11));
  }

  // ------------------------------------------------------------ инвентарь
  private slots(): { kind: ItemKind; n: number }[] {
    const counts = new Map<ItemKind, number>();
    for (const k of this.inv) counts.set(k, (counts.get(k) ?? 0) + 1);
    const out: { kind: ItemKind; n: number }[] = [];
    for (const k of this.order) if (counts.get(k)) out.push({ kind: k, n: counts.get(k)! });
    for (const [k, n] of counts) if (!this.order.includes(k)) out.push({ kind: k, n });
    this.order = out.map((o) => o.kind);
    this.sel = Math.max(0, Math.min(this.sel, Math.max(0, out.length - 1)));
    return out;
  }
  private give(k: ItemKind) {
    this.inv.push(k);
    if (!this.order.includes(k)) this.order.push(k);
  }
  private has(k: ItemKind) { return this.inv.includes(k); }
  private take(k: ItemKind) {
    const i = this.inv.indexOf(k);
    if (i >= 0) this.inv.splice(i, 1);
    if (!this.has(k)) this.order = this.order.filter((q) => q !== k);
    this.slots();
  }
  private count(k: ItemKind) { let n = 0; for (const q of this.inv) if (q === k) n++; return n; }
  private selectedKind(): ItemKind | null { return this.slots()[this.sel]?.kind ?? null; }
  selectSlot(i: number) { const n = this.slots().length; if (!n) return; this.sel = Math.max(0, Math.min(n - 1, i)); this.emit(); }
  cycleSlot(d: number) { const n = this.slots().length; if (!n) return; this.sel = (this.sel + d + n) % n; this.emit(); }
  /** ПКМ / R: применить выбранное в руке. Пирожок, варенье и арбалет — только так. */
  useSelected() {
    if (this.phase !== 'playing') return;
    // ПКМ у ловушки всегда означает «применить инструмент к ловушке», а не бросить варенье.
    if (this.house.mansion && this.useTrapTool()) return;
    const k = this.selectedKind();
    if (!k) { this.say0('В руках пусто. Выбери предмет цифрой (1–9) или колёсиком мыши.'); return; }
    if (k === 'pie') this.eatPie();
    else if (k === 'jam') this.throwJam();
    else if (k === 'smoke') this.throwSmoke();
    else if (k === 'bell') this.throwDecoy('bell');

    else if (k === 'oil') this.oilTarget();
    else if (k === 'candle') this.lightCandle();
    else if (k === 'charm') this.useCharm();
    else if (k === 'crossbow' || k === 'flaregun') this.shoot();
    else this.say0(`${ITEM_INFO[k].name} в руке: нажми ЛКМ, глядя на подходящий замок, дверь, люк, сундук или плот.`);
  }

  // ------------------------------------------------------------ двери и люки
  openEdge(e: Edge, sign: number, byGranny: boolean) {
    const d = this.built.doors.get(e.key);
    if (!d || e.open || (e.type === 'grate' && e.locked) || (e.type === 'boarded' && e.locked)) return;
    e.open = true;
    e.found = true;
    if (d.cover) d.cover.visible = false;
    if (e.type === 'grate') {
      // открытый люк в стене проходим только присев
      d.collider.active = true;
      d.collider.sight = false;
      d.collider.crouchPass = true;
    } else d.collider.active = false;
    d.target = d.fixed ? d.openAngle : d.openAngle * sign;
    if (d.pivot2 && d.openAngle2 !== undefined) d.target2 = d.openAngle2;
    const fr = edgeFrame(e);
    if (byGranny) {
      if (this.dist(fr.x, fr.z, this.player.x, this.player.z) < 13) this.sound.door();
    } else {
      this.sound.door();
      // смазанные маслом петли открываются почти бесшумно
      this.noise(fr.x, fr.z, e.oiled ? 1.5 : 6);
    }
  }

  private closeEdge(e: Edge) {
    const d = this.built.doors.get(e.key);
    if (!d || !e.open) return;
    const fr = edgeFrame(e);
    if (this.activeEnemies().some((en) => en.level === this.level && Math.hypot(en.x - fr.x, en.z - fr.z) < 0.75)) { this.say0('Бабуля стоит в проходе!'); return; }
    e.open = false;
    if (d.cover) d.cover.visible = true;
    d.collider.active = true;
    d.collider.sight = true;
    d.collider.crouchPass = false;
    d.target = 0;
    if (d.pivot2) d.target2 = 0;
    this.sound.doorClose();
    this.noise(fr.x, fr.z, 5);
  }

  private exitLeft(def: ExitDef) { return def.needs.filter((k) => !this.exitDone[def.route].has(k)); }
  private exitPrompt(def: ExitDef): { text: string; can: boolean } {
    const rt = ROUTES[def.route];
    const left = this.exitLeft(def);
    if (!left.length) return { text: rt.go, can: true };
    const sel = this.selectedKind();
    if ((def.route==='crypt' || def.route==='lift') && sel && left.includes(sel) && sel!==left[0]) return {text:`Сначала: ${ITEM_INFO[left[0]].name}`,can:false};
    if (sel && left.includes(sel)) return { text: `ЛКМ: использовать «${ITEM_INFO[sel].name}»`, can: true };
    const have = left.find((k) => this.has(k));
    if (have) return { text: `В руке не то. Возьми в руку: ${left.filter((k) => this.has(k)).map((k) => ITEM_INFO[k].name).join(', ')}`, can: false };
    return { text: `${rt.name}. Нужно: ${left.map((k) => ITEM_INFO[k].acc).join(', ')}`, can: false };
  }

  private linkPrompt(link: Link, end: string): { text: string | null; can: boolean; silent?: boolean } {
    // нераскрытые тайные входы (ковёр, стог сена, верёвка) — без текстовых подсказок, только красный прицел!
    if (!link.found) return { text: null, can: true, silent: true };
    if (link.lockedBy && !link.unlocked) {
      if (!this.has(link.lockedBy)) return { text: `Люк заперт. Нужен ${ITEM_INFO[link.lockedBy].acc}`, can: false };
      return this.selectedKind() === link.lockedBy
        ? { text: `ЛКМ: отпереть люк (${ITEM_INFO[link.lockedBy].name})`, can: true }
        : { text: `В руке не тот ключ. Возьми в руку: ${ITEM_INFO[link.lockedBy].name}`, can: false };
    }
    const h = this.house;
    const destLv = h.levels[h.cellLevel[end === 'a' ? link.b : link.a]];
    if (link.cover === 'rope' && end === 'b') return { text: 'Подняться на чердак', can: true };
    const curY = this.levelY();
    if (destLv.y < curY - 0.5) return { text: `Спуститься вниз (${destLv.name})`, can: true };
    if (destLv.y > curY + 0.5) return { text: `Подняться наверх (${destLv.name})`, can: true };
    return { text: `Перейти (${destLv.name})`, can: true };
  }

  private doorPrompt(e: Edge): { text: string | null; can: boolean; silent?: boolean } {
    if (e.type === 'shelf') {
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      return { text: e.open ? 'Закрыть книжный шкаф' : 'Отодвинуть книжный шкаф', can: true };
    }
    if (e.type === 'clockpass') {
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      return { text: e.open ? 'Задвинуть старинные часы' : 'Отодвинуть старинные часы', can: true };
    }
    if (e.type === 'statuepass') {
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      return { text: e.open ? 'Вернуть статую на место' : 'Толкнуть каменную статую', can: true };
    }
    if (e.type === 'fireplacepass') {
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      return { text: e.open ? 'Задвинуть камин обратно' : 'Отодвинуть тяжёлый камин', can: true };
    }
    if (e.type === 'mirrorpass' || e.type === 'paintingpass' || e.type === 'leverpass' || e.type === 'sealpass') {
      if (e.type === 'mirrorpass' && !e.open) {
        if (!this.has('lens')) return { text: 'Зеркало темное. Нужна кварцевая линза.', can:false };
        if (this.selectedKind()!=='lens') return { text: 'Возьми кварцевую линзу в руку.', can:false };
        return { text:'ЛКМ: направить свет линзы в зеркало', can:true };
      }
      if (e.type==='mirrorpass' && !e.open && this.selectedKind()==='lens') return {text:'ЛКМ: направить свет линзы в зеркало',can:true};
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      const names: Record<string,string> = { mirrorpass:'Отодвинуть зеркало', paintingpass:'Повернуть картину', leverpass:'Потянуть скрытый рычаг', sealpass:'Открыть печать лифта' };
      return { text: e.open ? 'Закрыть тайный проход' : names[e.type], can: true };
    }
    if (e.type === 'carpet') {
      if (!e.found && !e.open) return { text: null, can: true, silent: true };
      return { text: e.open ? 'Задёрнуть ковёр обратно' : 'Отодвинуть ковёр', can: true };
    }
    if (e.type === 'grate') {
      if (e.locked) {
        if (!this.has('screwdriver')) return { text: 'Завинчено. Нужна отвёртка', can: false };
        return this.selectedKind() === 'screwdriver'
          ? { text: 'ЛКМ: открутить люк (отвёртка)', can: true }
          : { text: 'В руке не отвёртка — выбери её цифрой или колёсиком', can: false };
      }
      return { text: e.open ? 'Закрыть люк' : 'Открыть люк (пролезть присев, C)', can: true };
    }
    if (e.type === 'boarded' && e.locked) {
      if (!this.has('hammer')) return { text: 'Заколочено. Нужен молоток', can: false };
      return this.selectedKind() === 'hammer'
        ? { text: 'ЛКМ: сбить доски (молоток)', can: true }
        : { text: 'В руке не молоток — выбери его цифрой или колёсиком', can: false };
    }
    if (e.locked && e.keyKind) {
      if (this.selectedKind() === 'lockpick') return { text: 'ЛКМ: вскрыть отмычкой (одноразово!)', can: true };
      if (!this.has(e.keyKind)) return { text: `Заперто. Нужен ${ITEM_INFO[e.keyKind].acc}${this.has('lockpick') ? ' — или отмычка' : ''}`, can: false };
      return this.selectedKind() === e.keyKind
        ? { text: `ЛКМ: отпереть (${ITEM_INFO[e.keyKind].name})`, can: true }
        : { text: `В руке не тот ключ. Возьми в руку: ${ITEM_INFO[e.keyKind].name}`, can: false };
    }
    return { text: e.open ? 'Закрыть дверь' : 'Открыть дверь', can: true };
  }

  private promptFor(t: Record<string, unknown>): { text: string | null; can: boolean; silent?: boolean } | null {
    switch (t.kind) {
      case 'item': {
        const it = t.ref as Item;
        return it.kind === 'safe_note'
          ? { text: 'Читать: Листочек с паролем', can: true }
          : { text: `Взять: ${ITEM_INFO[it.kind].name}`, can: true };
      }
      case 'door': return this.doorPrompt(t.ref as Edge);
      case 'secretswitch': {
        const e = t.ref as Edge;
        return { text: e.open ? 'Вернуть механизм в исходное положение' : e.type === 'leverpass' ? 'Потянуть настенный рычаг' : 'Провернуть печать на стене', can: true };
      }
      case 'container': {
        const f = t.ref as Furn;
        if (f.type === 'safe') {
          if (this.house.safe?.opened) return { text: 'Сейф открыт — забери предмет внутри', can: false };
          return { text: 'ЛКМ: ввести пароль на сейфе', can: true };
        }
        if (f.locked) {
          if (this.selectedKind() === 'lockpick') return { text: 'ЛКМ: вскрыть сундук отмычкой (одноразово!)', can: true };
          if (!this.has('chestkey')) return { text: `Сундук заперт. Нужен ключ от сундука${this.has('lockpick') ? ' — или отмычка' : ''}`, can: false };
          return this.selectedKind() === 'chestkey'
            ? { text: 'ЛКМ: отпереть сундук (ключ от сундука)', can: true }
            : { text: 'В руке не ключ от сундука — выбери его', can: false };
        }
        return { text: `${f.opened ? 'Закрыть' : 'Открыть'} ${FNAME[f.type] ?? 'ящик'}`, can: true };
      }
      case 'torch': return { text: 'ЛКМ: проверить факел', can: true };
      case 'brick': return { text: null, can: true, silent: true };
      case 'riverpass': return { text: 'Речной туннель. Сюда уплывёт только починенный плот', can: false };
      case 'earth': {
        if (!this.has('shovel')) return { text: 'Земляная стена. Нужна лопата, чтобы прокопать проход', can: false };
        return this.selectedKind() === 'shovel'
          ? { text: 'ЛКМ: прокопать земляную стену (лопата)', can: true }
          : { text: 'Возьми лопату в руку, чтобы прокопать стену', can: false };
      }
      case 'hide': {
        const f = (this.player.hidden ?? (t.ref as Furn));
        const bed = f.type === 'bed';
        return { text: this.player.hidden ? (bed ? 'Вылезти из-под кровати' : 'Выйти из шкафа') : (bed ? 'Спрятаться под кроватью' : 'Спрятаться в шкафу'), can: true };
      }
      case 'gbed': {
        const f = t.ref as Furn;
        if (f.opened) return null;
        const what = f.type === 'mound' ? 'Куча земли' : 'Грядка';
        if (!this.has('shovel')) return { text: `${what}. Нужна лопата, чтобы раскопать`, can: false };
        return this.selectedKind() === 'shovel'
          ? { text: `ЛКМ: раскопать ${f.type === 'mound' ? 'кучу земли' : 'грядку'} (лопата)`, can: true }
          : { text: 'Возьми лопату в руку, чтобы раскопать', can: false };
      }
      case 'books': return { text: null, can: true, silent: true };
      case 'rug': return { text: null, can: true, silent: true };
      case 'tv': return { text: 'Включить телевизор погромче', can: true };
      case 'link': return this.linkPrompt(t.ref as Link, t.end as string);
      case 'exit': return this.exitPrompt(t.ref as ExitDef);
      case 'well': return this.wellPrompt();
      case 'loco': return this.locoPrompt();
      case 'railgate': return { text: 'Ворота тоннеля. Их распахнёт только разогнавшийся паровоз', can: false };
      case 'trap': return (t.ref as TrapObj).done ? null : { text: this.trapped ? 'Зажать ЛКМ — выбраться из капкана (2 с)' : 'Зажать ЛКМ — разобрать капкан (2 с)', can: true };
      case 'mtrap': {
        const tr = this.house.traps[t.ref as number];
        if (!tr || tr.cut) return null;
        const tools: Record<TrapDef['kind'], ItemKind[]> = { wire: ['scissors'], crack: ['board'], pendulum: ['wrench', 'winch_handle'], gas: ['salt'] };
        const label: Record<TrapDef['kind'], string> = {
          wire: 'перерезать растяжку', crack: 'положить доску на провал',
          pendulum: 'заклинить маятник', gas: 'нейтрализовать газ солью',
        };
        const list = tools[tr.kind];
        const sel = this.selectedKind();
        if (sel && list.includes(sel)) return { text: `ПКМ: ${label[tr.kind]}`, can: true };
        const owned = list.find((k) => this.has(k));
        if (owned) return { text: `Возьми в руку: ${ITEM_INFO[owned].name} — затем ПКМ`, can: false };
        return { text: `Ловушка: ${label[tr.kind]}. Нужен ${ITEM_INFO[list[0]].acc}`, can: false };
      }
    }
    return null;
  }

  /** Ловушка особняка под прицелом — отдельный луч только по ловушкам (для ПКМ). */
  private findTrapTarget(): { index: number; trap: TrapDef } | null {
    this.placeCamera(this.time);
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(CENTER, this.camera);
    this.ray.far = 3.0;
    const picks = this.built.picks.filter((m) => m.userData.enabled && m.userData.kind === 'mtrap');
    const hits = this.ray.intersectObjects(picks, false);
    for (const h of hits) {
      const i = h.object.userData.ref as number;
      const trap = this.house.traps[i];
      if (trap && !trap.cut) return { index: i, trap };
    }
    // небольшой запас: ловушка прямо под ногами тоже считается целью
    const p = this.player;
    let best: { index: number; trap: TrapDef } | null = null, bestD = 1.35;
    this.house.traps.forEach((trap, i) => {
      if (trap.cut || trap.level !== this.level) return;
      const d = Math.hypot(trap.x - p.x, trap.z - p.z);
      if (d < bestD) { bestD = d; best = { index: i, trap }; }
    });
    return best;
  }

  /** ПКМ по ловушке: применяем выбранный инструмент. Возвращает true, если действие состоялось. */
  private useTrapTool(): boolean {
    const hit = this.findTrapTarget();
    if (!hit) return false;
    const { index, trap } = hit;
    const sel = this.selectedKind();
    const v = this.built.trapVisuals.get(index);
    const need: Record<TrapDef['kind'], { tools: ItemKind[]; hint: string }> = {
      wire: { tools: ['scissors'], hint: 'Растяжку перерезают ножницами.' },
      crack: { tools: ['board'], hint: 'Провал закрывают длинной доской.' },
      pendulum: { tools: ['wrench', 'winch_handle'], hint: 'Маятник заклинивают разводным ключом или ручкой лебёдки.' },
      gas: { tools: ['salt'], hint: 'Газ нейтрализует соляной кристалл.' },
    };
    const req = need[trap.kind];
    if (!sel || !req.tools.includes(sel)) {
      const owned = req.tools.find((k) => this.has(k));
      this.say0(owned ? `Возьми в руку: ${ITEM_INFO[owned].name}, затем ПКМ.` : req.hint);
      return true;
    }
    if (trap.kind === 'crack') {
      this.take('board');
      if (v?.board) v.board.visible = true;
      this.sound.crack();
      this.say0('Доска легла вдоль прохода — провал перекрыт.');
    } else if (trap.kind === 'wire') {
      if (v?.wire) v.wire.visible = false;
      this.sound.snip();
      this.say0('Растяжка перерезана. Ножницы остались в инвентаре.');
    } else if (trap.kind === 'pendulum') {
      if (v?.moving) v.moving.rotation.z = 0;
      this.sound.ratchet();
      this.say0('Маятник заклинен. Инструмент остался у тебя.');
    } else {
      this.take('salt');
      if (v?.cloud) v.cloud.visible = false;
      this.sound.snip();
      this.say0('Газовая плита обезврежена солью.');
    }
    trap.cut = true;
    this.trapInside.delete(index);
    this.target = null;
    this.emit();
    return true;
  }

  private findTarget(): Record<string, unknown> | null {
    const p = this.player;
    if (p.hidden) return { kind: 'hide', ref: p.hidden };
    this.placeCamera(this.time);
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(CENTER, this.camera);
    this.ray.far = 2.8;
    const list = this.built.picks.filter((m) => m.userData.enabled);
    const hits = this.ray.intersectObjects(list, false);
    if (!hits.length) return null;
    // если прицел проходит через предмет внутри открытого ящика или на кровати — приоритет у предмета
    const first = hits[0];
    for (const h of hits) {
      if (h.distance > first.distance + 0.55) break;
      const ud = h.object.userData;
      if (ud.kind === 'item' && !this.physics.wallBetween(p.x, p.z, h.point.x, h.point.z, null)) return ud;
    }
    // Ловушка у прохода не должна перехватывать ЛКМ: дверь, предмет, сундук и выход важнее.
    // Ловушку обезвреживают правой кнопкой (ПКМ/R) — см. useSelected().
    if (first.object.userData.kind === 'mtrap') {
      for (const h of hits) {
        if (h.distance > first.distance + 0.9) break;
        const k = h.object.userData.kind;
        if (k === 'door' || k === 'item' || k === 'container' || k === 'exit' || k === 'link' || k === 'hide') return h.object.userData;
      }
    }
    const ud = first.object.userData;
    const ignore = ud.kind === 'door' ? ud.ref : ud.kind === 'earth' ? ud.ref : ud.kind === 'exit' ? (ud.ref as ExitDef).edge : null;
    if (ud.kind !== 'trap' && ud.kind !== 'mtrap' && ud.kind !== 'secretswitch' && this.physics.wallBetween(p.x, p.z, first.point.x, first.point.z, ignore)) return null;
    return ud;
  }

  interact() {
    if (this.phase !== 'playing' || this.trapped) return;
    const t = this.findTarget();
    if (!t) return;
    const p = this.player;
    switch (t.kind) {
      case 'item': {
        const it = t.ref as Item;
        const obj = this.built.items[it.id];
        if (it.kind === 'safe_note') {
          // листочек нельзя взять в инвентарь — он остаётся лежать там, где был, и читается на месте
          this.say0('Листочек с паролем! Запомни цифры, чтобы открыть сейф в темнице. Он останется лежать здесь.');
          this.openNote();
          break;
        }
        it.taken = true;
        obj.group.visible = false;
        obj.pick.userData.enabled = false;
        if (it.kind === 'map') {
          for (const r of this.house.rooms) if (!r.secret) r.visited = true;
          this.sound.paper();
          this.say0('План дома! Комнаты отмечены на карте (M). Тайников на нём нет.');
          break;
        }
        const fresh = !this.has(it.kind);
        this.give(it.kind);
        if (fresh) this.selectKind(it.kind);
        this.sound.pickup();
        this.say0(`Подобрано: ${ITEM_INFO[it.kind].name}${PICKUP_HINT[it.kind] ?? ''}`);
        break;
      }
      case 'secretswitch': {
        const e = t.ref as Edge;
        const fr = edgeFrame(e);
        if (e.open) { this.closeEdge(e); break; }
        this.openEdge(e, 1, false);
        this.sound.stoneSlide();
        this.noise(fr.x, fr.z, 10);
        this.say0(e.type === 'leverpass' ? 'Рычаг щёлкнул — участок стены отъехал в сторону!' : 'Печать провернулась — каменная плита ушла в стену!');
        break;
      }
      case 'door': {
        const e = t.ref as Edge;
        const fr = edgeFrame(e);
        const side = (p.x - fr.x) * fr.nx + (p.z - fr.z) * fr.nz > 0 ? 1 : -1;
        if (e.type === 'shelf' || e.type === 'clockpass' || e.type === 'statuepass' || e.type === 'fireplacepass' || e.type === 'mirrorpass' || e.type === 'paintingpass' || e.type === 'leverpass' || e.type === 'sealpass') {
          if (e.type==='mirrorpass' && !e.open && !this.has('lens')) { this.say0('Зеркало не поддаётся. Нужна кварцевая линза.'); break; }
          if (e.type==='mirrorpass' && !e.open && this.selectedKind()!=='lens') { this.say0('Возьми кварцевую линзу в руку и нажми ЛКМ.'); break; }
          if (e.open) this.closeEdge(e);
          else {
            this.openEdge(e, 1, false);
            this.say0(
              e.type === 'clockpass' ? 'Часы отъехали в сторону — за ними тайная комната!'
                : e.type === 'statuepass' ? 'Статуя качнулась и отъехала в сторону. За ней — скрытый проход!'
                  : e.type === 'fireplacepass' ? 'Тяжёлый камин заскрежетал по полу и отодвинулся. За ним — потайной ход!'
                    : 'Шкаф отъехал в сторону. Тайный ход!',
            );
            this.noise(fr.x, fr.z, 9);
          }
          break;
        }
        if (e.type === 'boarded' && e.locked) {
          if (!this.has('hammer')) { this.sound.rattle(); this.say0('Дверь заколочена досками. Нужен молоток.'); break; }
          if (this.selectedKind() !== 'hammer') { this.say0('В руке не молоток. Выбери молоток цифрой или колёсиком.'); break; }
          e.locked = false;
          this.sound.crack();
          this.noise(fr.x, fr.z, 15);
          const d = this.built.doors.get(e.key);
          if (d?.boards) d.boards.visible = false;
          this.say0('Доски сбиты! (очень громко...)');
          this.openEdge(e, side, false);
          break;
        }
        if (e.type === 'grate') {
          if (e.locked) {
            if (!this.has('screwdriver')) { this.sound.rattle(); this.say0('Люк завинчен намертво. Нужна отвёртка.'); break; }
            if (this.selectedKind() !== 'screwdriver') { this.say0('В руке не отвёртка. Выбери отвёртку цифрой или колёсиком.'); break; }
            e.locked = false;
            this.sound.ratchet();
            this.noise(fr.x, fr.z, 5);
            this.say0('Саморезы откручены! Люк можно открывать и закрывать.');
            this.openEdge(e, side, false);
            break;
          }
          if (e.open) this.closeEdge(e); else this.openEdge(e, side, false);
          break;
        }
        if (e.locked && e.keyKind) {
          if (this.selectedKind() === 'lockpick') {
            this.take('lockpick');
            e.locked = false;
            this.sound.unlock();
            this.say0('Отмычка провернулась в замке! Он открыт (отмычка осталась в двери).');
          } else if (!this.has(e.keyKind)) {
            this.sound.rattle();
            this.noise(fr.x, fr.z, 4);
            this.say0(`Заперто. Нужен ${ITEM_INFO[e.keyKind].acc}.`);
            break;
          } else {
            if (this.selectedKind() !== e.keyKind) {
              this.sound.rattle();
              this.say0(`В руке не тот ключ. Возьми в руку: ${ITEM_INFO[e.keyKind].name}.`);
              break;
            }
            this.take(e.keyKind);
            e.locked = false;
            this.sound.unlock();
            this.say0(`Открыто: ${ITEM_INFO[e.keyKind].name} подошёл`);
          }
        }
        if (e.open) this.closeEdge(e); else this.openEdge(e, side, false);
        break;
      }
      case 'container': {
        const f = t.ref as Furn;
        const c = this.built.containers.get(f.id);
        if (!c) break;
        if (f.type === 'safe') {
          if (this.house.safe?.opened) { this.say0('Сейф уже открыт — забери предмет внутри!'); break; }
          this.openSafe();
          break;
        }
        if (f.opened) {
          f.opened = false;
          c.target = 0;
          this.sound.doorClose();
          this.noise(f.x, f.z, 3);
          if (f.item >= 0) {
            const obj = this.built.items[f.item];
            if (!obj.item.taken) obj.pick.userData.enabled = false;
          }
          break;
        }
        const wasLocked = !!f.locked;
        if (f.locked) {
          if (this.selectedKind() === 'lockpick') {
            this.take('lockpick');
          } else {
            if (!this.has('chestkey')) { this.sound.rattle(); this.say0('Сундук заперт на замок. Нужен ключ от сундука.'); break; }
            if (this.selectedKind() !== 'chestkey') { this.say0('В руке не ключ от сундука. Выбери его.'); break; }
            this.take('chestkey');
          }
          f.locked = false;
          if (c.lock) c.lock.visible = false;
          this.sound.unlock();
        }
        f.opened = true;
        c.target = 1;
        this.sound.drawer();
        this.noise(f.x, f.z, 5);
        const firstOpen = !this.inspected.has(f.id);
        this.inspected.add(f.id);
        if (f.item >= 0 && !this.built.items[f.item].item.taken) {
          const obj = this.built.items[f.item];
          obj.item.hidden = false;
          obj.group.visible = true;
          obj.pick.userData.enabled = true;
          if (firstOpen) this.say0(wasLocked ? 'Сундук отперт — внутри что-то лежит!' : 'Тут что-то лежит!');
        } else if (firstOpen) {
          const list = f.type === 'fridge' ? EMPTY_FRIDGE : EMPTY;
          this.say0(list[Math.floor(Math.random() * list.length)]);
        }
        break;
      }
      case 'hide': {
        const f = p.hidden ?? (t.ref as Furn);
        const a = (f.rot * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a);
        const bed = f.type === 'bed';
        if (p.hidden) {
          p.hidden = null;
          p.x = f.x + nx * (f.d / 2 + 0.45);
          p.z = f.z + nz * (f.d / 2 + 0.45);
          this.physics.resolve(p, R, false);
          this.sound.doorClose();
          this.noise(p.x, p.z, 4);
        } else {
          p.hidden = f;
          p.x = f.x; p.z = f.z;
          p.crouch = false;
          this.vx = this.vz = 0;
          this.hideYaw = Math.atan2(-nx, -nz);
          p.yaw = this.hideYaw; p.pitch = 0;
          this.granny.onPlayerHide();
          this.grandpa?.onPlayerHide();
          this.sound.drawer();
          const spotted = this.granny.knowsHide || !!this.grandpa?.knowsHide;
          this.say0(spotted ? 'Тебя видели, когда ты прятался!' : bed ? 'Ты под кроватью. Тсс... (ЛКМ / E — вылезти)' : 'Ты в шкафу. Тсс... (ЛКМ / E — выйти)');
        }
        break;
      }
      case 'gbed': {
        const f = t.ref as Furn;
        if (f.opened) break;
        if (!this.has('shovel')) { this.sound.rattle(); this.say0('Земля плотная. Нужна лопата, чтобы раскопать грядку.'); break; }
        if (this.selectedKind() !== 'shovel') { this.say0('В руке не лопата. Выбери лопату цифрой или колёсиком.'); break; }
        f.opened = true;
        const gb = this.built.gbeds.get(f.id);
        if (gb) { gb.plants.visible = false; gb.dug.visible = true; gb.pick.userData.enabled = false; }
        this.sound.drawer();
        this.noise(f.x, f.z, 7);
        if (f.item >= 0) {
          const obj = this.built.items[f.item];
          obj.item.hidden = false;
          obj.group.visible = true;
          obj.pick.userData.enabled = true;
          this.say0('Ты раскопал грядку — в земле что-то блестит!');
        } else this.say0('Пусто. Только червяки и морковка.');
        break;
      }
      case 'books': this.say0(BOOKS[Math.floor(Math.random() * BOOKS.length)]); break;
      case 'tv': {
        const f = t.ref as Furn;
        if (this.tvT > 0) { this.say0('Телевизор уже орёт.'); break; }
        this.tvT = 9;
        this.sound.noise(1.2, { vol: 0.3, freq: 3000, type: 'highpass' });
        this.noise(f.x, f.z, 16, 'tv');
        this.say0(this.diff.granny ? 'Телевизор заорал на весь дом!' : 'По телевизору — прогноз погоды на 1987 год.');
        break;
      }
      case 'link': this.useLink(t.ref as Link, t.end as 'a' | 'b'); break;
      case 'exit': this.useExit(t.ref as ExitDef); break;
      case 'well': this.interactWell(); break;
      case 'loco': this.interactLoco(); break;
      case 'railgate': this.sound.rattle(); this.say0('Тяжёлые ворота тоннеля не сдвинуть руками.'); break;
      case 'riverpass': this.sound.rattle(); this.say0('Речной туннель заперт течением: сюда уплывёт только починенный плот.'); break;
      case 'earth': {
        const e = t.ref as Edge;
        const fr = edgeFrame(e);
        if (!this.has('shovel')) { this.sound.rattle(); this.say0('Земляная стена. Нужна лопата, чтобы прокопать проход.'); break; }
        if (this.selectedKind() !== 'shovel') { this.say0('В руке не лопата. Выбери лопату цифрой или колёсиком.'); break; }
        e.locked = false;
        e.open = true;
        const ew = this.built.earthWalls.get(e.key);
        if (ew) { ew.mesh.visible = false; ew.collider.active = false; ew.pick.userData.enabled = false; }
        this.sound.drawer();
        this.noise(fr.x, fr.z, 8);
        this.say0('Ты прокопал земляную стену — проход в соседний тоннель открыт!');
        break;
      }
      case 'brick': {
        const decor = this.house.decor[t.ref as number];
        const edge = decor?.edgeKey ? this.house.edges.get(decor.edgeKey) : undefined;
        if (edge && !edge.open) {
          this.sound.stoneSlide();
          this.openEdge(edge, 1, false);
          this.say0('Кирпич вжался внутрь! С каменным скрежетом открылась потайная комната — в её полу люк в канализацию.');
        } else {
          this.sound.click();
          this.say0('Обычный кирпич в стене темницы. Ничего не происходит.');
        }
        break;
      }
      case 'torch': {
        const st = this.built.secretTorch;
        if (t.secret && st) {
          if (!st.lowered) {
            st.lowered = true;
            if (this.house.safe) this.house.safe.torchPulled = true;
            const edge = this.house.edges.get(st.edgeKey);
            this.sound.stoneSlide();
            if (edge) this.openEdge(edge, 1, false);
            this.say0('Факел опустился! С каменным скрежетом открылась секретная комната с сейфом!');
          } else {
            this.say0('Этот факел уже опущен — за стеной открыт проход к сейфу.');
          }
        } else {
          this.sound.click();
          this.say0('Обычный настенный факел. Крепко сидит в камне и не опускается.');
        }
        break;
      }
      case 'rug': {
        const lines = ['Под ковром только пыль и потерянная пуговица.', 'Под ковром пусто. Бабуля явно метёт сюда мусор.', 'Под ковром — засохший пирожок. Без люка.', 'Ничего. Только паук смотрит с осуждением.'];
        this.sound.paper();
        this.say0(lines[Math.floor(Math.random() * lines.length)]);
        break;
      }
      case 'trap': this.say0('Капкан сжат туго. Зажми левую кнопку мыши на 2 секунды.'); break;
      case 'mtrap': {
        const tr = this.house.traps[t.ref as number];
        if (!tr || tr.cut) break;
        this.say0('Ловушку обезвреживают правой кнопкой (ПКМ / R), выбрав нужный предмет в руку.');
        break;
      }
    }
    this.target = null;
    this.frameN = 0;
  }

  private selectKind(k: ItemKind) {
    const i = this.slots().findIndex((s) => s.kind === k);
    if (i >= 0) this.sel = i;
  }

  private useLink(link: Link, end: 'a' | 'b') {
    const lo = this.built.links[link.id];
    if (!link.found) {
      link.found = true;
      if (lo?.cover) lo.cover.visible = false;
      if (link.cover === 'rope') {
        if (lo?.deployed) lo.deployed.visible = true;
        if (lo?.collider) lo.collider.active = true;
        if (lo?.pickFolded) lo.pickFolded.userData.enabled = false;
        if (lo?.pickDeployed) lo.pickDeployed.userData.enabled = true;
        this.sound.climb();
        this.say0('С потолка со скрипом опустилась лестница на чердак!');
        return;
      }
      if (link.cover === 'hay') {
        if (lo?.lock && link.lockedBy && !link.unlocked) lo.lock.visible = true;
        this.sound.paper();
        this.say0(link.lockedBy ? 'Под сеном — железный люк на замке!' : 'Под сеном — потайной люк!');
        return;
      }
      if (link.cover === 'rug') {
        this.sound.drawer();
        this.say0(`Под ковром — потайной люк в полу! Ещё раз ЛКМ — спуститься (${this.linkDestName(link, end)}).`);
        return;
      }
    }
    if (link.lockedBy && !link.unlocked) {
      if (!this.has(link.lockedBy)) {
        this.sound.rattle();
        this.say0(`Люк заперт на замок. Нужен ${ITEM_INFO[link.lockedBy].acc}.`);
        return;
      }
      if (this.selectedKind() !== link.lockedBy) {
        this.sound.rattle();
        this.say0(`В руке не тот ключ. Возьми в руку: ${ITEM_INFO[link.lockedBy].name}.`);
        return;
      }
      this.take(link.lockedBy);
      link.unlocked = true;
      if (lo?.lock) lo.lock.visible = false;
      this.sound.unlock();
      this.say0('Замок с люка снят! Ещё раз ЛКМ — спуститься вниз.');
      return;
    }
    const h = this.house, p = this.player;
    const f = h.furniture[end === 'a' ? link.fb : link.fa];
    const a = (f.rot * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a);
    const ox = p.x, oz = p.z;
    const off = f.type === 'hatch' ? 0 : f.d / 2 + 0.5;
    p.x = f.x + nx * off;
    p.z = f.z + nz * off;
    p.crouch = false; p.pitch = 0;
    this.vx = this.vz = 0;
    this.physics.resolve(p, R, false);
    if (off) {
      let best = -1;
      for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
        const yaw = Math.atan2(-nx, -nz) + turn;
        const [mx, mz] = this.physics.march(p.x, p.z, -Math.sin(yaw), -Math.cos(yaw), 7);
        const d = Math.hypot(mx - p.x, mz - p.z);
        if (d > best + 0.3) { best = d; p.yaw = yaw; }
      }
    }
    this.cell = -1;
    this.trackCell();
    if (lo?.lid) { lo.lid.rotation.x = -1.35; if (lo.hole) lo.hole.visible = true; }
    this.fadeId++;
    this.sound.climb();
    this.noise(ox, oz, 4);
    this.welcomeToLevel(h.levels[this.level].kind);
  }

  private linkDestName(link: Link, end: string): string {
    const h = this.house;
    const tc = end === 'a' ? link.b : link.a;
    return h.levels[h.cellLevel[tc]]?.name ?? 'Подвал';
  }

  private welcomeToLevel(kind: string) {
    const name = this.house.levels[this.level].name;
    const first = !this.visitedSecretLevels.has(this.level);
    this.visitedSecretLevels.add(this.level);
    if (!first) {
      if (kind === 'ground' || kind === 'upper' || kind === 'base') this.say0('Ты снова внутри бабушкиного дома (' + name + ').');
      return;
    }
    const lines: Record<string, string> = {
      attic: 'Чердак! Пыльные сундуки, стропила... и манекены в бабушкиных кофточках.',
      dungeon: 'Подземная темница под первым этажом. Говорят, один из факелов здесь непростой...',
      vault: 'Хранилище варенья! Сотни банок — бабуля готовилась к осаде.',
      doll: 'Кукольная комната... Куклы провожают тебя стеклянными глазами.',
      station: 'Заброшенная подземная станция! На путях стоит старый паровоз...',
      sewer: 'Земляные тоннели! Внизу шумит подземная река, у берега покачивается недостроенный плот...',
    };
    if (lines[kind]) this.say0(lines[kind]);
  }

  private useExit(def: ExitDef) {
    const rt = ROUTES[def.route];
    const left = this.exitLeft(def);
    if (!left.length) { this.startEscape(def); return; }
    const sel = this.selectedKind();
    if (sel && left.includes(sel) && (def.route==='crypt' || def.route==='lift') && left[0]!==sel) {
      this.say0(`Сначала нужно: ${ITEM_INFO[left[0]].name}.`); return;
    }
    const k = sel && left.includes(sel) ? sel : null;
    if (!k) {
      this.sound.rattle();
      const have = left.filter((q) => this.has(q));
      this.say0(have.length
        ? `В руке не то. Возьми в руку и нажми ЛКМ: ${have.map((q) => ITEM_INFO[q].name).join(', ')}.`
        : `${rt.name}. Нужно: ${left.map((q) => ITEM_INFO[q].acc).join(', ')}.`);
      return;
    }
    this.take(k);
    this.exitDone[def.route].add(k);
    const part = this.built.exits[def.route]?.parts[k];
    if (part?.hide) part.hide.visible = false;
    if (part?.show) part.show.visible = true;
    if (def.route === 'raft' && (k === 'raft_planks' || k === 'raft_rope') && this.built.raft) {
      this.sound.raftCreak();
    } else if (def.route === 'raft' && k === 'raft_sail') {
      this.sound.splash();
    } else {
      const loud = LOUD_ITEMS.includes(k);
      if (loud) { this.sound.crack(); this.noise(def.x - def.nx, def.z - def.nz, 15); }
      else if (k === 'cutters' || k === 'saw') this.sound.snip();
      else this.sound.unlock();
    }
    this.say0(rt.done[k] ?? 'Готово.');
    if (!LOUD_ITEMS.includes(k)) this.noise(def.x - def.nx * 0.8, def.z - def.nz * 0.8, 6);
  }

  private startEscape(def: ExitDef) {
    if (def.route === 'raft') { this.startRaftEscape(); return; }
    const p = this.player;
    this.phase = 'escape';
    this.scareT = 0;
    this.escDef = def;
    this.escV = 0;
    this.wonRoute = def.route;
    this.sound.mode = 'off';
    if (def.route === 'door') this.openEdge(def.edge, 1, false);
    if (def.route === 'roof' || def.route === 'lift' || def.route === 'crypt') {
      // снимаем невидимый барьер в проёме балкона — игрок полезет наружу по лестнице
      const d = this.built.doors.get(def.edge.key);
      if (d) d.collider.active = false;
    }
    if (def.route === 'car') {
      const f = this.house.furniture[def.furn];
      p.x = f.x + def.nx * 0.78;
      p.z = f.z + def.nz * 0.78;
      p.crouch = false;
      this.sound.engine();
    } else this.sound.door();
    this.sound.win();
    this.emit();
  }

  private startRaftEscape() {
    this.phase = 'escape';
    this.raftEsc = true;
    this.locoEsc = false;
    this.secretWon = false;
    this.wonRoute = 'raft';
    this.escDef = null;
    this.scareT = 0;
    this.escV = 0;
    this.player.crouch = false;
    this.player.hidden = null;
    if (this.built.riverGate) this.built.riverGate.collider.active = false;
    this.sound.mode = 'off';
    this.sound.splash();
    this.sound.win();
    this.emit();
  }

  // ------------------------------------------------------------ колодец и секретный танк
  private wellPrompt(): { text: string; can: boolean } {
    if (!this.wellHasCrank) {
      if (!this.has('crank')) return { text: 'Колодец без ручки — барабан не повернуть. Нужна ручка для колодца', can: false };
      if (this.selectedKind() === 'crank') return { text: 'ЛКМ: поставить ручку на колодец', can: true };
      return { text: 'Ручка у тебя в карманах — выбери её в руку (цифры / колесо)', can: false };
    }
    if (this.wellRaising) return { text: 'Крутишь... Ведро поднимается из колодца...', can: false };
    if (!this.wellRaised) return { text: 'ЛКМ: крутить ручку и поднять ведро', can: true };
    return { text: 'Ведро поднято! Забери предмет, который внутри него', can: false };
  }

  private interactWell() {
    const w = this.built.well;
    if (!w) return;
    if (!this.wellHasCrank) {
      if (!this.has('crank')) { this.sound.rattle(); this.say0('Барабан колодца не вращается: сорвана ручка. Поищи ручку для колодца в доме!'); return; }
      if (this.selectedKind() !== 'crank') { this.say0('Выбери ручку для колодца в инвентаре и нажми ЛКМ.'); return; }
      this.take('crank');
      this.wellHasCrank = true;
      w.crank.visible = true;
      this.sound.unlock();
      this.say0('Ручка вставлена! Теперь нажми ЛКМ по колодцу ещё раз, чтобы поднять ведро.');
      return;
    }
    if (this.wellRaising || this.wellRaised) {
      if (this.wellRaised) this.say0('Ведро уже наверху — в нём лежит что-то интересное!');
      return;
    }
    // Перемещаем находку внутрь ведра ДО начала подъёма: она едет вместе с ведром.
    const wc = this.house.well;
    const itObj = wc ? this.built.items[wc.itemId] : null;
    if (itObj) {
      // Находка уже закреплена внутри ведра при сборке сцены.
      // До полного подъёма она невидима и не может попасть в инвентарь.
      itObj.item.hidden = true;
      itObj.group.visible = false;
      itObj.pick.userData.enabled = false;
    }
    this.wellRaising = true;
    this.wellT = 0;
    this.sound.ratchet();
    this.say0('Трос скрипит, барабан крутится... что же бабуля утопила?');
  }

  private updateWell(dt: number) {
    if (!this.wellRaising) return;
    this.wellT += dt / 1.9;
    if (this.wellT >= 1) {
      this.wellT = 1;
      this.wellRaising = false;
      this.wellRaised = true;
      this.sound.pickup();
      const wc = this.house.well;
      if (!wc) return;
      const itObj = this.built.items[wc.itemId];
      // Находка уже находится внутри ведра; теперь её можно подобрать.
      itObj.item.hidden = false;
      itObj.group.visible = true;
      itObj.pick.userData.enabled = true;
      // чтобы прицел попадал именно в предмет, колодец перестаёт перехватывать луч
      if (this.built.well) this.built.well.pick.userData.enabled = false;
      this.say0(`Ведро наверху! Внутри лежит: ${ITEM_INFO[itObj.item.kind].name}! Возьми его (ЛКМ).`);
    }
  }

  private locoLeft() { return this.house.secret ? this.house.secret.needs.filter((k) => !this.locoDone.has(k)) : []; }
  private locoPrompt(): { text: string; can: boolean } {
    const left = this.locoLeft();
    if (!left.length) return { text: 'Паровоз под парами! ЛКМ — дать гудок и уехать по тоннелю!', can: true };
    const sel = this.selectedKind();
    if (sel && left.includes(sel)) return { text: `ЛКМ: ${sel === 'coal' ? 'засыпать уголь в топку' : sel === 'loco_key' ? 'вставить ключ машиниста' : 'поставить рычаг регулятора'}`, can: true };
    return { text: `Старый паровоз. Не хватает: ${left.map((k) => ITEM_INFO[k].name).join(', ')}${left.some((k) => this.has(k)) ? ' (часть у тебя — возьми в руку)' : ''}`, can: false };
  }

  private interactLoco() {
    const left = this.locoLeft();
    if (!left.length) { this.startLocoEscape(); return; }
    const sel = this.selectedKind();
    if (!sel || !left.includes(sel)) {
      const have = left.filter((k) => this.has(k));
      this.sound.rattle();
      this.say0(have.length
        ? `Для паровоза возьми в руку: ${have.map((k) => ITEM_INFO[k].name).join(', ')}.`
        : `Паровоз не поедет. Нужно найти: ${left.map((k) => ITEM_INFO[k].acc).join(', ')}.`);
      return;
    }
    this.take(sel);
    this.locoDone.add(sel);
    this.exitDone.train.add(sel);
    if (sel === 'coal') { this.sound.drawer(); this.say0('Уголь в топке — паровоз начинает пыхтеть!'); if (this.built.loco) this.built.loco.smoke.visible = true; }
    else if (sel === 'loco_key') { this.sound.unlock(); this.say0('Ключ машиниста повернулся в замке.'); }
    else { this.sound.unlock(); this.say0('Рычаг регулятора встал на место.'); }
    if (!this.locoLeft().length) this.say0('Паровоз готов! Ещё раз ЛКМ — и в путь!');
  }

  private startLocoEscape() {
    this.phase = 'escape';
    this.locoEsc = true;
    this.secretWon = false;
    this.wonRoute = 'train';
    this.escDef = null;
    this.scareT = 0;
    this.escV = 0;
    this.player.crouch = false;
    this.player.hidden = null;
    if (this.built.railGate) this.built.railGate.collider.active = false;
    if (this.built.loco) this.built.loco.smoke.visible = true;
    this.sound.mode = 'off';
    this.sound.engine();
    this.sound.win();
    this.emit();
  }

  toggleCrouch() {
    const p = this.player;
    if (p.hidden || this.phase !== 'playing' || this.trapped) return;
    if (p.crouch && this.physics.inCrawl(p.x, p.z, R)) { this.say0('Тут не встать.'); return; }
    p.crouch = !p.crouch;
  }

  toggleFlash() {
    if (this.phase !== 'playing') return;
    if (!this.settings.dark) { this.say0('Светло — фонарик не нужен. Темноту можно включить в настройках.'); return; }
    if (this.flashDeadT > 0) {
      this.sound.click();
      this.say0('Фонарик не включается — барахлит контакт...');
      return;
    }
    this.flashOn = !this.flashOn;
    this.flash.intensity = this.flashOn ? FLASH : 0;
    this.flashFill.intensity = this.flashOn ? 0.35 : 0;
    this.sound.click();
    this.say0(this.flashOn ? 'Фонарик включён.' : 'Фонарик выключен: темно, и бабке тебя труднее заметить.');
  }

  eatPie() {
    if (this.phase !== 'playing') return;
    if (!this.has('pie')) { this.say0('Пирожков нет. Они лежат на столах и в сундуках.'); return; }
    this.take('pie');
    const p = this.player;
    p.stamina = 1; p.tired = false;
    this.boostT = 10;
    this.sound.eat();
    this.say0('Пирожок с капустой: 10 секунд бега без усталости.');
  }

  throwJam() {
    const p = this.player;
    if (this.phase !== 'playing' || p.hidden || this.trapped) return;
    if (!this.has('jam')) { this.say0('Нет банки варенья, чтобы бросить.'); return; }
    this.take('jam');
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const reach = 3.5 + (p.pitch + 0.6) * 5;
    const [tx, tz] = this.physics.march(p.x, p.z, dx, dz, Math.max(2, Math.min(9, reach)));
    const mesh = makeItemMesh('jam', this.built.mats);
    this.scene.add(mesh);
    this.thrown.push({ mesh, t: 0, fx: p.x + dx * 0.3, fy: p.eye - 0.2, fz: p.z + dz * 0.3, tx, tz, lv: this.level });
    this.sound.whoosh();
  }

  /** Новое (часть 2): дымовая шашка. Приземлившись, на несколько секунд оглушает бабку рядом — можно проскочить мимо неё. */
  throwSmoke() {
    const p = this.player;
    if (this.phase !== 'playing' || p.hidden || this.trapped) return;
    if (!this.has('smoke')) { this.say0('Дымовых шашек нет. Их прячут в подвале особняка.'); return; }
    this.take('smoke');
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const reach = 3.5 + (p.pitch + 0.6) * 5;
    const [tx, tz] = this.physics.march(p.x, p.z, dx, dz, Math.max(2, Math.min(9, reach)));
    const mesh = makeItemMesh('smoke', this.built.mats);
    this.scene.add(mesh);
    this.thrown.push({ mesh, t: 0, fx: p.x + dx * 0.3, fy: p.eye - 0.2, fz: p.z + dz * 0.3, tx, tz, lv: this.level, smoke: true });
    this.sound.whoosh();
  }

  /**
   * Новое (часть 2): старинный колокол или слеза графини.
   * Бросок отвлекает бабку: колокол звенит несколько секунд подряд, камень — один раз, но громко.
   */
  throwDecoy(kind: 'bell' | 'gem') {
    const p = this.player;
    if (this.phase !== 'playing' || p.hidden || this.trapped) return;
    if (!this.has(kind)) { this.say0(kind === 'bell' ? 'Колоколов при себе нет.' : 'У тебя нет драгоценных камней.'); return; }
    this.take(kind);
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const reach = 3.5 + (p.pitch + 0.6) * 5;
    const [tx, tz] = this.physics.march(p.x, p.z, dx, dz, Math.max(2, Math.min(9, reach)));
    const mesh = makeItemMesh(kind, this.built.mats);
    this.scene.add(mesh);
    this.thrown.push({ mesh, t: 0, fx: p.x + dx * 0.3, fy: p.eye - 0.2, fz: p.z + dz * 0.3, tx, tz, lv: this.level, decoy: kind });
    this.sound.whoosh();
    this.say0(kind === 'bell' ? 'Колокол полетел — сейчас будет звон!' : 'Камень отскочит и зазвенит.');
  }

  /** Церковная свеча: 25 секунд сильного ровного света, который не гаснет и не барахлит */
  lightCandle() {
    if (this.phase !== 'playing') return;
    if (!this.has('candle')) { this.say0('Свечей при себе нет. Их прячут в потайных комнатах.'); return; }
    this.take('candle');
    this.candleT = 25;
    this.sound.eat();
    this.say0('Свеча зажжена: 25 секунд ровного света.');
  }

  /** Оберег графини: 15 секунд — шаги почти не слышно, выносливость не тратится */
  useCharm() {
    if (this.phase !== 'playing') return;
    if (!this.has('charm')) { this.say0('Оберега при себе нет. Он спрятан в тайной комнате.'); return; }
    this.take('charm');
    this.charmT = 15;
    this.sound.unlock();
    this.say0('Оберег хранит тебя 15 секунд: шаги тихие, бег без усталости.');
  }

  /** Новое (часть 2): флакон масла — смазывает выбранную дверь, люк или шкаф, чтобы они открывались бесшумно. */
  oilTarget() {
    const t = this.target;
    if (this.phase !== 'playing') return;
    if (!this.has('oil')) { this.say0('Масла нет. Его прячут в кладовых и мастерских особняка.'); return; }
    const e = t && t.kind === 'door' ? (t.ref as Edge) : null;
    if (!e) { this.say0('Наведи прицел на дверь, люк или шкаф, чтобы смазать петли.'); return; }
    if (e.oiled) { this.say0('Эти петли уже смазаны.'); return; }
    this.take('oil');
    e.oiled = true;
    this.sound.snip();
    this.say0('Петли смазаны. Теперь эта дверь открывается бесшумно.');
  }

  shoot() {
    const p = this.player;
    const weapon=this.selectedKind();
    if (this.phase !== 'playing' || p.hidden || (weapon!=='crossbow' && weapon!=='flaregun') || this.reloadT > 0 || this.trapped) return;
    const ammo: 'bolt'|'flare'=weapon==='flaregun'?'flare':'bolt';
    if (!this.has(ammo)) { this.sound.click(); this.say0(ammo==='flare'?'Ракет нет. Поищи в тайных комнатах.':'Болтов нет. Поищи по дому.'); return; }
    this.take(ammo); this.reloadT=ammo==='flare'?2.2:1.3;
    if(ammo==='flare') { this.sound.shot(); this.noise(p.x,p.z,15); } else this.sound.twang();
    const cp = Math.cos(p.pitch);
    const dir = new THREE.Vector3(-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp);
    const from = this.camera.position.clone();
    const g = this.granny;
    let hit = false, range = 18;
    if (!g.disabled && g.level === this.level) {
      const to = new THREE.Vector3(g.x, this.levelY() + 1.05, g.z).sub(from);
      const along = to.dot(dir);
      if (along > 0.2 && along < 18) {
        const off = to.clone().addScaledVector(dir, -along).length();
        if (off < 0.42 + along * 0.012 && this.physics.los(p.x, p.z, g.x, g.z, 1.2)) { hit = true; range = along; }
      }
    }
    if (!hit) {
      const hl = Math.hypot(dir.x, dir.z) || 1e-6;
      const [wx, wz] = this.physics.march(p.x, p.z, dir.x / hl, dir.z / hl, 18);
      range = Math.hypot(wx - p.x, wz - p.z) / hl;
      if (dir.y < -0.01) range = Math.min(range, (p.eye - 0.03) / -dir.y);
      else if (dir.y > 0.01) range = Math.min(range, (WH - p.eye - 0.03) / dir.y);
      range = Math.min(18, range);
    }
    const mesh = makeItemMesh(ammo, this.built.mats);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.bolts.push({ mesh, from, dir, range, t: 0, hit, kind:ammo });
  }

  // ------------------------------------------------------------ капканы и дробовик
  dropTrap(x: number, z: number) {
    if (this.diff.id === 'peaceful' || this.granny.disabled || this.phase !== 'playing') return;
    if (this.traps.filter((t) => t.armed).length >= 12) return;
    if (this.dist(x, z, this.player.x, this.player.z) < 5) return;
    for (const t of this.traps) if (!t.done && Math.hypot(t.x - x, t.z - z) < 2.5) return;
    const probe = { x, z };
    this.physics.resolve(probe, 0.42, false);
    if (Math.hypot(probe.x - x, probe.z - z) > 0.08) return;
    const h = this.house;
    const cell = Math.floor(z / CS) * h.w + Math.floor(x / CS);
    if (h.cellRoom[cell] < 0 || h.linkAt.has(cell)) return;
    const lv = h.cellLevel[cell], roomId = h.cellRoom[cell];
    const group = new THREE.Group();
    group.position.set(x, 0, z); // координаты внутри группы уровня: локальный y=0 — чистый пол
    group.rotation.y = (Math.random() * 4 | 0) * (Math.PI / 2);

    // Плита капкана на 3 см выше пола — никакого z-fighting с полом
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.38), this.trapPlateMat);
    plate.position.y = 0.05;
    group.add(plate);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.025, 12), this.trapJawMat);
    pad.position.y = 0.084; // нижняя грань 0.0715 — выше плиты (0.07)
    group.add(pad);

    // Две простые геометрически чистые челюсти на шарнирах слева и справа (не пересекают друг друга и плиту)
    const mkJaw = (s: number) => {
      const g = new THREE.Group();
      g.position.set(s * 0.2, 0.072, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.26), this.trapJawMat);
      bar.position.y = 0.14;
      g.add(bar);
      for (const zz of [-0.1, -0.033, 0.033, 0.1]) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.022), this.trapJawMat);
        tooth.position.set(-s * 0.016, 0.3, zz); // выше верхушки полосы (0.28)
        g.add(tooth);
      }
      group.add(g);
      return g;
    };
    const jawL = mkJaw(-1), jawR = mkJaw(1);
    const roomGrp = this.built.roomGroups[roomId] ?? this.built.levelGroups[lv];
    roomGrp.add(group);

    const pick = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.68), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(x, 0.16, z);
    const trap: TrapObj = { id: this.traps.length, x, z, lv, armed: true, done: false, group, pick, jawL, jawR, openT: 1 };
    pick.userData = { kind: 'trap', ref: trap, enabled: true };
    roomGrp.add(pick);
    this.built.picks.push(pick);
    this.traps.push(trap);
    this.sound.snap();
  }

  private updateTraps(dt: number) {
    for (const t of this.traps) {
      if (!t.armed || t.done) continue;
      const p = this.player;
      if (!p.hidden && t.lv === this.level && Math.hypot(p.x - t.x, p.z - t.z) < 0.5) {
        t.armed = false;
        this.trapped = t;
        this.trapProgress = 0;
        this.vx = this.vz = 0;
        this.sound.snap();
        this.noise(p.x, p.z, 15);
        this.say0('КАПКАН! Наведись на него и зажми ЛКМ на пару секунд!');
      }
    }
    // плавный поворот симметричных челюстей вокруг своих шарниров (никогда не пересекаются)
    for (const t of this.traps) {
      const target = t.armed ? 1 : 0;
      t.openT += (target - t.openT) * Math.min(1, dt * 14);
      const ang = -0.16 + t.openT * 1.22;
      t.jawL.rotation.z = ang;  // левая челюсть при закрытии смотрит вертикально влево от центра
      t.jawR.rotation.z = -ang; // правая — зеркально вправо от центра (обе закрыты — зубцы сверху, нет наложений)
      t.pick.userData.enabled = !t.done;
    }

    if (this.holding) {
      this.target = this.findTarget();
      const tr = this.target?.kind === 'trap' ? (this.target.ref as TrapObj) : null;
      if (tr && !tr.done) {
        this.trapProgress += dt;
        if (this.trapProgress >= TRAP_TIME) this.disarmTrap(tr);
      } else this.trapProgress = 0;
    } else this.trapProgress = 0;
  }

  private disarmTrap(tr: TrapObj) {
    tr.armed = false;
    tr.done = true;
    tr.group.visible = false;
    const pi = this.built.picks.indexOf(tr.pick);
    if (pi >= 0) this.built.picks.splice(pi, 1);
    this.trapped = null;
    this.trapProgress = 0;
    this.holding = false;
    this.sound.unlock();
    this.say0('Ты выбрался из капкана!');
  }

  /** Выстрел деда: дробь летит по лучам и не проходит сквозь стены, закрытые двери и шкафы */
  fireShotgun(g: Granny) {
    if (this.phase !== 'playing' || g.disabled) return;
    this.sound.shot();
    this.noise(g.x, g.z, 30);
    if (this.phase !== 'playing') return; // если наводка уже закончилась поимкой
    const ly = this.house.levels[g.level]?.y ?? 0;
    const start = new THREE.Vector3(g.x + Math.sin(g.yaw) * 0.45, ly + 1.28, g.z + Math.cos(g.yaw) * 0.45);
    let hitPlayer = false;
    const p = this.player;
    const sameFloor = g.level === this.level;
    const clearToPlayer = sameFloor && !p.hidden && this.physics.los(g.x, g.z, p.x, p.z, 1.25);
    const baseA = g.yaw;
    const pellets = 8;
    for (let i = 0; i < pellets; i++) {
      const a = baseA + (i - (pellets - 1) / 2) * 0.032 + (Math.random() - 0.5) * 0.03;
      const dx = Math.sin(a), dz = Math.cos(a);
      const hit = this.physics.raycast(start.x, start.z, dx, dz, 19, 1.25);
      const end = new THREE.Vector3(start.x + dx * hit.d, start.y, start.z + dz * hit.d);
      const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
      const mat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 });
      const line = new THREE.Line(geo, mat);
      line.position.set(0, 0, 0);
      this.built.levelGroups[g.level]?.add(line);
      this.pellets.push({ line, t: 0.22 });
      if (!hitPlayer && clearToPlayer && hit.d >= 0) {
        // пересекает ли сегмент дроби игрока до первой стены
        const t = ((p.x - start.x) * dx + (p.z - start.z) * dz);
        if (t > 0 && t <= hit.d) {
          const cx = start.x + dx * t - p.x, cz = start.z + dz * t - p.z;
          if (Math.hypot(cx, cz) < (p.crouch ? 0.27 : 0.36)) hitPlayer = true;
        }
      }
    }
    this.say('hear', g, true);
    if (hitPlayer) {
      this.catchLine = 'Дробь прошла. Бабуля уже ставит компот.';
      this.beginScare(g);
    } else {
      this.say0('Дробь застряла в стенах и дверях. Держись за укрытиями!');
    }
  }

  // ------------------------------------------------------------ поимка
  onCatch(who: Granny) {
    if (this.phase !== 'playing') return;
    const p = this.player;
    if (p.hidden) {
      const f = p.hidden, a = (f.rot * Math.PI) / 2;
      p.hidden = null;
      p.x = f.x + Math.sin(a) * (f.d / 2 + 0.4);
      p.z = f.z + Math.cos(a) * (f.d / 2 + 0.4);
    }
    const dx0 = who.x - p.x, dz0 = who.z - p.z, d = Math.hypot(dx0, dz0) || 1;
    const dx = dx0 / d, dz = dz0 / d;
    who.x = p.x + dx * 0.9;
    who.z = p.z + dz * 0.9;
    who.setScare(true);
    who.faceTo(p.x, p.z);
    this.catchLine = '';
    this.say('catch', who, who.isGrandpa);
    this.beginScare(who);
  }

  private beginDogCatch() {
    const dog = this.dog;
    if (!dog || this.phase !== 'playing') return;
    const p = this.player;
    const lines = [
      'Поймал! Хороший пёс — плохой внучок!',
      'Дружок залаял и не отпустил! Марш за стол!',
      'Дворовый пёс сцапал тебя за штанину!',
      'Так-так! Дружок сделал своё дело.',
    ];
    this.catchLine = lines[Math.floor(Math.random() * lines.length)];
    this.sub = this.catchLine;
    this.subT = 2.2;
    // пёс встаёт прямо перед игроком и смотрит ему в лицо
    const dx = dog.x - p.x, dz = dog.z - p.z, d = Math.hypot(dx, dz) || 1;
    dog.x = p.x + (dx / d) * 0.85;
    dog.z = p.z + (dz / d) * 0.85;
    this.physics.resolve(dog, 0.34, false);
    dog.yaw = Math.atan2(p.x - dog.x, p.z - dog.z);
    dog.group.position.set(dog.x, this.house.levels[dog.level].y, dog.z);
    dog.group.rotation.y = dog.yaw;
    this.phase = 'scare';
    this.dogScare = true;
    this.scareT = 0;
    this.trapped = null;
    this.holding = false;
    this.trapProgress = 0;
    this.sound.mode = 'off';
    this.sound.dogBark(1, 0);
    this.sound.scare();
    this.emit();
  }

  private beginScare(who: Granny) {
    this.phase = 'scare';
    this.dogScare = false;
    this.scareT = 0;
    this.scareEnemy = who;
    this.trapped = null;
    this.holding = false;
    this.trapProgress = 0;
    this.subT = Math.max(this.subT, 2);
    this.sound.mode = 'off';
    this.sound.scare();
    this.emit();
  }

  // ------------------------------------------------------------ главный цикл
  private frame = (t: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const raw = t - this.last;
    const dt = Math.min(0.2, raw / 1000);
    this.last = t;
    this.frameMs += (Math.min(250, raw) - this.frameMs) * 0.08;
    const floor = this.frameMs > 110 ? 0.6 : 0.75;
    if (++this.frameCount % 24 === 0 && this.frameMs > 50 && this.pixelRatio > floor) {
      this.pixelRatio = Math.max(floor, this.pixelRatio * 0.82);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.resize();
    }
    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < steps; i++) {
      if (this.phase === 'playing') this.update(dt / steps);
      else if (this.phase === 'scare') this.updateScare(dt / steps);
      else if (this.phase === 'escape') this.updateEscape(dt / steps);
    }
    this.animateWorld(dt, t / 1000);
    this.placeCamera(t / 1000);
    this.renderer.render(this.scene, this.camera);
    this.hudT -= dt;
    if (this.hudT <= 0) { this.hudT = 0.1; this.emit(); }
  };

  /** Часть 2 — повторно срабатывающие ловушки: вход/выход из зоны, а не одноразовый флаг. */
  private updateMansionTraps() {
    if (this.phase !== 'playing' || this.player.hidden) return;
    const p=this.player;
    for(let i=0;i<this.house.traps.length;i++) {
      const t=this.house.traps[i];
      if(t.level!==this.level || t.cut) { this.trapInside.delete(i); continue; }
      const dx=p.x-t.x, dz=p.z-t.z;
      const along=t.rot%2===0?dx:dz, across=t.rot%2===0?dz:dx;
      const inside=t.kind==='crack' ? Math.abs(along)<=1.18 && Math.abs(across)<=0.85
        : t.kind==='wire' ? Math.abs(along)<=1.02 && Math.abs(across)<=0.42
        : Math.hypot(dx,dz)<=0.9;
      if(!inside) { this.trapInside.delete(i); t.sprung=false; continue; }
      if(this.trapInside.has(i)) continue;
      this.trapInside.add(i); this.springMansionTrap(t,i);
    }
  }

  private springMansionTrap(t: TrapDef, idx: number) {
    const p=this.player; t.sprung=true;
    if(t.kind==='crack') {
      this.sound.crack(); this.noise(t.x,t.z,17);
      p.x=t.fx; p.z=t.fz; p.crouch=true; p.eye=EYE_CROUCH; this.vx=this.vz=0;
      this.level=t.fallLevel; this.physics.resolve(p,R,false); this.cell=-1; this.trackCell(); this.applyLighting();
      this.slowT=15; this.say0('ПОЛ ПРОВАЛИЛСЯ! Ты на этаже ниже. Пока не придёшь в себя — только ползком.'); return;
    }
    if(t.kind==='wire') {
      this.sound.smash(); this.noise(t.x,t.z,15,'jam'); this.say0('Растяжка! Колокольчик звенит — бабуля слышит. Ножницами можно перерезать леску.'); return;
    }
    if(t.kind==='pendulum') {
      if(p.crouch) { this.say0('Маятник прошёл над головой: пригнись и проскользни.'); return; }
      this.sound.crack(); this.noise(t.x,t.z,10); this.slowT=5;
      this.say0('Лезвие маятника задело тебя! Присядь или заклини механизм разводным ключом.'); return;
    }
    const v=this.built.trapVisuals.get(idx); if(v?.cloud) { v.cloud.visible=true; v.cloud.userData.until=this.time+3; }
    this.sound.smash(); this.slowT=8; this.say0('Газовая плита! Дышать трудно — ползи к выходу. Соляной кристалл обезвредит её.');
  }

  private update(dt: number) {
    this.time += dt;
    const p = this.player, k = this.keys;
    const lx = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0), ly = (k.ArrowDown ? 1 : 0) - (k.ArrowUp ? 1 : 0);
    if (lx || ly) this.look(lx * dt * 900, ly * dt * 600);
    if (this.boostT > 0) this.boostT -= dt;
    if (this.candleT > 0) this.candleT -= dt;
    if (this.charmT > 0) this.charmT -= dt;
    if (this.reloadT > 0) this.reloadT -= dt;
    if (this.slowT > 0) {
      this.slowT -= dt;
      // после обвала, удара маятника или газа приходится ползти — бег недоступен
      if (this.slowT > 0) p.crouch = true;
    }

    if (!p.hidden && !this.trapped) {
      const ctl = this.settings.controls;
      let f = (k[ctl.forward] ? 1 : 0) - (k[ctl.backward] ? 1 : 0) - this.touchMove.y;
      let s = (k[ctl.right] ? 1 : 0) - (k[ctl.left] ? 1 : 0) + this.touchMove.x;
      const len = Math.hypot(f, s);
      if (len > 1) { f /= len; s /= len; }
      const wantRun = (k[this.settings.controls.sprint] || k.ShiftRight || this.touchRun) && len > 0.1 && !p.crouch && this.slowT <= 0;
      const run = wantRun && !p.tired;
      if (run && this.boostT <= 0 && this.charmT <= 0) { p.stamina -= dt / 5.5; if (p.stamina <= 0) { p.stamina = 0; p.tired = true; } }
      else if (!run) { p.stamina = Math.min(1, p.stamina + dt / (len > 0.1 ? 9 : 6)); if (p.stamina > 0.3) p.tired = false; }
      const speed = (p.crouch ? 1.55 : run ? 5.1 : 3.0) * (this.dogSlowT > 0 ? 0.65 : 1) * (this.slowT > 0 ? 0.72 : 1);
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const tvx = (fx * f + rx * s) * speed, tvz = (fz * f + rz * s) * speed;
      const a = Math.min(1, dt * 12);
      this.vx += (tvx - this.vx) * a;
      this.vz += (tvz - this.vz) * a;
      const ox = p.x, oz = p.z;
      p.x += this.vx * dt;
      p.z += this.vz * dt;
      this.updateFridges(dt, tvx, tvz);
      this.physics.resolve(p, R, p.crouch);
      const moved = Math.hypot(p.x - ox, p.z - oz);
      this.bob += moved * (p.crouch ? 5 : 3.6);
      this.stepAcc += moved;
      const stride = p.crouch ? 0.65 : run ? 1.15 : 0.82;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        this.sound.step(run, p.crouch);
        if (!p.crouch) this.noise(p.x, p.z, (run ? 7.5 : 2.6));
      }
      this.crawlHint = !p.crouch && this.physics.crawlNear(p.x, p.z, R + 0.28);
      this.trackCell();
    } else this.crawlHint = false;
    const targetEye = p.hidden ? (p.hidden.type === 'bed' ? EYE_BED : 1.45) : p.crouch ? EYE_CROUCH : EYE;
    p.eye += (targetEye - p.eye) * Math.min(1, dt * 10);

    this.updateFlashlight(dt);
    this.updateTraps(dt);
    this.updateMansionTraps();
    this.updateWell(dt);
    if (this.phase !== 'playing') return;
    this.updateDog(dt);
    this.granny.update(dt);
    if (this.phase !== 'playing') return;
    if (this.grandpa) {
      this.grandpa.update(dt);
      if (this.phase !== 'playing') return;
    }

    if (++this.frameN % 2 === 0) this.target = this.findTarget();

    const actors = this.activeEnemies();
    const anyChase = actors.some((e) => e.state === 'chase');
    const anySearch = actors.some((e) => e.state === 'investigate' || e.state === 'search');
    this.sound.mode = anyChase ? 'chase' : anySearch ? 'tense' : 'calm';
    const d = actors.reduce((m, e) => Math.min(m, this.dist(e.x, e.z, p.x, p.z)), 99);
    this.hbT -= dt;
    if (this.hbT <= 0 && d < 9) {
      this.hbT = anyChase ? 0.42 : 0.55 + d * 0.09;
      this.sound.heartbeat(anyChase ? 0.3 : 0.24 * (1 - d / 9));
    }
    if (this.tvT > 0) this.tvT -= dt;
    if (this.creakT > 0) this.creakT -= dt;
    if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.msg = null;
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.sub = null;
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 1.2);

    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const th = this.thrown[i];
      const ly0 = this.house.levels[th.lv].y;
      th.t += dt / 0.55;
      const u = Math.min(1, th.t);
      th.mesh.position.set(th.fx + (th.tx - th.fx) * u, ly0 + th.fy * (1 - u) + 0.05 * u + Math.sin(u * Math.PI) * 0.6, th.fz + (th.tz - th.fz) * u);
      th.mesh.rotation.x += dt * 9;
      if (u >= 1) {
        this.scene.remove(th.mesh);
        this.thrown.splice(i, 1);
        if (th.smoke) {
          // дымовая шашка шипит и заволакивает всё вокруг: бабка рядом на несколько секунд теряет ориентацию
          this.sound.smash();
          const g = this.granny;
          if (!g.disabled && g.level === th.lv && g.state !== 'stunned' && Math.hypot(g.x - th.tx, g.z - th.tz) < 7.5) {
            g.stun(4);
            this.say0('Дымовая шашка! Бабуля дезориентирована на 4 секунды — беги!');
          } else {
            this.say0('Шашка шипит в дыму... Бабули рядом нет.');
          }
          this.noise(th.tx, th.tz, 4);
          continue;
        }
        if (th.decoy) {
          // приманка: колокол звенит несколько секунд подряд, камень — один раз, но звонко
          this.built.levelGroups[th.lv].add(th.mesh);
          th.mesh.position.set(th.tx, 0.05, th.tz);
          th.mesh.rotation.x = 0;
          if (th.decoy === 'bell') {
            this.ringers.push({ x: th.tx, z: th.tz, lv: th.lv, left: 11, acc: 0 });
            this.sound.smash();
            this.noise(th.tx, th.tz, 15, 'jam');
            this.say0('Колокол звенит! Бабуля услышит и побежит на звук.');
          } else {
            this.sound.thunk();
            this.noise(th.tx, th.tz, 12, 'jam');
            this.say0('Камень звонко отскочил — бабуля обернётся на шум.');
          }
          continue;
        }
        const remains = makeJamRemainsMesh(this.built.mats);
        remains.position.set(th.tx, 0, th.tz);
        remains.rotation.y = Math.random() * Math.PI * 2;
        this.built.levelGroups[th.lv].add(remains);
        const drop: JamDrop = { x: th.tx, z: th.tz, lv: th.lv, ttl: 30, eaten: false, mesh: remains };
        this.jamDrops.push(drop);
        this.sound.smash();
        this.attractDogToJam(th.tx, th.tz, th.lv, drop);
        this.noise(th.tx, th.tz, 17, 'jam');
        if (!this.dog || this.dog.state !== 'to_jam') {
          this.say0(this.diff.granny ? 'Банка вдребезги! Бабуля это слышала (дед — не слышит).' : 'Банка вдребезги! Остатки варенья растеклись по полу.');
        }
      }
    }
    // звонящие приманки: колокол тянет бабку к себе, пока не стихнет
    for (let i = this.ringers.length - 1; i >= 0; i--) {
      const r = this.ringers[i];
      r.left -= dt;
      r.acc += dt;
      if (r.acc >= 1) {
        r.acc -= 1;
        this.sound.smash();
        this.noise(r.x, r.z, 13, 'jam');
      }
      if (r.left <= 0) {
        this.ringers.splice(i, 1);
        this.sound.thunk();
      }
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt * 42;
      b.mesh.position.copy(b.from).addScaledVector(b.dir, Math.min(b.t, b.range));
      if (b.t >= b.range) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
        if (b.hit && this.granny.state !== 'stunned') {
          const stun=b.kind==='flare'?Math.ceil(this.diff.stun*1.6):this.diff.stun;
          this.granny.stun(stun); this.sound.bonk();
          this.say0(b.kind==='flare'?`Ракета ослепила бабку на ${stun} с!`:`Прямо в лоб! Бабуля оглушена на ${stun} с — беги!`);
        } else if (!b.hit) {
          this.sound.thunk();
          this.noise(b.mesh.position.x, b.mesh.position.z, 7);
          this.say0(b.kind==='flare'?'Мимо. Ракета ослепила только стену.':'Мимо. Болт стукнул о стену.');
        }
      }
    }
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const f = this.pellets[i];
      f.t -= dt;
      (f.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, f.t * 4);
      if (f.t <= 0) {
        f.line.removeFromParent();
        f.line.geometry.dispose();
        (f.line.material as THREE.Material).dispose();
        this.pellets.splice(i, 1);
      }
    }
  }

  /** Отталкивание холодильника телом сбоку, чтобы открыть потайной проход */
  private updateFridges(dt: number, tvx: number, tvz: number) {
    if (this.fridgeScrapeT > 0) this.fridgeScrapeT -= dt;
    const p = this.player;
    for (const fr of this.built.fridges) {
      if (this.house.rooms[fr.furn.room].level !== this.level) continue;
      const cx = fr.x0 + fr.tx * fr.slide, cz = fr.z0 + fr.tz * fr.slide;
      const dx = p.x - cx, dz = p.z - cz;
      const tx = fr.tx, tz = fr.tz, nx = -tz, nz = tx;
      const along = dx * tx + dz * tz;
      const perp = dx * nx + dz * nz;
      const halfT = Math.abs(tx) > 0.5 ? fr.hw : fr.hd;
      const halfN = Math.abs(tx) > 0.5 ? fr.hd : fr.hw;
      const push = tvx * tx + tvz * tz;
      if (Math.abs(perp) < halfN + R + 0.16 && Math.abs(along) < halfT + R + 0.24 && Math.abs(along) > halfT * 0.35 && along * push < -0.15) {
        const dir = push > 0 ? 1 : -1;
        const next = Math.max(fr.minSlide, Math.min(fr.maxSlide, fr.slide + dir * 1.15 * dt));
        if (Math.abs(next - fr.slide) > 1e-4) {
          fr.slide = next;
          const x = fr.x0 + tx * fr.slide, z = fr.z0 + tz * fr.slide;
          fr.group.position.set(x, 0, z);
          fr.furn.x = x; fr.furn.z = z;
          fr.collider.minX = x - fr.hw; fr.collider.maxX = x + fr.hw;
          fr.collider.minZ = z - fr.hd; fr.collider.maxZ = z + fr.hd;
          if (this.fridgeScrapeT <= 0) {
            this.fridgeScrapeT = 0.45;
            this.sound.drawer();
            this.noise(x, z, 6);
          }
          const openNow = Math.abs(fr.slide) >= 0.65;
          if (openNow !== fr.open) {
            fr.open = openNow;
            fr.edge.open = openNow;
            fr.edge.found = fr.edge.found || openNow;
            if (fr.passCol) fr.passCol.active = !openNow;
            if (openNow) this.say0('Холодильник сдвинулся — за ним потайной проход!');
          }
        }
      }
    }
  }

  /** В тёмном режиме фонарик иногда мигает и гаснет на пару секунд */
  private updateFlashlight(dt: number) {
    if (this.candleT > 0) {
      // свеча горит ровным светом и не барахлит, в отличие от фонарика
      this.flash.intensity = FLASH * 1.3;
      this.flashFill.intensity = 0.9;
      this.flash.distance = 19;
      return;
    }
    this.flash.distance = 13.5;
    if (!this.settings.dark) {
      this.flashWarnT = 0;
      this.flashDeadT = 0;
      return;
    }
    if (this.flashDeadT > 0) {
      this.flashDeadT -= dt;
      this.flash.intensity = 0;
      this.flashFill.intensity = 0;
      if (this.flashDeadT <= 0) {
        this.flashDeadT = 0;
        this.flashGlitchT = 24 + Math.random() * 28;
        this.flash.intensity = this.flashOn ? FLASH : 0;
        this.flashFill.intensity = this.flashOn ? 0.35 : 0;
        this.sound.click();
        if (this.flashOn) this.say0('Фонарик снова заработал.');
      }
      return;
    }
    if (this.flashWarnT > 0) {
      this.flashWarnT -= dt;
      const on = Math.random() < 0.5;
      this.flash.intensity = on ? FLASH * (0.25 + Math.random() * 0.75) : 0;
      this.flashFill.intensity = on ? 0.25 : 0;
      if (this.flashWarnT <= 0) {
        this.flashDeadT = 2.2 + Math.random() * 1.4;
        this.flash.intensity = 0;
        this.flashFill.intensity = 0;
        this.sound.click();
        this.say0('Фонарик погас! Батарейка барахлит...');
      }
      return;
    }
    if (this.flashOn) {
      this.flashGlitchT -= dt;
      if (this.flashGlitchT <= 0) {
        this.flashWarnT = 0.65;
        this.sound.click();
      }
    }
  }

  private activeEnemies(): Granny[] {
    const out: Granny[] = [];
    if (!this.granny.disabled) out.push(this.granny);
    if (this.grandpa && !this.grandpa.disabled) out.push(this.grandpa);
    return out;
  }

  private trackCell() {
    const h = this.house, p = this.player;
    const cx = Math.min(h.w - 1, Math.max(0, Math.floor(p.x / CS))), cz = Math.min(h.h - 1, Math.max(0, Math.floor(p.z / CS)));
    const c = cz * h.w + cx;
    if (c === this.cell || h.cellRoom[c] < 0) return;
    const prev = this.cell;
    this.cell = c;
    const isOut = ['yard','m_roof'].includes(h.rooms[h.cellRoom[c]].type);
    if (h.cellLevel[c] !== this.level || isOut !== this.outdoors) { this.level = h.cellLevel[c]; this.outdoors = isOut; this.applyLighting(); }
    if (prev >= 0) {
      const px = prev % h.w, pz = Math.floor(prev / h.w);
      for (let d = 0; d < 4; d++) if (px + DIRS[d][0] === cx && pz + DIRS[d][1] === cz) {
        const e = h.edges.get(edgeOf(px, pz, d));
        if (e && !e.found) {
          e.found = true;
          if (e.type === 'carpet') this.say0('За ковром — проход! Отодвинь его на E.');
          else if (e.type === 'vent') this.say0('Лаз! Бабуля и дед сюда не пролезут.');
          else if (e.type === 'grate') this.say0('Люк в стене! Откручивается отвёрткой.');
        }
      }
    }
    const room = h.rooms[h.cellRoom[c]];
    if (!room.visited) {
      room.visited = true;
      if (room.type === 'doll' && prev >= 0) this.say0('Кукольная комната... Куклы провожают тебя стеклянными глазами.');
      else if (room.secret && prev >= 0) this.say0('Ты нашёл тайник бабули!');
    }
    this.roomName = room.name;
    if (prev >= 0 && h.creaky[c] && !p.crouch && this.creakT <= 0 && this.phase === 'playing') {
      this.creakT = 1.5;
      this.sound.creak();
      this.noise(p.x, p.z, 11);
      this.say0('Скрипнула половица!');
    }
  }

  private updateScare(dt: number) {
    this.scareT += dt;
    const p = this.player, who = this.scareEnemy;
    this.granny.animate(dt);
    if (this.dogScare && this.dog) {
      const dog = this.dog;
      dog.head.rotation.x = -0.18 + Math.sin(this.time * 16) * 0.12;
      dog.tail.rotation.y = Math.sin(this.time * 18) * 0.5;
      dog.legs.forEach((l) => { l.rotation.x *= 0.85; });
      dog.group.position.set(dog.x, this.house.levels[dog.level].y, dog.z);
      dog.group.rotation.y = dog.yaw;
    } else {
      who.animate(dt);
    }
    const hp = this.dogScare && this.dog
      ? this.tmpV.set(this.dog.x, this.levelY() + 0.72, this.dog.z)
      : who.headPos(this.tmpV);
    const sy = Math.atan2(-(hp.x - p.x), -(hp.z - p.z));
    const sp = Math.atan2(hp.y - 0.03 - this.levelY() - p.eye, Math.hypot(hp.x - p.x, hp.z - p.z));
    let dy = sy - p.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const a = Math.min(1, dt * 14);
    p.yaw += dy * a;
    p.pitch += (sp - p.pitch) * a;
    p.eye += (EYE - p.eye) * a;
    this.camera.fov += (50 - this.camera.fov) * Math.min(1, dt * 5);
    this.camera.updateProjectionMatrix();
    if (this.scareT > 1.7) {
      this.granny.setScare(false);
      this.grandpa?.setScare(false);
      this.dogScare = false;
      this.sub = null;
      if (this.day >= this.diff.days) { this.phase = 'lost'; this.sound.lose(); }
      else { this.day++; this.phase = 'caught'; }
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.emit();
    }
  }

  private updateEscape(dt: number) {
    this.scareT += dt;
    if (this.locoEsc) { this.updateLocoEscape(dt); return; }
    if (this.raftEsc) { this.updateRaftEscape(dt); return; }
    const p = this.player, ex = this.escDef;
    if (!ex) return;
    const ty = Math.atan2(-ex.nx, -ex.nz);
    let dy = ty - p.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    p.yaw += dy * Math.min(1, dt * 4);
    p.pitch += (0 - p.pitch) * Math.min(1, dt * 4);
    let dur = ex.route === 'roof' ? 3.6 : ex.route==='lift' ? 3.4 : ex.route==='crypt'?3.2:2.3;
    if (ex.route === 'car') {
      dur = 3.2;
      p.eye += (1.14 - p.eye) * Math.min(1, dt * 6);
      const eo = this.built.exits.car;
      if (eo?.gate) eo.gate.position.y = Math.min(2.4, eo.gate.position.y + dt * 2.6);
      if (this.scareT > 1.0) {
        this.escV += dt * 6;
        const step = this.escV * dt;
        p.x += ex.nx * step;
        p.z += ex.nz * step;
        const body = eo?.parts.car_key?.show?.parent;
        if (body) { body.position.x += ex.nx * step; body.position.z += ex.nz * step; }
      }
    } else {
      const far = ex.route === 'door' ? 1.6 : ex.route === 'roof' ? 0.9 : ex.route==='lift'?2.4:ex.route==='crypt'?1.4:-0.12;
      p.x += (ex.x + ex.nx * far - p.x) * Math.min(1, dt * 1.7);
      p.z += (ex.z + ex.nz * far - p.z) * Math.min(1, dt * 1.7);
      if (ex.route === 'tunnel') p.eye += (0.9 - p.eye) * Math.min(1, dt * 5);
      if (ex.route==='lift') { const gate=this.built.exits.lift?.gate; if(gate) gate.position.y=Math.min(2.1,gate.position.y+dt*2.0); p.eye+=(1.35-p.eye)*Math.min(1,dt*4); }
      if (ex.route==='crypt') { p.eye+=(0.85-p.eye)*Math.min(1,dt*3); p.pitch+=(0.45-p.pitch)*Math.min(1,dt*3); }
      if (ex.route === 'roof') {
        // Поднимаемся по стремянке на настил крыши (глаз ~3.6 м над террасой),
        // затем спускаемся по верёвочной лестнице вниз по стене особняка.
        const up = Math.min(1, this.scareT / 1.05);
        const down = Math.min(1, Math.max(0, (this.scareT - 1.2) / 1.55));
        const targetEye = 1.62 + up * 1.8 - down * 11.7;
        p.eye += (targetEye - p.eye) * Math.min(1, dt * 6);
        p.pitch += (-0.18 - down * 0.58 - p.pitch) * Math.min(1, dt * 4);
      }
    }
    if (this.scareT > dur) {
      this.phase = 'won';
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.emit();
    }
  }

  private updateRaftEscape(dt: number) {
    const rf = this.house.raft;
    if (!rf) return;
    const p = this.player, raft = this.built.raft;
    const ty = Math.atan2(-rf.nx, -rf.nz);
    let dy = ty - p.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    p.yaw += dy * Math.min(1, dt * 5.5);
    if (this.scareT < 1.0) {
      const bx = rf.x - rf.nx * 0.2, bz = rf.z - rf.nz * 0.2;
      p.x += (bx - p.x) * Math.min(1, dt * 4.5);
      p.z += (bz - p.z) * Math.min(1, dt * 4.5);
      p.eye += (1.64 - p.eye) * Math.min(1, dt * 5);
      p.pitch += (-0.03 - p.pitch) * Math.min(1, dt * 4);
      if (raft) raft.group.position.y = -0.22 + Math.sin(this.time * 3.2) * 0.028;
    } else {
      this.escV = Math.min(7.2, this.escV + dt * 3.2);
      const step = this.escV * dt;
      p.x += rf.nx * step;
      p.z += rf.nz * step;
      p.eye = 1.64 + Math.sin(this.time * 3.2) * 0.035;
      p.pitch += (-0.02 - p.pitch) * Math.min(1, dt * 4);
      if (raft) {
        raft.group.position.x += rf.nx * step;
        raft.group.position.z += rf.nz * step;
        raft.group.position.y = -0.22 + Math.sin(this.time * 3.2) * 0.035;
        raft.group.rotation.z = Math.sin(this.time * 2.1) * 0.035;
        raft.group.rotation.x = Math.sin(this.time * 1.7) * 0.025;
      }
    }
    if (this.scareT > 4.4) {
      this.phase = 'won';
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.emit();
    }
  }

  private updateLocoEscape(dt: number) {
    const sec = this.house.secret;
    if (!sec) return;
    const p = this.player, rg = this.built.railGate, loco = this.built.loco;
    const slide = Math.min(1.3, Math.max(0, this.scareT - 0.6) * 1.2);
    if (rg) { rg.left.rotation.y = -slide; rg.right.rotation.y = slide; }
    const ty = Math.atan2(-sec.nx, -sec.nz);
    let dy = ty - p.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    p.yaw += dy * Math.min(1, dt * 5);
    p.pitch += (-0.05 - p.pitch) * Math.min(1, dt * 4);
    if (this.scareT < 1.0) {
      // забираемся в будку машиниста
      // встаём на подножку будки сбоку — видно и паровоз, и тоннель впереди
      const bx = sec.x - sec.nx * 1.65 - sec.nz * 1.2, bz = sec.z - sec.nz * 1.65 + sec.nx * 1.2;
      p.x += (bx - p.x) * Math.min(1, dt * 4);
      p.z += (bz - p.z) * Math.min(1, dt * 4);
      p.eye += (1.95 - p.eye) * Math.min(1, dt * 4);
    } else {
      if (!this.locoWhistled) {
        this.locoWhistled = true;
        this.sound.tone(660, 0.9, { type: 'square', vol: 0.12 });
        this.sound.tone(880, 0.9, { type: 'square', vol: 0.08 });
      }
      this.escV = Math.min(7, this.escV + dt * 3.2);
      const step = this.escV * dt;
      p.x += sec.nx * step;
      p.z += sec.nz * step;
      p.eye = 1.95;
      if (loco) { loco.group.position.x += sec.nx * step; loco.group.position.z += sec.nz * step; }
    }
    if (this.scareT > 4.2) {
      this.phase = 'won';
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      this.emit();
    }
  }

  private updateVisibility() {
    const h = this.house;
    for (const g of [this.granny, this.grandpa]) {
      if (!g) continue;
      g.group.visible = !g.disabled && (g.level === this.level || (this.phase === 'scare' && g === this.scareEnemy));
    }
    const objs = this.built.roomObjs;
    for (let i = 0; i < objs.length; i++) {
      const v = h.rooms[i].level === this.level;
      for (const o of objs[i]) o.visible = v;
    }
    const lg = this.built.levelGroups;
    const roofView=!!this.house.mansion && (this.house.rooms[this.house.cellRoom[this.cell]]?.type==='m_roof' || (this.phase==='escape' && this.escDef?.route==='roof'));
    for (let i = 0; i < lg.length; i++) lg[i].visible = i === this.level || (roofView && i<3);
  }

  private animateWorld(dt: number, t: number) {
    for (const d of this.built.doors.values()) {
      if (d.angle !== d.target) {
        d.angle += (d.target - d.angle) * Math.min(1, dt * 7);
        if (Math.abs(d.target - d.angle) < 0.002) d.angle = d.target;
        d.pivot.rotation.y = d.angle;
      }
      if (d.pivot2 && d.angle2 !== undefined && d.target2 !== undefined && d.angle2 !== d.target2) {
        d.angle2 += (d.target2 - d.angle2) * Math.min(1, dt * 7);
        if (Math.abs(d.target2 - d.angle2) < 0.002) d.angle2 = d.target2;
        d.pivot2.rotation.y = d.angle2;
      }
    }
    this.updateVisibility();
    for (const [i,v] of this.built.trapVisuals) {
      const trap=this.house.traps[i]; if(!trap) continue;
      if(trap.kind==='pendulum' && v.moving && !trap.cut) v.moving.rotation.z=Math.sin(t * 2.2 + i)*0.65;
      if(trap.kind==='gas' && v.cloud) { if(v.cloud.userData.until && this.time>v.cloud.userData.until) v.cloud.visible=false; if(v.cloud.visible) v.cloud.scale.setScalar(0.85+Math.sin(t*2+i)*0.15); }
    }
    for (const c of this.built.containers.values()) {
      if (Math.abs(c.t - c.target) > 0.002) {
        c.t += (c.target - c.t) * Math.min(1, dt * 7);
        if (Math.abs(c.t - c.target) < 0.003) c.t = c.target;
        const e = 1 - (1 - c.t) * (1 - c.t);
        if (c.kind === 'drawer') c.mover.position.z = c.baseZ + e * c.pull;
        else if (c.kind === 'door') c.mover.rotation.y = -e * 1.9;
        else c.mover.rotation.x = -e * 1.25;
        if (c.furn.item >= 0) {
          const io = this.built.items[c.furn.item];
          if (!io.item.taken) io.group.visible = c.t > 0.18;
        }
      }
    }
    // колодец: ведро плавно поднимается из глубины шахты (y=0.28) до каменного борта (y=1.15)
    if (this.built.well) {
      const wb = this.built.well;
      const u = Math.min(1, this.wellT);
      const ease = 1 - (1 - u) * (1 - u);
      const by = 0.28 + 0.87 * ease;
      wb.bucket.position.y = by;
      wb.rope.scale.y = Math.max(0.05, 1.62 - (by + 0.15));
      if (this.wellRaising) wb.crank.rotation.x += dt * 7;
    }
    for (const it of this.built.items) {
      if (!it.group.visible) continue;
      const m = it.spark.material;
      m.rotation = t * 0.8 + it.item.id;
      m.opacity = 0.45 + Math.sin(t * 3 + it.item.id * 1.7) * 0.4;
    }
    for (let i = 0; i < this.built.sway.length; i++) {
      const sw = this.built.sway[i];
      if (sw.userData.flame) {
        sw.scale.setScalar(0.84 + 0.26 * Math.abs(Math.sin(t * 7 + i * 1.7)) + 0.06 * Math.sin(t * 21 + i));
        continue;
      }
      if (sw.userData.pend) {
        sw.rotation.z = Math.sin(t * 2.3 + i) * 0.24;
        continue;
      }
      sw.rotation.x = -(sw.userData.s as number) * (0.007 + Math.sin(t * 1.4 + i) * 0.006);
    }
    // v1.2: плавный наклон опущенного потайного факела в темнице
    if (this.built.secretTorch && this.built.secretTorch.lowered && this.built.secretTorch.t < 1) {
      this.built.secretTorch.t = Math.min(1, this.built.secretTorch.t + dt * 2.2);
      const e = 1 - (1 - this.built.secretTorch.t) * (1 - this.built.secretTorch.t);
      this.built.secretTorch.pivot.rotation.x = e * 1.18;
    }
    this.built.screenTex.offset.set(Math.random(), Math.random());
    const light = this.built.exits.door?.light;
    if (light) (light.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(t * 6) > 0 ? 0xff2a3a : 0x5a1018);
    this.refreshHand();
    // покачивание и отдача: базовое положение задаёт holder внутри refreshHand()
    if (this.hand.visible) this.hand.position.y = Math.sin(this.bob) * 0.006 - Math.max(0, this.reloadT) * 0.1;
  }

  /** Предмет в руке справа на экране: всегда показывает выбранный слот инвентаря */
  private refreshHand() {
    const k = this.phase === 'playing' && !this.player.hidden && !this.trapped ? this.selectedKind() : null;
    this.hand.visible = !!k;
    if (!k) { this.handKind = null; return; }
    if (k === this.handKind) return;
    this.handKind = k;
    for (const c of [...this.hand.children]) {
      this.hand.remove(c);
      c.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    }
    if (!this.handMats) this.handMats = this.makeHandMats();
    const mesh = makeItemMesh(k, this.handMats);
    mesh.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(mesh);
    const c = bb.getCenter(new THREE.Vector3());
    const size = bb.getSize(new THREE.Vector3());
    // желаемый размер предмета в руке (метры в пространстве камеры)
    const SIZES: Partial<Record<ItemKind, number>> = {
      crossbow: 0.5, flaregun:0.28, scissors:0.22, gear:0.2, lift_key:0.18, lens:0.18, fuse:0.2, crowbar: 0.3, hammer: 0.25, wrench: 0.24, saw: 0.28, bolt: 0.24, screwdriver: 0.23,
      gas: 0.2, battery: 0.15, spark: 0.14, jam: 0.17, pie: 0.16, map: 0.19, handle: 0.15,
      master: 0.18, chestkey: 0.17, car_key: 0.17, coal: 0.2, crank: 0.22, regulator: 0.22, shovel: 0.34,
    };
    const target = SIZES[k] ?? 0.18;
    const kk = target / (Math.max(size.x, size.y, size.z) || 1);
    mesh.scale.multiplyScalar(kk);
    mesh.position.copy(c).multiplyScalar(-kk);
    const upright = k === 'jam' || k === 'battery' || k === 'gas' || k === 'spark' || k === 'handle';
    const holder = new THREE.Group();
    this.handBaseY = -0.17;
    holder.position.set(k === 'crossbow' ? 0.25 : 0.3, this.handBaseY, k === 'crossbow' ? -0.6 : -0.52);
    holder.rotation.set(k === 'crossbow' ? 0.06 : upright ? 0.12 : 0.62, k === 'crossbow' ? Math.PI / 2 + 0.06 : upright ? -0.5 : -0.65, k === 'crossbow' ? 0 : upright ? 0.05 : 0.2);
    holder.add(mesh);
    this.hand.add(holder);
  }

  /** Материалы без освещения, чтобы предмет в руке было видно и в темноте */
  private makeHandMats(): Record<string, THREE.Material> {
    const src = this.built.mats;
    const wood = src.wood as THREE.MeshLambertMaterial;
    return {
      flat: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb9b2a8 }),
      wood: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xc4bbae, map: wood.map }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xcfc7b8 }),
    };
  }

  private placeCamera(t: number) {
    const p = this.player;
    const base = this.levelY();
    let y = base + p.eye + Math.sin(this.bob) * 0.028;
    let roll = 0, sx = 0;
    if (this.phase === 'scare') { sx = (Math.random() - 0.5) * 0.03; y += (Math.random() - 0.5) * 0.03; roll = Math.sin(t * 50) * 0.02; }
    if (this.phase === 'escape' && this.escDef?.route === 'car') y += Math.sin(t * 38) * 0.008;
    if (this.phase === 'intro') this.camera.rotation.set(Math.sin(t * 0.4) * 0.03, p.yaw + Math.sin(t * 0.25) * 0.25, 0);
    else this.camera.rotation.set(p.pitch, p.yaw, roll);
    if (p.hidden) {
      const f = p.hidden, a = (f.rot * Math.PI) / 2;
      const off = f.type === 'bed' ? f.d / 2 - 0.02 : f.d / 2 + 0.07;
      this.camera.position.set(f.x + Math.sin(a) * off, y, f.z + Math.cos(a) * off);
    } else this.camera.position.set(p.x + sx, y, p.z);
  }

  // ------------------------------------------------------------ HUD
  private emit() {
    const p = this.player, actors = this.activeEnemies();
    const alert = actors.reduce((m, e) => Math.max(m, e.alert), 0);
    const mode: HudState['mode'] = actors.some((e) => e.state === 'chase') ? 'chase' : actors.some((e) => e.state !== 'patrol' && e.state !== 'stunned') ? 'hear' : 'calm';
    let pr = this.phase === 'playing' && this.target ? this.promptFor(this.target) : null;
    if (this.phase === 'playing' && this.crawlHint && !pr && !this.trapped) {
      pr = {
        text: this.version === '1.2' && this.diff.id === 'extreme' && !this.granny.disabled
          ? 'Люк/лаз (C). Осторожно: на Кошмаре в v1.2 Бабуля тоже сюда пролезет!'
          : 'Присядь (C), чтобы пролезть в люк',
        can: true,
      };
    }
    if (this.phase === 'playing' && this.trapped) {
      const ok = this.target?.kind === 'trap';
      pr = { text: ok ? 'Держи ЛКМ — открываю капкан...' : 'Капкан! Наведись на него и зажми ЛКМ', can: ok };
    }
    const routeOrder = this.settings.part === 2 ? ROUTE_ORDER_MANSION : this.version === '1.2' ? ROUTE_ORDER_12 : this.version === '1.1' ? ROUTE_ORDER_11 : ROUTE_ORDER;
    this.onHud({
      phase: this.phase,
      day: this.day,
      maxDays: this.diff.days,
      prompt: pr?.text ?? null,
      canUse: pr?.can ?? false,
      redAim: !!pr?.silent || (!!pr?.text && pr.can),
      inv: this.slots(),
      sel: this.sel,
      stamina: p.stamina,
      msg: this.msg,
      msgId: this.msgId,
      sub: this.sub,
      alert,
      mode,
      hidden: !!p.hidden,
      hideKind: p.hidden ? (p.hidden.type === 'bed' ? 'bed' : 'wardrobe') : null,
      crouch: p.crouch,
      room: this.roomName,
      level: this.house.levels[this.level]?.name ?? '',
      routes: routeOrder.map((id) => {
        const def = this.house.exits.find((x) => x.route === id);
        if (!def) return null;
        return { id, needs: def.needs.map((kind) => ({ kind, done: this.exitDone[id].has(kind) || (id === 'train' && this.locoDone.has(kind)), have: this.has(kind) })) };
      }).filter((x): x is NonNullable<typeof x> => !!x),
      time: this.time,
      catchLine: this.catchLine || LINES.catch[0],
      noise: this.noiseLevel,
      seed: this.house.seed,
      diffName: this.diff.name,
      sizeName: this.settings.part === 2
        ? `Лесной особняк · ${SIZES[this.settings.size].name.toLowerCase()} · 3 этажа + катакомбы`
        : SIZES[this.settings.size].name + (this.settings.floor2 ? ', 2 этажа' : ', 1 этаж'),
      near: actors.reduce((m, e) => Math.min(m, this.dist(e.x, e.z, p.x, p.z)), 99),
      locked: this.locked,
      granny: !this.granny.disabled,
      grandpa: !!this.grandpa && !this.grandpa.disabled,
      dark: this.settings.dark,
      light: this.settings.dark && this.flashOn && this.flashDeadT <= 0,
      flashDead: this.settings.dark && this.flashDeadT > 0,
      version: this.settings.version,
      fadeId: this.fadeId,
      hasBow: this.has('crossbow') || this.has('flaregun'),
      bolts: this.count('bolt'),
      flares: this.count('flare'),
      reload: Math.max(0, this.reloadT),
      stunned: actors.reduce((m, e) => Math.max(m, e.state === 'stunned' ? e.stunT : 0), 0),
      boost: Math.max(0, this.boostT),
      candle: Math.max(0, this.candleT),
      charm: Math.max(0, this.charmT),
      wonRoute: this.wonRoute,
      trapCaught: !!this.trapped,
      trapProgress: this.trapProgress / TRAP_TIME,
      secretWon: this.secretWon,
      raftWon: this.raftEsc,
      dogState: this.settings.version === '1.2' && this.dog ? this.dog.state : 'none',
      dogJamLeft: this.dog?.state === 'eating' ? Math.max(0, this.dog.eatT) : 0,
      safeOpened: !!this.house.safe?.opened,
      hasSafeNote: this.safeNoteKnown,
    });
  }
}
