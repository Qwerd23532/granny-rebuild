import * as THREE from 'three';
import { Batch, frameMatrix } from './batch';
import { CS, WH, WT, FLOOR_Y, ITEM_INFO, ItemKind, RouteId } from './config';
import { House, Edge, EdgeType, edgeFrame, Furn, Item, FURN, RoomType, ExitDef, Link, DRAWERS } from './generator';
import { Physics, Collider } from './physics';
import * as T from './textures';
import { drawFurniture, drawBookshelf, buildMover, buildCar, buildWell, buildLoco, buildRaft, C } from './furniture';
import { RNG } from './rng';
import { drawSecretRoom, drawSecretDoor, drawSecretSwitch, paintWhite, buildLiftExit, buildTrapVisual, makeExtraItem } from './extraScenes';

export interface DoorObj {
  edge: Edge;
  pivot: THREE.Object3D;
  angle: number;
  target: number;
  collider: Collider;
  openAngle: number;
  fixed: boolean;
  boards?: THREE.Object3D;
  cover?: THREE.Object3D;
  pivot2?: THREE.Object3D;
  angle2?: number;
  target2?: number;
  openAngle2?: number;
}
export interface ContainerObj { furn: Furn; mover: THREE.Object3D; kind: 'drawer' | 'door' | 'lid'; t: number; target: number; baseZ: number; pull: number; pick: THREE.Mesh; lock?: THREE.Object3D }
export interface ItemObj { item: Item; group: THREE.Group; pick: THREE.Mesh; spark: THREE.Sprite }
export interface ExitObj {
  def: ExitDef;
  parts: Partial<Record<ItemKind, { hide?: THREE.Object3D; show?: THREE.Object3D }>>;
  gate: THREE.Object3D | null;
  light: THREE.Mesh | null;
}
export interface FridgeObj {
  furn: Furn;
  group: THREE.Group;
  collider: Collider;
  passCol: Collider | null;
  edge: Edge;
  x0: number;
  z0: number;
  tx: number;
  tz: number;
  minSlide: number;
  maxSlide: number;
  slide: number;
  hw: number;
  hd: number;
  open: boolean;
}
/** Переход между этажами: раздельные ссылки на крышку, прикрытие, разложенную лестницу, проём и замок */
export interface LinkObj {
  link: Link;
  lid: THREE.Object3D | null;
  cover: THREE.Object3D | null;
  deployed: THREE.Object3D | null;
  hole: THREE.Object3D | null;
  lock: THREE.Object3D | null;
  collider: Collider | null;
  pickFolded: THREE.Mesh | null;
  pickDeployed: THREE.Mesh | null;
}
export interface Built {
  root: THREE.Group;
  physics: Physics;
  doors: Map<string, DoorObj>;
  containers: Map<number, ContainerObj>;
  items: ItemObj[];
  picks: THREE.Mesh[];
  sway: THREE.Object3D[];
  roomObjs: THREE.Object3D[][];
  roomGroups: THREE.Group[];
  levelGroups: THREE.Group[];
  exits: Partial<Record<RouteId, ExitObj>>;
  fridges: FridgeObj[];
  gbeds: Map<number, { plants: THREE.Object3D; dug: THREE.Object3D; pick: THREE.Mesh }>;
  well: { bucket: THREE.Object3D; crank: THREE.Object3D; rope: THREE.Object3D; pick: THREE.Mesh } | null;
  loco: { group: THREE.Object3D; smoke: THREE.Object3D } | null;
  raft: { group: THREE.Object3D; planks: THREE.Object3D; rope: THREE.Object3D; sail: THREE.Object3D } | null;
  railGate: { left: THREE.Object3D; right: THREE.Object3D; collider: Collider; x: number; z: number; nx: number; nz: number } | null;
  riverGate: { collider: Collider; x: number; z: number; nx: number; nz: number } | null;
  earthWalls: Map<string, { mesh: THREE.Object3D; pick: THREE.Mesh; collider: Collider }>;
  secretTorch: { decorIdx: number; pivot: THREE.Object3D; edgeKey: string; lowered: boolean; t: number } | null;
  links: LinkObj[];
  torchLights: THREE.PointLight[];
  trapVisuals: Map<number, { group: THREE.Group; moving?: THREE.Object3D; wire?: THREE.Object3D; cloud?: THREE.Object3D; board?: THREE.Object3D }>;
  screenTex: THREE.Texture;
  mats: Record<string, THREE.Material>;
  lights: { ambient: THREE.AmbientLight; hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight };
  dispose: () => void;
}

const OPENING: Partial<Record<EdgeType, { w: number; h: number; sill: number; trim: number | null }>> = {
  door: { w: 1.0, h: 2.1, sill: 0, trim: 0xfffaf0 },
  locked: { w: 1.0, h: 2.1, sill: 0, trim: 0xfffaf0 },
  exit: { w: 1.1, h: 2.15, sill: 0, trim: C.WOOD_D },
  arch: { w: 1.8, h: 2.35, sill: 0, trim: C.WOOD_L },
  shelf: { w: 1.0, h: 1.9, sill: 0, trim: null },
  carpet: { w: 1.0, h: 2.0, sill: 0, trim: null },
  vent: { w: 0.8, h: 0.7, sill: 0, trim: 0x9aa3ab },
  window: { w: 1.3, h: 1.25, sill: 0.9, trim: 0xfffaf0 },
  garage: { w: 2.0, h: 2.25, sill: 0, trim: 0x8a8f96 },
  tunnel: { w: 1.2, h: 1.75, sill: 0, trim: 0x6b5a4a },
  railgate: { w: 2.4, h: 2.65, sill: 0, trim: 0x5a646e },
  riverpass: { w: CS, h: 2.35, sill: 0, trim: null },
  grate: { w: 0.9, h: 0.82, sill: 0.06, trim: 0x7f8790 },
  boarded: { w: 1.0, h: 2.1, sill: 0, trim: 0x8f5d38 },
  clockpass: { w: 1.05, h: 2.15, sill: 0, trim: 0x5a3a22 },
  fridgepass: { w: 0.72, h: 1.78, sill: 0, trim: 0xb9c2c9 },
  torchpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  brickpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  earth: { w: 1.2, h: 2.05, sill: 0, trim: 0x4a3220 },
  roofexit: { w: 1.3, h: 1.05, sill: 0, trim: null },
  statuepass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  fireplacepass: { w: 1.15, h: 2.15, sill: 0, trim: null },
  cryptexit: { w: 1.25, h: 2.05, sill: 0, trim: 0x4a3f38 },
  liftexit: { w: 1.6, h: 2.2, sill: 0, trim: 0x6b6f76 },
  mirrorpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  paintingpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  leverpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
  sealpass: { w: 1.05, h: 2.15, sill: 0, trim: null },
};

const CURTAIN: Record<RoomType, number> = {
  hall: 0xf2c94c, bedroom: 0x7fb3e6, guest: 0xf2a07b, granny: 0xe8537a, kitchen: 0xe8534a, living: 0x6fae7f,
  bath: 0x7fd0d8, storage: 0xd9c9a0, study: 0xa8794a, sewing: 0xb49be8, secret: 0xc2183f,
  garage: 0x9aa3ab, bhall: 0x9aa3ab, cellar: 0x9aa3ab, boiler: 0x9aa3ab, workshop: 0x9aa3ab,
  attic: 0xd9b077, dungeon: 0x6a6d72, vault: 0xc2183f, doll: 0xf2a7c8, station: 0x9aa3ab, shed: 0xc9a66b, yard: 0xffffff,
  saferoom: 0xd9aa45, sewer: 0xa08a70, river: 0x8a8378,
  // --- часть 2: бархатные шторы готического особняка ---
  m_foyer: 0x5c121e, m_hunting: 0x243b22, m_ballroom: 0xc99a3a, m_gallery: 0x6b1424,
  m_greenhouse: 0x2f4d35, m_library: 0x4a2a1c, m_dining: 0x7a1822, m_alchemy: 0x3d5c44,
  m_clocktower: 0x8a6a32, m_crypt: 0x2b2e36, m_winevault: 0x422a22, m_armory: 0x4d5461,
  m_observatory: 0xd4af37, m_mansard: 0x3a2c24, m_terrace: 0x444b59, m_chamber: 0x4a185c,
  m_billiards: 0x1b4528, m_secret: 0x8a1224, m_catacombs: 0x2e2c2a, m_bedroom: 0x263c54,
  m_corridor: 0x5c2b18, m_laundry: 0x3d4b52, m_roof: 0x444b59,
  m_archive: 0x4d2f22, m_mirrorhall: 0x53778a, m_ice: 0x83d4df, m_lift: 0x8c6a37,
};

function makeMaterials(house: House, easy: boolean) {
  const L = (o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  const screenTex = T.noiseTex();
  const mats: Record<string, THREE.Material> = {
    flat: L(),
    wood: L({ map: T.woodGrain() }),
    fabric: L({ map: T.fabricTex() }),
    quilt: L({ map: T.quiltTex() }),
    gingham: L({ map: T.ginghamTex() }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    beam: new THREE.MeshBasicMaterial({ vertexColors: true }),
    hole: new THREE.MeshBasicMaterial({ color: 0x0d0907, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    glass: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
    screen: new THREE.MeshBasicMaterial({ map: screenTex, color: 0xb8c8d0 }),
    pics: L({ map: T.picturesTex() }),
    leather: L({ map: T.leatherDoorTex() }),
    floor_wood: L({ map: T.woodFloor(false) }),
    floor_woodDark: L({ map: T.woodFloor(true) }),
    floor_tileY: L({ map: T.tileFloor('#f6d66b', '#fffbea') }),
    floor_tileB: L({ map: T.tileFloor('#9ad5de', '#f4fcfd') }),
    floor_concrete: L({ map: T.concreteFloor() }),
    floor_cobble: L({ map: T.cobbleFloor() }),
    floor_grass: L({ map: T.grassTile() }),
    floor_dirt: L({ map: T.dirtFloor() }),
    floor_parquet: L({ map: T.parquetFloor() }),
    floor_checker: L({ map: T.marbleCheckerFloor() }),
    floor_slate: L({ map: T.slateFloor() }),
    floor_carpetOrnate: L({ map: T.carpetOrnateFloor() }),
    clockface: L({ map: T.clockFaceTex() }),
    burlap: L({ map: T.burlapTex() }),
    sun: new THREE.MeshBasicMaterial({ map: T.sunPatchTex(), color: 0xfff0b0, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    creak: new THREE.MeshBasicMaterial({ color: 0x5a3a1a, transparent: true, opacity: easy ? 0.22 : 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    splat: new THREE.MeshBasicMaterial({ color: 0xa3123a, transparent: true, opacity: 0.85, depthWrite: false }),
    water: new THREE.MeshBasicMaterial({ color: 0x24748f, transparent: true, opacity: 0.84, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  for (let i = 0; i < 3; i++) mats['carpet' + i] = L({ map: T.carpetTex(i), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const types = new Set(house.rooms.map((r) => r.type));
  for (const t of types) mats['wall_' + t] = L({ map: T.wallTexture(T.ROOM_STYLE[t]) });
  return { mats, screenTex };
}

function sparkTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,214,64,0.95)');
  gr.addColorStop(0.35, 'rgba(255,190,40,0.35)');
  gr.addColorStop(1, 'rgba(255,190,40,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.moveTo(32, 4); g.lineTo(36, 28); g.lineTo(60, 32); g.lineTo(36, 36); g.lineTo(32, 60); g.lineTo(28, 36); g.lineTo(4, 32); g.lineTo(28, 28);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeItemMesh(kind: ItemKind, mats: Record<string, THREE.Material>): THREE.Group {
  const extra = makeExtraItem(kind,mats); if (extra) return extra;
  const B = new Batch();
  const col = ITEM_INFO[kind].color;
  const metal = 0x9aa5ad, wood = 0x8a6a45;
  const bx = (c: THREE.ColorRepresentation, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => B.box('flat', c, x, y, z, sx, sy, sz, null, false, ry);
  let scale = 1.7;
  if (kind.startsWith('key_') || kind === 'master' || kind === 'car_key' || kind === 'shed_key' || kind === 'loco_key' || kind === 'depot_key' || kind === 'sewer_key') {
    B.torus('flat', col, -0.06, 0.012, 0, 0.035, 0.012, null, Math.PI / 2);
    bx(col, 0.03, 0.012, 0, 0.13, 0.016, 0.018);
    bx(col, 0.08, 0.012, 0.02, 0.016, 0.016, 0.03);
    bx(col, 0.05, 0.012, 0.017, 0.016, 0.016, 0.022);
    if (kind === 'master') { bx(0xc2183f, -0.12, 0.008, 0.045, 0.05, 0.006, 0.07); scale = 2.1; }
    if (kind === 'loco_key') { bx(0x2f5d50, -0.1, 0.014, 0, 0.05, 0.02, 0.07); scale = 2.2; }
    if (kind === 'depot_key') { bx(0xfff4e0, -0.11, 0.01, 0.04, 0.06, 0.006, 0.05); scale = 2.0; }
    if (kind === 'sewer_key') { bx(0x2f6f5f, -0.12, 0.012, 0.045, 0.065, 0.008, 0.07); bx(0xd9aa45, -0.12, 0.017, 0.045, 0.03, 0.005, 0.03); scale = 2.2; }
    if (kind === 'shed_key') { scale = 1.85; }
    if (kind === 'car_key') { bx(0x23262b, -0.07, 0.014, 0, 0.09, 0.024, 0.07); scale = 2; }
  } else if (kind === 'safe_note') {
    // мятый листок в линейку с крупным паролем
    bx(0xfff6d8, 0, 0.006, 0, 0.2, 0.007, 0.25, 0.08);
    for (let i = -3; i <= 3; i++) bx(0x9fc2db, 0, 0.011, i * 0.028, 0.17, 0.002, 0.004, 0.08);
    bx(0xb3123a, -0.03, 0.013, -0.02, 0.022, 0.003, 0.055, 0.1);
    bx(0xb3123a, 0.025, 0.013, -0.015, 0.025, 0.003, 0.055, -0.08);
    bx(0x3a1e24, 0, 0.013, 0.05, 0.11, 0.003, 0.01, 0.08);
    scale = 1.65;
  } else if (kind === 'raft_planks') {
    // связка досок для настила плота: текстурное дерево, торцы, гвозди и перетяжка канатом
    for (let i = 0; i < 4; i++) {
      const z = -0.075 + i * 0.05;
      B.box('wood', i % 2 ? 0xc4935f : 0xa87644, 0, 0.022 + (i % 2) * 0.004, z, 0.42, 0.016, 0.042, null, false, (i - 1.5) * 0.025);
      B.box('flat', 0xd9b98c, 0.215, 0.022 + (i % 2) * 0.004, z, 0.006, 0.014, 0.038, null, false);
      B.box('flat', 0x8a5f36, -0.215, 0.022 + (i % 2) * 0.004, z, 0.006, 0.014, 0.038, null, false);
    }
    for (const gx of [-0.16, 0.16]) for (const gz of [-0.08, 0.08]) B.sph('flat', 0x4a5560, gx, 0.036, gz, 0.008, null, 1, false);
    B.torus('burlap', 0xc9a45a, -0.13, 0.04, 0, 0.055, 0.011, null, Math.PI / 2);
    B.torus('burlap', 0xc9a45a, 0.13, 0.04, 0, 0.055, 0.011, null, Math.PI / 2);
    scale = 1.5;
  } else if (kind === 'raft_rope') {
    // моток смолёного каната: витки мешковины, узел и свободный конец
    for (let i = 0; i < 4; i++) B.torus('burlap', i % 2 ? 0xc9a45a : 0xb8934e, 0, 0.024 + i * 0.026, 0, 0.115 - i * 0.016, 0.017, null);
    B.torus('burlap', 0x8a6a3d, 0, 0.045, 0, 0.075, 0.012, null, Math.PI / 2);
    B.cyl('burlap', 0xc9a45a, 0.11, 0.035, 0.1, 0.013, 0.013, 0.18, null, 8, false, 0, Math.PI / 2.6);
    B.sph('burlap', 0xb8934e, 0.17, 0.028, 0.16, 0.02, null, 0.8, false);
    scale = 1.55;
  } else if (kind === 'raft_sail') {
    // свёрнутый парус: тканый холст, красная полоса, деревянные рейки и завязки
    B.cyl('fabric', col, 0, 0.05, 0, 0.04, 0.045, 0.4, null, 12, false, 0, Math.PI / 2);
    B.cyl('fabric', 0xe8dcc3, 0, 0.05, 0, 0.028, 0.03, 0.42, null, 10, false, 0, Math.PI / 2);
    B.box('fabric', 0xb3123a, -0.13, 0.055, 0, 0.03, 0.06, 0.075, null, false);
    B.box('wood', 0x8a5f36, 0.22, 0.05, 0, 0.03, 0.03, 0.055, null, false);
    B.box('wood', 0x6e4525, -0.22, 0.05, 0, 0.03, 0.03, 0.055, null, false);
    B.torus('burlap', 0xc9a45a, -0.08, 0.05, 0, 0.052, 0.008, null, Math.PI / 2);
    B.torus('burlap', 0xc9a45a, 0.08, 0.05, 0, 0.052, 0.008, null, Math.PI / 2);
    scale = 1.5;
  } else if (kind === 'crowbar') {
    B.cyl('flat', col, 0, 0.02, 0, 0.014, 0.014, 0.5, null, 8, false, 0, Math.PI / 2);
    bx(0xd6334c, 0.25, 0.04, 0, 0.03, 0.08, 0.03);
    bx(0xd6334c, -0.25, 0.02, 0, 0.07, 0.014, 0.045);
    scale = 1.25;
  } else if (kind === 'cutters') {
    bx(col, -0.05, 0.014, 0.022, 0.15, 0.022, 0.024, 0.15);
    bx(col, -0.05, 0.014, -0.022, 0.15, 0.022, 0.024, -0.15);
    bx(0x8a949c, 0.06, 0.014, 0, 0.09, 0.016, 0.032);
  } else if (kind === 'handle') {
    bx(0xb08a3e, 0, 0.005, 0, 0.06, 0.01, 0.13);
    B.cyl('flat', col, 0, 0.035, 0, 0.018, 0.018, 0.06, null, 8, false);
    bx(col, 0.05, 0.065, 0, 0.14, 0.022, 0.026);
    scale = 1.5;
  } else if (kind === 'gas') {
    bx(col, 0, 0.1, 0, 0.16, 0.2, 0.08);
    bx(0x23262b, 0.05, 0.215, 0, 0.03, 0.03, 0.03);
    bx(col, -0.03, 0.22, 0, 0.07, 0.016, 0.03);
    bx(0xfff4e0, 0, 0.1, 0.042, 0.08, 0.08, 0.004);
    scale = 1.35;
  } else if (kind === 'battery') {
    bx(col, 0, 0.065, 0, 0.2, 0.13, 0.12);
    bx(0xe9e4da, 0, 0.115, 0, 0.2, 0.03, 0.12);
    B.cyl('flat', 0xd6334c, -0.06, 0.145, 0, 0.016, 0.016, 0.03, null, 8, false);
    B.cyl('flat', 0x3f7fd9, 0.06, 0.145, 0, 0.016, 0.016, 0.03, null, 8, false);
    scale = 1.3;
  } else if (kind === 'spark') {
    B.cyl('flat', col, -0.03, 0.016, 0, 0.012, 0.012, 0.06, null, 8, false, 0, Math.PI / 2);
    B.cyl('flat', metal, 0.02, 0.016, 0, 0.018, 0.018, 0.03, null, 6, false, 0, Math.PI / 2);
    B.cyl('flat', metal, 0.055, 0.016, 0, 0.008, 0.008, 0.04, null, 6, false, 0, Math.PI / 2);
    scale = 2.6;
  } else if (kind === 'hammer') {
    B.cyl('flat', wood, 0, 0.02, 0, 0.014, 0.014, 0.3, null, 8, false, 0, Math.PI / 2);
    bx(0x5a6068, 0.15, 0.025, 0, 0.05, 0.05, 0.13);
    scale = 1.5;
  } else if (kind === 'wrench') {
    bx(col, 0, 0.012, 0, 0.24, 0.018, 0.03);
    bx(col, 0.13, 0.012, 0.026, 0.05, 0.018, 0.02);
    bx(col, 0.13, 0.012, -0.026, 0.05, 0.018, 0.02);
    bx(col, 0.105, 0.012, 0, 0.02, 0.018, 0.07);
    B.torus('flat', col, -0.13, 0.012, 0, 0.02, 0.008, null, Math.PI / 2);
    scale = 1.6;
  } else if (kind === 'saw') {
    bx(col, 0.05, 0.01, 0, 0.3, 0.008, 0.05);
    bx(0xd6813a, -0.14, 0.016, 0, 0.1, 0.03, 0.09);
    bx(col, 0.05, 0.01, -0.045, 0.3, 0.008, 0.012);
    scale = 1.45;
  } else if (kind === 'crossbow') {
    bx(col, 0, 0.03, 0, 0.42, 0.04, 0.05);
    bx(0x5a3a22, -0.17, 0.0, 0, 0.1, 0.07, 0.04);
    bx(0x4a5560, 0.17, 0.045, 0, 0.03, 0.03, 0.46);
    bx(0x4a5560, 0.13, 0.045, 0.22, 0.09, 0.02, 0.02);
    bx(0x4a5560, 0.13, 0.045, -0.22, 0.09, 0.02, 0.02);
    bx(0xf4ead8, 0.08, 0.05, 0, 0.006, 0.006, 0.44);
    scale = 1.25;
  } else if (kind === 'bolt') {
    B.cyl('flat', 0xd9c9a0, 0, 0.012, 0, 0.007, 0.007, 0.22, null, 6, false, 0, Math.PI / 2);
    B.cyl('flat', col, 0.12, 0.012, 0, 0.022, 0.012, 0.03, null, 8, false, 0, Math.PI / 2);
    bx(0xf4ead8, -0.1, 0.012, 0, 0.04, 0.03, 0.004);
    scale = 1.7;
  } else if (kind === 'pie') {
    B.sph('flat', col, 0, 0.03, 0, 0.07, null, 0.45, false, 1.4, 1);
    B.sph('flat', 0xb97a2a, 0, 0.045, 0, 0.045, null, 0.35, false, 1.5, 0.6);
    scale = 1.5;
  } else if (kind === 'map') {
    bx(col, 0, 0.006, 0, 0.2, 0.008, 0.14, 0.2);
    bx(0xc2183f, 0.03, 0.012, 0.01, 0.03, 0.004, 0.03, 0.9);
    bx(0x3f7fd9, -0.04, 0.012, -0.02, 0.07, 0.004, 0.012, 0.5);
    scale = 1.6;
  } else if (kind === 'screwdriver') {
    bx(0xf2b632, -0.08, 0.018, 0, 0.11, 0.035, 0.035);
    bx(0xd6334c, -0.08, 0.018, 0, 0.08, 0.038, 0.038);
    B.cyl('flat', metal, 0.06, 0.016, 0, 0.008, 0.008, 0.18, null, 8, false, 0, Math.PI / 2);
    scale = 1.7;
  } else if (kind === 'chestkey') {
    B.torus('flat', col, -0.05, 0.012, 0, 0.028, 0.01, null, Math.PI / 2);
    bx(col, 0.025, 0.012, 0, 0.1, 0.014, 0.016);
    bx(col, 0.06, 0.012, 0.015, 0.012, 0.014, 0.025);
    scale = 1.8;
  } else if (kind === 'crank') {
    bx(0x7c8791, -0.05, 0.016, 0, 0.12, 0.024, 0.024);
    bx(0x7c8791, 0.01, 0.04, 0, 0.024, 0.07, 0.024);
    B.cyl('flat', col, 0.09, 0.075, 0, 0.022, 0.022, 0.16, null, 10, false, 0, Math.PI / 2);
    scale = 1.75;
  } else if (kind === 'coal') {
    B.sph('fabric', 0x8a7a5c, 0, 0.07, 0, 0.11, null, 0.75, false, 1.2, 0.9);
    B.cyl('fabric', 0x8a7a5c, 0, 0.15, 0, 0.03, 0.06, 0.06, null, 8, false);
    for (const [x, z] of [[-0.03, 0.05], [0.04, 0.03], [0, -0.04]] as [number, number][]) B.sph('flat', 0x1e1c1d, x, 0.16, z, 0.03, null, 0.8, false);
    scale = 1.5;
  } else if (kind === 'regulator') {
    bx(0x4a5560, 0, 0.012, 0, 0.12, 0.024, 0.06);
    B.cyl('flat', 0x9aa5ad, 0.02, 0.09, 0, 0.012, 0.012, 0.18, null, 8, false, 0, -0.5);
    B.sph('flat', col, 0.065, 0.17, 0, 0.032, null, 1, false);
    scale = 1.7;
  } else if (kind === 'shovel') {
    // деревянный черенок, Т-образная ручка и стальной штык
    B.cyl('wood', wood, -0.04, 0.018, 0, 0.012, 0.012, 0.44, null, 8, false, 0, Math.PI / 2);
    bx(wood, -0.27, 0.018, 0, 0.024, 0.024, 0.11);
    bx(0x6b747d, 0.23, 0.015, 0, 0.16, 0.012, 0.11);
    bx(0x555d66, 0.31, 0.015, 0, 0.05, 0.012, 0.06);
    scale = 1.3;
  } else if (kind === 'plank') {
    // длинная доска-мостик с гвоздями на концах
    bx(0xb07a45, 0, 0.02, 0, 0.62, 0.032, 0.16);
    bx(0x9a6535, 0, 0.039, 0, 0.62, 0.004, 0.03);
    for (const sx of [-0.26, 0.26]) for (const sz of [-0.05, 0.05]) B.sph('flat', metal, sx, 0.04, sz, 0.012, null, 1, false);
    scale = 1.45;
  } else if (kind === 'rope_ladder') {
    // свёрнутая верёвочная лестница: моток каната и перекладины
    B.torus('flat', col, -0.08, 0.035, 0, 0.055, 0.02, null, Math.PI / 2);
    B.torus('flat', col, 0.02, 0.035, 0.02, 0.055, 0.02, null, Math.PI / 2);
    B.torus('flat', 0xb08a45, 0.11, 0.035, -0.02, 0.05, 0.02, null, Math.PI / 2);
    for (let i = 0; i < 3; i++) bx(wood, -0.05 + i * 0.07, 0.02, -0.06 + i * 0.02, 0.03, 0.018, 0.16, i * 0.4);
    scale = 1.5;
  } else if (kind === 'winch_handle') {
    // ручка лебёдки: квадратный вал, изогнутое плечо и деревянная рукоять
    bx(0x6b747d, 0, 0.02, 0, 0.09, 0.03, 0.03);
    B.cyl('flat', metal, 0.07, 0.02, 0.05, 0.014, 0.014, 0.12, null, 8, false, Math.PI / 2, 0);
    B.cyl('wood', wood, 0.07, 0.032, 0.12, 0.02, 0.02, 0.13, null, 10, false, 0, Math.PI / 2);
    B.sph('flat', col, 0.07, 0.032, 0.19, 0.024, null, 1, false);
    scale = 1.6;
  } else if (kind === 'lockpick') {
    // тонкая отмычка с изогнутым концом и зигзагом
    B.cyl('flat', col, -0.02, 0.014, 0, 0.006, 0.006, 0.24, null, 6, false, 0, Math.PI / 2);
    bx(col, 0.11, 0.014, 0.012, 0.045, 0.01, 0.02, 0.5);
    bx(col, 0.135, 0.014, 0.03, 0.03, 0.01, 0.016, -0.4);
    bx(0x2f3a42, -0.15, 0.014, 0, 0.07, 0.016, 0.022);
    scale = 1.8;
  } else if (kind === 'smoke') {
    // дымовая шашка: серая канистра с красной полосой и фитилём
    B.cyl('flat', 0x8d9aa5, 0, 0.055, 0, 0.045, 0.045, 0.11, null, 12, false);
    B.cyl('flat', 0x5a646e, 0, 0.115, 0, 0.042, 0.042, 0.014, null, 12, false);
    bx(0xd63a2f, 0, 0.055, 0.046, 0.05, 0.035, 0.005);
    B.cyl('flat', 0x3a2a1c, 0.02, 0.135, 0, 0.006, 0.004, 0.05, null, 6, false, 0.5, 0);
    scale = 1.45;
  } else if (kind === 'bronze_key') {
    // бронзовый ключ от люка на крышу: круглое кольцо, вороток и фигурный бородок
    B.torus('flat', col, -0.1, 0.02, 0, 0.045, 0.013, null, Math.PI / 2);
    bx(col, 0.02, 0.02, 0, 0.17, 0.018, 0.02);
    bx(col, 0.085, 0.02, 0.026, 0.022, 0.018, 0.045);
    bx(col, 0.12, 0.02, 0.018, 0.018, 0.018, 0.032);
    bx(0x8a5f1e, -0.03, 0.032, 0, 0.035, 0.01, 0.026);
    B.torus('flat', 0xd7b35a, -0.16, 0.02, 0, 0.028, 0.007, null, Math.PI / 2);
    scale = 1.9;
  } else if (kind === 'bell') {
    // старинный колокол: купол, юбка с каймой, язычок и ручка-кольцо
    B.sph('flat', col, 0, 0.105, 0, 0.075, null, 0.95, false);
    B.cyl('flat', col, 0, 0.075, 0, 0.055, 0.09, 0.09, null, 14, false);
    B.torus('flat', 0x8a6a2c, 0, 0.035, 0, 0.087, 0.014, null, Math.PI / 2);
    B.torus('flat', 0x8a6a2c, 0, 0.062, 0, 0.068, 0.009, null, Math.PI / 2);
    B.sph('flat', 0x3d3338, 0, 0.022, 0, 0.026, null, 1, false);
    B.torus('flat', 0x6b5a2c, 0, 0.19, 0, 0.032, 0.01, null);
    bx(0xfff0b8, -0.035, 0.115, 0.045, 0.018, 0.05, 0.006, 0.4);
    scale = 1.55;
  } else if (kind === 'gem') {
    // слеза графини: огранённый камень — широкий верх, сужающийся низ и блик
    const top = new THREE.ConeGeometry(0.09, 0.075, 8);
    top.translate(0, 0.115, 0);
    B.add('glow', top, null, 0x63d7ee, false);
    const bottom = new THREE.ConeGeometry(0.09, 0.17, 8);
    bottom.rotateX(Math.PI);
    bottom.translate(0, 0.005, 0);
    B.add('glow', bottom, null, 0x2ea8c4, false);
    B.sph('glow', 0xeafcff, -0.035, 0.11, 0.055, 0.02, null, 1, false);
    B.torus('flat', 0xd4af37, 0, 0.155, 0, 0.035, 0.009, null);
    scale = 1.7;
  } else if (kind === 'oil') {
    // флакон масла: зелёное стекло, узкое горлышко, пробка и этикетка с каплей
    B.cyl('glass', 0x7fae5a, 0, 0.055, 0, 0.045, 0.052, 0.11, null, 12, false);
    B.cyl('flat', 0xa8b04a, 0, 0.055, 0, 0.038, 0.044, 0.09, null, 12, false);
    B.cyl('flat', 0x6d8a3a, 0, 0.125, 0, 0.016, 0.03, 0.04, null, 10, false);
    B.cyl('wood', 0x8a6a45, 0, 0.155, 0, 0.02, 0.023, 0.03, null, 10, false);
    bx(0xf3e3b8, 0, 0.055, 0.049, 0.055, 0.06, 0.005);
    B.sph('flat', 0x6ab04c, 0, 0.062, 0.054, 0.014, null, 1.35, false);
    scale = 1.55;
  } else if (kind === 'pickaxe') {
    // кирка: деревянное рубило и изогнутая стальная голова из сегментов дуги
    B.cyl('wood', wood, -0.02, 0.02, 0, 0.016, 0.019, 0.46, null, 8, false, 0, Math.PI / 2);
    bx(0x6b4a2f, -0.22, 0.02, 0, 0.045, 0.032, 0.032);
    for (let i = 0; i < 6; i++) {
      const a0 = -1.15 + i * 0.46, a1 = a0 + 0.46;
      const p0 = new THREE.Vector3(0.08 + Math.sin(a0) * 0.24, 0.035, Math.cos(a0) * 0.24 - 0.1);
      const p1 = new THREE.Vector3(0.08 + Math.sin(a1) * 0.24, 0.035, Math.cos(a1) * 0.24 - 0.1);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      const seg = new THREE.CylinderGeometry(0.013, 0.013, len + 0.015, 7);
      seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
      seg.translate(mid.x, mid.y, mid.z);
      B.add('flat', seg, null, i % 2 ? 0x7c8791 : 0x6b747d, false);
    }
    scale = 1.45;
  } else if (kind === 'rope') {
    // моток каната: плоские витки и свободный конец с узлом
    for (let i = 0; i < 4; i++) B.torus('burlap', i % 2 ? 0xc9a45a : 0xa8823c, 0, 0.022 + i * 0.024, 0, 0.105 - i * 0.013, 0.016, null, Math.PI / 2);
    B.cyl('burlap', 0xb8934e, 0.13, 0.03, 0.09, 0.012, 0.012, 0.2, null, 7, false, 0.5, Math.PI / 2.4);
    B.sph('burlap', 0x8a6a3d, 0.2, 0.028, 0.16, 0.022, null, 0.8, false);
    scale = 1.55;
  } else if (kind === 'candle') {
    // церковная свеча: воск с потёками, подсвечник и живое пламя
    B.cyl('flat', 0x8a6a2c, 0, 0.014, 0, 0.075, 0.09, 0.028, null, 14, false);
    B.cyl('flat', 0xf5e6c0, 0, 0.1, 0, 0.032, 0.038, 0.15, null, 12, false);
    B.cyl('flat', 0xe8d3a0, 0, 0.18, 0, 0.026, 0.032, 0.025, null, 12, false);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      B.cyl('flat', 0xf5e6c0, Math.cos(a) * 0.032, 0.155, Math.sin(a) * 0.032, 0.007, 0.01, 0.05, null, 6, false);
    }
    B.cyl('flat', 0x3a2a1c, 0, 0.2, 0, 0.003, 0.003, 0.025, null, 5, false);
    B.sph('glow', 0xff8a2a, 0, 0.245, 0, 0.018, null, 1.9, false);
    B.sph('glow', 0xffe9a8, 0, 0.24, 0, 0.009, null, 1.7, false);
    scale = 1.5;
  } else if (kind === 'charm') {
    // оберег графини: золотое кольцо с аметистом и цепочкой
    B.torus('flat', 0xd4af37, 0, 0.09, 0, 0.062, 0.013, null);
    B.torus('flat', 0xb89240, 0, 0.185, 0, 0.032, 0.007, null);
    const stoneTop = new THREE.ConeGeometry(0.045, 0.04, 7);
    stoneTop.translate(0, 0.055, 0);
    B.add('glow', stoneTop, null, 0xa678f0, false);
    const stoneBot = new THREE.ConeGeometry(0.045, 0.085, 7);
    stoneBot.rotateX(Math.PI);
    stoneBot.translate(0, 0.005, 0);
    B.add('glow', stoneBot, null, 0x7b4fd0, false);
    B.sph('glow', 0xf0e6ff, -0.015, 0.055, 0.03, 0.012, null, 1, false);
    scale = 1.7;
  } else if (kind === 'board') {
    // длинная доска для провала в полу: толстая, на двух поперечных планках, с гвоздями
    bx(0xc4935f, 0, 0.028, 0, 0.72, 0.04, 0.2);
    bx(0xa87644, 0, 0.05, -0.055, 0.72, 0.006, 0.035);
    bx(0xb98a58, 0, 0.05, 0.045, 0.72, 0.006, 0.03);
    for (const px of [-0.24, 0.24]) {
      bx(0x8a5f36, px, 0.052, 0, 0.045, 0.012, 0.21);
      for (const pz of [-0.07, 0.07]) B.sph('flat', 0x4a5560, px, 0.06, pz, 0.012, null, 1, false);
    }
    scale = 1.35;
  } else {
    B.cyl('flat', 0xa3123a, 0, 0.06, 0, 0.05, 0.05, 0.12, null, 12, false);
    B.cyl('flat', 0xfff4e0, 0, 0.13, 0, 0.047, 0.057, 0.026, null, 12, false);
    bx(0xfff4e0, 0, 0.06, 0.048, 0.055, 0.045, 0.006);
    scale = 1.3;
  }
  const g = B.build(mats);
  g.scale.setScalar(scale);
  return g;
}

/** Остатки разбитой банки варенья (осколки стекла, донышко и крышка) — к ним бежит пёс! */
export function makeJamRemainsMesh(mats: Record<string, THREE.Material>): THREE.Group {
  const B = new Batch();
  // лужица малинового варенья
  B.cyl('splat', 0xffffff, 0, 0.012, 0, 0.44, 0.46, 0.014, null, 14, false);
  B.cyl('splat', 0xffffff, 0.24, 0.011, 0.16, 0.18, 0.2, 0.012, null, 10, false);
  // разбитое донышко стеклянной банки с остатками малинового варенья
  B.cyl('glass', 0xcfe8f0, -0.05, 0.055, -0.03, 0.075, 0.068, 0.08, null, 10, false, 0.18, 0.1);
  B.cyl('flat', 0xa3123a, -0.05, 0.038, -0.03, 0.062, 0.058, 0.045, null, 10, false, 0.18, 0.1);
  // откатившаяся крышка и осколки стекла
  B.cyl('flat', 0xfff4e0, 0.16, 0.02, -0.11, 0.062, 0.062, 0.018, null, 12, false, 0.2, 0.25);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    B.box('glass', 0xdaf0f8, Math.cos(a) * 0.22, 0.018, Math.sin(a) * 0.22, 0.06, 0.014, 0.04, null, false, a);
  }
  return B.build(mats);
}

export function buildHouse(house: House, easy: boolean): Built {
  const rng = new RNG(house.seed + '|build');
  const { mats, screenTex } = makeMaterials(house, easy);
  const signTex = T.signTexture('ст. БАБУШКИНО');
  mats.sign = new THREE.MeshLambertMaterial({ map: signTex });
  mats.sewerSign = new THREE.MeshLambertMaterial({ map: T.signTexture('КАНАЛИЗАЦИЯ', '#245f57', '#eafff5') });
  mats.safeFace = new THREE.MeshLambertMaterial({ map: T.safeFaceTex() });
  mats.roof = new THREE.MeshLambertMaterial({ vertexColors: true, map: (mats.wood as THREE.MeshLambertMaterial).map, side: THREE.DoubleSide });
  mats.decal = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const LB = house.levels.map(() => new Batch());
  let B = LB[0];
  const phys = new Physics(house.w, house.h);
  const root = new THREE.Group();
  const lvl = house.levels.map((L) => {
    const g = new THREE.Group();
    g.position.y = L.y;
    root.add(g);
    return g;
  });
  const picks: THREE.Mesh[] = [];
  const doors = new Map<string, DoorObj>();
  const containers = new Map<number, ContainerObj>();
  const items: ItemObj[] = [];
  const sway: THREE.Object3D[] = [];
  const fridges: FridgeObj[] = [];
  const fridgePassCols = new Map<string, Collider>();
  const gbeds = new Map<number, { plants: THREE.Object3D; dug: THREE.Object3D; pick: THREE.Mesh }>();
  const torchLights: THREE.PointLight[] = [];
  const trapVisuals = new Map<number, { group: THREE.Group; moving?: THREE.Object3D; wire?: THREE.Object3D; cloud?: THREE.Object3D; board?: THREE.Object3D }>();
  let wellBuilt: Built['well'] = null;
  let locoBuilt: Built['loco'] = null;
  let raftBuilt: Built['raft'] = null;
  let railGateBuilt: Built['railGate'] = null;
  let riverGateBuilt: Built['riverGate'] = null;
  let secretTorchBuilt: Built['secretTorch'] = null;
  const earthWalls = new Map<string, { mesh: THREE.Object3D; pick: THREE.Mesh; collider: Collider }>();
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const addPick = (parent: THREE.Object3D, geo: THREE.BufferGeometry, data: Record<string, unknown>) => {
    const m = new THREE.Mesh(geo, pickMat);
    m.userData = { enabled: true, ...data };
    parent.add(m);
    picks.push(m);
    return m;
  };
  const roomObjs: THREE.Object3D[][] = house.rooms.map(() => []);
  const roomDyn = house.rooms.map((rm, i) => {
    const g = new THREE.Group();
    lvl[rm.level].add(g);
    roomObjs[i].push(g);
    return g;
  });
  const defOf = (r: RouteId) => house.exits.find((x) => x.route === r);
  const exits: Partial<Record<RouteId, ExitObj>> = {
    door: { def: defOf('door')!, parts: {}, gate: null, light: null },
    car: { def: defOf('car')!, parts: {}, gate: null, light: null },
    tunnel: { def: defOf('tunnel')!, parts: {}, gate: null, light: null },
  };
  const raftDef = defOf('raft');
  if (raftDef) exits.raft = { def: raftDef, parts: {}, gate: null, light: null };
  const roofDef = defOf('roof');
  if (roofDef) exits.roof = { def: roofDef, parts: {}, gate: null, light: null };
  const cryptDef = defOf('crypt');
  if (cryptDef) exits.crypt = { def: cryptDef, parts: {}, gate: null, light: null };
  const liftDef = defOf('lift');
  if (liftDef) exits.lift = { def: liftDef, parts: {}, gate: null, light: null };
  const links: LinkObj[] = house.links.map((link) => ({ link, lid: null, cover: null, deployed: null, hole: null, lock: null, collider: null, pickFolded: null, pickDeployed: null }));
  const group = (parent: THREE.Object3D, fn: (b: Batch) => void) => {
    const b = new Batch();
    fn(b);
    const g = b.build(mats);
    parent.add(g);
    return g;
  };
  const tri = (b: Batch, mat: string, color: number, p: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2));
    g.setIndex([0, 1, 2]);
    g.computeVertexNormals();
    b.add(mat, g, null, color, false);
  };
  /** двускатная крыша над прямоугольником */
  const gableRoof = (b: Batch, x0: number, x1: number, z0: number, z1: number, y: number, rh: number, color: number) => {
    const ov = 0.45, zm = (z0 + z1) / 2, ye = y - 0.14;
    b.quad('roof', color, [x0 - ov, ye, z1 + ov, x1 + ov, ye, z1 + ov, x1 + ov, y + rh, zm, x0 - ov, y + rh, zm], [0, 0, 4, 0, 4, 2, 0, 2]);
    b.quad('roof', color, [x1 + ov, ye, z0 - ov, x0 - ov, ye, z0 - ov, x0 - ov, y + rh, zm, x1 + ov, y + rh, zm], [0, 0, 4, 0, 4, 2, 0, 2]);
    for (const x of [x0, x1]) tri(b, 'roof', 0xefe0bf, [x, y - 0.05, z0, x, y - 0.05, z1, x, y + rh - 0.06, zm]);
    b.box('wood', 0x8f3a2c, (x0 + x1) / 2, y + rh + 0.02, zm, x1 - x0 + ov * 2, 0.1, 0.18, null, false);
  };

  // ---------- полы и потолки ----------
  for (const rm of house.rooms) {
    const st = T.ROOM_STYLE[rm.type];
    B = LB[rm.level];
    B.tag = 'r' + rm.id;
    const x0 = rm.x * CS, x1 = (rm.x + rm.w) * CS, z0 = rm.y * CS, z1 = (rm.y + rm.h) * CS;
    if (rm.type === 'river') {
      // русло реки НЕ рисуем земляным полом — иначе вода под плотом скрыта; воду рисуем ниже отдельным блоком
      B.quad('flat', 0x3d2a1c, [x0, WH, z0, x1, WH, z0, x1, WH, z1, x0, WH, z1], [0, 0, 1, 0, 1, 1, 0, 1]);
      continue;
    }
    B.quad('floor_' + st.floor, 0xffffff, [x0, 0, z1, x1, 0, z1, x1, 0, z0, x0, 0, z0], [x0 / CS, z1 / CS, x1 / CS, z1 / CS, x1 / CS, z0 / CS, x0 / CS, z0 / CS]);
    if (rm.type === 'yard') continue; // во дворе открытое небо
    if (rm.type === 'm_roof') continue; // открытая кровля: над головой небо, а не потолок
    if (rm.type === 'attic' || rm.type === 'shed' || rm.type === 'dungeon') {
      const darkT = rm.type === 'dungeon';
      B.quad(darkT ? 'flat' : 'floor_woodDark', darkT ? 0x383432 : 0xffffff, [x0, WH, z0, x1, WH, z0, x1, WH, z1, x0, WH, z1], [x0 / CS, z1 / CS, x1 / CS, z1 / CS, x1 / CS, z0 / CS, x0 / CS, z0 / CS]);
      for (let bx = x0 + 0.9; bx < x1 - 0.3; bx += 1.6) {
        B.box('wood', darkT ? 0x453224 : 0x8f6a44, bx, WH - 0.12, (z0 + z1) / 2, 0.16, 0.2, z1 - z0 - 0.22, null, false);
        // в темнице с балок свисают цепи
        if (darkT && rng.chance(0.45)) {
          const cz = z0 + 0.7 + rng.next() * Math.max(0.2, z1 - z0 - 1.4);
          for (let cy = WH - 0.28; cy > WH - 0.95; cy -= 0.11) B.torus('flat', 0x565c64, bx, cy, cz, 0.036, 0.01, null, Math.round(cy * 10) % 2 ? 0 : Math.PI / 2);
        }
      }
    } else {
      const earthCeil = rm.type === 'sewer';
      B.quad('flat', earthCeil ? 0x4b3727 : st.floor === 'concrete' ? 0xd9d4ca : 0xfffdf6, [x0, WH, z0, x1, WH, z0, x1, WH, z1, x0, WH, z1], [0, 0, 1, 0, 1, 1, 0, 1]);
      if (earthCeil) {
        // свисающие с земляного свода корни
        for (let bx = x0 + rng.range(0.4, 1.4); bx < x1 - 0.3; bx += rng.range(1.1, 2.2)) {
          const cz = z0 + rng.range(0.4, Math.max(0.5, z1 - z0 - 0.4));
          const len = rng.range(0.25, 0.6);
          B.cyl('flat', 0x3a2a1c, bx, WH - len / 2, cz, 0.02, 0.035, len, null, 6, false);
        }
      }
    }
    if (rm.type === 'station' && rm.h >= 2) B.cyl('flat', 0x7b868c, (x0 + x1) / 2, WH - 0.2, z0 + 0.42, 0.045, 0.045, x1 - x0 - 0.3, null, 8, false, 0, Math.PI / 2);
  }
  for (let i = 0; i < house.w * house.h; i++) {
    if (!house.creaky[i]) continue;
    B = LB[house.cellLevel[i]];
    B.tag = 'r' + house.cellRoom[i];
    const x = (i % house.w) * CS, z = Math.floor(i / house.w) * CS;
    for (let k = 0; k < 3; k++) {
      const pz = z + 0.3 + rng.next() * 1.6, px = x + 0.2 + rng.next() * 0.6, len = 0.9 + rng.next() * 0.7;
      B.quad('creak', 0xffffff, [px, 0.006, pz + 0.19, px + len, 0.006, pz + 0.19, px + len, 0.006, pz, px, 0.006, pz], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
  }

  // Тематические секретные локации: архитектура и реквизит.
  for (const rm of house.rooms) {
    if (['m_archive','m_mirrorhall','m_ice','m_lift'].includes(rm.type) || (rm.type==='m_crypt' && rm.secret)) {
      B=LB[rm.level]; B.tag='r'+rm.id; drawSecretRoom(B,rm,rng);
    }
  }

  // ---------- стены, забор и проёмы ----------
  const half = CS / 2;
  const J = 0.07, TH = 0.02; // дверная коробка и порог
  /** коробка с порогом + полотно, которое на 6 мм заходит в коробку со всех сторон: просвета нет */
  const framedDoor = (holder: THREE.Group, op: { w: number; h: number }, jambCol: number) => {
    group(holder, (fb) => {
      for (const sx of [-1, 1]) fb.box('flat', jambCol, sx * (op.w / 2 - J / 2), op.h / 2, 0, J, op.h, WT - 0.004, null, false);
      fb.box('flat', jambCol, 0, op.h - J / 2, 0, op.w - 2 * J, J, WT - 0.004, null, false);
      fb.box('wood', 0xa87a4e, 0, TH / 2, 0, op.w - 2 * J, TH, WT - 0.004, null, false);
    });
    const pivot = new THREE.Group();
    pivot.position.set(-(op.w / 2 - J), 0, 0);
    holder.add(pivot);
    const inner = new THREE.Group();
    inner.position.set(-0.006, TH - 0.006, 0);
    pivot.add(inner);
    const pw = op.w - 2 * J + 0.012, ph = op.h - J - TH + 0.012;
    return { pivot, inner, pw, ph };
  };
  for (const e of house.edges.values()) {
    if (e.type === 'pass') continue;
    const fr = edgeFrame(e);
    const M = frameMatrix(fr.x, fr.z, fr.rotY);
    const op = OPENING[e.type];
    const lv = house.rooms[e.a >= 0 ? e.a : e.b].level;
    const LG = lvl[lv];
    B = LB[lv];
    let fence = false;
    for (const [s, rid] of [[-1, e.a], [1, e.b]] as [number, number][]) {
      if (rid < 0) continue;
      const rm = house.rooms[rid];
      const other = e.a === rid ? e.b : e.a;
      B.tag = 'r' + rid;
      if (rm.type === 'yard' && other < 0) {
        // деревянный забор вокруг заднего двора
        fence = true;
        for (let lx = -half + 0.12; lx <= half - 0.1; lx += 0.24) B.box('wood', 0xdcb47e, lx, 1.07, 0, 0.19, 2.14, 0.035, M, false);
        for (const by of [0.45, 1.75]) B.box('wood', 0xb98f58, 0, by, s * -0.05, CS, 0.11, 0.05, M, false);
        B.box('wood', 0x9a7448, -half, 1.15, 0, 0.12, 2.3, 0.12, M, false);
        continue;
      }
      const otherT = other >= 0 ? house.rooms[other].type : null;
      const mat = 'wall_' + (rm.type === 'yard' && otherT === 'shed' ? 'shed' : rm.type);
      const rect = (xa: number, xb: number, ya: number, yb: number) => {
        const z = (s * WT) / 2;
        const u0 = (xa + half) / 1.2, u1 = (xb + half) / 1.2, v0 = ya / WH, v1 = yb / WH;
        if (s > 0) B.quad(mat, 0xffffff, [xa, ya, z, xb, ya, z, xb, yb, z, xa, yb, z], [u0, v0, u1, v0, u1, v1, u0, v1], M);
        else B.quad(mat, 0xffffff, [xb, ya, z, xa, ya, z, xa, yb, z, xb, yb, z], [u1, v0, u0, v0, u0, v1, u1, v1], M);
      };
      const topY = rm.type === 'm_roof' ? 1.05 : WH; // на кровле — низкий каменный парапет
      if (!op) rect(-half, half, 0, topY);
      else {
        rect(-half, -op.w / 2, 0, topY);
        rect(op.w / 2, half, 0, topY);
        if (op.sill + op.h < topY) rect(-op.w / 2, op.w / 2, op.sill + op.h, topY);
        if (op.sill > 0) rect(-op.w / 2, op.w / 2, 0, op.sill);
      }
    }
    const box = (lx0: number, lx1: number, hz: number, o: Partial<Collider>) =>
      e.o === 'H'
        ? phys.add(fr.x + lx0, fr.x + lx1, fr.z - hz, fr.z + hz, o.h ?? WH, o)
        : phys.add(fr.x - hz, fr.x + hz, fr.z - lx1, fr.z - lx0, o.h ?? WH, o);
    const framed = e.type === 'door' || e.type === 'locked' || e.type === 'boarded' || e.type === 'exit';
    if (fence || !op || e.type === 'window') box(-half - WT / 2, half + WT / 2, WT / 2, { wall: true, sight: !fence });
    else {
      const inner = framed ? J : 0;
      box(-half - WT / 2, -op.w / 2 + inner, WT / 2, { wall: true });
      box(op.w / 2 - inner, half + WT / 2, WT / 2, { wall: true });
    }
    if (!op || fence) continue;

    // наличники
    B.tag = e.a < 0 || e.b < 0 ? 'r' + (e.a >= 0 ? e.a : e.b) : 'all';
    const yc = op.sill + op.h / 2;
    if (op.trim !== null) {
      const d = WT + 0.06;
      const inSewerArch = e.type === 'arch' && ((e.a >= 0 && house.rooms[e.a].type === 'sewer') || (e.b >= 0 && house.rooms[e.b].type === 'sewer'));
      const trimCol = inSewerArch ? 0x5c3c22 : op.trim;
      B.box(inSewerArch ? 'wood' : 'flat', trimCol, -op.w / 2 - 0.035, yc, 0, inSewerArch ? 0.11 : 0.07, op.h, d, M, false);
      B.box(inSewerArch ? 'wood' : 'flat', trimCol, op.w / 2 + 0.035, yc, 0, inSewerArch ? 0.11 : 0.07, op.h, d, M, false);
      B.box(inSewerArch ? 'wood' : 'flat', trimCol, 0, op.sill + op.h + 0.035, 0, op.w + (inSewerArch ? 0.22 : 0.14), inSewerArch ? 0.11 : 0.07, d, M, false);
      if (op.sill > 0) B.box('flat', trimCol, 0, op.sill - 0.025, 0, op.w + 0.14, 0.05, d, M, false);
      if (e.type === 'vent') B.box('flat', 0x4a4348, 0, 0.005, 0, op.w, 0.01, WT, M, false);
    } else {
      const d = WT - 0.004;
      B.box('flat', 0xe9dcc3, -op.w / 2 - 0.01, yc, 0, 0.02, op.h, d, M, false);
      B.box('flat', 0xe9dcc3, op.w / 2 + 0.01, yc, 0, 0.02, op.h, d, M, false);
      B.box('flat', 0xe9dcc3, 0, op.h + 0.01, 0, op.w + 0.04, 0.02, d, M, false);
    }
    const holder = new THREE.Group();
    holder.position.set(fr.x, 0, fr.z);
    holder.rotation.y = fr.rotY;
    const ins = e.a < 0 ? 1 : -1;

    if (e.type === 'door' || e.type === 'locked' || e.type === 'boarded') {
      const kc = e.keyKind ? new THREE.Color(ITEM_INFO[e.keyKind].color) : null;
      const baseCol = house.levels[lv].kind === 'base' || house.levels[lv].kind === 'station' || house.levels[lv].kind === 'dungeon' ? 0xcbb79a : 0xfffaf0;
      const yardSide = (e.a >= 0 && house.rooms[e.a].type === 'yard') || (e.b >= 0 && house.rooms[e.b].type === 'yard');
      const col = kc ? kc.clone().lerp(new THREE.Color(0xffffff), 0.5) : new THREE.Color(yardSide ? 0xf4ead6 : baseCol);
      const inset = col.clone().multiplyScalar(0.9);
      const { pivot, inner, pw, ph } = framedDoor(holder, op, 0xf1e6cf);
      group(inner, (DB) => {
        DB.box('flat', col, pw / 2, ph / 2, 0, pw, ph, 0.05, null, false);
        for (const s of [-1, 1]) {
          DB.box('flat', inset, pw / 2, ph * 0.72, s * 0.028, pw - 0.26, ph * 0.36, 0.008, null, false);
          DB.box('flat', inset, pw / 2, ph * 0.27, s * 0.028, pw - 0.26, ph * 0.34, 0.008, null, false);
          DB.sph('flat', C.BRASS, pw - 0.1, 1.0, s * 0.06, 0.035, null, 1, false);
          if (kc) {
            DB.box('flat', kc, pw - 0.1, 1.2, s * 0.032, 0.11, 0.18, 0.016, null, false);
            DB.box('flat', 0x2a2226, pw - 0.1, 1.18, s * 0.042, 0.02, 0.05, 0.004, null, false);
          }
        }
      });
      let boards: THREE.Object3D | undefined;
      if (e.type === 'boarded') {
        boards = group(inner, (b) => {
          for (const s of [-1, 1]) {
            for (const [y, r] of [[0.7, 0.2], [1.1, -0.17], [1.5, 0.25]] as [number, number][]) {
              const g = new THREE.BoxGeometry(1.36, 0.17, 0.04);
              g.rotateZ(s > 0 ? r : -r);
              g.translate(pw / 2, y, s * 0.085);
              b.add('wood', g, null, s > 0 ? C.WOOD : 0xd8b382, false);
            }
            b.box('flat', 0xc2183f, pw / 2, 1.8, s * 0.08, 0.36, 0.18, 0.012, null, false);
          }
        });
        boards.visible = e.locked;
      }
      addPick(inner, new THREE.BoxGeometry(pw, ph, 0.3).translate(pw / 2, ph / 2, 0), { kind: 'door', ref: e });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.03, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: 1.35, fixed: false, boards });
      LG.add(holder);
    } else if (e.type === 'shelf') {
      const sub = new THREE.Group();
      sub.rotation.y = e.side > 0 ? 0 : Math.PI;
      holder.add(sub);
      const pivot = new THREE.Group();
      pivot.position.set(-0.6, 0, WT / 2 + 0.006);
      sub.add(pivot);
      group(pivot, (SB) => drawBookshelf(SB, new THREE.Matrix4().makeTranslation(0.6, 0, 0.175), rng, true));
      addPick(pivot, new THREE.BoxGeometry(1.2, 2.0, 0.37).translate(0.6, 1.0, 0.175), { kind: 'door', ref: e });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.03, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.65, fixed: true });
      LG.add(holder);
    } else if (e.type === 'statuepass') {
      // Тайный проход за статуей: статуя стоит в каменной нише у стены.
      // За ней, в толще стены, утоплена кладка из блоков — она и закрывает проход, пока статую не сдвинут.
      const sub = new THREE.Group();
      sub.rotation.y = e.side > 0 ? 0 : Math.PI;
      holder.add(sub);
      // Статичная рама ниши (не двигается): пилястры, капители, порог
      group(sub, (FB) => {
        for (const sx of [-0.68, 0.68]) {
          FB.box('flat', 0x3d4046, sx, 1.22, WT / 2 + 0.015, 0.17, 2.44, 0.09, null, false);
          FB.box('flat', 0x4a4d54, sx, 2.02, WT / 2 + 0.02, 0.22, 0.1, 0.1, null, false);
          FB.box('flat', 0x33373d, sx, 0.14, WT / 2 + 0.02, 0.22, 0.28, 0.1, null, false);
        }
        FB.box('flat', 0x3d4046, 0, 2.5, WT / 2 + 0.015, 1.53, 0.16, 0.09, null, false);
        FB.box('flat', 0x2c2f34, 0, 0.035, WT / 2 + 0.1, 1.5, 0.07, 0.3, null, false);
      });
      const pivot = new THREE.Group();
      pivot.position.set(-0.62, 0, WT / 2 - 0.03);
      sub.add(pivot);
      group(pivot, (SB) => {
        // Тёмная подложка кладки
        SB.box('flat', 0x1e2126, 0.58, 1.24, -0.1, 1.72, 2.48, 0.03, null, false);
        // Каменные блоки в толще стены: лицевая грань утоплена за плоскость стены, швы и перепады глубины — без мигания
        for (let row = 0; row < 10; row++) {
          const y = 0.14 + row * 0.245;
          const off = row % 2 ? 0.13 : -0.13;
          for (const cx of [0.02, 0.52, 1.02]) {
            SB.box('flat', (row + Math.round(cx * 2)) % 3 === 0 ? 0x3a3e45 : 0x33373e, cx + off, y, -0.045 - (row % 2) * 0.004, 0.46, 0.215, 0.07, null, false);
          }
          SB.box('flat', 0x2b2f35, 0.58 + off, y + 0.12, -0.042, 1.56, 0.018, 0.02, null, false);
        }
        // Постамент статуи
        SB.box('flat', 0x3d4046, 0.58, 0.12, 0.28, 1.1, 0.24, 0.56, null, false);
        SB.box('flat', 0x4a4d54, 0.58, 0.265, 0.28, 0.94, 0.05, 0.48, null, false);
        SB.box('flat', 0x34373d, 0.58, 0.315, 0.28, 0.78, 0.05, 0.42, null, false);
        // Фигура в плаще с капюшоном и протянутыми руками
        SB.box('flat', 0x565a61, 0.58, 0.92, 0.28, 0.48, 1.08, 0.38, null, false);
        SB.box('flat', 0x4c5058, 0.58, 1.52, 0.3, 0.34, 0.26, 0.3, null, false);
        SB.sph('flat', 0x7c818a, 0.58, 1.74, 0.3, 0.155, null, 1, false, 1.12, 1);
        SB.box('flat', 0x2c2f34, 0.58, 1.76, 0.44, 0.19, 0.15, 0.09, null, false);
        for (const s of [-1, 1]) {
          const arm = new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8);
          arm.rotateZ(s * Math.PI / 2.6);
          arm.translate(0.58 + s * 0.34, 1.3, 0.42);
          SB.add('flat', arm, null, 0x6b7078, false);
          SB.sph('flat', 0x7c818a, 0.58 + s * 0.6, 1.18, 0.48, 0.065, null, 1, false);
        }
        SB.box('flat', 0x4a4d54, 0.58, 0.98, 0.49, 0.2, 0.12, 0.03, null, false);
        SB.box('flat', 0x3a3e45, 0.58, 0.55, 0.48, 0.34, 0.5, 0.03, null, false);
      });
      addPick(pivot, new THREE.BoxGeometry(1.25, 2.3, 0.65).translate(0.58, 1.15, 0.28), { kind: 'door', ref: e });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.03, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.5, fixed: true });
      LG.add(holder);
    } else if (e.type === 'fireplacepass') {
      // Тайный проход за камином: массивная каминная кладка с дымоходом стоит в нише у стены.
      // За ней, в толще стены, утоплена каменная кладка — она закрывает проход, пока камин не отодвинут.
      const sub = new THREE.Group();
      sub.rotation.y = e.side > 0 ? 0 : Math.PI;
      holder.add(sub);
      group(sub, (FB) => {
        for (const sx of [-0.72, 0.72]) {
          FB.box('flat', 0x3a3d42, sx, 1.24, WT / 2 + 0.012, 0.15, 2.46, 0.08, null, false);
        }
        FB.box('flat', 0x3a3d42, 0, 2.52, WT / 2 + 0.012, 1.58, 0.14, 0.08, null, false);
        FB.box('flat', 0x2c2f34, 0, 0.03, WT / 2 + 0.22, 1.55, 0.06, 0.55, null, false);
      });
      const pivot = new THREE.Group();
      pivot.position.set(-0.66, 0, WT / 2 - 0.03);
      sub.add(pivot);
      group(pivot, (SB) => {
        SB.box('flat', 0x1e2126, 0.66, 1.24, -0.1, 1.78, 2.48, 0.03, null, false);
        for (let row = 0; row < 10; row++) {
          const y = 0.14 + row * 0.245;
          const off = row % 2 ? 0.14 : -0.14;
          for (const cx of [0.06, 0.58, 1.1]) {
            SB.box('flat', (row + Math.round(cx * 2)) % 3 === 0 ? 0x383c42 : 0x31353c, cx + off, y, -0.045 - (row % 2) * 0.004, 0.48, 0.215, 0.07, null, false);
          }
          SB.box('flat', 0x292d33, 0.66 + off, y + 0.12, -0.042, 1.62, 0.018, 0.02, null, false);
        }
        // Камин: цоколь, пилоны, перемычка, полка и дымоходная грудь до потолка ниши
        SB.box('flat', 0x35383d, 0.66, 0.09, 0.3, 1.36, 0.18, 0.62, null, false);
        for (const sx of [0.18, 1.14]) {
          SB.box('flat', 0x4a4d54, sx, 0.78, 0.32, 0.3, 1.22, 0.56, null, false);
          SB.box('flat', 0x3d4046, sx, 1.42, 0.34, 0.36, 0.09, 0.62, null, false);
        }
        SB.box('flat', 0x4a4d54, 0.66, 1.32, 0.32, 1.28, 0.24, 0.56, null, false);
        SB.box('flat', 0x42454c, 0.66, 2.0, 0.26, 1.24, 1.16, 0.44, null, false);
        SB.box('flat', 0x383b41, 0.66, 2.52, 0.22, 1.05, 0.12, 0.36, null, false);
        SB.box('wood', 0x2b1c14, 0.66, 1.47, 0.36, 1.42, 0.07, 0.68, null, false);
        // Топка с решёткой, поленьями и тлеющими углями
        SB.box('flat', 0x171310, 0.66, 0.68, 0.44, 0.86, 0.98, 0.14, null, false);
        for (let x = 0.3; x <= 1.02; x += 0.16) SB.cyl('flat', 0x232529, x, 0.36, 0.52, 0.012, 0.012, 0.36, null, 6, false);
        SB.box('flat', 0x232529, 0.66, 0.5, 0.52, 0.84, 0.03, 0.03, null, false);
        SB.box('flat', 0x1c100a, 0.52, 0.24, 0.4, 0.55, 0.1, 0.14, null, false, 0.16);
        SB.box('flat', 0x1c100a, 0.8, 0.26, 0.38, 0.52, 0.09, 0.12, null, false, -0.2);
        SB.sph('glow', 0xff4d12, 0.62, 0.28, 0.42, 0.13, null, 1.4, false, 1.4, 0.8);
        SB.sph('glow', 0xffa32b, 0.76, 0.3, 0.43, 0.1, null, 1.6, false, 1.2, 0.8);
        SB.sph('glow', 0xffdf78, 0.68, 0.27, 0.42, 0.055, null, 1.8, false);
      });
      addPick(pivot, new THREE.BoxGeometry(1.4, 2.45, 0.75).translate(0.66, 1.22, 0.3), { kind: 'door', ref: e });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.03, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.55, fixed: true });
      LG.add(holder);
    } else if (e.type === 'mirrorpass' || e.type === 'paintingpass' || e.type === 'leverpass' || e.type === 'sealpass') {
      const sub=new THREE.Group(); sub.rotation.y=e.side>0?0:Math.PI; holder.add(sub);
      const pivot=new THREE.Group(); pivot.position.set(-0.58,0,WT/2+0.012); sub.add(pivot);
      // Створка рычага/печати выглядит как обычная стена — берём материал обоев комнаты-хозяина.
      const hostId = e.side > 0 ? e.b : e.a;
      const hostRoom = hostId >= 0 ? house.rooms[hostId] : null;
      const wallMat = hostRoom ? mats['wall_' + hostRoom.type] : undefined;
      drawSecretDoor(pivot,mats,e.type,wallMat);
      const isSwitch = e.type === 'leverpass' || e.type === 'sealpass';
      if (isSwitch) {
        // Механизм — на глухом участке стены РЯДОМ с проёмом, а не на самой двери.
        const sw = new THREE.Group();
        sw.position.set(0.92, 0, WT / 2 + 0.014);
        sub.add(sw);
        drawSecretSwitch(sw, mats, e.type);
        addPick(sw, new THREE.BoxGeometry(0.42, 0.62, 0.3).translate(0, 1.35, 0.1), { kind: 'secretswitch', ref: e });
        // сама створка некликабельна: это просто стена
      } else {
        addPick(pivot,new THREE.BoxGeometry(1.28,2.35,0.42).translate(0.58,1.18,0.15),{kind:'door',ref:e});
      }
      const col2=box(-op.w/2,op.w/2,WT/2-0.03,{wall:true,ref:e});
      doors.set(e.key,{edge:e,pivot,angle:0,target:0,collider:col2,openAngle:-1.55,fixed:true}); LG.add(holder);
    } else if (e.type === 'carpet') {
      // два цельных тканых ковра по обе стороны проёма (узор спереди, мешковина сзади, толстый кант — пустоты между коврами нет!)
      const v = rng.int(0, 2);
      const makeCarpetPanel = (s: 1 | -1) => {
        const pv = new THREE.Group();
        pv.position.set(-0.81, 0, s * (WT / 2 + 0.022));
        holder.add(pv);
        group(pv, (CB) => {
          // сплошная тканая основа (0.024м толщиной) с окантовкой
          CB.box('burlap', 0x7d6552, 0.81, 1.13, 0, 1.62, 2.18, 0.024, null, false);
          // узор ковра строго на лицевой грани (+0.015 от центра панели в сторону комнаты)
          const zf = s * 0.015;
          const p = s > 0
            ? [0.01, 0.05, zf, 1.61, 0.05, zf, 1.61, 2.21, zf, 0.01, 2.21, zf]
            : [1.61, 0.05, zf, 0.01, 0.05, zf, 0.01, 2.21, zf, 1.61, 2.21, zf];
          CB.quad('carpet' + v, 0xffffff, p, [0, 0, 1, 0, 1, 1, 0, 1]);
          // деревянная штанга сверху и бахрома снизу
          CB.cyl('wood', C.WOOD_D, 0.81, 2.24, 0, 0.022, 0.022, 1.7, null, 8, false, 0, Math.PI / 2);
          CB.box('flat', 0xebd39c, 0.81, 0.022, 0, 1.6, 0.036, 0.014, null, false);
        });
        addPick(pv, new THREE.BoxGeometry(1.64, 2.22, 0.16).translate(0.81, 1.12, 0), { kind: 'door', ref: e });
        return pv;
      };
      const pivot = makeCarpetPanel(1);
      const pivot2 = makeCarpetPanel(-1);
      const col2 = box(-0.5, 0.5, WT / 2 - 0.02, { wall: true, ref: e });
      // +z ковёр открывается в +z (-1.42), -z ковёр открывается в -z (+1.42): оба отходят от стены в комнаты
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.42, fixed: true, pivot2, angle2: 0, target2: 0, openAngle2: -1.42 });
      LG.add(holder);
    } else if (e.type === 'vent') {
      box(-op.w / 2, op.w / 2, WT / 2 - 0.02, { wall: true, crouchPass: true, ref: e });
    } else if (e.type === 'grate') {
      // завинченный люк без единого пересечения плоскостей (ничего не мигает!)
      const y0 = op.sill, yc0 = op.sill + op.h / 2, bw = 0.09;
      const pivot = new THREE.Group();
      pivot.position.set(-0.44, 0, 0);
      holder.add(pivot);
      group(pivot, (gB) => {
        const w = 0.88, h = op.h - 0.02, topY = y0 + h, botY = y0 + 0.02;
        // внешняя стальная рамка из 4 непересекающихся планок (z = -0.02..+0.02)
        gB.box('flat', 0x8f99a3, w / 2, topY - bw / 2, 0, w, bw, 0.04, null, false);
        gB.box('flat', 0x8f99a3, w / 2, botY + bw / 2, 0, w, bw, 0.04, null, false);
        gB.box('flat', 0x8f99a3, bw / 2, yc0, 0, bw, h - bw * 2, 0.04, null, false);
        gB.box('flat', 0x8f99a3, w - bw / 2, yc0, 0, bw, h - bw * 2, 0.04, null, false);
        // утопленная сердцевина строго внутри рамки (z = -0.008..+0.008)
        gB.box('flat', 0x3b434b, w / 2, yc0, 0, w - bw * 2, h - bw * 2, 0.016, null, false);
        for (const s of [-1, 1]) {
          // жалюзи строго перед сердцевиной и внутри рамки (z = 0.015..0.021)
          for (let i = -3; i <= 3; i++) {
            gB.box('flat', 0x67727c, w / 2, yc0 + i * 0.075, s * 0.018, w - bw * 2 - 0.06, 0.024, 0.006, null, false);
          }
          // 4 винта строго по углам внешней рамки (z = 0.021..0.035 + шлиц 0.036..0.04)
          for (const [x, y] of [[0.048, botY + 0.045], [w - 0.048, botY + 0.045], [0.048, topY - 0.045], [w - 0.048, topY - 0.045]]) {
            gB.cyl('flat', 0x30363d, x, y, s * 0.028, 0.026, 0.026, 0.014, null, 8, false, Math.PI / 2);
            gB.box('flat', 0xdde5eb, x, y, s * 0.038, 0.034, 0.007, 0.004, null, false);
          }
          // маленькая жёлтая бирка на верхней планке (вне винтов и жалюзи)
          gB.box('flat', 0xf2b632, w / 2, topY - bw / 2, s * 0.025, 0.16, 0.04, 0.006, null, false);
        }
      });
      addPick(pivot, new THREE.BoxGeometry(0.94, op.h + 0.04, 0.16).translate(0.44, yc0, 0), { kind: 'door', ref: e });
      const col2 = box(-0.45, 0.45, WT / 2, { wall: true, crouchPass: false, ref: e, h: 0.95 });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: 1.5, fixed: false });
      LG.add(holder);
    } else if (e.type === 'window') {
      const room = house.rooms[e.a < 0 ? e.b : e.a];
      const y0 = op.sill, y1 = op.sill + op.h, hw = op.w / 2;
      B.quad('glass', 0xcfeeff, [-hw, y0, 0, hw, y0, 0, hw, y1, 0, -hw, y1, 0], [0, 0, 1, 0, 1, 1, 0, 1], M);
      B.box('flat', 0xfffaf0, 0, yc, 0, 0.045, op.h, 0.05, M, false);
      B.box('flat', 0xfffaf0, 0, y0 + op.h * 0.68, 0, op.w, 0.045, 0.05, M, false);
      for (let i = -2; i <= 2; i++) B.box('flat', 0x514a50, i * 0.26, yc, -ins * 0.075, 0.022, op.h, 0.022, M, false);
      B.box('flat', 0x514a50, 0, y0 + 0.3, -ins * 0.075, op.w, 0.022, 0.022, M, false);
      B.box('flat', 0x514a50, 0, y1 - 0.3, -ins * 0.075, op.w, 0.022, 0.022, M, false);
      B.box('flat', 0xfffaf0, 0, y0 - 0.02, ins * 0.17, op.w + 0.24, 0.04, 0.22, M, false);
      const cc = CURTAIN[room.type];
      for (const s of [-1, 1]) B.box('fabric', cc, s * (hw + 0.14), y0 + 0.6, ins * (WT / 2 + 0.07), 0.36, 1.62, 0.05, M, false);
      B.box('fabric', cc, 0, y1 + 0.2, ins * (WT / 2 + 0.075), op.w + 0.66, 0.24, 0.07, M, false);
      if (rng.chance(0.65)) {
        const px = rng.range(-0.35, 0.35), pz = ins * 0.19;
        B.cyl('flat', C.POT, px, y0 + 0.065, pz, 0.075, 0.055, 0.13, M, 10, false);
        B.sph('flat', C.LEAF, px, y0 + 0.2, pz, 0.1, M, 1, false);
        B.sph('flat', 0xe8334f, px + 0.04, y0 + 0.29, pz, 0.045, M, 1, false);
      }
      if (ins === -1) {
        const k = 0.55, sh = 0.1;
        B.quad('sun', 0xffffff, [
          -hw + y0 * sh, 0.014, ins * y0 * k, hw + y0 * sh, 0.014, ins * y0 * k,
          hw + y1 * sh, 0.014, ins * y1 * k, -hw + y1 * sh, 0.014, ins * y1 * k,
        ], [0, 0, 1, 0, 1, 1, 0, 1], M);
      }
    } else if (e.type === 'exit') {
      const ex = exits.door!;
      const { pivot, inner, pw, ph } = framedDoor(holder, op, 0x7a5232);
      group(inner, (DB) => DB.box('leather', 0xffffff, pw / 2, ph / 2, 0, pw, ph, 0.07, null, false));
      const zf = ins * (WT / 2 + 0.05);
      const planks = group(holder, (b) => {
        for (const [y, r] of [[0.72, 0.07], [1.55, -0.06]]) {
          const g = new THREE.BoxGeometry(1.6, 0.18, 0.04);
          g.rotateZ(r);
          g.translate(0, y, zf);
          b.add('wood', g, null, C.WOOD, false);
          for (const x of [-0.7, 0.7]) b.sph('flat', 0x5a5258, x, y + x * r, zf + ins * 0.022, 0.018, null, 1, false);
        }
      });
      const padlock = group(holder, (b) => {
        b.box('flat', 0x6b6f76, 0.36, 1.14, zf - ins * 0.02, 0.26, 0.07, 0.012, null, false);
        b.box('flat', C.BRASS, 0.36, 1.02, zf, 0.13, 0.15, 0.05, null, false);
        b.torus('flat', 0x8a949c, 0.36, 1.1, zf, 0.045, 0.012, null);
      });
      const alarm = group(holder, (b) => {
        b.box('flat', 0xe9e4da, 0.25, 2.45, ins * (WT / 2 + 0.05), 0.26, 0.18, 0.09, null, false);
        b.box('flat', 0xc2183f, 0.25, 2.33, ins * (WT / 2 + 0.03), 0.012, 0.12, 0.012, null, false);
      });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
      light.position.set(0.31, 2.47, ins * (WT / 2 + 0.1));
      alarm.add(light);
      const handle = group(holder, (b) => {
        b.box('flat', 0xb08a3e, -0.36, 1.02, zf - ins * 0.012, 0.07, 0.18, 0.012, null, false);
        b.box('flat', C.BRASS, -0.3, 1.04, zf + ins * 0.03, 0.16, 0.025, 0.025, null, false);
      });
      const needs = ex.def.needs;
      padlock.visible = needs.includes('master');
      planks.visible = needs.includes('crowbar');
      alarm.visible = needs.includes('cutters');
      handle.visible = !needs.includes('handle');
      ex.parts = { master: { hide: padlock }, crowbar: { hide: planks }, cutters: { hide: alarm }, handle: { show: handle } };
      ex.light = light;
      void pw; void ph;
      addPick(holder, new THREE.BoxGeometry(1.7, 2.7, 0.3).translate(0, 1.35, ins * 0.15), { kind: 'exit', ref: ex.def });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: e.a < 0 ? 1.5 : -1.5, fixed: true });
      LG.add(holder);
    } else if (e.type === 'garage') {
      const gate = new THREE.Group();
      group(gate, (b) => {
        b.box('flat', 0xd4d9dd, 0, op.h / 2, 0, op.w, op.h, 0.06, null, false);
        for (let y = 0.2; y < op.h; y += 0.28) b.box('flat', 0xb4bbc1, 0, y, ins * 0.034, op.w, 0.035, 0.012, null, false);
        b.box('flat', 0x5a6068, 0, 0.95, ins * 0.05, 0.34, 0.05, 0.03, null, false);
      });
      holder.add(gate);
      box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      exits.car!.gate = gate;
      LG.add(holder);
    } else if (e.type === 'tunnel') {
      const ex = exits.tunnel!;
      group(holder, (b) => b.quad('hole', 0xffffff, [-0.6, 0, -ins * 0.07, 0.6, 0, -ins * 0.07, 0.6, op.h, -ins * 0.07, -0.6, op.h, -ins * 0.07], [0, 0, 1, 0, 1, 1, 0, 1]));
      const bricks = group(holder, (b) => {
        let row = 0;
        for (let y = 0.065; y < op.h; y += 0.13, row++) {
          for (let x = row % 2 ? -0.75 : -0.6; x < 0.6; x += 0.3) {
            const x0 = Math.max(-0.6, x), x1 = Math.min(0.6, x + 0.29);
            if (x1 - x0 < 0.03) continue;
            b.box('flat', rng.chance(0.3) ? 0xb56c4d : 0xc9805f, (x0 + x1) / 2, y, 0, x1 - x0, 0.12, 0.12, null, false);
          }
        }
      });
      const zg = ins * (WT / 2 + 0.03);
      const grate = group(holder, (b) => {
        for (let x = -0.5; x <= 0.51; x += 0.2) b.cyl('flat', 0x4a5560, x, op.h / 2, zg, 0.016, 0.016, op.h, null, 6, false);
        for (const y of [0.35, 1.0, 1.55]) b.box('flat', 0x4a5560, 0, y, zg, 1.24, 0.04, 0.03, null, false);
      });
      const chain = group(holder, (b) => {
        for (let i = 0; i < 9; i++) b.torus('flat', 0x8a949c, -0.4 + i * 0.1, 0.75 + i * 0.05, zg + ins * 0.04, 0.035, 0.01, null, i % 2 ? 0 : 0.6);
        b.box('flat', C.BRASS, 0, 0.9, zg + ins * 0.07, 0.12, 0.14, 0.05, null, false);
      });
      const needs = ex.def.needs;
      bricks.visible = needs.includes('hammer');
      grate.visible = needs.includes('wrench');
      chain.visible = needs.includes('saw');
      ex.parts = { hammer: { hide: bricks }, wrench: { hide: grate }, saw: { hide: chain } };
      addPick(holder, new THREE.BoxGeometry(1.5, 2.0, 0.36).translate(0, 1.0, ins * 0.14), { kind: 'exit', ref: ex.def });
      box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      LG.add(holder);
    } else if (e.type === 'roofexit') {
      // Побег с крыши (часть 2): игрок уже на кровле. У парапета — пролом в настиле:
      // доска перекрывает его, верёвочная лестница сбрасывается вниз по стене особняка.
      const ex = exits.roof!;
      const zo = -ins; // наружу от стены
      const inn = ins; // внутрь кровли
      // Брешь в парапете: обрезанные торцы и шапки парапета по краям
      group(holder, (b) => {
        for (const sx of [-0.86, 0.86]) {
          b.box('flat', 0x6d655f, sx, 0.53, zo * 0.08, 0.42, 1.06, 0.4, null, false);
          b.box('flat', 0x7a7169, sx, 1.09, zo * 0.08, 0.5, 0.1, 0.48, null, false);
          b.box('flat', 0x17181a, sx * 0.78, 0.72, zo * 0.3, 0.1, 0.5, 0.06, null, false, sx * 0.2);
        }
        // кованые скобы, за которые цепляют лестницу
        for (const sx of [-0.26, 0.26]) {
          b.box('flat', 0x2b2d31, sx, 1.02, zo * 0.2, 0.07, 0.16, 0.42, null, false);
          b.sph('flat', 0x6b6f76, sx, 1.1, zo * 0.42, 0.045, null, 1, false);
        }
      });
      // Пролом в настиле кровли сразу за парапетом
      const gapMesh = group(holder, (b) => {
        b.quad('hole', 0xffffff, [-0.58, 0.018, inn * 0.12, 0.58, 0.018, inn * 0.12, 0.58, 0.018, inn * 1.28, -0.58, 0.018, inn * 1.28], [0, 0, 1, 0, 1, 1, 0, 1]);
        for (let i = 0; i < 7; i++) {
          const gx = -0.52 + i * 0.17;
          const g = new THREE.BoxGeometry(0.13, 0.03, 0.5);
          g.rotateX((i % 2 ? 1 : -1) * 0.16);
          g.translate(gx, 0.035, inn * (0.12 + (i % 3) * 0.3));
          b.add('wood', g, null, i % 2 ? 0x4b3a2c : 0x5c4630, false);
        }
        for (let i = 0; i < 6; i++) {
          b.box('flat', 0x3a3f47, -0.5 + i * 0.2, 0.03, inn * (0.2 + (i % 2) * 0.8), 0.3, 0.045, 0.22, null, false, i * 0.8);
        }
      });
      void gapMesh;
      // Доска через пролом — появляется после применения предмета plank
      const plankMesh = group(holder, (b) => {
        b.box('wood', 0xb07a45, 0, 0.055, inn * 0.62, 1.05, 0.05, 1.85, null, false);
        b.box('wood', 0x9a6535, 0, 0.083, inn * 0.62, 1.05, 0.008, 0.16, null, false);
        for (const sx of [-0.42, 0.42]) for (const zz of [-0.15, 1.4]) b.sph('flat', 0x5a5258, sx, 0.09, inn * zz, 0.019, null, 1, false);
        for (const zz of [0.1, 1.15]) b.box('flat', 0x8a5f36, 0, 0.086, inn * zz, 1.05, 0.012, 0.09, null, false);
      });
      // Верёвочная лестница вниз по стене особняка — сбрасывается с карниза после rope_ladder
      const ladderMesh = group(holder, (b) => {
        for (const sx of [-0.26, 0.26]) {
          b.cyl('flat', 0xc9a45a, sx, -3.9, zo * 0.46, 0.019, 0.019, 10.6, null, 6, false);
          b.cyl('flat', 0xa8823c, sx, -8.9, zo * 0.46, 0.023, 0.023, 0.2, null, 6, false);
        }
        for (let y = 1.02; y > -9.1; y -= 0.32) {
          b.box('wood', Math.round(y * 10) % 2 ? 0x8a6a45 : 0x7a5c3c, 0, y, zo * 0.46, 0.6, 0.038, 0.052, null, false);
        }
        // верёвки перекинуты через парапет и привязаны к скобам
        for (const sx of [-0.26, 0.26]) {
          b.box('flat', 0xc9a45a, sx, 1.08, zo * 0.12, 0.055, 0.06, 0.72, null, false);
          b.sph('flat', 0xa8823c, sx, 1.12, zo * 0.42, 0.05, null, 1, false);
        }
      });
      plankMesh.visible = false;
      ladderMesh.visible = false;
      ex.parts = { plank: { show: plankMesh }, rope_ladder: { show: ladderMesh } };
      addPick(holder, new THREE.BoxGeometry(2.0, 2.6, 2.4).translate(0, 1.15, inn * 0.45), { kind: 'exit', ref: ex.def });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot: holder, angle: 0, target: 0, collider: col2, openAngle: 0, fixed: true });
      LG.add(holder);
    } else if (e.type === 'cryptexit') {
      // Новый побег (часть 2): каменная плита с лицом статуи в тайной усыпальнице.
      // Слеза графини встаёт в глаз, кирка разбивает плиту, канат уходит вниз в колодец.
      const ex = exits.crypt!;
      const zo = -ins;
      group(holder, (b) => b.quad('hole', 0xffffff, [-op.w / 2, 0, -ins * 0.07, op.w / 2, 0, -ins * 0.07, op.w / 2, op.h, -ins * 0.07, -op.w / 2, op.h, -ins * 0.07], [0, 0, 1, 0, 1, 1, 0, 1]));
      // Каменный портал вокруг плиты
      group(holder, (b) => {
        for (const sx of [-0.82, 0.82]) {
          b.box('flat', 0x4a3f38, sx, 1.02, zo * 0.1, 0.36, 2.04, 0.34, null, false);
          b.box('flat', 0x5a4c43, sx, 1.02, zo * 0.26, 0.26, 1.9, 0.06, null, false);
        }
        b.box('flat', 0x4a3f38, 0, 2.08, zo * 0.1, 1.98, 0.22, 0.34, null, false);
        b.box('flat', 0x5a4c43, 0, 2.08, zo * 0.28, 1.7, 0.12, 0.06, null, false);
        b.box('flat', 0x2c2620, 0, 0.03, zo * 0.12, 1.7, 0.08, 0.4, null, false);
      });
      // Плита с резным лицом: глазницы, нос, зияющий рот-проход
      const slabMesh = group(holder, (b) => {
        b.box('flat', 0x3c3a36, 0, 1.02, zo * 0.16, 1.56, 2.0, 0.2, null, false);
        b.box('flat', 0x47443f, 0, 1.02, zo * 0.27, 1.4, 1.86, 0.03, null, false);
        // брови и скулы
        for (const s of [-1, 1]) {
          b.box('flat', 0x2f2d2a, s * 0.32, 1.52, zo * 0.3, 0.4, 0.1, 0.06, null, false, s * 0.16);
          b.box('flat', 0x35332f, s * 0.42, 1.18, zo * 0.3, 0.28, 0.34, 0.07, null, false, s * 0.12);
          // глазница
          b.box('flat', 0x14100e, s * 0.3, 1.38, zo * 0.29, 0.26, 0.2, 0.05, null, false);
          b.sph('flat', 0x241d18, s * 0.3, 1.38, zo * 0.26, 0.11, null, 1, false, 1.25, 0.75);
        }
        // нос
        b.box('flat', 0x3a3733, 0, 1.24, zo * 0.32, 0.16, 0.36, 0.09, null, false);
        b.box('flat', 0x2b2926, 0, 1.06, zo * 0.33, 0.2, 0.07, 0.06, null, false);
        // рот — тёмный проход вниз
        b.box('flat', 0x120e0c, 0, 0.72, zo * 0.3, 0.72, 0.26, 0.05, null, false);
        for (let i = -3; i <= 3; i++) {
          b.box('flat', 0x6d6862, i * 0.1, 0.845, zo * 0.32, 0.085, 0.075, 0.05, null, false);
          b.box('flat', 0x565250, i * 0.1, 0.595, zo * 0.32, 0.085, 0.075, 0.05, null, false);
        }
        // подбородок и трещины
        b.box('flat', 0x3a3733, 0, 0.42, zo * 0.31, 0.6, 0.16, 0.07, null, false);
        b.box('flat', 0x221f1c, 0.42, 1.72, zo * 0.31, 0.012, 0.5, 0.012, null, false, 0.24);
        b.box('flat', 0x221f1c, -0.5, 0.62, zo * 0.31, 0.012, 0.4, 0.012, null, false, -0.3);
      });
      // Слеза графини встаёт в левый глаз
      const gemMesh = group(holder, (b) => {
        b.sph('glow', 0x4fc3d9, -0.3, 1.38, zo * 0.33, 0.075, null, 1.6, false);
        b.sph('glow', 0xd8fbff, -0.28, 1.41, zo * 0.35, 0.028, null, 1.4, false);
        b.torus('flat', 0xd4af37, -0.3, 1.38, zo * 0.315, 0.088, 0.014, null);
      });
      // Обломки после удара киркой
      const rubbleMesh = group(holder, (b) => {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const rr = 0.35 + ((i * 37) % 9) / 12;
          b.box('flat', i % 2 ? 0x47443f : 0x3c3a36,
            Math.cos(a) * rr, 0.1 + ((i * 13) % 7) / 40, zo * (0.3 + Math.abs(Math.sin(a)) * 0.28),
            0.22, 0.14, 0.18, null, false, a);
        }
        b.box('flat', 0x120e0c, 0, 1.02, zo * 0.16, 1.5, 1.98, 0.04, null, false);
      });
      // Канат, закреплённый на кованом крюке, уходит вниз в колодец
      const ropeMesh = group(holder, (b) => {
        b.box('flat', 0x2b2d31, 0, 1.86, zo * 0.36, 0.16, 0.1, 0.12, null, false);
        b.torus('flat', 0x8a949c, 0, 1.78, zo * 0.38, 0.075, 0.016, null);
        for (const sx of [-0.11, 0.11]) b.cyl('flat', 0xc9a45a, sx, -0.2, zo * 0.38, 0.019, 0.019, 3.9, null, 6, false);
        for (let y = 1.6; y > -2.0; y -= 0.36) b.box('wood', 0x8a6a45, 0, y, zo * 0.38, 0.42, 0.032, 0.05, null, false);
      });
      gemMesh.visible = false;
      rubbleMesh.visible = false;
      ropeMesh.visible = false;
      ex.parts = {
        gem: { show: gemMesh },
        pickaxe: { hide: slabMesh, show: rubbleMesh },
        rope: { show: ropeMesh },
      };
      addPick(holder, new THREE.BoxGeometry(1.9, 2.5, 0.7).translate(0, 1.15, zo * 0.16), { kind: 'exit', ref: ex.def });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot: holder, angle: 0, target: 0, collider: col2, openAngle: 0, fixed: true });
      LG.add(holder);
    } else if (e.type === 'liftexit') {
      const ex=exits.lift!;
      const v=buildLiftExit(holder,mats,ex.def); ex.gate=v.gate; ex.parts=v.parts;
      addPick(holder,new THREE.BoxGeometry(1.95,2.4,0.65).translate(0,1.2,0.12),{kind:'exit',ref:ex.def});
      const col2=box(-op.w/2,op.w/2,WT/2,{wall:true,ref:e});
      doors.set(e.key,{edge:e,pivot:holder,angle:0,target:0,collider:col2,openAngle:0,fixed:true}); LG.add(holder);
    } else if (e.type === 'railgate') {
      const gateL = new THREE.Group(), gateR = new THREE.Group();
      gateL.position.set(-op.w / 2, 0, 0);
      gateR.position.set(op.w / 2, 0, 0);
      holder.add(gateL, gateR);
      for (const [g, s] of [[gateL, 1], [gateR, -1]] as [THREE.Group, number][]) {
        group(g, (b) => {
          b.box('wood', 0x7a5232, s * op.w / 4, op.h / 2, 0, op.w / 2 - 0.01, op.h - 0.02, 0.1, null, false);
          for (const y of [0.4, 1.3, 2.2]) b.box('flat', 0x3d3338, s * op.w / 4, y, 0.065, op.w / 2 - 0.1, 0.1, 0.03, null, false);
          const g2 = new THREE.BoxGeometry(op.w / 2 - 0.1, 0.1, 0.03);
          g2.rotateZ(s * 0.9);
          g2.translate(s * op.w / 4, 1.3, 0.07);
          b.add('flat', g2, null, 0x3d3338, false);
        });
      }
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      const insDir = e.a < 0 ? -1 : 1;
      const nxW = fr.nx * insDir, nzW = fr.nz * insDir;
      addPick(holder, new THREE.BoxGeometry(op.w, op.h, 0.3).translate(0, op.h / 2, 0), { kind: 'railgate', ref: e });
      B.tag = 'out';
      for (let d = 0.5; d < 12.5; d += 1.0) {
        const px = fr.x + nxW * d, pz = fr.z + nzW * d;
        B.box('flat', 0xb8b4aa, px, WH + 0.12, pz, 1.05, 0.16, 2.8, null, false);
        for (const s of [-1, 1]) B.box('flat', 0x8f8a80, px, 1.4, pz + s * 1.35, 1.05, 2.8, 0.15, null, false);
        B.box('flat', 0x8a8378, px, -0.01, pz, 1.05, 0.02, 2.6, null, false);
      }
      B.quad('glow', 0xffffff, [fr.x + 12.6, 0, fr.z + 1.3, fr.x + 12.6, 0, fr.z - 1.3, fr.x + 12.6, 2.9, fr.z - 1.3, fr.x + 12.6, 2.9, fr.z + 1.3], [0, 0, 1, 0, 1, 1, 0, 1]);
      LG.add(holder);
      railGateBuilt = { left: gateL, right: gateR, collider: col2, x: fr.x, z: fr.z, nx: nxW, nz: nzW };
    } else if (e.type === 'clockpass') {
      // старинные напольные часы — отъезжают как тайная дверь
      const sub = new THREE.Group();
      sub.rotation.y = e.side > 0 ? 0 : Math.PI;
      holder.add(sub);
      const pivot = new THREE.Group();
      pivot.position.set(-0.56, 0, WT / 2 + 0.008);
      sub.add(pivot);
      if (e.type === 'clockpass') {
        group(pivot, (CB) => {
          const zx = 0.56, zw = 0.17;
          CB.box('wood', 0x4c2d18, zx, 0.14, zw + 0.02, 1.18, 0.28, 0.38, null, false);
          CB.box('wood', 0x623b20, zx, 0.88, zw, 1.04, 1.2, 0.32, null, false);
          CB.box('flat', 0x1a110b, zx, 0.88, zw + 0.13, 0.56, 0.96, 0.02, null, false);
          for (const s of [-0.31, 0.31]) CB.box('wood', 0x4c2d18, zx + s, 0.88, zw + 0.155, 0.06, 1.04, 0.03, null, false);
          for (const y of [0.38, 1.38]) CB.box('wood', 0x4c2d18, zx, y, zw + 0.155, 0.68, 0.05, 0.03, null, false);
          for (const s of [-0.14, 0.14]) {
            CB.cyl('flat', C.BRASS, zx + s, 0.68, zw + 0.155, 0.036, 0.036, 0.22, null, 10, false);
            CB.cyl('flat', 0x9e7d34, zx + s, 1.06, zw + 0.155, 0.006, 0.006, 0.55, null, 6, false);
          }
          CB.box('wood', 0x623b20, zx, 1.84, zw + 0.01, 1.12, 0.72, 0.34, null, false);
          CB.box('wood', 0x4c2d18, zx, 2.22, zw + 0.03, 1.26, 0.08, 0.4, null, false);
          CB.box('wood', 0x4c2d18, zx, 2.31, zw + 0.02, 0.86, 0.12, 0.34, null, false);
          for (const s of [-0.54, 0, 0.54]) CB.sph('flat', C.BRASS, zx + s, s === 0 ? 2.41 : 2.3, zw + 0.06, s === 0 ? 0.055 : 0.04, null, 1.3, false);
          const dfz = zw + 0.188;
          CB.quad('clockface', 0xffffff, [zx - 0.32, 1.52, dfz, zx + 0.32, 1.52, dfz, zx + 0.32, 2.16, dfz, zx - 0.32, 2.16, dfz], [0, 0, 1, 0, 1, 1, 0, 1]);
        });
        const pend = new THREE.Group();
        pend.position.set(0.56, 1.34, 0.33);
        group(pend, (b) => {
          b.box('flat', C.BRASS, 0, -0.32, 0, 0.016, 0.64, 0.008, null, false);
          b.cyl('flat', C.BRASS, 0, -0.66, 0, 0.095, 0.095, 0.018, null, 16, false, Math.PI / 2);
        });
        pend.userData.pend = 1;
        pivot.add(pend);
        sway.push(pend);
        addPick(pivot, new THREE.BoxGeometry(1.2, 2.3, 0.44).translate(0.56, 1.15, 0.18), { kind: 'door', ref: e });
        const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.03, { wall: true, ref: e });
        doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.55, fixed: true });
      }
      LG.add(holder);
    } else if (e.type === 'torchpass' || e.type === 'brickpass') {
      // v1.2: потайные каменные стены в темнице (факел и кирпич) — выглядят как обычная кладка
      const pivot = new THREE.Group();
      pivot.position.set(-0.52, 0, 0);
      holder.add(pivot);
      group(pivot, (SB) => {
        SB.box('flat', 0x45484e, 0.52, 1.08, 0, 1.04, 2.15, WT - 0.01, null, false);
        for (let row = 0; row < 7; row++) {
          const y = 0.16 + row * 0.3;
          SB.box('flat', row % 2 ? 0x585c63 : 0x4f535a, 0.52, y, WT / 2 - 0.002, 0.96, 0.26, 0.018, null, false);
          SB.box('flat', row % 2 ? 0x4f535a : 0x585c63, 0.52, y, -(WT / 2 - 0.002), 0.96, 0.26, 0.018, null, false);
        }
      });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.02, { wall: true, ref: e });
      doors.set(e.key, { edge: e, pivot, angle: 0, target: 0, collider: col2, openAngle: -1.55, fixed: true });
      LG.add(holder);
    } else if (e.type === 'riverpass') {
      // v1.2: бесшовный двухклеточный выход подземной реки на восток (без столба посередине)
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      const insDir = e.a < 0 ? -1 : 1;
      const nxW = fr.nx * insDir, nzW = fr.nz * insDir;
      addPick(holder, new THREE.BoxGeometry(op.w, op.h, 0.3).translate(0, op.h / 2, 0), { kind: 'riverpass', ref: e });
      B.tag = 'out';
      const exx = fr.x + nxW * 14.6, exz = fr.z + nzW * 14.6;
      // вода продолжается из русла в тёмный тоннель
      B.quad('water', 0xffffff, [fr.x, -0.18, fr.z + half, exx, -0.18, exz + half, exx, -0.18, exz - half, fr.x, -0.18, fr.z - half], [0, 0, 1, 0, 1, 1, 0, 1]);
      // боковые земляные стены туннеля только по внешним краям (север cz=4, юг cz=5)
      const sideSd = e.cz === 4 ? -1 : 1;
      for (let d = 0.6; d < 14.5; d += 1.0) {
        const px = fr.x + nxW * d, pz = fr.z + nzW * d;
        B.box('flat', 0x4a3524, px, 1.25, pz + sideSd * half, 1.05, 2.5, 0.22, null, false);
        B.box('flat', 0x3b291b, px, 2.55, pz, 1.05, 0.42, CS + 0.2, null, false);
      }
      if (e.cz === 4) {
        B.quad('glow', 0x0c242b, [exx, -0.25, exz + CS + 0.1, exx, -0.25, exz - half - 0.1, exx, 3.0, exz - half - 0.1, exx, 3.0, exz + CS + 0.1], [0, 0, 1, 0, 1, 1, 0, 1]);
        riverGateBuilt = { collider: col2, x: fr.x, z: fr.z, nx: nxW, nz: nzW };
      }
      LG.add(holder);
    } else if (e.type === 'earth') {
      // земляная стена в тоннеле: плотный грунт с обеих сторон, прокапывается лопатой
      const fill = group(holder, (b) => {
        b.box('flat', 0x5a3f2a, 0, 1.02, 0, op.w, op.h, WT - 0.02, null, false);
        for (const side of [-1, 1]) {
          const fz = side * (WT / 2 - 0.015);
          for (let row = 0; row < 6; row++) {
            const y = 0.18 + row * 0.33;
            for (let k = 0; k < 3; k++) {
              const bx = -op.w / 2 + 0.2 + k * (op.w / 3.2) + rng.range(-0.06, 0.06);
              b.box('flat', rng.chance(0.5) ? 0x6d4c33 : 0x4a3220, bx, y + rng.range(-0.04, 0.04), fz, 0.24, 0.26, 0.032, null, false, rng.range(-0.2, 0.2));
            }
          }
          for (let i = 0; i < 9; i++) b.box('flat', rng.chance(0.5) ? 0x8a6a4c : 0x3d2a1c, rng.range(-0.5, 0.5), rng.range(0.2, 1.9), side * (WT / 2 - 0.002), rng.range(0.04, 0.09), rng.range(0.04, 0.08), 0.014, null, false, rng.range(0, 3));
        }
      });
      const ep = addPick(holder, new THREE.BoxGeometry(op.w, op.h, 0.3).translate(0, op.h / 2, 0), { kind: 'earth', ref: e });
      const col2 = box(-op.w / 2, op.w / 2, WT / 2, { wall: true, ref: e });
      earthWalls.set(e.key, { mesh: fill, pick: ep, collider: col2 });
      LG.add(holder);
    } else if (e.type === 'fridgepass') {
      // Скрытый проём без контрастной рамки: пока холодильник на месте, он полностью закрыт.
      const col2 = box(-op.w / 2, op.w / 2, WT / 2 - 0.02, { wall: true, ref: e });
      fridgePassCols.set(e.key, col2);
    }
    if (house.mansion && ['statuepass','fireplacepass','shelf','clockpass','mirrorpass','paintingpass','leverpass','sealpass'].includes(e.type)) {
      const mask = new THREE.Group();
      const d = doors.get(e.key);
      for (const [side, rid] of [[-1,e.a],[1,e.b]] as [number,number][]) {
        if (rid < 0) continue;
        const rm = house.rooms[rid];
        const mat = mats['wall_'+rm.type] as THREE.MeshLambertMaterial;
        if (mat) mat.side = THREE.DoubleSide;
        const geo = paintWhite(new THREE.PlaneGeometry(op.w + 0.15, op.h + 0.22));
        geo.translate(0,(op.h+0.22)/2,0);
        const uv = geo.getAttribute('uv');
        const u0=(half-op.w/2)/1.2, u1=(half+op.w/2)/1.2, v1=(op.h+0.22)/WH;
        for(let i=0;i<uv.count;i++) { const u=uv.getX(i), v=uv.getY(i); uv.setXY(i,side<0?u1+(u0-u1)*u:u0+(u1-u0)*u,v*v1); }
        const panel = new THREE.Mesh(geo, mat ?? mats.flat);
        if(side<0) panel.rotation.y=Math.PI; // нормаль к комнате: с обратной стороны панель не видна
        panel.position.set(0,0,side*(WT/2+0.016));
        mask.add(panel);
      }
      holder.add(mask);
      if (d) d.cover = mask;
      mask.visible = !e.open;
      mask.traverse((o)=>{const m=o as THREE.Mesh; if(m.isMesh && !Array.isArray(m.material)){m.material=m.material.clone(); m.material.side=THREE.FrontSide;}});
    }
  }

  // ---------- угловые столбы: закрывают щели на наружных углах дома и сарая ----------
  const cellR = (x: number, z: number) => (x < 0 || z < 0 || x >= house.w || z >= house.h ? -1 : house.cellRoom[z * house.w + x]);
  const indoor = (r: number) => r >= 0 && house.rooms[r].type !== 'yard';
  for (let vz = 0; vz <= house.h; vz++) for (let vx = 0; vx <= house.w; vx++) {
    const rs = [cellR(vx - 1, vz - 1), cellR(vx, vz - 1), cellR(vx - 1, vz), cellR(vx, vz)];
    const inside = rs.filter(indoor);
    if (!inside.length || inside.length === 4) continue;
    const rm = house.rooms[inside[0]];
    if (rm.type === 'm_roof') continue; // на открытой кровле нет белых угловых столбов
    B = LB[rm.level];
    B.tag = 'all';
    B.box('flat', rm.type === 'shed' ? 0xa4553d : 0xefe3c8, vx * CS, WH / 2, vz * CS, WT - 0.012, WH, WT - 0.012, null, false);
  }

  // ---------- крыша дома (со двора видно дом целиком) и крыша сарая ----------
  if (house.yard) {
    const L0 = house.levels[0];
    B = LB[0];
    B.tag = 'out';
    const x0 = L0.ox * CS - WT / 2, x1 = (L0.ox + L0.w) * CS + WT / 2, z0 = -WT / 2, z1 = house.houseH * CS + WT / 2;
    let top = WH;
    if (house.levels.some((l) => l.kind === 'upper')) {
      const y0 = WH - 0.25, y1 = WH + FLOOR_Y, o = 0.012, vv = (y1 - y0) / WH;
      const sides: [number, number, number, number, number, number][] = [
        [x0 - o, z1 + o, x1 + o, z1 + o, x1 - x0, 0], [x1 + o, z0 - o, x0 - o, z0 - o, x1 - x0, 0],
        [x1 + o, z1 + o, x1 + o, z0 - o, z1 - z0, 1], [x0 - o, z0 - o, x0 - o, z1 + o, z1 - z0, 1],
      ];
      for (const [ax, az, bx2, bz, len] of sides) {
        B.quad('wall_yard', 0xffffff, [ax, y0, az, bx2, y0, bz, bx2, y1, bz, ax, y1, az], [0, 0, len / 1.2, 0, len / 1.2, vv, 0, vv]);
      }
      B.box('flat', 0xfffaf0, (x0 + x1) / 2, WH + 0.02, z1 + 0.05, x1 - x0 + 0.1, 0.12, 0.1, null, false);
      for (let x = x0 + 1.8; x < x1 - 1.2; x += 3.4) {
        B.box('flat', 0xfffaf0, x, WH + 1.7, z1 + 0.04, 1.5, 1.4, 0.06, null, false);
        B.box('flat', 0x9fcfe8, x, WH + 1.7, z1 + 0.075, 1.25, 1.15, 0.02, null, false);
        B.box('flat', 0xfffaf0, x, WH + 1.7, z1 + 0.09, 0.05, 1.15, 0.02, null, false);
      }
      top = y1;
    }
    gableRoof(B, x0, x1, z0, z1, top, 2.6, 0xb54334);
    B.box('flat', 0xa8553f, x0 + (x1 - x0) * 0.72, top + 2.3, z0 + (z1 - z0) * 0.35, 0.6, 1.6, 0.6, null, false);
    if (house.shedRoom >= 0) {
      const shed = house.rooms[house.shedRoom];
      gableRoof(B, shed.x * CS - WT / 2, (shed.x + shed.w) * CS + WT / 2, shed.y * CS - WT / 2, (shed.y + shed.h) * CS + WT / 2, WH, 1.3, 0x8f3a2c);
    }
  }

  // ---------- лесной особняк (часть 2): фасад, мансарда, крыша-терраса, хвойный лес ----------
  if (house.mansion) {
    // тёмные деревянные пилястры и карнизы по наружным стенам первых трёх этажей
    for (let li = 0; li < 3; li++) {
      B = LB[li];
      B.tag = 'out';
      for (const e of house.edges.values()) {
        if (e.a >= 0 && e.b >= 0) continue;
        const rm = house.rooms[e.a >= 0 ? e.a : e.b];
        if (rm.level !== li || rm.type === 'm_roof') continue;
        const fr = edgeFrame(e);
        const M = frameMatrix(fr.x, fr.z, fr.rotY);
        const ins = e.a < 0 ? -1 : 1;
        const zz = ins * (WT / 2 + 0.035);
        // Пилястра только на ЛЕВОМ стыке сегмента: соседний сегмент нарисует свою на правом.
        // Раньше обе стояли на стыке дважды в одной точке — грани мигали.
        B.box('wood', 0x4b3220, -CS / 2, WH / 2, zz, 0.14, WH, 0.05, M, false);
        B.box('wood', 0x5c3b24, 0, WH - 0.12, zz, CS + 0.06, 0.16, 0.07, M, false);
        if (e.type === 'wall') {
          // тёмная дощатая обшивка сплошных наружных стен (окна и двери не задевает)
          for (let y = 0.18; y < WH - 0.24; y += 0.32) {
            B.box('wood', rng.chance(0.5) ? 0x4f3422 : 0x5b3d28, 0, y, zz - ins * 0.006, CS - 0.06, 0.29, 0.032, M, false);
          }
        } else if (e.type !== 'window') {
          B.box('wood', 0x5c3b24, 0, 0.1, zz, CS + 0.06, 0.14, 0.07, M, false);
        }
      }
    }
    // Кровля вынесена на отдельный уровень; под ней не рисуем вторую крышу.
    // Кровля: чистый открытый настил и парапет. Никаких ламп, вентиляции или дымоходов.
    const roofRoomB = house.rooms.find((r) => r.type === 'm_roof');
    if (roofRoomB) {
      B = LB[roofRoomB.level]; B.tag = 'r' + roofRoomB.id;
      const qx0=roofRoomB.x*CS, qx1=(roofRoomB.x+roofRoomB.w)*CS, qz0=roofRoomB.y*CS, qz1=(roofRoomB.y+roofRoomB.h)*CS;
      B.box('flat',0x3a3f47,(qx0+qx1)/2,-0.12,(qz0+qz1)/2,qx1-qx0+0.4,0.12,qz1-qz0+0.4,null,false);
    }
    // Панорама ночного хвойного леса: цилиндр вокруг особняка (виден во всех окнах и с террасы)
    const L0 = house.levels[0];
    const fw = L0.w * CS, fh = L0.h * CS;
    const cx0 = L0.ox * CS + fw / 2, cz0 = fh / 2;
    const forestTex = T.pineForestTex();
    const forestMat = new THREE.MeshLambertMaterial({
      map: forestTex, side: THREE.BackSide, vertexColors: false,
      color: 0xc8d8e8, emissive: 0x223444, emissiveIntensity: 0.35, fog: false,
    });
    const panorama = new THREE.Mesh(new THREE.CylinderGeometry(88, 88, 30, 48, 1, true), forestMat);
    panorama.position.set(cx0, 14.5, cz0);
    lvl[0].add(panorama);

    // Густой непроходимый лес: кольца сосен плотной стеной по периметру участка.
    // Ближние деревья имеют настоящие коллайдеры стволов, плюс невидимый барьер по периметру.
    B = LB[0];
    B.tag = 'out';
    const hx0 = L0.ox * CS, hx1 = hx0 + fw;
    const addPine = (x: number, z: number, s: number, collider: boolean, baseY=0) => {
      const dark = rng.pick([0x1c3324, 0x22402a, 0x16281e, 0x2a4a30, 0x1a3622]);
      B.cyl('wood', 0x2e2119, x, baseY+1.5 * s, z, 0.13 * s, 0.19 * s, 3.0 * s, null, 6, false);
      for (let tier = 0; tier < 4; tier++) {
        const yy = baseY+(2.3 + tier * 1.25) * s, rad2 = (1.65 - tier * 0.32) * s;
        const cone = new THREE.ConeGeometry(rad2, 2.3 * s, 7);
        cone.translate(x, yy, z);
        B.add('flat', cone, null, dark, false);
      }
      if (collider) phys.add(x - 0.38, x + 0.38, z - 0.38, z + 0.38, WH, { wall: false, sight: true, ref: 'forest' });
    };
    const treeRing = (off: number, step: number, sMin: number, sMax: number, collider: boolean) => {
      const x0 = hx0 - off, x1 = hx1 + off, z0 = -off, z1 = fh + off;
      const put = (x: number, z: number) => {
        const jx = x + rng.range(-0.55, 0.55), jz = z + rng.range(-0.55, 0.55);
        if (jz > fh && Math.abs(jx - cx0) < 2.1 && off <= 14) return; // тропинка к парадной двери
        addPine(jx, jz, rng.range(sMin, sMax) * (0.8 + off / 60), collider);
      };
      for (let x = x0; x <= x1; x += step) { put(x, z0); put(x, z1); }
      for (let z = z0 + step; z <= z1 - step; z += step) { put(x0, z); put(x1, z); }
    };
    treeRing(4.5, 1.9, 1.0, 1.45, true);
    treeRing(7, 2.3, 1.15, 1.7, true);
    treeRing(10.5, 2.8, 1.3, 2.0, true);
    treeRing(16, 3.8, 1.5, 2.3, false);
    treeRing(25, 5.5, 1.8, 2.8, false);
    treeRing(38, 8, 2.2, 3.4, false);
    // невидимая стена леса по периметру участка (на тропинке к двери — разрыв)
    phys.add(hx0 - 4.1, hx1 + 4.1, -4.35, -3.95, WH, { wall: false, sight: false, ref: 'forest-line' });
    phys.add(hx0 - 4.35, hx0 - 3.95, -4.1, fh + 4.1, WH, { wall: false, sight: false, ref: 'forest-line' });
    phys.add(hx1 + 3.95, hx1 + 4.35, -4.1, fh + 4.1, WH, { wall: false, sight: false, ref: 'forest-line' });
    phys.add(hx0 - 4.1, cx0 - 1.7, fh + 3.95, fh + 4.35, WH, { wall: false, sight: false, ref: 'forest-line' });
    phys.add(cx0 + 1.7, hx1 + 4.1, fh + 3.95, fh + 4.35, WH, { wall: false, sight: false, ref: 'forest-line' });
    // Верхние этажи и крыша: отдельная панорама леса в координатах каждого уровня.
    // Уровни лежат рядом на общей сетке, поэтому одна панорама у 1 этажа не видна из окон 2–3 этажей.
    for(const L of house.levels){
      if(L.kind==='base'||L.id===0) continue;
      const p=new THREE.Mesh(new THREE.CylinderGeometry(88,88,30,48,1,true),forestMat);
      p.position.set(L.ox*CS+L.w*CS/2,14.5,L.h*CS/2); lvl[L.id].add(p);
    }
    const roofL=house.levels.find(l=>l.name==='Крыша особняка');
    if(roofL){
      B=LB[roofL.id]; B.tag='out';
      const rx0=roofL.ox*CS, rx1=(roofL.ox+roofL.w)*CS, rz1=roofL.h*CS;
      for(let x=rx0-9;x<=rx1+9;x+=3.1){ addPine(x,-7,rng.range(2.2,3.0),false,-roofL.y); addPine(x,rz1+7,rng.range(2.2,3.0),false,-roofL.y); }
      for(let z=-4;z<=rz1+4;z+=3.1){ addPine(rx0-7,z,rng.range(2.2,3.0),false,-roofL.y); addPine(rx1+7,z,rng.range(2.2,3.0),false,-roofL.y); }
      B=LB[0]; B.tag='out';
    }
    // подлесок: пни, валуны и кусты у самого дома
    for (let i = 0; i < 46; i++) {
      const ang = rng.next() * Math.PI * 2;
      const rad = rng.range(6.2, 11);
      const x = cx0 + Math.cos(ang) * rad * 1.2, z = cz0 + Math.sin(ang) * rad;
      if (x > L0.ox * CS - 3.6 && x < L0.ox * CS + fw + 3.6 && z > -3.6 && z < fh + 3.6) continue;
      if (rng.chance(0.42)) {
        B.sph('flat', rng.pick([0x22402a, 0x1a3324, 0x2c4c32]), x, 0.42, z, rng.range(0.4, 0.78), null, 0.72, false, 1.25, 0.9);
        B.sph('flat', 0x16281e, x + 0.28, 0.62, z - 0.16, rng.range(0.26, 0.42), null, 0.7, false);
      } else if (rng.chance(0.5)) {
        B.cyl('wood', 0x33251a, x, 0.22, z, 0.24, 0.2, 0.44, null, 7, false);
        B.cyl('flat', 0x6a543c, x, 0.45, z, 0.2, 0.2, 0.03, null, 7, false);
      } else {
        B.sph('flat', rng.pick([0x4b4d52, 0x3b3e44, 0x565a61]), x, 0.3, z, rng.range(0.3, 0.58), null, 0.58, false, 1.3, 0.9);
      }
    }
    // земляной настил под ногами вместо яркой газонной травы (текстура повторяется, а не тянется на 220 м)
    const dirtTex = T.dirtFloor();
    dirtTex.repeat.set(48, 48);
    const forestGround = new THREE.MeshLambertMaterial({ color: 0x5a6b52, map: dirtTex });
    const forestFloor = new THREE.Mesh(new THREE.CircleGeometry(110, 40).rotateX(-Math.PI / 2), forestGround);
    forestFloor.position.set(cx0, -0.03, cz0);
    lvl[0].add(forestFloor);

    // каменная дорожка к главной двери и два фонарных столба
    for (let i = 0; i < 16; i++) {
      B.box('flat', 0x6d675e, cx0 - 0.75, 0.012, fh + 0.6 + i * 0.62, 1.5, 0.025, 0.5, null, false);
      B.box('flat', 0x565049, cx0 + 0.75, 0.012, fh + 0.6 + i * 0.62, 1.5, 0.025, 0.5, null, false);
    }
    for (const px of [cx0 - 1.35, cx0 + 1.35]) {
      B.cyl('wood', 0x2b211a, px, 1.15, fh + 1.7, 0.07, 0.085, 2.3, null, 8, false);
      B.box('flat', 0x2b211a, px, 2.34, fh + 1.7, 0.34, 0.06, 0.34, null, false);
      B.sph('glow', 0xffcf78, px, 2.18, fh + 1.7, 0.11, null, 1.5, false);
      const lantern = new THREE.PointLight(0xffbb62, 2.2, 11, 1.6);
      lantern.position.set(px, 2.18, fh + 1.7);
      lvl[0].add(lantern);
    }
  }

  // ---------- мебель ----------
  for (const f of house.furniture) {
    const lv = house.rooms[f.room].level;
    const LG = lvl[lv];
    B = LB[lv];
    B.tag = 'r' + f.room;
    const hw = f.rot % 2 === 0 ? f.w / 2 : f.d / 2, hd = f.rot % 2 === 0 ? f.d / 2 : f.w / 2;
    const rotY = (f.rot * Math.PI) / 2;
    const pickBox = (kind: string, ref: unknown, extra: Record<string, unknown> = {}, h = f.h, big = false) => {
      const pw = big ? 1.6 : f.w + 0.04, pd = big ? 1.6 : f.d + 0.06;
      const pick = addPick(LG, new THREE.BoxGeometry(pw, h + 0.04, pd), { kind, ref, ...extra });
      pick.position.set(f.x, h / 2, f.z);
      pick.rotation.y = rotY;
      return pick;
    };
    const holdAt = () => {
      const g = new THREE.Group();
      g.position.set(f.x, 0, f.z);
      g.rotation.y = rotY;
      roomDyn[f.room].add(g);
      return g;
    };
    if (f.type === 'car') {
      const ex = exits.car!;
      const car = buildCar(mats, [0x6fb7c9, 0xe9a23b, 0xd96a5a, 0x8fbf7a][f.variant % 4]);
      car.group.position.set(f.x, 0, f.z);
      car.group.rotation.y = rotY;
      roomDyn[f.room].add(car.group);
      car.lights.visible = false;
      car.canister.visible = false;
      const needBat = ex.def.needs.includes('battery');
      car.hoodOpen.visible = needBat;
      car.hoodClosed.visible = !needBat;
      ex.parts = { car_key: { show: car.lights }, gas: { show: car.canister }, battery: { hide: car.hoodOpen, show: car.hoodClosed } };
      phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f });
      pickBox('exit', ex.def);
      continue;
    }
    if (f.type === 'well') {
      const wb = buildWell(mats);
      wb.group.position.set(f.x, 0, f.z);
      roomDyn[f.room].add(wb.group);
      phys.add(f.x - 0.76, f.x + 0.76, f.z - 0.76, f.z + 0.76, 1.1, { ref: f });
      const pick = addPick(roomDyn[f.room], new THREE.BoxGeometry(1.5, 2.1, 1.5), { kind: 'well', ref: f });
      pick.position.set(f.x, 1.1, f.z);
      wellBuilt = { bucket: wb.bucket, crank: wb.crank, rope: wb.rope, pick };
      continue;
    }
    if (f.type === 'loco') {
      const lb = buildLoco(mats);
      lb.group.position.set(f.x, 0, f.z);
      lb.group.rotation.y = rotY;
      roomDyn[f.room].add(lb.group);
      phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, 2.2, { ref: f });
      const lp = addPick(roomDyn[f.room], new THREE.BoxGeometry(hw * 2 + 0.1, 2.6, hd * 2 + 0.1), { kind: 'loco', ref: f });
      lp.position.set(f.x, 1.3, f.z);
      locoBuilt = { group: lb.group, smoke: lb.smoke };
      continue;
    }
    if (f.type === 'raft' && exits.raft) {
      const ex = exits.raft;
      const rb = buildRaft(mats);
      rb.group.position.set(f.x, -0.22, f.z);
      rb.group.rotation.y = rotY;
      roomDyn[f.room].add(rb.group);
      rb.planksGroup.visible = false;
      rb.ropeGroup.visible = false;
      rb.sailGroup.visible = false;
      ex.parts = {
        raft_planks: { show: rb.planksGroup },
        raft_rope: { show: rb.ropeGroup },
        raft_sail: { show: rb.sailGroup },
      };
      phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, 1.2, { ref: f });
      const rp = addPick(roomDyn[f.room], new THREE.BoxGeometry(hw * 2 + 0.5, 2.3, hd * 2 + 1.0), { kind: 'exit', ref: ex.def });
      rp.position.set(f.x, 1.1, f.z + 0.25);
      raftBuilt = { group: rb.group, planks: rb.planksGroup, rope: rb.ropeGroup, sail: rb.sailGroup };
      continue;
    }
    const linkObj = f.link >= 0 ? links[f.link] : null;
    const cover = linkObj?.link.cover;
    if (f.type === 'ladder' && cover === 'rope') {
      // сложенная чердачная лестница: при клике по верёвке опускается настоящая лестница
      const hold = holdAt();
      const folded = group(hold, (b) => {
        b.box('wood', C.WOOD_D, 0, WH - 0.04, 0.3, 0.92, 0.05, 0.86, null, false);
        b.box('wood', C.WOOD, 0, WH - 0.075, 0.3, 0.78, 0.03, 0.72, null, false);
        b.cyl('flat', 0xd9c9a0, 0, WH - 0.62, 0.56, 0.014, 0.014, 1.05, null, 6, false);
        b.torus('flat', 0xc23b3b, 0, WH - 1.18, 0.56, 0.065, 0.018, null);
      });
      const deployed = new THREE.Group();
      hold.add(deployed);
      const fakeF: Furn = { ...f, x: 0, z: 0, rot: 0 };
      group(deployed, (b) => drawFurniture(b, fakeF, rng));
      deployed.visible = false;
      const col = phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f, active: false });
      const pickFolded = addPick(hold, new THREE.BoxGeometry(1.1, 1.55, 1.1).translate(0, WH - 0.78, 0.38), { kind: 'link', ref: linkObj!.link, end: 'b' });
      const pickDeployed = addPick(hold, new THREE.BoxGeometry(0.95, WH, 0.8).translate(0, WH / 2, 0.12), { kind: 'link', ref: linkObj!.link, end: 'b' });
      pickDeployed.userData.enabled = false;
      linkObj!.cover = folded;
      linkObj!.deployed = deployed;
      linkObj!.collider = col;
      linkObj!.pickFolded = pickFolded;
      linkObj!.pickDeployed = pickDeployed;
      continue;
    }
    if (f.type === 'hatch' && (cover === 'rug' || cover === 'hay')) {
      // потайной люк в полу: под ковром/сеном полностью скрыт
      const hold = holdAt();
      group(hold, (b) => {
        for (const [x, z, sx, sz] of [[0, 0.43, 0.92, 0.06], [0, -0.43, 0.92, 0.06], [0.43, 0, 0.06, 0.8], [-0.43, 0, 0.06, 0.8]]) b.box('wood', C.WOOD_D, x, 0.004, z, sx, 0.008, sz, null, false);
      });
      const hole = group(hold, (b) => b.quad('hole', 0xffffff, [-0.4, 0.003, 0.4, 0.4, 0.003, 0.4, 0.4, 0.003, -0.4, -0.4, 0.003, -0.4], [0, 0, 1, 0, 1, 1, 0, 1]));
      hole.visible = false;
      linkObj!.hole = hole;
      const lid = new THREE.Group();
      lid.position.set(0, 0.005, -0.4);
      group(lid, (b) => {
        b.box('wood', 0x9a6b3f, 0, 0.005, 0.4, 0.8, 0.01, 0.8, null, false);
        b.torus('flat', 0x4a5560, 0, 0.014, 0.66, 0.05, 0.009, null, Math.PI / 2);
      });
      hold.add(lid);
      linkObj!.lid = lid;
      if (linkObj!.link.lockedBy) {
        // замок лежит плашмя прямо НА крышке люка (а не в земле!) и поднимается вместе с крышкой
        // замок лежит ровно на крышке люка: локальные координаты + вертикальная дужка (без поворота набок)
        const lock = group(lid, (b) => {
          b.box('flat', 0x3e4650, 0, 0.012, 0.08, 0.14, 0.012, 0.14, null, false); // проушина на крышке
          b.box('flat', 0x353e47, 0, 0.048, 0, 0.16, 0.05, 0.18, null, false); // корпус замка
          b.box('flat', C.BRASS, 0, 0.078, 0, 0.115, 0.008, 0.13, null, false); // латунная крышка
          b.box('flat', 0x221d20, 0, 0.084, 0.095, 0.026, 0.005, 0.05, null, false); // скважина спереди
          b.torus('flat', 0x8a949c, 0, 0.075, 0.08, 0.055, 0.015, null); // дужка стоит вертикально
        });
        lock.position.set(0.14, 0.02, 0.58);
        lock.visible = false;
        linkObj!.lock = lock;
      }
      if (cover === 'hay') {
        const hay = group(hold, (b) => {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            b.sph('flat', [0xe8c66a, 0xd9b24f, 0xf0d37c][i % 3], Math.cos(a) * 0.42, 0.16, Math.sin(a) * 0.42, 0.42, null, 0.55, false);
          }
          b.sph('flat', 0xe8c66a, 0, 0.32, 0, 0.55, null, 0.6, false);
          for (let i = 0; i < 10; i++) b.box('flat', 0xd9b24f, rng.range(-0.7, 0.7), 0.03, rng.range(-0.7, 0.7), 0.4, 0.01, 0.03, null, false, rng.range(0, 3));
        });
        linkObj!.cover = hay;
      }
      pickBox('link', linkObj!.link, { end: 'a' }, cover === 'hay' ? 0.7 : 0.25, true);
      continue;
    }
    if (f.pushable && house.fridge && house.fridge.furn === f.id) {
      // холодильник, который отталкивают телом в сторону: корпус и дверца в одной подвижной группе
      const fg = holdAt();
      const fakeF: Furn = { ...f, x: 0, z: 0, rot: 0 };
      group(fg, (b) => drawFurniture(b, fakeF, rng));
      const mv = buildMover(fakeF, mats);
      const pk = addPick(fg, new THREE.BoxGeometry(f.w + 0.06, f.h + 0.04, f.d + 0.08).translate(0, f.h / 2, 0), { kind: 'container', ref: f });
      if (mv) {
        fg.add(mv.holder);
        containers.set(f.id, { furn: f, mover: mv.mover, kind: mv.kind, t: 0, target: 0, baseZ: mv.baseZ, pull: 0, pick: pk });
      }
      const col = phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f }, 1.8);
      const hf = house.fridge;
      const edge = house.edges.get(hf.edge)!;
      fridges.push({ furn: f, group: fg, collider: col, passCol: fridgePassCols.get(hf.edge) ?? null, edge, x0: f.x, z0: f.z, tx: hf.tx, tz: hf.tz, minSlide: hf.minSlide, maxSlide: hf.maxSlide, slide: 0, hw, hd, open: false });
      continue;
    }
    drawFurniture(B, f, rng);
    if (f.type === 'gbed') {
      const plants = group(roomDyn[f.room], (b) => {
        for (let i = 0; i < 4; i++) {
          b.sph('flat', i % 2 ? 0x7fbf5a : 0x9fd36b, -0.66 + i * 0.44, 0.33, -0.18, 0.13, null, 0.75, false);
          b.cyl('flat', 0xf08a2e, -0.66 + i * 0.44, 0.28, 0.2, 0.025, 0.012, 0.06, null, 6, false);
          b.sph('flat', 0x4f9a43, -0.66 + i * 0.44, 0.34, 0.2, 0.05, null, 1.2, false);
        }
      });
      plants.position.set(f.x, 0, f.z); plants.rotation.y = rotY;
      const dug = group(roomDyn[f.room], (b) => {
        b.box('flat', 0x26190d, 0, 0.258, 0, 0.95, 0.008, 0.52, null, false);
        b.sph('flat', 0x452f1b, -0.46, 0.26, 0, 0.32, null, 0.35, false, 1.15, 0.95);
        b.sph('flat', 0x4a331e, 0.48, 0.26, 0.04, 0.28, null, 0.32, false, 1.1, 0.9);
        for (let i = 0; i < 5; i++) b.box('flat', 0x5a3d25, -0.55 + i * 0.27, 0.275, (i % 2 ? 0.16 : -0.14), 0.14, 0.04, 0.09, null, false, i * 0.5);
      });
      dug.position.set(f.x, 0, f.z); dug.rotation.y = rotY; dug.visible = false;
      const gp = pickBox('gbed', f, {}, 0.55);
      gbeds.set(f.id, { plants, dug, pick: gp });
      phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f });
      continue;
    }
    if (f.type === 'mound') {
      // куча земли в канализации: снаружи холмик с камнями, после лопаты — выкопанная яма
      const heap = group(roomDyn[f.room], (b) => {
        b.sph('flat', 0x6b4a30, 0, 0.16, 0, 0.62, null, 0.55, false, 1.25, 1);
        b.sph('flat', 0x7d5a3c, -0.28, 0.24, 0.12, 0.34, null, 0.55, false);
        b.sph('flat', 0x5a3d25, 0.3, 0.2, -0.14, 0.3, null, 0.5, false);
        b.sph('flat', 0x8a8378, 0.42, 0.3, 0.24, 0.09, null, 0.7, false);
        b.sph('flat', 0x9aa39d, -0.44, 0.26, -0.2, 0.07, null, 0.7, false);
        for (let i = 0; i < 6; i++) b.box('flat', 0x4f3520, -0.45 + (i % 3) * 0.4, 0.3, -0.22 + Math.floor(i / 3) * 0.4, 0.12, 0.03, 0.05, null, false, i * 0.7);
      });
      heap.position.set(f.x, 0, f.z); heap.rotation.y = rotY;
      const dug = group(roomDyn[f.room], (b) => {
        // углубление раскопанной кучи: тёмное дно на y=0.015 + валик выкопанной земли вокруг, предмет лежит ВНУТРИ ямы
        b.cyl('flat', 0x241609, 0, 0.012, 0, 0.54, 0.46, 0.024, null, 16, false);
        b.cyl('flat', 0x332010, 0, 0.018, 0, 0.42, 0.36, 0.014, null, 14, false);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          b.sph('flat', i % 2 ? 0x4f351f : 0x624228, Math.cos(a) * 0.52, 0.065, Math.sin(a) * 0.45, 0.19, null, 0.48, false, 1.15, 0.9);
        }
        for (let i = 0; i < 6; i++) b.box('flat', 0x5a3d25, -0.46 + i * 0.18, 0.032, (i % 2 ? 0.28 : -0.28), 0.11, 0.03, 0.07, null, false, i * 0.6);
      });
      dug.position.set(f.x, 0, f.z); dug.rotation.y = rotY; dug.visible = false;
      const mp = pickBox('gbed', f, {}, 0.6);
      gbeds.set(f.id, { plants: heap, dug, pick: mp });
      phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f });
      continue;
    }
    if (f.type !== 'hatch') phys.add(f.x - hw, f.x + hw, f.z - hd, f.z + hd, f.h, { ref: f });
    if (f.type === 'doghouse') continue;
    if (linkObj) {
      const end = linkObj.link.fa === f.id ? 'a' : 'b';
      pickBox('link', linkObj.link, { end }, f.type === 'hatch' ? 0.3 : Math.min(f.h, 2.2), f.type === 'hatch');
      if (f.type === 'hatch') {
        const lid = new THREE.Group();
        lid.position.set(0, 0.055, -0.4);
        group(lid, (b) => {
          b.box('wood', C.WOOD, 0, 0, 0.4, 0.8, 0.04, 0.8, null, false);
          for (const x of [-0.2, 0, 0.2]) b.box('flat', 0x7a5230, x, 0.022, 0.4, 0.012, 0.004, 0.8, null, false);
          b.torus('flat', 0x4a5560, 0, 0.03, 0.66, 0.06, 0.012, null, Math.PI / 2);
        });
        const hold = holdAt();
        hold.add(lid);
        linkObj.lid = lid;
        if (linkObj.link.lockedBy && !linkObj.link.unlocked) {
          // замок лежит плашмя прямо НА деревянной крышке люка (y=0.02 — верхняя грань доски крышки)
          // замок лежит ровно на крышке люка: локальные координаты + вертикальная дужка
          const lock = group(lid, (b) => {
            b.box('flat', 0x3e4650, 0, 0.012, 0.08, 0.16, 0.012, 0.16, null, false); // проушина
            b.box('flat', 0x353e47, 0, 0.052, 0, 0.18, 0.056, 0.19, null, false); // корпус
            b.box('flat', C.BRASS, 0, 0.084, 0, 0.13, 0.009, 0.14, null, false); // латунная крышка
            b.box('flat', 0x221d20, 0, 0.09, 0.1, 0.028, 0.006, 0.055, null, false); // скважина
            b.torus('flat', 0x8a949c, 0, 0.082, 0.08, 0.06, 0.016, null); // дужка вертикально
          });
          lock.position.set(0.14, 0.02, 0.58);
          linkObj.lock = lock;
        }
      }
      continue;
    }
    const sp = FURN[f.type];
    const kind = sp.container ? 'container' : sp.hide ? 'hide' : f.type === 'bookshelf' ? 'books' : f.type === 'tv' ? 'tv' : null;
    const pick = kind ? pickBox(kind, f) : null;
    const mv = buildMover(f, mats);
    if (mv && pick) {
      roomDyn[f.room].add(mv.holder);
      let lockObj: THREE.Object3D | undefined;
      if (f.locked) {
        const lockHolder = holdAt();
        group(lockHolder, (b) => {
          b.box('flat', C.BRASS, 0, 0.43, f.d / 2 + 0.045, 0.13, 0.15, 0.06, null, false);
          b.torus('flat', 0x5a6068, 0, 0.52, f.d / 2 + 0.045, 0.045, 0.012, null);
          b.box('flat', 0x2a2226, 0, 0.42, f.d / 2 + 0.077, 0.02, 0.045, 0.005, null, false);
        });
        lockObj = lockHolder;
      }
      containers.set(f.id, { furn: f, mover: mv.mover, kind: mv.kind, t: 0, target: 0, baseZ: mv.baseZ, pull: DRAWERS[f.type]?.pull ?? 0.26, pick, lock: lockObj });
    }
  }

  // ---------- декор ----------
  for (const d of house.decor) {
    if (house.rooms[d.room].type === 'm_roof') continue;
    B = LB[house.rooms[d.room].level];
    B.tag = 'r' + d.room;
    const M = frameMatrix(d.x, d.z, (d.rot * Math.PI) / 2);
    if (d.kind === 'carpet') {
      B.quad('carpet' + d.variant, 0xffffff, [-0.8, 0.05, 0, 0.8, 0.05, 0, 0.8, 2.2, 0, -0.8, 2.2, 0], [0, 0, 1, 0, 1, 1, 0, 1], M);
    } else if (d.kind === 'rug') {
      const rugQuad = (b: Batch, y: number) => b.quad('carpet' + d.variant, 0xffffff, [-1.15, y, 0.85, 1.15, y, 0.85, 1.15, y, -0.85, -1.15, y, -0.85], [0, 0, 0, 1, 1, 1, 1, 0], M);
      if (d.link !== undefined) {
        links[d.link].cover = group(roomDyn[d.room], (b) => rugQuad(b, 0.014));
        const rp = addPick(roomDyn[d.room], new THREE.BoxGeometry(2.3, 0.12, 1.7), { kind: 'link', ref: house.links[d.link], end: 'a' });
        rp.position.set(d.x, 0.06, d.z);
        rp.rotation.y = (d.rot * Math.PI) / 2;
      } else {
        rugQuad(B, 0.012);
        const rp = addPick(roomDyn[d.room], new THREE.BoxGeometry(2.3, 0.12, 1.7), { kind: 'rug', ref: d });
        rp.position.set(d.x, 0.06, d.z);
        rp.rotation.y = (d.rot * Math.PI) / 2;
      }
    } else if (d.kind === 'picture') {
      const v = d.variant % 6, cx = v % 3, cy = Math.floor(v / 3);
      B.box('wood', v > 3 ? C.WOOD_L : C.WOOD_D, 0, 1.62, 0.01, 0.68, 0.68, 0.03, M, false);
      B.quad('pics', 0xffffff, [-0.29, 1.33, 0.034, 0.29, 1.33, 0.034, 0.29, 1.91, 0.034, -0.29, 1.91, 0.034],
        [cx / 3, 1 - (cy + 1) / 2, (cx + 1) / 3, 1 - (cy + 1) / 2, (cx + 1) / 3, 1 - cy / 2, cx / 3, 1 - cy / 2], M);
    } else if (d.kind === 'clock') {
      B.box('wood', 0x5c3a20, 0, 1.95, 0.016, 0.42, 0.42, 0.03, M, false);
      B.quad('clockface', 0xffffff, [-0.19, 1.76, 0.034, 0.19, 1.76, 0.034, 0.19, 2.14, 0.034, -0.19, 2.14, 0.034], [0, 0, 1, 0, 1, 1, 0, 1], M);
    } else if (d.kind === 'mirror') {
      B.box('wood', C.BRASS, 0, 1.55, 0.01, 0.56, 0.9, 0.03, M, false);
      B.box('flat', 0xd9f0fa, 0, 1.55, 0.024, 0.46, 0.8, 0.008, M, false);
      B.quad('glow', 0xffffff, [-0.2, 1.3, 0.036, -0.12, 1.3, 0.036, 0.02, 1.85, 0.036, -0.06, 1.85, 0.036], [0, 0, 1, 0, 1, 1, 0, 1], M);
    } else if (d.kind === 'brick') {
      // v1.2: потайной кирпич чуть-чуть отличается: чуть темнее, слегка выступает и с тонкой трещиной
      const decorIdx = house.decor.indexOf(d);
      const hold = new THREE.Group();
      hold.position.set(d.x, 0, d.z);
      hold.rotation.y = (d.rot * Math.PI) / 2;
      group(hold, (b) => {
        b.box('flat', 0x8f4a3a, 0, 1.32, 0.012, 0.56, 0.34, 0.035, null, false);
        b.box('flat', 0x6e3529, 0, 1.32, 0.032, 0.5, 0.28, 0.008, null, false);
        b.box('flat', 0x2f1d18, 0.03, 1.32, 0.04, 0.012, 0.24, 0.004, null, false, 0.08);
        b.box('flat', 0x2f1d18, -0.08, 1.2, 0.04, 0.16, 0.01, 0.004, null, false, -0.12);
      });
      addPick(hold, new THREE.BoxGeometry(0.55, 0.7, 0.24).translate(0, 1.32, 0.02), { kind: 'brick', ref: decorIdx, secret: true });
      roomDyn[d.room].add(hold);
    } else if (d.kind === 'torch') {
      const decorIdx = house.decor.indexOf(d);
      const hold = new THREE.Group();
      hold.position.set(d.x, 0, d.z);
      hold.rotation.y = (d.rot * Math.PI) / 2;
      // Все факелы выглядят одинаково — потайной ничем не отличается (шарнир нужен только для анимации опускания)
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.65, -0.06);
      hold.add(pivot);
      group(hold, (b) => {
        // Кованый настенный кронштейн.
        b.box('flat', 0x34383d, 0, 1.63, -0.12, 0.18, 0.24, 0.045, null, false);
      });
      group(pivot, (b) => {
        // Смолёная рукоять и чаша факела (в локальных координатах относительно шарнира y=1.65, z=-0.06)
        b.cyl('wood', 0x4b2b18, 0, 0.13, 0.045, 0.035, 0.052, 0.42, null, 9, false, 0.22, 0);
        b.cyl('flat', 0x555b60, 0, 0.31, 0.045, 0.064, 0.064, 0.07, null, 10, false);
        b.cyl('flat', 0x24282d, 0, 0.36, 0.045, 0.055, 0.055, 0.035, null, 10, false);
        for (let j = 0; j < 3; j++) b.box('flat', 0x6a4b31, 0, 0.26 + j * 0.045, 0.075, 0.105, 0.018, 0.09, null, false);
      });
      group(pivot, (b) => {
        b.sph('glow', 0xff6a1a, 0, 0.46, 0.045, 0.075, null, 1.85, false, 0.82, 0.8);
        b.sph('glow', 0xffb52e, 0, 0.47, 0.048, 0.052, null, 1.65, false, 0.8, 0.75);
        b.sph('glow', 0xfff0a0, 0, 0.45, 0.05, 0.027, null, 1.35, false, 0.8, 0.75);
      });
      if (torchLights.length < 5) {
        const pl = new THREE.PointLight(0xff9c42, 3.2, 8.5, 1.5);
        pl.position.set(0, 0.43, 0.12);
        pivot.add(pl);
        torchLights.push(pl);
      }
      addPick(pivot, new THREE.BoxGeometry(0.42, 0.72, 0.38).translate(0, 0.18, 0.08), { kind: 'torch', ref: decorIdx, secret: !!d.secretTorch });
      if (d.secretTorch && d.edgeKey) {
        secretTorchBuilt = { decorIdx, pivot, edgeKey: d.edgeKey, lowered: false, t: 0 };
      }
      roomDyn[d.room].add(hold);
    } else if (d.kind === 'lamp' && d.variant === 3) {
      B.cyl('flat', C.DARK, 0, WH - 0.15, 0, 0.006, 0.006, 0.3, M, 5, false);
      B.cyl('flat', C.DARK, 0, WH - 0.32, 0, 0.03, 0.03, 0.06, M, 8, false);
      B.sph('glow', 0xffe9a8, 0, WH - 0.41, 0, 0.065, M, 1.2, false);
    } else if (d.kind === 'lamp') {
      B.cyl('flat', C.DARK, 0, WH - 0.2, 0, 0.006, 0.006, 0.4, M, 5, false);
      B.cyl('glow', [0xffb347, 0xff9fb0, 0xffe08a][d.variant % 3], 0, WH - 0.5, 0, 0.1, 0.26, 0.24, M, 14, false);
      B.cyl('flat', 0xfff4d0, 0, WH - 0.63, 0, 0.26, 0.26, 0.03, M, 14, false);
    } else if (d.kind === 'm_chandelier') {
      const iron = 0x222429;
      B.cyl('flat', iron, 0, WH - 0.25, 0, 0.015, 0.015, 0.5, M, 6, false);
      B.torus('flat', iron, 0, WH - 0.55, 0, 0.42, 0.024, M, Math.PI / 2);
      B.sph('flat', 0xd4af37, 0, WH - 0.55, 0, 0.065, M, 1, false);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const cx = Math.cos(a) * 0.42, cz = Math.sin(a) * 0.42;
        B.cyl('flat', iron, cx, WH - 0.52, cz, 0.045, 0.045, 0.02, M, 8, false);
        B.cyl('flat', 0xfffaea, cx, WH - 0.41, cz, 0.018, 0.018, 0.2, M, 8, false);
        B.sph('glow', 0xffb52e, cx, WH - 0.28, cz, 0.028, M, 1.5, false);
      }
    } else if (d.kind === 'm_sconce') {
      const brass = 0xc9a044;
      B.box('flat', brass, 0, 1.62, 0.015, 0.12, 0.22, 0.02, M, false);
      for (const sx of [-0.14, 0.14]) {
        B.cyl('flat', brass, sx, 1.58, 0.08, 0.012, 0.012, 0.14, M, 6, false, Math.PI / 4 * (sx > 0 ? 1 : -1));
        B.cyl('flat', brass, sx * 1.4, 1.64, 0.12, 0.035, 0.035, 0.018, M, 8, false);
        B.cyl('flat', 0xfffaea, sx * 1.4, 1.74, 0.12, 0.016, 0.016, 0.18, M, 8, false);
        B.sph('glow', 0xffa32b, sx * 1.4, 1.86, 0.12, 0.025, M, 1.5, false);
      }
    } else if (d.kind === 'm_trophy') {
      B.box('wood', 0x2b1c14, 0, 1.85, 0.02, 0.42, 0.48, 0.035, M, false);
      B.sph('flat', 0xdfd9ce, 0, 1.84, 0.07, 0.09, M, 1.2, false, 0.8, 1.2);
      for (const s of [-1, 1]) {
        const horn = new THREE.CylinderGeometry(0.018, 0.028, 0.48, 6);
        horn.rotateZ(s * 0.7);
        horn.rotateX(0.2);
        horn.translate(s * 0.18, 2.05, 0.1);
        B.add('flat', horn, M, 0xd0c8b8, false);
        for (let branch = 1; branch <= 2; branch++) {
          const br = new THREE.CylinderGeometry(0.01, 0.018, 0.22, 5);
          br.rotateZ(s * 1.2);
          br.translate(s * (0.12 + branch * 0.08), 1.95 + branch * 0.1, 0.11);
          B.add('flat', br, M, 0xd0c8b8, false);
        }
      }
    } else if (d.kind === 'm_portrait') {
      B.box('flat', 0xb8923a, 0, 1.72, 0.025, 0.84, 1.12, 0.045, M, false);
      B.box('flat', 0x140e12, 0, 1.72, 0.045, 0.72, 1.0, 0.01, M, false);
      B.sph('flat', 0x242226, 0, 1.58, 0.052, 0.22, M, 1, false, 1.4, 0.8);
      B.sph('flat', 0xd9c2a8, 0, 1.82, 0.054, 0.11, M, 1, false);
      B.box('flat', 0xffffff, 0, 1.68, 0.054, 0.14, 0.08, 0.008, M, false);
      B.sph('glow', 0xff3b3b, -0.035, 1.83, 0.058, 0.012, M, 1, false);
      B.sph('glow', 0xff3b3b, 0.035, 1.83, 0.058, 0.012, M, 1, false);
    } else if (d.kind === 'm_gargoyle') {
      const stone = 0x444850;
      B.box('flat', stone, 0, 0.25, 0, 0.45, 0.5, 0.45, M, false);
      B.sph('flat', stone, 0, 0.65, 0, 0.18, M, 1, false);
      B.sph('flat', stone, 0, 0.85, 0.05, 0.12, M, 1, false);
      for (const s of [-1, 1]) {
        const w = new THREE.BoxGeometry(0.28, 0.38, 0.03);
        w.rotateY(s * 0.4);
        w.rotateZ(s * 0.3);
        w.translate(s * 0.18, 0.82, -0.1);
        B.add('flat', w, M, 0x33373d, false);
      }
    }
  }

  // ---------- ловушки особняка (часть 2) ----------
  for (let ti=0; ti<house.traps.length; ti++) {
    const t=house.traps[ti];
    const v=buildTrapVisual(t,mats); trapVisuals.set(ti,v);
    const boxGeo=t.kind==='crack'?new THREE.BoxGeometry(2.45,0.35,1.05):t.kind==='wire'?new THREE.BoxGeometry(2.1,0.65,0.35):new THREE.BoxGeometry(1.3,1.8,1.2);
    const pick=addPick(v.group,boxGeo,{kind:'mtrap',ref:ti}); pick.position.y=t.kind==='crack'?0.15:t.kind==='wire'?0.35:0.9;
    roomDyn[t.room].add(v.group);
  }

  // ---------- станция: рельсы, перрон, таблички ----------
  if (house.secret) {
    const sec = house.secret, plat = house.rooms[sec.room];
    B = LB[sec.level];
    B.tag = 'r' + plat.id;
    const xs = plat.x * CS + 0.15, xe = (plat.x + plat.w) * CS + 12.4, zc = sec.z;
    B.quad('decal', 0x8a8378, [xs, 0.006, zc + 1.2, xe, 0.006, zc + 1.2, xe, 0.006, zc - 1.2, xs, 0.006, zc - 1.2], [0, 0, 1, 0, 1, 1, 0, 1]);
    for (let x = xs + 0.3; x < xe; x += 0.7) B.box('wood', 0x6b4a30, x, 0.035, zc, 0.22, 0.05, 2.1, null, false);
    for (const s of [-1, 1]) B.box('flat', 0x9aa3ab, (xs + xe) / 2, 0.1, zc + s * 0.72, xe - xs, 0.07, 0.07, null, false);
    B.quad('decal', 0xe5c84b, [xs, 0.006, zc - 1.42, xe - 12.4, 0.006, zc - 1.42, xe - 12.4, 0.006, zc - 1.6, xs, 0.006, zc - 1.6], [0, 0, 1, 0, 1, 1, 0, 1]);
    const zw = plat.y * CS + WT / 2 + 0.02;
    for (const gx of [3.2, 9.6, 13.2]) {
      const x = plat.x * CS + gx;
      B.box('flat', 0x3d3338, x, 2.15, zw - 0.005, 1.72, 0.48, 0.02, null, false);
      B.quad('sign', 0xffffff, [x - 0.85, 1.95, zw + 0.012, x + 0.85, 1.95, zw + 0.012, x + 0.85, 2.35, zw + 0.012, x - 0.85, 2.35, zw + 0.012], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
  }

  // ---------- v1.2: земляные тоннели — подземная река, открытый обзор с обоих берегов, причал у плота ----------
  if (house.raft) {
    const rf = house.raft, river = house.rooms[rf.room];
    const x0 = river.x * CS, x1 = (river.x + river.w) * CS;
    const z0 = river.y * CS, z1 = (river.y + river.h) * CS;
    // по реке нельзя ходить: русло перекрыто коллайдером (но видно отовсюду!)
    phys.add(x0, x1, z0 - 0.12, z1 + 0.12, 1.0, { wall: false, sight: false, ref: 'river' });
    B = LB[river.level];
    B.tag = 'r' + river.id;
    // вода чуть ниже уровня берегов (y = -0.18), с пеной и течением
    B.quad('water', 0xffffff, [x0, -0.18, z1, x1 + 0.1, -0.18, z1, x1 + 0.1, -0.18, z0, x0, -0.18, z0], [0, 0, 18, 0, 18, 3, 0, 3]);
    for (let x = x0 + 0.7; x < x1 - 0.5; x += 1.25) {
      const zz = z0 + 0.55 + ((x * 7) % 2.8);
      B.box('glow', 0xcfeaf2, x, -0.165, zz, 0.52, 0.012, 0.06, null, false, ((x * 13) % 1.2) - 0.6);
      B.sph('flat', 0xbfe0ea, x + 0.35, -0.165, zz + 0.55, 0.065, null, 0.3, false);
    }
    // низкие земляные берега по краям русла — не загораживают вид на реку и плот
    for (const sd of [-1, 1]) {
      const ez = sd < 0 ? z0 : z1;
      B.box('flat', 0x4f3622, (x0 + x1) / 2, 0.04, ez + sd * 0.1, x1 - x0, 0.16, 0.22, null, false);
      B.box('flat', 0x6b492e, (x0 + x1) / 2, 0.11, ez + sd * 0.18, x1 - x0, 0.07, 0.14, null, false);
    }
    // деревянные столбики-кнехты вдоль берегов (с проёмом на причал у плота)
    for (const gx of [2, 4.5, 9, 11.5]) {
      const px = x0 + gx;
      if (Math.abs(px - rf.x) < 1.45) continue;
      B.cyl('wood', 0x5c3c22, px, 0.34, z1 - 0.06, 0.07, 0.085, 0.72, null, 8, false);
      B.cyl('wood', 0x5c3c22, px, 0.34, z0 + 0.06, 0.07, 0.085, 0.72, null, 8, false);
    }
    // деревянный причал у южного берега прямо напротив недостроенного плота + фонари, чтобы сразу бросался в глаза
    for (let i = 0; i < 5; i++) {
      B.box('wood', i % 2 ? 0xb07a45 : 0xc4935f, rf.x, 0.14, z1 + 0.22 - i * 0.24, 2.05, 0.08, 0.2, null, false);
    }
    for (const px of [rf.x - 0.94, rf.x + 0.94]) {
      B.cyl('wood', 0x5c3c22, px, 0.26, z1 - 0.65, 0.085, 0.1, 0.95, null, 8, false);
      B.box('flat', 0x2f353b, px, 0.78, z1 - 0.65, 0.16, 0.05, 0.16, null, false);
      B.sph('glow', 0xffd98a, px, 0.7, z1 - 0.65, 0.065, null, 1.25, false);
    }
    // валуны у воды
    for (let i = 0; i < 12; i++) {
      const bx = rng.range(x0 + 0.6, x1 - 0.6);
      if (Math.abs(bx - rf.x) < 1.3) continue;
      const bz = rng.chance(0.5) ? z0 + rng.range(0.06, 0.38) : z1 - rng.range(0.06, 0.38);
      B.sph('flat', rng.chance(0.5) ? 0x6b6357 : 0x7a7264, bx, -0.02, bz, rng.range(0.14, 0.28), null, 0.6, false, 1.2, 0.9);
    }
  }

  // ---------- предметы ----------
  const sparkTex = sparkTexture();
  for (const it of house.items) {
    const g = new THREE.Group();
    g.position.set(it.x, it.y, it.z);
    const mesh = makeItemMesh(it.kind, mats);
    mesh.rotation.y = rng.next() * 6.28;
    g.add(mesh);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, opacity: it.dug ? 0.55 : 0.8 }));
    spark.scale.setScalar(it.dug ? (easy ? 0.18 : 0.12) : (easy ? 0.3 : 0.2));
    spark.position.y = it.dug ? 0.055 : 0.16;
    g.add(spark);
    const pick = addPick(g, new THREE.SphereGeometry(0.24, 8, 6).translate(0, 0.08, 0), { kind: 'item', ref: it });
    pick.userData.enabled = !it.hidden;
    const cont = it.furn >= 0 ? containers.get(it.furn) : undefined;
    const pushF = it.furn >= 0 ? fridges.find((fr) => fr.furn.id === it.furn) : undefined;
    if (it.well && wellBuilt) {
      wellBuilt.bucket.add(g);
      g.position.set(0, 0.04, 0);
    } else if (cont && cont.kind === 'drawer') {
      cont.mover.add(g);
      g.position.set(0, 0.019, -0.01);
    } else if (pushF) {
      pushF.group.add(g);
      g.position.set(0, 0.98, 0.02);
    } else roomDyn[it.room].add(g);
    g.visible = !it.hidden;
    items.push({ item: it, group: g, pick, spark });
  }

  // ---------- улица вокруг дома и двора ----------
  const grass = T.grassTex();
  const grassMat = new THREE.MeshLambertMaterial({ map: grass });
  for (const L of house.levels) {
    // В особняке землю, лес и дорожку рисует отдельный блок выше — общий цикл пропускаем,
    // иначе две наземные плоскости лежат друг на друге на расстоянии 5 см и мигают.
    if (house.mansion) continue;
    if (L.kind !== 'ground' && L.kind !== 'upper' && L.kind !== 'attic') continue;
    B = LB[L.id];
    B.tag = 'out';
    const x0 = L.ox * CS, hw = L.w * CS, gy = -L.y;
    const hh = (L.kind === 'ground' && house.yard ? house.houseH + house.yard.h : L.h) * CS;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), grassMat);
    ground.position.set(x0 + hw / 2, gy - 0.04, hh / 2);
    lvl[L.id].add(ground);
    for (let i = 0; i < 24; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 20; k++) {
        x = rng.range(-24, hw + 24); z = rng.range(-24, hh + 24);
        if (x < -4 || x > hw + 4 || z < -4 || z > hh + 4) break;
      }
      const s = rng.range(0.8, 1.4);
      B.cyl('flat', 0x8a5a36, x0 + x, gy + 1.1 * s, z, 0.16 * s, 0.24 * s, 2.2 * s, null, 7, false);
      B.sph('flat', rng.pick([0x5fae52, 0x4f9a43, 0x76bf5a]), x0 + x, gy + 3.2 * s, z, 1.5 * s, null, 0.9, false);
      B.sph('flat', 0x6fbf5f, x0 + x + 0.6 * s, gy + 4.1 * s, z + 0.3, 1.0 * s, null, 0.9, false);
    }
    const fm = 7.5;
    for (let x = -fm; x <= hw + fm; x += 0.34) for (const z of [-fm, hh + fm]) B.box('flat', 0xfffaf0, x0 + x, gy + 0.55, z, 0.12, 1.1, 0.03, null, false);
    for (let z = -fm; z <= hh + fm; z += 0.34) for (const x of [-fm, hw + fm]) B.box('flat', 0xfffaf0, x0 + x, gy + 0.55, z, 0.03, 1.1, 0.12, null, false);
    for (let i = 0; i < 8; i++) {
      const a = rng.next() * 6.28, r = rng.range(50, 90);
      B.sph('glow', 0xffffff, x0 + hw / 2 + Math.cos(a) * r, gy + rng.range(22, 34), hh / 2 + Math.sin(a) * r, rng.range(5, 9), null, 0.35, false, 1.8, 1);
    }
  }

  LB.forEach((b, i) => {
    const statics = b.build(mats);
    for (const m of statics.children) {
      const t = m.userData.tag as string;
      if (t && t[0] === 'r') roomObjs[Number(t.slice(1))].push(m);
    }
    lvl[i].add(statics);
  });

  const ambient = new THREE.AmbientLight(0xffffff, 2.15);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xf2dcc0, 0.65);
  const sun = new THREE.DirectionalLight(0xfff1d0, 0.95);
  sun.position.set(0.5, 1, 0.45);
  root.add(ambient, hemi, sun);

  const dispose = () => {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    for (const m of Object.values(mats)) {
      const mm = m as THREE.MeshLambertMaterial;
      if (mm.map) mm.map.dispose();
      m.dispose();
    }
    grass.dispose();
    grassMat.dispose();
    sparkTex.dispose();
  };

  return {
    root, physics: phys, doors, containers, items, picks, sway, roomObjs, roomGroups: roomDyn, levelGroups: lvl, exits,
    fridges, gbeds, well: wellBuilt, loco: locoBuilt, raft: raftBuilt, railGate: railGateBuilt, riverGate: riverGateBuilt, earthWalls,
    secretTorch: secretTorchBuilt, links, torchLights, trapVisuals, screenTex, mats, lights: { ambient, hemi, sun }, dispose,
  };
}