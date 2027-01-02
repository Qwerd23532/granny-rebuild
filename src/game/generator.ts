import { RNG } from './rng';
import { CS, WT, GAP, FLOOR_Y, Difficulty, ItemKind, KEY_KINDS, ROUTES, ROUTE_ORDER, RouteId, SizeDef } from './config';

export type EdgeType =
  | 'wall' | 'arch' | 'door' | 'locked' | 'shelf' | 'carpet' | 'vent' | 'window' | 'exit' | 'garage' | 'tunnel'
  | 'grate' | 'boarded' | 'pass' | 'railgate' | 'clockpass' | 'fridgepass'
  | 'torchpass' | 'brickpass' | 'riverpass' | 'earth' | 'roofexit'
  // --- часть 2: новые тайные проходы, которых нет в первой части ---
  | 'statuepass' | 'fireplacepass' | 'cryptexit' | 'mirrorpass' | 'paintingpass' | 'leverpass' | 'sealpass' | 'liftexit';
export type RoomType =
  | 'hall' | 'bedroom' | 'granny' | 'kitchen' | 'living' | 'bath' | 'storage' | 'study' | 'sewing' | 'secret' | 'guest'
  | 'garage' | 'bhall' | 'cellar' | 'boiler' | 'workshop'
  | 'attic' | 'dungeon' | 'vault' | 'doll' | 'station' | 'shed' | 'yard'
  | 'saferoom' | 'sewer' | 'river'
  // --- часть 2: лесной особняк (уникальные готические локации) ---
  | 'm_foyer' | 'm_hunting' | 'm_ballroom' | 'm_gallery' | 'm_greenhouse' | 'm_library'
  | 'm_dining' | 'm_alchemy' | 'm_clocktower' | 'm_crypt' | 'm_winevault' | 'm_armory'
  | 'm_observatory' | 'm_mansard' | 'm_terrace' | 'm_chamber' | 'm_billiards' | 'm_secret'
  | 'm_catacombs' | 'm_bedroom' | 'm_corridor' | 'm_laundry' | 'm_roof' | 'm_archive' | 'm_mirrorhall' | 'm_ice' | 'm_lift';
export type FurnType =
  | 'bed' | 'nightstand' | 'wardrobe' | 'dresser' | 'table' | 'sofa' | 'armchair' | 'tv' | 'bookshelf' | 'counter'
  | 'fridge' | 'stove' | 'bathtub' | 'sink' | 'toilet' | 'jars' | 'chest' | 'coatrack' | 'sewing' | 'plant' | 'desk'
  | 'clock' | 'boxes' | 'workbench' | 'barrel' | 'boiler' | 'stairs' | 'stairwell' | 'hatch' | 'ladder' | 'car'
  | 'mannequin' | 'pillory' | 'stonebunk' | 'bones' | 'well' | 'loco' | 'gbed' | 'scarecrow' | 'doghouse' | 'bench'
  | 'dollhouse' | 'dollshelf' | 'rockinghorse' | 'dolltea' | 'safe' | 'raft' | 'mound'
  // --- часть 2: мебель лесного особняка ---
  | 'm_fireplace' | 'm_armor' | 'm_sarcophagus' | 'm_organ' | 'm_astrolabe' | 'm_cask' | 'm_cauldron' | 'm_draped';

export interface Edge {
  key: string;
  o: 'V' | 'H';
  cx: number;
  cz: number;
  type: EdgeType;
  a: number; // комната с «отрицательной» стороны (-1 = улица)
  b: number;
  keyKind?: ItemKind;
  side: number;
  open: boolean;
  locked: boolean;
  found: boolean;
  oiled?: boolean; // часть 2: смазано маслом — открывается бесшумно
}

export interface Room {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hall: boolean;
  level: number;
  type: RoomType;
  name: string;
  locked: boolean;
  secret: boolean;
  parent: number;
  parentEdge: string;
  children: number[];
  depth: number;
  visited: boolean;
}

export interface Furn {
  id: number;
  type: FurnType;
  x: number;
  z: number;
  rot: number; // 0:+z 1:+x 2:-z 3:-x — куда смотрит «лицо»
  w: number;
  d: number;
  h: number;
  room: number;
  opened: boolean; // для грядки: раскопана
  item: number;
  variant: number;
  link: number;
  locked?: boolean;
  pushable?: boolean; // холодильник, который можно оттолкнуть телом
}

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  z: number;
  room: number;
  furn: number;
  hidden: boolean;
  taken: boolean;
  well?: boolean; // лежит в ведре на дне колодца
  dug?: boolean; // закопан в грядке (нужна лопата)
}

export interface Decor {
  kind:
    | 'picture' | 'carpet' | 'clock' | 'mirror' | 'rug' | 'lamp' | 'torch' | 'brick'
    // --- часть 2: декорации особняка ---
    | 'm_chandelier' | 'm_sconce' | 'm_trophy' | 'm_portrait' | 'm_gargoyle'
    // --- ловушки (часть 2) ---
    | 'm_crack' | 'm_wire' | 'm_pendulum' | 'm_gas';
  x: number;
  z: number;
  rot: number;
  variant: number;
  room: number;
  link?: number; // ковёр, под которым спрятан люк
  secretTorch?: boolean; // v1.2: потайной факел в темнице, открывающий комнату с сейфом
  secretBrick?: boolean; // v1.2: indistinguishable brick in the dungeon wall, opens the sewer room
  edgeKey?: string; // грань torchpass/brickpass, связанная с факелом/кирпичом
}

/** Ловушка особняка (часть 2) */
export interface TrapDef {
  kind: 'crack' | 'wire' | 'pendulum' | 'gas';
  x: number;
  z: number;
  level: number;
  room: number;
  rot: number;
  sprung: boolean;
  cut: boolean;
  cooldown?: number;
  /** для обвала: куда проваливаешься */
  fallLevel: number;
  fx: number;
  fz: number;
}

export interface Level {
  id: number;
  kind: 'ground' | 'upper' | 'base' | 'attic' | 'dungeon' | 'vault' | 'station' | 'sewer';
  name: string;
  ox: number;
  w: number;
  h: number;
  y: number;
  r: number;
}

/** Переход: лестница (ходит и бабка) или люк (только игрок). a — «домашний»/верхний конец. */
export interface Link {
  id: number;
  kind: 'stairs' | 'hatch';
  cover?: 'rug' | 'hay' | 'rope';
  lockedBy?: ItemKind; // люк, который сначала нужно открыть ключом
  unlocked?: boolean;
  a: number;
  b: number;
  fa: number;
  fb: number;
  hidden: boolean;
  found: boolean;
  /** Бабка умеет пользоваться этим лазом (опущенная лестница на чердак, открытый люк в темницу) */
  grannyOk?: boolean;
}

export interface ExitDef {
  route: RouteId;
  needs: ItemKind[];
  edge: Edge;
  room: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  furn: number;
}

export interface SecretDef {
  needs: ItemKind[];
  room: number;
  level: number;
  x: number;
  z: number;
  furn: number;
  gateEdge: Edge;
  nx: number;
  nz: number;
}

export interface SafeDef {
  furn: number;
  room: number;
  code: string;
  opened: boolean;
  edgeKey: string;
  torchDecor: number;
  torchPulled: boolean;
}

export interface House {
  seed: string;
  mansion?: boolean; // часть 2: лесной особняк (3 этажа + подвал)
  full: boolean; // версия 1.1: двор, чердак, темница, станция и прочие тайные места
  v12: boolean; // версия 1.2: пёс во дворе, факел и сейф в темнице, потайной кирпич и канализация с плотом
  diffId: Difficulty['id'];
  w: number;
  h: number;
  levels: Level[];
  rooms: Room[];
  cellRoom: Int16Array;
  cellLevel: Int8Array;
  edges: Map<string, Edge>;
  furniture: Furn[];
  items: Item[];
  decor: Decor[];
  traps: TrapDef[];
  links: Link[];
  linkAt: Map<number, Link[]>;
  exits: ExitDef[];
  blocked: Uint8Array;
  creaky: Uint8Array;
  start: { x: number; z: number; yaw: number; cell: number };
  grannyCell: number;
  attempt: number;
  houseH: number;
  yard: { x0: number; z0: number; w: number; h: number } | null;
  yardRooms: number[];
  shedRoom: number;
  well: { x: number; z: number; room: number; furn: number; itemId: number } | null;
  secret: SecretDef | null;
  raft: { furn: number; room: number; level: number; x: number; z: number; nx: number; nz: number } | null;
  brickRoom: number;
  safeRoom: number;
  safe: SafeDef | null;
  fridge: { furn: number; edge: string; tx: number; tz: number; minSlide: number; maxSlide: number } | null;
}

export const ROOM_NAMES: Record<RoomType, string> = {
  hall: 'Коридор', bedroom: 'Твоя комната', granny: 'Спальня бабули', kitchen: 'Кухня', living: 'Зал',
  bath: 'Ванная', storage: 'Кладовка', study: 'Кабинет деда', sewing: 'Комната для вязания',
  secret: 'Тайник', guest: 'Гостевая', garage: 'Гараж', bhall: 'Подвальный коридор', cellar: 'Погреб',
  boiler: 'Котельная', workshop: 'Мастерская деда',
  attic: 'Чердак', dungeon: 'Темница', vault: 'Хранилище варенья', doll: 'Кукольная комната',
  station: 'Заброшенная станция', shed: 'Сарай', yard: 'Задний дворик',
  saferoom: 'Комната с сейфом', sewer: 'Земляной тоннель', river: 'Подземная река',
  // --- часть 2: лесной особняк ---
  m_foyer: 'Парадный вестибюль',
  m_hunting: 'Охотничий зал',
  m_ballroom: 'Бальный зал',
  m_gallery: 'Портретная галерея',
  m_greenhouse: 'Оранжерея',
  m_library: 'Готическая библиотека',
  m_dining: 'Рыцарский зал',
  m_alchemy: 'Лаборатория алхимика',
  m_clocktower: 'Башенные часы',
  m_crypt: 'Фамильный склеп',
  m_winevault: 'Винный погреб',
  m_armory: 'Оружейная палата',
  m_observatory: 'Обсерватория',
  m_mansard: 'Пыльная мансарда',
  m_terrace: 'Терраса на крыше',
  m_chamber: 'Покои графини',
  m_billiards: 'Бильярдный салон',
  m_secret: 'Тайник реликвий',
  m_catacombs: 'Катакомбы',
  m_bedroom: 'Викторианская спальня',
  m_corridor: 'Галерея особняка',
  m_laundry: 'Прачечная',
  m_roof: 'Крыша особняка',
  m_archive: 'Секретный архив', m_mirrorhall: 'Зеркальная галерея', m_ice: 'Соляной грот', m_lift: 'Камера лифта',
};

interface FurnSpec {
  w: number; d: number; h: number;
  container?: 'drawer' | 'door' | 'lid';
  cpos?: [number, number, number];
  surf?: [number, number, number];
  hide?: boolean;
}

export const FURN: Record<FurnType, FurnSpec> = {
  bed: { w: 2.0, d: 0.95, h: 0.55, surf: [0.4, 0.545, 0.05], hide: true },
  nightstand: { w: 0.55, d: 0.45, h: 0.6, container: 'drawer', surf: [0.12, 0.61, 0.05] },
  wardrobe: { w: 1.2, d: 0.62, h: 2.1, hide: true },
  dresser: { w: 1.1, d: 0.5, h: 0.9, container: 'drawer', surf: [0.3, 0.91, 0] },
  table: { w: 1.3, d: 0.85, h: 0.76, surf: [0.35, 0.79, 0.15] },
  sofa: { w: 1.9, d: 0.8, h: 0.85, surf: [-0.4, 0.535, 0.1] },
  armchair: { w: 0.85, d: 0.8, h: 0.9, surf: [0, 0.535, 0.1] },
  tv: { w: 1.1, d: 0.48, h: 1.1 },
  bookshelf: { w: 1.2, d: 0.35, h: 2.0 },
  counter: { w: 1.9, d: 0.6, h: 0.9, container: 'drawer', surf: [0.45, 0.91, 0.05] },
  fridge: { w: 0.72, d: 0.66, h: 1.75, container: 'door', cpos: [0, 0.98, 0.02] },
  stove: { w: 0.62, d: 0.6, h: 0.9 },
  bathtub: { w: 1.7, d: 0.75, h: 0.58, surf: [0.25, 0.2, 0] },
  sink: { w: 0.6, d: 0.45, h: 0.85 },
  toilet: { w: 0.45, d: 0.65, h: 0.8 },
  jars: { w: 1.6, d: 0.4, h: 1.9, surf: [0.5, 0.775, 0.05] },
  chest: { w: 1.0, d: 0.55, h: 0.55, container: 'lid', cpos: [0, 0.12, 0] },
  coatrack: { w: 1.0, d: 0.28, h: 1.9 },
  sewing: { w: 1.0, d: 0.5, h: 0.76, surf: [0.32, 0.78, 0.05] },
  plant: { w: 0.5, d: 0.5, h: 1.3 },
  desk: { w: 1.3, d: 0.6, h: 0.76, container: 'drawer', surf: [0.35, 0.78, 0] },
  clock: { w: 0.5, d: 0.3, h: 2.0 },
  boxes: { w: 0.9, d: 0.6, h: 0.8, surf: [0.24, 0.33, 0.03] },
  workbench: { w: 1.5, d: 0.6, h: 0.86, container: 'drawer', surf: [0.25, 0.87, 0.08] },
  barrel: { w: 0.7, d: 0.7, h: 0.95, surf: [0, 0.96, 0] },
  boiler: { w: 0.95, d: 0.9, h: 1.9 },
  stairs: { w: 1.7, d: 0.7, h: 2.9 },
  stairwell: { w: 1.7, d: 0.7, h: 0.95 },
  hatch: { w: 0.9, d: 0.9, h: 0.06 },
  ladder: { w: 0.6, d: 0.25, h: 2.9 },
  car: { w: 1.7, d: 3.4, h: 1.45 },
  mannequin: { w: 0.55, d: 0.55, h: 1.75 },
  pillory: { w: 1.7, d: 0.6, h: 1.15 },
  stonebunk: { w: 1.9, d: 0.85, h: 0.55, surf: [0.35, 0.57, 0.05] },
  bones: { w: 0.9, d: 0.55, h: 0.3 },
  well: { w: 1.45, d: 1.45, h: 1.1 },
  loco: { w: 2.0, d: 5.4, h: 2.7 },
  gbed: { w: 1.9, d: 0.9, h: 0.32 },
  scarecrow: { w: 0.9, d: 0.35, h: 1.9 },
  doghouse: { w: 1.0, d: 1.1, h: 1.05 },
  bench: { w: 1.6, d: 0.5, h: 0.9, surf: [0.4, 0.47, 0.05] },
  dollhouse: { w: 0.9, d: 0.52, h: 1.15 },
  dollshelf: { w: 1.35, d: 0.38, h: 1.95 },
  rockinghorse: { w: 0.95, d: 0.42, h: 0.82 },
  dolltea: { w: 1.2, d: 1.2, h: 0.72, surf: [0.18, 0.74, 0.1] },
  safe: { w: 0.92, d: 0.72, h: 1.28, container: 'door', cpos: [0, 0.56, 0.04] },
  raft: { w: 2.5, d: 3.4, h: 1.9 },
  mound: { w: 1.5, d: 1.2, h: 0.55 },
  // --- часть 2: мебель лесного особняка ---
  m_fireplace: { w: 1.6, d: 0.65, h: 1.45, surf: [0, 1.43, 0] },
  m_armor: { w: 0.75, d: 0.65, h: 1.95 },
  m_sarcophagus: { w: 2.1, d: 0.95, h: 0.85, container: 'lid', cpos: [0.25, 0.42, 0] },
  m_organ: { w: 1.8, d: 0.85, h: 2.3 },
  m_astrolabe: { w: 0.85, d: 0.85, h: 1.55 },
  m_cask: { w: 1.5, d: 1.4, h: 1.6, surf: [0, 1.56, 0] },
  m_cauldron: { w: 0.9, d: 0.9, h: 0.95, surf: [0, 0.78, 0] },
  m_draped: { w: 1.4, d: 1.0, h: 1.15, hide: true },
};

/**
 * Выдвижные ящики: размеры ящика, ниши в корпусе и фасада сведены в одну таблицу,
 * чтобы ни одна грань ящика никогда не совпадала с гранью корпуса (никакого мерцания).
 * fy — центр фасада относительно дна ящика.
 */
export interface DrawerSpec { dx: number; y0: number; dd: number; hSide: number; fy: number; fh: number; fw: number; bw: number; pull: number }
export const DRAWERS: Partial<Record<FurnType, DrawerSpec>> = {
  nightstand: { dx: 0, y0: 0.3, dd: 0.31, hSide: 0.12, fy: 0.107, fh: 0.238, fw: 0.52, bw: 0.4, pull: 0.24 },
  dresser: { dx: 0, y0: 0.5, dd: 0.36, hSide: 0.2, fy: 0.171, fh: 0.35, fw: 1.07, bw: 1.0, pull: 0.27 },
  counter: { dx: -0.62, y0: 0.64, dd: 0.42, hSide: 0.14, fy: 0.106, fh: 0.22, fw: 0.6, bw: 0.52, pull: 0.3 },
  desk: { dx: -0.42, y0: 0.47, dd: 0.42, hSide: 0.12, fy: 0.12, fh: 0.252, fw: 0.41, bw: 0.32, pull: 0.3 },
  workbench: { dx: -0.45, y0: 0.54, dd: 0.44, hSide: 0.12, fy: 0.1255, fh: 0.261, fw: 0.52, bw: 0.44, pull: 0.3 },
};
for (const k of Object.keys(DRAWERS) as FurnType[]) {
  const ds = DRAWERS[k]!;
  FURN[k].cpos = [ds.dx, ds.y0 + 0.06, 0];
}

const RECIPES: Record<RoomType, FurnType[]> = {
  hall: ['coatrack', 'plant', 'clock', 'nightstand', 'bookshelf'],
  bedroom: ['bed', 'wardrobe', 'nightstand', 'dresser', 'bookshelf', 'plant'],
  guest: ['bed', 'wardrobe', 'dresser', 'armchair', 'nightstand', 'plant', 'bookshelf'],
  granny: ['bed', 'wardrobe', 'dresser', 'sewing', 'nightstand', 'clock', 'chest'],
  kitchen: ['fridge', 'stove', 'counter', 'sink', 'counter', 'jars', 'dresser'],
  living: ['sofa', 'tv', 'bookshelf', 'armchair', 'dresser', 'clock', 'plant', 'wardrobe', 'bookshelf'],
  bath: ['bathtub', 'toilet', 'sink', 'dresser', 'boxes'],
  storage: ['jars', 'chest', 'boxes', 'jars', 'wardrobe', 'boxes', 'nightstand'],
  study: ['desk', 'bookshelf', 'armchair', 'bookshelf', 'chest', 'clock', 'wardrobe'],
  sewing: ['sewing', 'dresser', 'armchair', 'wardrobe', 'plant', 'chest', 'bookshelf'],
  secret: ['chest', 'jars', 'boxes', 'nightstand'],
  garage: ['workbench', 'barrel', 'boxes', 'chest', 'jars', 'barrel'],
  bhall: ['boxes', 'barrel'],
  cellar: ['jars', 'barrel', 'chest', 'boxes', 'jars', 'barrel'],
  boiler: ['boiler', 'boxes', 'chest', 'barrel', 'workbench'],
  workshop: ['workbench', 'chest', 'boxes', 'wardrobe', 'barrel', 'bookshelf'],
  attic: ['mannequin', 'chest', 'boxes', 'bed', 'mannequin', 'bookshelf', 'dresser', 'nightstand'],
  dungeon: ['stonebunk', 'pillory', 'barrel', 'chest', 'bones', 'boxes', 'desk'],
  vault: ['jars', 'jars', 'barrel', 'jars', 'chest', 'jars', 'boxes'],
  doll: ['dollshelf', 'dollhouse', 'rockinghorse', 'mannequin', 'chest', 'dollshelf', 'dresser'],
  station: ['boxes', 'barrel', 'workbench', 'chest', 'bookshelf', 'bench'],
  shed: ['workbench', 'boxes', 'barrel', 'jars', 'chest'],
  yard: [],
  saferoom: ['boxes', 'chest', 'barrel'],
  sewer: ['barrel', 'boxes', 'workbench', 'chest', 'jars', 'barrel'],
  river: [],
  // --- часть 2: лесной особняк ---
  m_foyer: ['m_fireplace', 'bench', 'm_armor', 'chest', 'plant'],
  m_hunting: ['table', 'armchair', 'chest', 'boxes', 'm_fireplace'],
  m_ballroom: ['sofa', 'armchair', 'm_organ', 'clock', 'table'],
  m_gallery: ['bench', 'sofa', 'm_armor', 'chest'],
  m_greenhouse: ['plant', 'bench', 'table'],
  m_library: ['bookshelf', 'desk', 'armchair', 'chest', 'clock'],
  m_dining: ['table', 'bench', 'm_armor', 'chest'],
  m_alchemy: ['workbench', 'm_cauldron', 'jars', 'boxes', 'desk'],
  m_clocktower: ['clock', 'boxes', 'workbench'],
  m_crypt: ['m_sarcophagus', 'bones', 'chest'],
  m_winevault: ['m_cask', 'barrel', 'boxes', 'jars'],
  m_armory: ['m_armor', 'chest', 'workbench', 'boxes'],
  m_observatory: ['m_astrolabe', 'desk', 'bookshelf', 'table'],
  m_mansard: ['m_draped', 'boxes', 'barrel', 'chest'],
  m_terrace: ['bench', 'table'],
  m_roof: ['chest'],
  m_archive: ['bookshelf', 'desk', 'chest', 'boxes'],
  m_mirrorhall: ['sofa', 'dresser', 'chest'],
  m_ice: ['barrel', 'boxes', 'chest'],
  m_lift: ['workbench', 'chest', 'boxes'],
  m_chamber: ['bed', 'nightstand', 'wardrobe', 'dresser', 'm_fireplace'],
  m_billiards: ['table', 'armchair', 'sofa', 'clock'],
  m_secret: ['chest', 'boxes', 'm_sarcophagus'],
  m_catacombs: ['m_cask', 'barrel', 'boxes', 'bones'],
  m_bedroom: ['bed', 'nightstand', 'wardrobe', 'dresser'],
  m_corridor: ['bench', 'm_armor', 'clock'],
  m_laundry: ['counter', 'sink', 'boxes'],
};

export const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W

export function edgeOf(x: number, z: number, d: number): string {
  if (d === 0) return `H${x},${z}`;
  if (d === 2) return `H${x},${z + 1}`;
  if (d === 3) return `V${x},${z}`;
  return `V${x + 1},${z}`;
}

/** Локальная система грани: x — вдоль стены, z — от комнаты a к комнате b */
export function edgeFrame(e: { o: 'V' | 'H'; cx: number; cz: number }) {
  if (e.o === 'H') return { x: (e.cx + 0.5) * CS, z: e.cz * CS, rotY: 0, tx: 1, tz: 0, nx: 0, nz: 1 };
  return { x: e.cx * CS, z: (e.cz + 0.5) * CS, rotY: Math.PI / 2, tx: 0, tz: -1, nx: 1, nz: 0 };
}

export function furnToWorld(f: { x: number; z: number; rot: number }, lx: number, lz: number): [number, number] {
  const a = (f.rot * Math.PI) / 2;
  const c = Math.cos(a), s = Math.sin(a);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

export function edgePass(e: Edge | undefined, who: 'player' | 'granny', nightmareHatches = false): boolean {
  if (!e) return true;
  switch (e.type) {
    case 'arch': case 'carpet': case 'door': case 'pass': return true;
    case 'shelf': case 'clockpass': case 'fridgepass': case 'torchpass': case 'brickpass':
    case 'statuepass': case 'fireplacepass': case 'mirrorpass': case 'paintingpass': case 'leverpass': case 'sealpass':
      return who === 'player' || e.open;
    case 'locked': return !e.locked;
    case 'vent': return who === 'player' || nightmareHatches;
    case 'grate': return (who === 'player' && !e.locked) || nightmareHatches;
    case 'boarded': return !e.locked;
    case 'earth': return who === 'player' && !e.locked;
    default: return false;
  }
}

/** Поиск в ширину по клеткам (бабка ходит по лестницам; в v1.2 на Кошмаре пролезает и через люки/лазы!) */
export function bfs(house: House, from: number, who: 'player' | 'granny', goal = -1) {
  const n = house.w * house.h;
  const dist = new Int16Array(n).fill(-1);
  const prev = new Int16Array(n).fill(-1);
  const q = [from];
  dist[from] = 0;
  const nightmareHatches = who === 'granny' && house.v12 && house.diffId === 'extreme';
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi];
    if (c === goal) break;
    const x = c % house.w, z = (c / house.w) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d][0], nz = z + DIRS[d][1];
      if (nx < 0 || nz < 0 || nx >= house.w || nz >= house.h) continue;
      const ni = nz * house.w + nx;
      if (dist[ni] >= 0 || house.cellRoom[ni] < 0) continue;
      if (who === 'granny' && house.blocked[ni] && ni !== goal) continue;
      if (who === 'granny' && house.rooms[house.cellRoom[ni]]?.type === 'river') continue;
      if (!edgePass(house.edges.get(edgeOf(x, z, d)), who, nightmareHatches)) continue;
      dist[ni] = dist[c] + 1;
      prev[ni] = c;
      q.push(ni);
    }
    const ls = house.linkAt.get(c);
    if (ls) for (const l of ls) {
      if (who === 'granny') {
        const ladder = l.kind === 'hatch' && !!l.grannyOk && l.found && (!l.lockedBy || l.unlocked);
        const nightmare = l.kind === 'hatch' && nightmareHatches && (!l.lockedBy || l.unlocked);
        if (l.kind !== 'stairs' && !ladder && !nightmare) continue;
      }
      const ni = l.a === c ? l.b : l.a;
      if (dist[ni] >= 0) continue;
      dist[ni] = dist[c] + 1;
      prev[ni] = c;
      q.push(ni);
    }
  }
  return { dist, prev };
}

function tryGen(seed: string, diff: Difficulty, size: SizeDef, floor2: boolean, full: boolean, v12: boolean, attempt: number): House | null {
  const rng = new RNG(`${seed}|${diff.id}|${size.id}|${floor2 ? 2 : 1}|${full ? 11 : 10}|${v12 ? 12 : 0}|${attempt}`);
  const YH = 6, SW = 3, SH = 2; // глубина двора и размер сарая, клеток

  // --- уровни: все лежат на общей сетке рядом, а рисуются каждый на своей высоте ---
  const levels: Level[] = [];
  let ox = 0;
  const addLevel = (kind: Level['kind'], name: string, w: number, h: number, y: number) => {
    levels.push({ id: levels.length, kind, name, ox, w, h, y, r: 0 });
    ox += w + GAP;
  };
  addLevel('ground', '1 этаж', size.w, size.h, 0);
  if (floor2) addLevel('upper', '2 этаж', size.w2, size.h2, FLOOR_Y);
  addLevel('base', 'Подвал', size.wb, size.hb, -FLOOR_Y);
  if (full) {
    addLevel('attic', 'Чердак', 7, 5, (floor2 ? 2 : 1) * FLOOR_Y);
    addLevel('dungeon', 'Темница', 6, v12 ? 7 : 5, -2.2 * FLOOR_Y);
    addLevel('vault', 'Хранилище варенья', 6, 5, -1.6 * FLOOR_Y);
    addLevel('station', 'Заброшенная станция', 14, 9, -3.6 * FLOOR_Y);
    if (v12) addLevel('sewer', 'Земляные тоннели', 14, 9, -4.6 * FLOOR_Y);
  }
  const L0 = levels[0];
  const houseH = L0.h;
  const W = ox - GAP, H = Math.max(houseH + (full ? YH : 0), ...levels.map((l) => l.h));
  const byKind = (k: Level['kind']) => levels.find((l) => l.kind === k);
  const upperLv = byKind('upper');
  const topLv = upperLv ?? L0;
  const baseLv = byKind('base')!;
  const atticLv = byKind('attic'), dungeonLv = byKind('dungeon'), vaultLv = byKind('vault'), stationLv = byKind('station'), sewerLv = byKind('sewer');
  const isBase = (lv: number) => levels[lv].kind === 'base';
  const isHouseLv = (lv: number) => { const k = levels[lv].kind; return k === 'ground' || k === 'upper' || k === 'base'; };
  const isDomesticLv = (lv: number) => { const k = levels[lv].kind; return k === 'ground' || k === 'upper'; };

  const rooms: Room[] = [];
  const mk = (x: number, y: number, w: number, h: number, hall: boolean, level: number): Room => {
    const r: Room = {
      id: rooms.length, x, y, w, h, hall, level, type: hall ? 'hall' : 'guest', name: hall ? 'Коридор' : 'Гостевая',
      locked: false, secret: false, parent: -1, parentEdge: '', children: [], depth: 0, visited: false,
    };
    rooms.push(r);
    return r;
  };
  const split = (x: number, y: number, w: number, h: number, lv: number) => {
    const area = w * h;
    const canV = w >= 4, canH = h >= 4;
    const must = w > 3 && h > 3 ? true : w > 4 || h > 4 || area > 12;
    const want = must || (area > 9 && rng.chance(0.7)) || (area >= 8 && rng.chance(0.3));
    if (!want || (!canV && !canH)) { mk(x, y, w, h, false, lv); return; }
    let dir: 'V' | 'H';
    if (canV && canH) dir = w > h ? 'V' : h > w ? 'H' : rng.chance(0.5) ? 'V' : 'H';
    else dir = canV ? 'V' : 'H';
    if (dir === 'V') {
      const k = rng.int(2, w - 2);
      split(x, y, k, h, lv); split(x + k, y, w - k, h, lv);
    } else {
      const k = rng.int(2, h - 2);
      split(x, y, w, k, lv); split(x, y + k, w, h - k, lv);
    }
  };

  // --- планировки ---
  let platform: Room | null = null, coalRoom: Room | null = null, driverRoom: Room | null = null, depotRoom: Room | null = null, waitRoom: Room | null = null, ticketRoom: Room | null = null;
  let safeRoom: Room | null = null, cryptRoom: Room | null = null, brickRoom: Room | null = null;
  let riverRoom: Room | null = null, sewerEntryRoom: Room | null = null;
  const stationRooms: Room[] = [];
  const sewerRooms: Room[] = [];
  for (const L of levels) {
    if (L.kind === 'station') {
      L.r = 2;
      const add = (x: number, y: number, w: number, h: number, hall: boolean, name: string) => {
        const r = mk(L.ox + x, y, w, h, hall, L.id);
        r.type = 'station';
        r.name = name;
        stationRooms.push(r);
        return r;
      };
      ticketRoom = add(0, 0, 4, 2, false, 'Билетная касса');
      driverRoom = add(4, 0, 3, 2, false, 'Комната машиниста');
      add(7, 0, 3, 2, false, 'Стрелочная будка');
      coalRoom = add(10, 0, 4, 2, false, 'Угольный склад');
      add(0, 2, 14, 1, true, 'Северный тоннель');
      platform = add(0, 3, 14, 3, false, 'Перрон');
      add(0, 6, 14, 1, true, 'Южный тоннель');
      waitRoom = add(0, 7, 4, 2, false, 'Зал ожидания');
      depotRoom = add(4, 7, 4, 2, false, 'Депо');
      add(8, 7, 3, 2, false, 'Склад шпал');
      add(11, 7, 3, 2, false, 'Водокачка');
      continue;
    }
    if (L.kind === 'sewer') {
      // Земляные тоннели вокруг подземной реки: никаких дверей — только природные арки и земляные стены под лопату.
      // Открытые проходы сразу выводят на Северный и Южный берега реки к причалу с плотом.
      L.r = 2;
      const addS = (x: number, y: number, w: number, h: number, hall: boolean, name: string) => {
        const r = mk(L.ox + x, y, w, h, hall, L.id);
        r.type = 'sewer';
        r.name = name;
        sewerRooms.push(r);
        return r;
      };
      sewerEntryRoom = addS(0, 0, 4, 2, false, 'Земляной лаз');
      addS(4, 0, 4, 2, false, 'Корневой отнорок');
      addS(8, 0, 6, 2, false, 'Старая выработка');
      addS(0, 2, 14, 1, true, 'Северный тоннель');
      addS(0, 3, 1, 3, false, 'Западный берег');
      addS(1, 3, 13, 1, false, 'Северный берег');
      riverRoom = mk(L.ox + 1, 4, 13, 2, false, L.id);
      riverRoom.type = 'river';
      riverRoom.name = 'Подземная река';
      addS(0, 6, 14, 1, true, 'Южный тоннель');
      addS(0, 7, 4, 2, false, 'Нора смотрителя');
      addS(4, 7, 4, 2, false, 'Земляной склад');
      addS(8, 7, 6, 2, false, 'Тупик с ящиками');
      continue;
    }
    if (L.kind === 'dungeon') {
      // осмысленная планировка темницы: каменный коридор и 4 камеры (+ в v1.2 потайная комната с сейфом)
      L.r = 2;
      const addD = (x: number, y: number, w: number, h: number, hall: boolean, name: string) => {
        const rm = mk(L.ox + x, y, w, h, hall, L.id);
        rm.type = 'dungeon';
        rm.name = name;
        return rm;
      };
      addD(0, 0, 3, 2, false, 'Одиночная камера');
      addD(3, 0, 3, 2, false, 'Комната с колодками');
      addD(0, 2, 6, 1, true, 'Каменный коридор');
      addD(0, 3, 3, 2, false, 'Пост стражи');
      cryptRoom = addD(3, 3, 3, 2, false, 'Сырой склеп');
      if (v12) {
        brickRoom = addD(0, 5, 3, 2, false, 'Потайная комната');
        brickRoom.secret = true;
        safeRoom = addD(3, 5, 3, 2, false, 'Комната с сейфом');
        safeRoom.type = 'saferoom';
        safeRoom.secret = true;
      }
      continue;
    }
    const r = L.h >= 6 ? rng.int(2, L.h - 3) : rng.int(1, Math.max(1, L.h - 2));
    L.r = r;
    mk(L.ox, r, L.w, 1, true, L.id);
    const regions: [number, number, number, number][] = [];
    const band = (y0: number, hh: number, p: number) => {
      if (hh <= 0) return;
      if (L.h >= 6 && L.w >= 6 && rng.chance(p)) {
        const c = rng.int(2, L.w - 3);
        mk(L.ox + c, y0, 1, hh, true, L.id);
        regions.push([L.ox, y0, c, hh], [L.ox + c + 1, y0, L.w - c - 1, hh]);
      } else regions.push([L.ox, y0, L.w, hh]);
    };
    band(0, r, isBase(L.id) ? 0.25 : 0.7);
    band(r + 1, L.h - 1 - r, isBase(L.id) ? 0.2 : 0.55);
    for (const g of regions) split(g[0], g[1], g[2], g[3], L.id);
  }

  // --- задний двор прямо за южной стеной дома (тот же этаж, без потолка) ---
  let yardMain: Room | null = null, yardSide: Room | null = null, shed: Room | null = null, shedX = 0;
  if (full) {
    const shedLeft = rng.chance(0.5);
    shedX = shedLeft ? L0.ox : L0.ox + L0.w - SW;
    const lawnX = shedLeft ? L0.ox + SW : L0.ox;
    yardMain = mk(lawnX, houseH, L0.w - SW, YH, false, L0.id);
    yardSide = mk(shedX, houseH, SW, YH - SH, false, L0.id);
    shed = mk(shedX, houseH + YH - SH, SW, SH, false, L0.id);
    yardMain.type = 'yard'; yardMain.name = 'Задний дворик';
    yardSide.type = 'yard'; yardSide.name = 'Двор у сарая';
    shed.type = 'shed'; shed.name = 'Сарай';
  }
  const yardIds = new Set<number>(full ? [yardMain!.id, yardSide!.id, shed!.id] : []);
  const isYard = (id: number) => yardIds.has(id);
  const isStation = (id: number) => !!stationLv && rooms[id].level === stationLv.id;

  const cellRoom = new Int16Array(W * H).fill(-1);
  const cellLevel = new Int8Array(W * H).fill(-1);
  for (const rm of rooms) for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
    cellRoom[z * W + x] = rm.id;
    cellLevel[z * W + x] = rm.level;
  }
  const roomAt = (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= H ? -1 : cellRoom[z * W + x]);

  // --- грани ---
  const edges = new Map<string, Edge>();
  const addEdge = (o: 'V' | 'H', cx: number, cz: number, a: number, b: number) => {
    if (a === b) return;
    const key = `${o}${cx},${cz}`;
    edges.set(key, { key, o, cx, cz, type: 'wall', a, b, side: 1, open: false, locked: false, found: false });
  };
  for (let cz = 0; cz <= H; cz++) for (let cx = 0; cx < W; cx++) addEdge('H', cx, cz, roomAt(cx, cz - 1), roomAt(cx, cz));
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx <= W; cx++) addEdge('V', cx, cz, roomAt(cx - 1, cz), roomAt(cx, cz));
  const cellsOf = (e: Edge): [number, number, number, number] => (e.o === 'H' ? [e.cx, e.cz - 1, e.cx, e.cz] : [e.cx - 1, e.cz, e.cx, e.cz]);
  const isOpening = (e?: Edge) => !!e && e.type !== 'wall' && e.type !== 'window';
  const setE = (key: string, type: EdgeType, keyKind?: ItemKind) => {
    const e = edges.get(key);
    if (!e) return null;
    e.type = type;
    if (keyKind) { e.keyKind = keyKind; e.locked = true; }
    return e;
  };

  const pair = new Map<string, Edge[]>();
  for (const e of edges.values()) {
    if (e.a < 0 || e.b < 0) continue;
    const k = e.a < e.b ? `${e.a}-${e.b}` : `${e.b}-${e.a}`;
    if (!pair.has(k)) pair.set(k, []);
    pair.get(k)!.push(e);
  }
  const pairIds = (k: string) => k.split('-').map(Number) as [number, number];

  // --- связность деревом дверей внутри каждого уровня (двор, станция, канализация и потайные комнаты темницы — вручную) ---
  for (const lv of levels) {
    if (stationLv && lv.id === stationLv.id) continue;
    if (sewerLv && lv.id === sewerLv.id) continue;
    const local = rooms.filter((r) => r.level === lv.id && !isYard(r.id) && r !== safeRoom && r !== brickRoom).map((r) => r.id);
    if (!local.length) continue;
    const localSet = new Set(local);
    const halls = local.filter((id) => rooms[id].hall);
    const connected = new Set<number>(halls.length ? halls : [local[0]]);
    for (const [k, es] of pair) {
      const [a, b] = pairIds(k);
      if (localSet.has(a) && localSet.has(b) && rooms[a].hall && rooms[b].hall) es[0].type = 'arch';
    }
    let guard = 0;
    while (connected.size < local.length && guard++ < 400) {
      const cands: { from: number; to: number; es: Edge[] }[] = [];
      for (const [k, es] of pair) {
        const [a, b] = pairIds(k);
        if (!localSet.has(a) || !localSet.has(b)) continue;
        if (connected.has(a) === connected.has(b)) continue;
        cands.push(connected.has(a) ? { from: a, to: b, es } : { from: b, to: a, es });
      }
      if (!cands.length) return null;
      const c = rng.weighted(cands, (q) => (rooms[q.from].hall ? 3 : rooms[q.from].depth === 1 ? 2 : 1.2));
      const e = rng.pick(c.es);
      e.type = 'door';
      const to = rooms[c.to], from = rooms[c.from];
      to.parent = from.id;
      to.parentEdge = e.key;
      to.depth = from.hall ? 1 : from.depth + 1;
      from.children.push(to.id);
      connected.add(to.id);
    }
    if (connected.size < local.length) return null;
  }

  // --- станция: двери, широкие арки на перрон, ворота тоннеля ---
  if (full) {
    const S = stationLv!.ox;
    for (const x of [1, 5, 8, 12]) setE(`H${S + x},2`, 'door');
    for (const x of [2, 7, 11]) { setE(`H${S + x},3`, 'arch'); setE(`H${S + x},6`, 'arch'); }
    for (const x of [1, 5, 9, 12]) setE(`H${S + x},7`, 'door');
    const railGate = setE(`V${S + 14},4`, 'railgate');
    if (!railGate) return null;
  }

  // --- v1.2: земляные тоннели (без дверей: открытые арки к берегам реки, проходы и земляные стены под лопату) ---
  if (v12 && sewerLv) {
    const S = sewerLv.ox;
    const eH = (x: number, z: number, t: EdgeType) => { const e = setE(`H${S + x},${z}`, t); if (e && t === 'earth') e.locked = true; return e; };
    const eV = (x: number, z: number, t: EdgeType) => { const e = setE(`V${S + x},${z}`, t); if (e && t === 'earth') e.locked = true; return e; };
    // северная часть тоннелей
    eH(2, 2, 'arch');   // Земляной лаз -> Северный тоннель
    eH(5, 2, 'earth');  // Корневой отнорок -> Северный тоннель (прокопать)
    eH(10, 2, 'arch');  // Старая выработка -> Северный тоннель (без двери)
    eV(4, 0, 'earth');  // Земляной лаз -> Корневой отнорок (прокопать)
    eV(8, 0, 'earth');  // Корневой отнорок -> Старая выработка (прокопать)
    // открытые проходы прямо к реке и обоим берегам (чтобы сразу видеть реку и причал с плотом)
    eH(0, 3, 'arch');   // Северный тоннель -> Западный берег
    eH(0, 6, 'arch');   // Западный берег -> Южный тоннель
    eH(2, 3, 'arch');   // Северный тоннель -> Северный берег
    eH(10, 3, 'arch');  // Северный тоннель -> Северный берег (восточный спуск)
    // открытые берега вдоль реки — без глухих стен, чтобы река и плот хорошо просматривались с обоих берегов
    for (let x = 1; x <= 13; x++) { eH(x, 4, 'pass'); eH(x, 6, 'pass'); }
    eV(1, 4, 'pass'); eV(1, 5, 'pass');
    // южная часть тоннелей (только арки и земляные стены, без дверей)
    eH(1, 7, 'arch');   // Южный тоннель -> Нора смотрителя
    eH(5, 7, 'earth');  // Земляной склад -> Южный тоннель (прокопать)
    eH(10, 7, 'arch');  // Тупик с ящиками -> Южный тоннель (без двери)
    eV(4, 7, 'earth');  // Нора смотрителя -> Земляной склад (прокопать)
    eV(8, 7, 'earth');  // Земляной склад -> Тупик с ящиками (прокопать)
    // широкий речной выход на восток (2 клетки в ширину, без столба посередине)
    const riverPass = eV(14, 4, 'riverpass');
    if (!riverPass || !eV(14, 5, 'riverpass')) return null;
  }

  // --- двор: газон и площадка соединены, у сарая дверь на ключ ---
  if (full) {
    const shedLeft = shedX === L0.ox;
    const passX = shedLeft ? shedX + SW : shedX;
    for (let z = houseH; z < houseH + YH - SH; z++) setE(`V${passX},${z}`, 'pass');
    const shedDoor = setE(`H${shedX + 1},${houseH + YH - SH}`, 'locked', 'shed_key');
    if (!shedDoor) return null;
    shed!.parent = yardSide!.id;
    shed!.parentEdge = shedDoor.key;
    yardSide!.parent = yardMain!.id;
  }

  // --- выходы: входная дверь (запад/восток) и подземный ход в подвале ---
  const exitEdge = edges.get(`V${rng.chance(0.5) ? L0.ox : L0.ox + L0.w},${L0.r}`);
  const tunnelEdge = edges.get(`V${baseLv.ox + (rng.chance(0.5) ? 0 : baseLv.w)},${baseLv.r}`);
  if (!exitEdge || !tunnelEdge) return null;
  exitEdge.type = 'exit';
  tunnelEdge.type = 'tunnel';

  // --- стартовая комната ---
  const housePlain = rooms.filter((q) => !q.hall && isHouseLv(q.level) && !isYard(q.id));
  const domestic = housePlain.filter((q) => isDomesticLv(q.level));
  const leaves = domestic.filter((q) => q.children.length === 0);
  let startC = leaves.filter((q) => q.w * q.h >= 4);
  if (!startC.length) return null;
  // взвешенный выбор: верхний этаж чаще, но не всегда — так сиды разнообразнее
  const start = rng.weighted(startC, (q) => (q.level === topLv.id ? 2.4 : 1));
  const anc = new Set<number>();
  for (let c = start.id; c >= 0; c = rooms[c].parent) anc.add(c);

  // --- гараж (только наружная стена дома, не во двор) ---
  const gc: { room: Room; edge: Edge; c1: number; c2: number }[] = [];
  for (const e of edges.values()) {
    if (e.type !== 'wall' || (e.a < 0) === (e.b < 0)) continue;
    const rid = e.a < 0 ? e.b : e.a;
    const rm = rooms[rid];
    if (rm.hall || rm.level !== L0.id || isYard(rid) || anc.has(rid) || rm.w < 2 || rm.h < 2) continue;
    const [ax, az, bx, bz] = cellsOf(e);
    const inw = e.a < 0 ? 1 : -1;
    const c1x = e.a < 0 ? bx : ax, c1z = e.a < 0 ? bz : az;
    const c2x = c1x + (e.o === 'V' ? inw : 0), c2z = c1z + (e.o === 'H' ? inw : 0);
    if (roomAt(c2x, c2z) !== rid) continue;
    let ok = true;
    for (const [x, z] of [[c1x, c1z], [c2x, c2z]]) for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) ok = false;
    if (ok) gc.push({ room: rm, edge: e, c1: c1z * W + c1x, c2: c2z * W + c2x });
  }
  if (!gc.length) return null;
  const garage = rng.pick(gc);
  garage.edge.type = 'garage';
  const touchesCar = (e: Edge) => {
    const [ax, az, bx, bz] = cellsOf(e);
    const ca = az * W + ax, cb = bz * W + bx;
    return ca === garage.c1 || ca === garage.c2 || cb === garage.c1 || cb === garage.c2;
  };

  // --- запертые комнаты ---
  const nLocks = Math.min(KEY_KINDS.length, diff.locks + size.locks);
  const subSize = (id: number): number => 1 + rooms[id].children.reduce((s, c) => s + subSize(c), 0);
  let lockC = housePlain.filter((q) => !anc.has(q.id) && subSize(q.id) <= 3 && q !== garage.room);
  if (lockC.length < nLocks && attempt < 60) return null;
  if (lockC.length < 2) return null;
  const lockedRooms: Room[] = [];
  for (let i = 0; i < nLocks && lockC.length; i++) {
    const q = rng.weighted(lockC, (p) => (p.children.length === 0 ? 3 : 1));
    q.locked = true;
    const e = edges.get(q.parentEdge)!;
    e.type = 'locked';
    e.locked = true;
    lockedRooms.push(q);
    lockC = lockC.filter((p) => p !== q);
  }
  const zoneOf = (id: number): number => {
    for (let c = id; c >= 0; c = rooms[c].parent) if (rooms[c].locked) return c;
    return -1;
  };
  lockedRooms.sort((p, q) => p.depth - q.depth);
  lockedRooms.forEach((q, i) => { edges.get(q.parentEdge)!.keyKind = KEY_KINDS[i]; });

  // --- маленькие тайники за ковром и книжным шкафом ---
  const nSecret = diff.secretRooms + size.secret;
  let secC = housePlain.filter((q) => q !== start && !q.locked && q !== garage.room && q.children.length === 0);
  if (secC.length < nSecret && attempt < 60) return null;
  const secretRooms: Room[] = [];
  for (let i = 0; i < nSecret && secC.length; i++) {
    const q = rng.weighted(secC, (p) => 1 / (p.w * p.h));
    q.secret = true;
    const e = edges.get(q.parentEdge)!;
    e.type = rng.chance(0.6) ? 'shelf' : 'carpet';
    e.side = e.a === q.parent ? -1 : 1;
    secretRooms.push(q);
    secC = secC.filter((p) => p !== q);
  }

  // --- задняя дверь из дома во двор (в южной наружной стене) ---
  let backDoor: Edge | null = null, backCell = -1;
  if (full) {
    const backC: { e: Edge; score: number }[] = [];
    for (let x = L0.ox; x < L0.ox + L0.w; x++) {
      const e = edges.get(`H${x},${houseH}`);
      if (!e || e.type !== 'wall' || e.a < 0 || !isYard(e.b) || rooms[e.b].type !== 'yard') continue;
      const q = rooms[e.a];
      if (q.secret || q.locked || zoneOf(q.id) !== -1 || q === garage.room || touchesCar(e)) continue;
      backC.push({ e, score: (q.hall ? 3 : 1) + (q.type === 'kitchen' ? 1 : 0) + rng.next() });
    }
    if (!backC.length) return null;
    backC.sort((p, q) => q.score - p.score);
    backDoor = backC[0].e;
    backDoor.type = 'door';
    yardMain!.parentEdge = backDoor.key;
    backCell = houseH * W + backDoor.cx;
  }

  // --- дополнительные проходы, доски и винтовые люки — только внутри дома ---
  const inHouse = (id: number) => isHouseLv(rooms[id].level) && !isYard(id);
  const extraC: Edge[][] = [];
  for (const [k, es] of pair) {
    const [a, b] = pairIds(k);
    if (!inHouse(a) || !inHouse(b)) continue;
    if (rooms[a].hall && rooms[b].hall) continue;
    if (rooms[a].secret || rooms[b].secret) continue;
    if (zoneOf(a) !== zoneOf(b)) continue;
    if (es.some((e) => e.type !== 'wall')) continue;
    const free = es.filter((e) => !touchesCar(e));
    if (free.length) extraC.push(free);
  }
  rng.shuffle(extraC);
  const nExtra = diff.extra + 3;
  let ventCount = 0;
  for (let i = 0; i < nExtra && i < extraC.length; i++) {
    const e = rng.pick(extraC[i]);
    const hallish = rooms[e.a].hall || rooms[e.b].hall;
    const cellar = isBase(rooms[e.a].level);
    const t = rng.next();
    e.type = hallish || cellar ? (t < 0.6 ? 'vent' : 'door') : t < 0.42 ? 'vent' : t < 0.78 ? 'carpet' : 'door';
    if (i === 0 && ventCount === 0) e.type = 'vent';
    if (e.type === 'vent') ventCount++;
  }
  const specialCandidates = (filter: (rm: Room) => boolean) => {
    const res: Edge[][] = [];
    for (const [k, es] of pair) {
      const [a, b] = pairIds(k);
      if (!inHouse(a) || !inHouse(b)) continue;
      if (rooms[a].secret || rooms[b].secret) continue;
      if (!filter(rooms[a]) || !filter(rooms[b])) continue;
      if (es.some((e) => e.type !== 'wall' || touchesCar(e))) continue;
      res.push(es);
    }
    return rng.shuffle(res);
  };
  const nSpecial = size.id === 'small' ? 2 : size.id === 'medium' ? 3 : 4;
  const boardPool = specialCandidates((r) => r.type !== 'garage');
  for (let i = 0; i < nSpecial && i < boardPool.length; i++) {
    const e = rng.pick(boardPool[i]);
    e.type = 'boarded';
    e.locked = true;
  }
  const gratePool = specialCandidates(() => true);
  for (let i = 0; i < nSpecial && i < gratePool.length; i++) {
    const e = rng.pick(gratePool[i]);
    e.type = 'grate';
    e.locked = true;
  }

  // --- окна: наружу и во двор (жилые этажи и чердак) ---
  for (const rm of rooms) {
    if (rm.secret || isYard(rm.id) || (!isDomesticLv(rm.level) && !(full && rm.level === atticLv!.id))) continue;
    const out: Edge[] = [];
    for (const e of edges.values()) {
      if (e.type !== 'wall' || (e.a !== rm.id && e.b !== rm.id)) continue;
      const o = e.a === rm.id ? e.b : e.a;
      if (o < 0 || (isYard(o) && rooms[o].type === 'yard' && e.a === rm.id)) out.push(e);
    }
    rng.shuffle(out);
    const max = rm.hall ? out.length : rm.w * rm.h >= 6 ? 2 : 1;
    for (let i = 0; i < out.length && i < max; i++) if (rm.hall || rng.chance(0.88)) out[i].type = 'window';
  }

  // --- типы и имена комнат ---
  const typed = new Set<number>();
  const setType = (q: Room, t: RoomType) => { q.type = t; typed.add(q.id); };
  setType(start, 'bedroom');
  setType(garage.room, 'garage');
  for (const q of secretRooms) setType(q, 'secret');
  const baseDeck = rng.shuffle<RoomType>(['cellar', 'boiler', 'workshop']);
  let bi = 0;
  for (const q of housePlain) if (!typed.has(q.id) && isBase(q.level)) setType(q, baseDeck[bi++ % baseDeck.length]);
  const lockTypes = rng.shuffle<RoomType>(['storage', 'study', 'sewing']);
  let li = 0;
  for (const q of lockedRooms) if (!typed.has(q.id)) { setType(q, li === 0 ? 'granny' : lockTypes[(li - 1) % lockTypes.length]); li++; }
  const others = housePlain.filter((q) => !typed.has(q.id)).sort((p, q) => p.level - q.level || q.w * q.h - p.w * p.h);
  const head = others.slice(0, 3), tail = rng.shuffle(others.slice(3));
  const deck: RoomType[] = ['living', 'kitchen', 'bath', ...rng.shuffle<RoomType>(['guest', 'sewing', 'study', 'storage', 'guest', 'bath', 'study', 'storage', 'guest'])];
  [...head, ...tail].forEach((q, i) => { q.type = deck[i % deck.length]; });
  // гарантируем хотя бы одну настоящую кухню, но никогда не превращаем в неё стартовую спальню
  if (!domestic.some((q) => q.type === 'kitchen')) {
    const kitchenC = domestic.filter((q) => q !== start && q !== garage.room && !q.locked && !q.secret && q.children.length === 0 && q.w * q.h >= 4);
    if (kitchenC.length) setType(rng.pick(kitchenC), 'kitchen');
  }
  for (const q of rooms) {
    if (isYard(q.id) || isStation(q.id)) continue;
    if (isHouseLv(q.level)) {
      if (q.hall && isBase(q.level)) q.type = 'bhall';
      q.name = ROOM_NAMES[q.type];
    }
  }
  if (full) {
    const nameLevel = (lv: Level, type: RoomType, names: string[], hallName: string) => {
      let i = 0;
      for (const q of rooms) if (q.level === lv.id) { q.type = type; q.name = q.hall ? hallName : names[i++ % names.length]; }
    };
    nameLevel(atticLv!, 'attic', ['Пыльная мансарда', 'Комната с манекенами', 'Чердачный склад', 'Уголок старых вещей', 'Под стропилами'], 'Чердачный проход');
    nameLevel(vaultLv!, 'vault', ['Малиновый погреб', 'Комната компотов', 'Закрома бабули', 'Огуречный зал', 'Хранилище варенья'], 'Варенная галерея');
  }

  // --- мебель ---
  const furniture: Furn[] = [];
  const blocked = new Uint8Array(W * H);
  const used = new Set<number>();
  const slotFurn = new Map<string, Furn>();
  const hasOpening = (x: number, z: number, except?: Edge) => {
    for (let d = 0; d < 4; d++) {
      const e = edges.get(edgeOf(x, z, d));
      if (e === except) continue;
      if (isOpening(e)) return true;
    }
    return false;
  };
  const wallSides = (x: number, z: number) => {
    const res: number[] = [];
    for (let d = 0; d < 4; d++) if (edges.get(edgeOf(x, z, d))?.type === 'wall') res.push(d);
    return res;
  };
  const ROT_BY_SIDE = [0, 3, 2, 1];
  const mkFurn = (type: FurnType, x: number, z: number, rot: number, room: number): Furn => {
    const sp = FURN[type];
    const f: Furn = { id: furniture.length, type, x, z, rot, w: sp.w, d: sp.d, h: sp.h, room, opened: false, item: -1, variant: rng.int(0, 999), link: -1, locked: false };
    furniture.push(f);
    return f;
  };
  const place = (type: FurnType, x: number, z: number, d: number, room: number, slide = true): Furn => {
    const sp = FURN[type];
    const cx = (x + 0.5) * CS, cz = (z + 0.5) * CS;
    const off = CS / 2 - WT / 2 - 0.03 - sp.d / 2;
    const sl = slide ? (rng.next() - 0.5) * Math.max(0, CS - sp.w - 0.6) * 0.8 : 0;
    const f = mkFurn(type, cx + DIRS[d][0] * off + (d % 2 === 0 ? sl : 0), cz + DIRS[d][1] * off + (d % 2 === 1 ? sl : 0), ROT_BY_SIDE[d], room);
    slotFurn.set(`${z * W + x}:${d}`, f);
    return f;
  };
  const slotsOfRoom = (rm: Room, needWall: boolean) => {
    const res: { x: number; z: number; d: number; room: number }[] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const c = z * W + x;
      if (used.has(c) || blocked[c] || cellRoom[c] !== rm.id) continue;
      if (needWall) {
        if (hasOpening(x, z)) continue;
        const ws = wallSides(x, z);
        if (!ws.length) continue;
        res.push({ x, z, d: rng.pick(ws), room: rm.id });
      } else if (!hasOpening(x, z)) res.push({ x, z, d: rng.int(0, 3), room: rm.id });
    }
    return res;
  };
  const rootOpen = (q: Room) => !q.locked && !q.secret && q !== garage.room && zoneOf(q.id) === -1 && !isYard(q.id);

  // ========== ХРАНИЛИЩЕ ВАРЕНЬЯ: холодильник, который отталкивают телом -> маленькая комната с лестницей -> подземное хранилище ==========
  let vaultEdge: Edge | null = null, fridgeFurn: Furn | null = null, vaultEntryRoom: Room | null = null;
  let fridgeInfo: { tx: number; tz: number; minSlide: number; maxSlide: number } | null = null;
  if (full) {
    const cands: { e: Edge; host: Room; vault: Room; kx: number; kz: number; d: number; leftOk: boolean; rightOk: boolean; score: number }[] = [];
    for (const [k, es] of pair) {
      const [a, b] = pairIds(k);
      const ra = rooms[a], rb = rooms[b];
      for (const e of es) {
        for (const [host, vr] of [[ra, rb], [rb, ra]] as [Room, Room][]) {
          if (!isDomesticLv(host.level) || host.hall || host.secret || host.locked || isYard(host.id)) continue;
          if (host === start || host === garage.room) continue;
          if (vr.hall || vr.secret || vr.locked || vr.children.length || isYard(vr.id) || !isDomesticLv(vr.level)) continue;
          if (vr === start || vr === garage.room || touchesCar(e)) continue;
          if (e.type !== 'wall') continue;
          const [ax, az, bx, bz] = cellsOf(e);
          const hostSide = e.a === host.id;
          const kx = hostSide ? ax : bx, kz = hostSide ? az : bz;
          const kc = kz * W + kx;
          if (used.has(kc) || blocked[kc] || cellRoom[kc] !== host.id) continue;
          if (hasOpening(kx, kz, e)) continue;
          const d = e.o === 'H' ? (hostSide ? 2 : 0) : (hostSide ? 1 : 3);
          const fr = edgeFrame(e);
          // ось вдоль стены: (fr.tx, fr.tz) -> (1,0) для H, (0,-1) для V
          const checkSide = (sgn: number) => {
            const sx = kx + fr.tx * sgn, sz = kz + fr.tz * sgn;
            const sc = sz * W + sx;
            return sx >= 0 && sz >= 0 && sx < W && sz < H && cellRoom[sc] === host.id && !used.has(sc) && !blocked[sc] && !hasOpening(sx, sz);
          };
          const leftOk = checkSide(-1), rightOk = checkSide(1);
          if (!leftOk && !rightOk) continue;
          cands.push({ e, host, vault: vr, kx, kz, d, leftOk, rightOk, score: (host.type === 'kitchen' ? 6 : 1) + (vr.w * vr.h <= 6 ? 2 : 0) + (leftOk && rightOk ? 1 : 0) + rng.next() });
        }
      }
    }
    if (!cands.length) return null;
    // холодильник, за которым прячется хранилище варенья, стоит только на кухне
    const kitchenCands = cands.filter((c) => c.host.type === 'kitchen').sort((p, q) => q.score - p.score);
    let c0: (typeof cands)[number];
    if (kitchenCands.length) {
      c0 = kitchenCands[0];
    } else {
      // фолбэк больше никогда не трогает стартовую комнату
      const anyCand = [...cands].filter((c) => c.host !== start).sort((p, q) => q.score - p.score)[0];
      if (!anyCand) return null;
      setType(anyCand.host, 'kitchen');
      anyCand.host.name = ROOM_NAMES.kitchen;
      c0 = anyCand;
    }
    vaultEdge = c0.e;
    vaultEdge.type = 'fridgepass';
    const vr = c0.vault;
    const old = edges.get(vr.parentEdge);
    if (old && old.type !== 'wall') { old.type = 'wall'; old.locked = false; old.keyKind = undefined; }
    rooms[vr.parent].children = rooms[vr.parent].children.filter((id) => id !== vr.id);
    vr.secret = true;
    vr.parent = c0.host.id;
    vr.parentEdge = vaultEdge.key;
    c0.host.children.push(vr.id);
    setType(vr, 'storage');
    vr.name = 'Потайной спуск';
    vaultEntryRoom = vr;
    secretRooms.push(vr);
    // Маленькая комната перед хранилищем: единственный выход — за холодильником.
    for (const [edgeKey, edgeList] of pair) {
      const [ra, rb] = pairIds(edgeKey);
      if (ra !== vr.id && rb !== vr.id) continue;
      for (const edge of edgeList) {
        if (edge.key === vaultEdge.key) continue;
        edge.type = 'wall';
        edge.locked = false;
        edge.keyKind = undefined;
      }
    }
    vr.children = [];
    fridgeFurn = place('fridge', c0.kx, c0.kz, c0.d, c0.host.id, false);
    fridgeFurn.pushable = true;
    const fr = edgeFrame(vaultEdge);
    fridgeInfo = { tx: fr.tx, tz: fr.tz, minSlide: c0.leftOk ? -1.15 : -0.2, maxSlide: c0.rightOk ? 1.15 : 0.2 };
    used.add(c0.kz * W + c0.kx);
    if (c0.leftOk) used.add((c0.kz - fr.tz) * W + (c0.kx - fr.tx));
    if (c0.rightOk) used.add((c0.kz + fr.tz) * W + (c0.kx + fr.tx));
  }

  // ========== КУКОЛЬНАЯ КОМНАТА: тайная комната за старинными часами (настоящий проход) ==========
  if (full) {
    const cands: { e: Edge; host: Room; doll: Room; score: number }[] = [];
    for (const [k, es] of pair) {
      const [a, b] = pairIds(k);
      const ra = rooms[a], rb = rooms[b];
      for (const e of es) {
        for (const [host, dr] of [[ra, rb], [rb, ra]] as [Room, Room][]) {
          if (!isDomesticLv(host.level) || host.hall || host.secret || host.locked || isYard(host.id)) continue;
          if (dr.hall || dr.secret || dr.locked || dr.children.length || isYard(dr.id) || !isDomesticLv(dr.level)) continue;
          if (dr === start || dr === garage.room || host === garage.room || touchesCar(e)) continue;
          if (e.type !== 'wall') continue;
          cands.push({ e, host, doll: dr, score: (host.type === 'living' || host.type === 'study' ? 2 : 1) + rng.next() });
        }
      }
    }
    cands.sort((p, q) => q.score - p.score);
    if (!cands.length) return null;
    const c0 = cands[0];
    c0.e.type = 'clockpass';
    c0.e.side = c0.e.a === c0.host.id ? -1 : 1;
    const dr = c0.doll;
    const old = edges.get(dr.parentEdge);
    if (old && old.type !== 'wall') { old.type = 'wall'; old.locked = false; old.keyKind = undefined; }
    rooms[dr.parent].children = rooms[dr.parent].children.filter((id) => id !== dr.id);
    dr.secret = true;
    dr.parent = c0.host.id;
    dr.parentEdge = c0.e.key;
    c0.host.children.push(dr.id);
    setType(dr, 'doll');
    dr.name = rng.pick(['Кукольная комната', 'Детская', 'Мастерская кукол', 'Театр кукол', 'Кукольный склад']);
    secretRooms.push(dr);
    // Кукольная комната доступна только через секретный проход за часами.
    for (const [edgeKey, edgeList] of pair) {
      const [ra, rb] = pairIds(edgeKey);
      if (ra !== dr.id && rb !== dr.id) continue;
      for (const edge of edgeList) {
        if (edge.key === c0.e.key) continue;
        edge.type = 'wall';
        edge.locked = false;
        edge.keyKind = undefined;
      }
    }
    dr.children = [];
  }

  // ========== v1.2: ТЕМНИЦА -> ПОТАЙНАЯ КОМНАТА ЗА ОБЫЧНЫМ КИРПИЧОМ, В ПОЛУ ЛЮК В КАНАЛИЗАЦИЮ ==========
  let brickEdge: Edge | null = null;
  let brickSpot: { x: number; z: number; rot: number; room: number } | null = null;
  if (v12 && dungeonLv && brickRoom) {
    const guardId = roomAt(dungeonLv.ox, 3);
    if (guardId < 0) return null;
    brickEdge = setE(`H${dungeonLv.ox + 1},5`, 'brickpass');
    if (!brickEdge) return null;
    setE(`H${dungeonLv.ox},5`, 'wall');
    setE(`H${dungeonLv.ox + 2},5`, 'wall');
    brickRoom.parent = guardId;
    brickRoom.parentEdge = brickEdge.key;
    rooms[guardId].children.push(brickRoom.id);
    secretRooms.push(brickRoom);
    // Потайной кирпич: случайное место на одной из стен Поста стражи, но НЕ над дверью в потайную комнату
    const wallSpotCands: { x: number; z: number; d: number }[] = [];
    for (let z = 3; z <= 4; z++) for (let x = dungeonLv.ox; x <= dungeonLv.ox + 2; x++) {
      const c = z * W + x;
      if (cellRoom[c] !== guardId || used.has(c)) continue;
      const sides: number[] = [];
      for (let d = 0; d < 4; d++) {
        const ed = edges.get(edgeOf(x, z, d));
        if (ed?.type === 'wall') sides.push(d);
      }
      if (sides.length) wallSpotCands.push({ x, z, d: rng.pick(sides) });
    }
    if (!wallSpotCands.length) return null;
    const bSpot = rng.pick(wallSpotCands);
    used.add(bSpot.z * W + bSpot.x);
    const offB = CS / 2 - WT / 2 - 0.04;
    brickSpot = {
      x: (bSpot.x + 0.5) * CS + DIRS[bSpot.d][0] * offB,
      z: (bSpot.z + 0.5) * CS + DIRS[bSpot.d][1] * offB,
      rot: ROT_BY_SIDE[bSpot.d],
      room: guardId,
    };
  }

  // ========== v1.2: ТЕМНИЦА -> ПОТАЙНАЯ КОМНАТА С СЕЙФОМ (открывается опусканием факела) ==========
  let torchEdge: Edge | null = null;
  let torchSpot: { x: number; z: number; rot: number; room: number } | null = null;
  let safeF: Furn | null = null;
  if (v12 && dungeonLv && cryptRoom && safeRoom) {
    torchEdge = setE(`H${dungeonLv.ox + 4},5`, 'torchpass');
    if (!torchEdge) return null;
    setE(`H${dungeonLv.ox + 3},5`, 'wall');
    setE(`H${dungeonLv.ox + 5},5`, 'wall');
    // Потайной факел: случайная свободная стена Сырого склепа (внешне не отличается от остальных факелов)
    const torchCands: { x: number; z: number; d: number }[] = [];
    for (let z = cryptRoom.y; z < cryptRoom.y + cryptRoom.h; z++) for (let x = cryptRoom.x; x < cryptRoom.x + cryptRoom.w; x++) {
      const c = z * W + x;
      if (cellRoom[c] !== cryptRoom.id || used.has(c) || blocked[c]) continue;
      const sides: number[] = [];
      for (let d = 0; d < 4; d++) if (edges.get(edgeOf(x, z, d))?.type === 'wall') sides.push(d);
      if (sides.length) torchCands.push({ x, z, d: rng.pick(sides) });
    }
    if (!torchCands.length) return null;
    const tp = rng.pick(torchCands);
    used.add(tp.z * W + tp.x);
    const off = CS / 2 - WT / 2 - 0.025;
    torchSpot = {
      x: (tp.x + 0.5) * CS + DIRS[tp.d][0] * off,
      z: (tp.z + 0.5) * CS + DIRS[tp.d][1] * off,
      rot: ROT_BY_SIDE[tp.d],
      room: cryptRoom.id,
    };
    // Сейф стоит в центре восточной стены секретной комнаты, лицом прямо к входу
    const sx = dungeonLv.ox + 5, sz = 5;
    used.add(sz * W + sx);
    safeF = place('safe', sx, sz, 1, safeRoom.id, false);
  }

  // машина в гараже
  const gfr = edgeFrame(garage.edge);
  const gin = garage.edge.a < 0 ? 1 : -1;
  const outX = -gfr.nx * gin, outZ = -gfr.nz * gin;
  const car = mkFurn('car', gfr.x - outX * 2.05, gfr.z - outZ * 2.05, outZ > 0 ? 0 : outX > 0 ? 1 : outZ < 0 ? 2 : 3, garage.room.id);
  blocked[garage.c1] = blocked[garage.c2] = 1;
  if (backCell >= 0) used.add(backCell);

  // лестницы между этажами
  const links: Link[] = [];
  const hallSlot = (lv: number) => {
    const res: { x: number; z: number; d: number; room: number; open: number }[] = [];
    for (const rm of rooms) {
      if (!rm.hall || rm.level !== lv) continue;
      for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
        if (used.has(z * W + x)) continue;
        let open = 0;
        for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) open++;
        for (let d = 0; d < 4; d++) {
          if (edges.get(edgeOf(x, z, d))?.type !== 'wall') continue;
          if (isOpening(edges.get(edgeOf(x, z, (d + 1) % 4))) || isOpening(edges.get(edgeOf(x, z, (d + 3) % 4)))) continue;
          res.push({ x, z, d, room: rm.id, open });
        }
      }
    }
    rng.shuffle(res);
    res.sort((p, q) => p.open - q.open);
    if (!res.length) return null;
    used.add(res[0].z * W + res[0].x);
    return res[0];
  };
  const addStairs = (up: number, lo: number): boolean => {
    const u = hallSlot(up), l = hallSlot(lo);
    if (!u || !l) return false;
    const fu = place('stairwell', u.x, u.z, u.d, u.room), fl = place('stairs', l.x, l.z, l.d, l.room);
    fu.link = fl.link = links.length;
    links.push({ id: links.length, kind: 'stairs', a: u.z * W + u.x, b: l.z * W + l.x, fa: fu.id, fb: fl.id, hidden: false, found: true });
    return true;
  };
  if (upperLv && !addStairs(upperLv.id, L0.id)) return null;
  if (!addStairs(L0.id, baseLv.id)) return null;
  // лестница из потайной комнатки за холодильником вниз в «Хранилище варенья»
  if (full && vaultEntryRoom && vaultLv) {
    const entrySlots = slotsOfRoom(vaultEntryRoom, true);
    const vSlot = hallSlot(vaultLv.id);
    if (!entrySlots.length || !vSlot) return null;
    const u = rng.pick(entrySlots);
    used.add(u.z * W + u.x);
    const fu = place('stairwell', u.x, u.z, u.d, u.room, false);
    const fl = place('stairs', vSlot.x, vSlot.z, vSlot.d, vSlot.room, false);
    fu.link = fl.link = links.length;
    links.push({ id: links.length, kind: 'stairs', a: u.z * W + u.x, b: vSlot.z * W + vSlot.x, fa: fu.id, fb: fl.id, hidden: false, found: true });
  }

  const hatchRooms = new Set<number>();
  /** Люк в полу (верхний конец) + приставная лестница (нижний конец) */
  const makeHatch = (u: { x: number; z: number; room: number }, l: { x: number; z: number; d: number; room: number }, hidden: boolean, cover?: Link['cover'], lockedBy?: ItemKind) => {
    used.add(u.z * W + u.x);
    used.add(l.z * W + l.x);
    const fu = mkFurn('hatch', (u.x + 0.5) * CS, (u.z + 0.5) * CS, rng.int(0, 3), u.room);
    const fl = place('ladder', l.x, l.z, l.d, l.room, false);
    fu.link = fl.link = links.length;
    const link: Link = { id: links.length, kind: 'hatch', cover, lockedBy, unlocked: lockedBy ? false : undefined, a: u.z * W + u.x, b: l.z * W + l.x, fa: fu.id, fb: fl.id, hidden, found: !hidden && !lockedBy };
    links.push(link);
    return link;
  };
  // обычные люки между жилыми этажами и подвалом
  const stdSlots = (lv: number, wall: boolean) => rooms.filter((rm) => rm.level === lv && !rm.hall && rootOpen(rm)).flatMap((rm) => slotsOfRoom(rm, wall));
  const addStdHatch = (up: number, lo: number) => {
    const us = stdSlots(up, true), ls = stdSlots(lo, true);
    if (!us.length || !ls.length) return;
    const u = rng.pick(us);
    hatchRooms.add(u.room);
    makeHatch(u, rng.pick(ls), false);
  };
  if (upperLv) addStdHatch(upperLv.id, L0.id);
  addStdHatch(L0.id, baseLv.id);
  if (size.id !== 'small') addStdHatch(L0.id, baseLv.id);

  let dungeonRug: { room: number; x: number; z: number; link: number } | null = null;

  if (full) {
    // 1) ЧЕРДАК: люк в потолке верхнего жилого этажа, от него свисает верёвка (надо поднять голову)
    const atticUp = rooms.filter((q) => q.level === atticLv!.id && !q.hall).flatMap((rm) => slotsOfRoom(rm, false));
    const atticLo = rooms.filter((q) => q.level === topLv.id && rootOpen(q) && q !== start).flatMap((rm) => slotsOfRoom(rm, true));
    if (!atticUp.length || !atticLo.length) return null;
    // Бабка умеет лазать на чердак по опущенной лестнице
    makeHatch(rng.pick(atticUp), rng.pick(atticLo), true, 'rope').grannyOk = true;

    // 2) ТЕМНИЦА: люк в полу первого этажа под обычным ковром (среди других ковров — ищи!)
    const RUG_TYPES: RoomType[] = ['living', 'bedroom', 'granny', 'guest', 'study', 'sewing'];
    // люк в темницу никогда не ставим в стартовую комнату — иначе он всегда под ногами
    const dungeonHome = rooms.filter((q) => q.level === L0.id && !q.hall && q !== start && rootOpen(q) && !hatchRooms.has(q.id) && q.w * q.h >= 4);
    dungeonHome.sort((p, q) => ((RUG_TYPES.includes(q.type) ? 1 : 0) - (RUG_TYPES.includes(p.type) ? 1 : 0)) + (rng.next() - 0.5) * 1.6);
    const dungeonLo = rooms.filter((q) => q.level === dungeonLv!.id && !q.hall && q !== safeRoom && q !== brickRoom).flatMap((rm) => slotsOfRoom(rm, true));
    for (const q of dungeonHome) {
      const cells = slotsOfRoom(q, false);
      if (!cells.length || !dungeonLo.length) continue;
      const cx = q.x + q.w / 2 - 0.5, cz = q.y + q.h / 2 - 0.5;
      cells.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
      const u = cells[0];
      const link = makeHatch(u, rng.pick(dungeonLo), true, 'rug');
      link.grannyOk = true; // в открытый люк под ковром бабка тоже спускается
      hatchRooms.add(q.id);
      dungeonRug = { room: q.id, x: (u.x + 0.5) * CS, z: (u.z + 0.5) * CS, link: link.id };
      break;
    }
    if (!dungeonRug) return null;

    // 3) СТАНЦИЯ: люк в полу сарая под копной сена, завинчен ключом от депо
    const shedCells = slotsOfRoom(shed!, false).filter((c) => !(c.x === shedX + 1 && c.z === houseH + YH - SH));
    const stationLo = [...slotsOfRoom(waitRoom!, true), ...slotsOfRoom(ticketRoom!, true)];
    if (!shedCells.length || !stationLo.length) return null;
    const hayCell = shedCells.sort((a, b) => b.z - a.z || Math.abs(a.x - shedX - 1) - Math.abs(b.x - shedX - 1))[0];
    makeHatch(hayCell, rng.pick(stationLo), true, 'hay', 'depot_key');

    // 4) v1.2: ЗЕМЛЯНЫЕ ТОННЕЛИ — люк в полу потайной комнаты за кирпичом в темнице, заперт на замок ключом от канализации
    if (v12 && brickRoom && sewerLv && sewerEntryRoom) {
      const entrySlots = slotsOfRoom(brickRoom, false);
      const sewerLo = slotsOfRoom(sewerEntryRoom, true);
      if (!entrySlots.length || !sewerLo.length) return null;
      const sewerHatch = makeHatch(rng.pick(entrySlots), rng.pick(sewerLo), false, undefined, 'sewer_key');
      sewerHatch.found = true; // люк на виду и сразу с замком
    }
  }

  // колодец и огород на газоне
  let wellFurn: Furn | null = null, wellX = 0, wellZ = 0;
  const gbeds: Furn[] = [];
  let doghouseF: Furn | null = null;
  if (full) {
    const yardFree = slotsOfRoom(yardMain!, false).filter((c) => {
      if (c.z === houseH && c.x === backDoor!.cx) return false;
      if (c.x === backDoor!.cx && c.z === houseH + 1) return false;
      const shedLeft = shedX === L0.ox;
      const passX = shedLeft ? shedX + SW : shedX;
      const nearPass = shedLeft ? c.x === passX : c.x === passX - 1;
      return !nearPass;
    });
    rng.shuffle(yardFree);
    const wellCell = yardFree.find((c) => c.z >= houseH + 1 && c.z <= houseH + YH - 2) ?? yardFree[0];
    if (!wellCell) return null;
    wellX = (wellCell.x + 0.5) * CS; wellZ = (wellCell.z + 0.5) * CS;
    used.add(wellCell.z * W + wellCell.x);
    blocked[wellCell.z * W + wellCell.x] = 1;
    wellFurn = mkFurn('well', wellX, wellZ, 0, yardMain!.id);
    const yardRest = yardFree.filter((c) => c !== wellCell && Math.abs(c.x - wellCell.x) + Math.abs(c.z - wellCell.z) > 1);
    const decoTypes: FurnType[] = ['gbed', 'gbed', 'scarecrow', 'doghouse'];
    for (const t of decoTypes) {
      const c = yardRest.find((q) => !used.has(q.z * W + q.x) && (t !== 'doghouse' || wallSides(q.x, q.z).length));
      if (!c) continue;
      used.add(c.z * W + c.x);
      blocked[c.z * W + c.x] = 1;
      if (t === 'doghouse') doghouseF = place('doghouse', c.x, c.z, rng.pick(wallSides(c.x, c.z)), yardMain!.id, false);
      else {
        const f = mkFurn(t, (c.x + 0.5) * CS, (c.z + 0.5) * CS, t === 'gbed' ? rng.int(0, 1) : rng.int(0, 3), yardMain!.id);
        if (t === 'gbed') gbeds.push(f);
      }
    }
  }

  // паровоз на перроне, скамейки вдоль путей
  let locoX = 0, locoZ = 0, locoF: Furn | null = null;
  if (full) {
    const S = stationLv!.ox;
    locoX = (S + 9) * CS; locoZ = 4.5 * CS;
    locoF = mkFurn('loco', locoX, locoZ, 1, platform!.id);
    for (let x = S + 7; x <= S + 10; x++) { used.add(4 * W + x); blocked[4 * W + x] = 1; }
    for (const x of [S + 4, S + 9, S + 13]) {
      used.add(3 * W + x);
      mkFurn('bench', (x + 0.5) * CS, 3 * CS + WT / 2 + 0.3, 0, platform!.id);
    }
    for (const [x, z] of [[S, 5], [S + 1, 5]] as [number, number][]) {
      used.add(z * W + x);
      mkFurn(x === S ? 'barrel' : 'boxes', (x + 0.5) * CS, (z + 0.5) * CS + 0.4, rng.int(0, 3), platform!.id);
    }
  }

  // v1.2: земляные тоннели — непроходимая подземная река, плот у южного берега и кучи земли для лопаты
  let raftX = 0, raftZ = 0, raftF: Furn | null = null;
  const moundFurns: Furn[] = [];
  if (v12 && sewerLv && riverRoom) {
    const S = sewerLv.ox;
    // река непроходима: клетки русла помечаем занятыми (мебель, предметы и Бабуля туда не попадут)
    for (let z = riverRoom.y; z < riverRoom.y + riverRoom.h; z++) for (let x = riverRoom.x; x < riverRoom.x + riverRoom.w; x++) {
      used.add(z * W + x);
      blocked[z * W + x] = 1;
    }
    // недостроенный плот стоит на реке у деревянного причала на южном берегу — с берега сразу виден и доступен
    raftX = (S + 6.5) * CS; raftZ = 6 * CS - 1.5;
    raftF = mkFurn('raft', raftX, raftZ, 1, riverRoom.id);
    // оставляем подход к причалу на Южном тоннеле свободным от случайной мебели
    used.add(6 * W + (S + 6));
    used.add(6 * W + (S + 7));
    // кучи земли в самих тоннелях: раскапываются лопатой, внутри могут лежать предметы
    for (const rm of sewerRooms) {
      if (rm.hall || rm.name === 'Северный берег' || rm.name === 'Западный берег') continue;
      const cells: [number, number][] = [];
      for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
        const c = z * W + x;
        if (!used.has(c) && !blocked[c] && !hasOpening(x, z)) cells.push([x, z]);
      }
      rng.shuffle(cells);
      for (const [x, z] of cells.slice(0, 2)) {
        used.add(z * W + x);
        blocked[z * W + x] = 1;
        moundFurns.push(mkFurn('mound', (x + 0.5) * CS + rng.range(-0.22, 0.22), (z + 0.5) * CS + rng.range(-0.22, 0.22), rng.int(0, 3), rm.id));
      }
    }
  }

  const linkAt = new Map<number, Link[]>();
  for (const l of links) for (const c of [l.a, l.b]) {
    if (!linkAt.has(c)) linkAt.set(c, []);
    linkAt.get(c)!.push(l);
  }

  // обычная расстановка мебели по комнатам
  for (const rm of rooms) {
    if (rm.type === 'yard' || rm === platform || rm === riverRoom || rm.name === 'Северный берег') continue;
    const slots: [number, number, number][] = [];
    const interior: [number, number][] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const c = z * W + x;
      if (used.has(c) || blocked[c] || hasOpening(x, z)) continue;
      const ws = wallSides(x, z);
      if (ws.length) slots.push([x, z, rng.pick(ws)]);
      else if (!edges.get(edgeOf(x, z, 0)) && !edges.get(edgeOf(x, z, 1)) && !edges.get(edgeOf(x, z, 2)) && !edges.get(edgeOf(x, z, 3))) interior.push([x, z]);
    }
    rng.shuffle(slots);
    const recipe = RECIPES[rm.type];
    if (rm.hall) {
      for (const s of slots) if (rng.chance(0.3)) place(rng.pick(recipe), s[0], s[1], s[2], rm.id);
    } else {
      const n = Math.min(slots.length, recipe.length, rm.h === 1 || rm.w === 1 ? 2 : recipe.length);
      for (let i = 0; i < n; i++) place(recipe[i], slots[i][0], slots[i][1], slots[i][2], rm.id);
      const centerType: FurnType | null =
        rm.type === 'doll' ? 'dolltea'
          : rm.type === 'kitchen' || rm.type === 'living' || rm.type === 'sewing' || rm.type === 'guest' ? 'table'
            : rm.type === 'storage' || rm.type === 'workshop' || rm.type === 'attic' ? 'boxes' : rm.type === 'cellar' || rm.type === 'vault' ? 'barrel' : null;
      if (centerType && interior.length) {
        const [x, z] = rng.pick(interior);
        mkFurn(centerType, (x + 0.5) * CS, (z + 0.5) * CS, rng.int(0, 1), rm.id);
        blocked[z * W + x] = 1;
      }
    }
  }

  // --- сундуки на ключ (только в доме) ---
  const chests = furniture.filter((f) => f.type === 'chest' && inHouse(f.room));
  rng.shuffle(chests);
  const nChest = Math.min(chests.length, size.id === 'small' ? 3 : size.id === 'medium' ? 4 : 5);
  const lockedChests = chests.slice(0, nChest);
  for (const f of lockedChests) f.locked = true;

  // --- декор ---
  const decor: Decor[] = [];
  const ROUGH: RoomType[] = ['garage', 'shed', 'station', 'sewer', 'river', 'saferoom', 'dungeon', 'attic', 'cellar', 'boiler', 'workshop', 'bhall'];
  const RUG_TYPES2: RoomType[] = ['living', 'bedroom', 'granny', 'guest', 'study', 'sewing'];
  for (const rm of rooms) {
    if (rm.type === 'yard' || rm.type === 'river') continue;
    const rough = ROUGH.includes(rm.type);
    let carpets = 0;
    if (!rough) for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      for (let d = 0; d < 4; d++) {
        if (edges.get(edgeOf(x, z, d))?.type !== 'wall') continue;
        const f = slotFurn.get(`${z * W + x}:${d}`);
        if (f && (f.h > 0.95 || f.type === 'sink')) continue;
        if (!rng.chance(rm.hall ? 0.35 : 0.5)) continue;
        const off = CS / 2 - WT / 2 - 0.012;
        const base = { x: (x + 0.5) * CS + DIRS[d][0] * off, z: (z + 0.5) * CS + DIRS[d][1] * off, rot: ROT_BY_SIDE[d], room: rm.id };
        const cozy = rm.type === 'living' || rm.type === 'granny' || rm.type === 'bedroom' || rm.type === 'guest' || rm.type === 'doll';
        if (cozy && carpets < 1 && rng.chance(0.75)) { decor.push({ ...base, kind: 'carpet', variant: rng.int(0, 2) }); carpets++; }
        else if (rm.type === 'kitchen' && rng.chance(0.4)) decor.push({ ...base, kind: 'clock', variant: 0 });
        else if (rm.type === 'bath' || rm.hall) decor.push({ ...base, kind: rng.chance(0.4) ? 'mirror' : 'picture', variant: rng.int(0, 4) });
        else if (rm.type === 'secret') decor.push({ ...base, kind: 'picture', variant: 5 });
        else if (rm.type !== 'storage') decor.push({ ...base, kind: 'picture', variant: rng.int(0, 5) });
      }
    }
    // свет: в темнице факелы (+ в v1.2 потайной опускаемый факел в Сыром склепе), в комнате с сейфом тёплый фонарь
    if (rm.type === 'dungeon') {
      if (torchSpot && torchEdge && rm.id === torchSpot.room) {
        decor.push({ kind: 'torch', x: torchSpot.x, z: torchSpot.z, rot: torchSpot.rot, variant: 1, room: rm.id, secretTorch: true, edgeKey: torchEdge.key });
      }
      if (brickSpot && brickEdge && rm.id === brickSpot.room) {
        decor.push({ kind: 'brick', x: brickSpot.x, z: brickSpot.z, rot: brickSpot.rot, variant: 0, room: rm.id, secretBrick: true, edgeKey: brickEdge.key });
      }
      const n = Math.max(1, Math.floor((rm.w + rm.h) / 3));
      const wallSpots: { x: number; z: number; rot: number }[] = [];
      for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
        if (torchSpot && rm.id === torchSpot.room && Math.hypot((x + 0.5) * CS - torchSpot.x, (z + 0.5) * CS - torchSpot.z) < 1.35) continue;
        if (brickSpot && rm.id === brickSpot.room && Math.hypot((x + 0.5) * CS - brickSpot.x, (z + 0.5) * CS - brickSpot.z) < 1.35) continue;
        for (let d = 0; d < 4; d++) {
          if (edges.get(edgeOf(x, z, d))?.type !== 'wall') continue;
          if (slotFurn.has(`${z * W + x}:${d}`)) continue;
          const off = CS / 2 - WT / 2 - 0.025;
          wallSpots.push({ x: (x + 0.5) * CS + DIRS[d][0] * off, z: (z + 0.5) * CS + DIRS[d][1] * off, rot: ROT_BY_SIDE[d] });
        }
      }
      // Равномерно распределяем факелы по стенам комнаты.
      for (let i = 0; i < Math.min(n, wallSpots.length); i++) {
        const spot = wallSpots[Math.floor((i + 0.5) * wallSpots.length / Math.min(n, wallSpots.length))];
        decor.push({ kind: 'torch', x: spot.x, z: spot.z, rot: spot.rot, variant: 0, room: rm.id });
      }
    } else if (rm.type === 'saferoom') {
      decor.push({ kind: 'lamp', x: (rm.x + 1.2) * CS, z: (rm.y + 1) * CS, rot: 0, variant: 3, room: rm.id });
    } else {
      const lampVar = rough ? 3 : rng.int(0, 2);
      if (rm.hall) {
        const n = Math.max(rm.w, rm.h);
        for (let i = 0; i < n; i += 2) {
          const lx = rm.w >= rm.h ? (rm.x + i + 0.5) * CS : (rm.x + 0.5) * CS;
          const lz = rm.w >= rm.h ? (rm.y + 0.5) * CS : (rm.y + i + 0.5) * CS;
          decor.push({ kind: 'lamp', x: lx, z: lz, rot: 0, variant: rough ? 3 : 0, room: rm.id });
        }
      } else if (rm.w >= 4 && rm.h >= 3) {
        for (let lx = 1; lx < rm.w; lx += 3) decor.push({ kind: 'lamp', x: (rm.x + lx + 0.5) * CS, z: (rm.y + rm.h / 2) * CS, rot: 0, variant: lampVar, room: rm.id });
      } else {
        decor.push({ kind: 'lamp', x: (rm.x + rm.w / 2) * CS, z: (rm.y + rm.h / 2) * CS, rot: 0, variant: lampVar, room: rm.id });
      }
    }
    if (dungeonRug && rm.id === dungeonRug.room) {
      decor.push({ kind: 'rug', x: dungeonRug.x, z: dungeonRug.z, rot: rng.int(0, 1), variant: rng.int(0, 2), room: rm.id, link: dungeonRug.link });
    } else if (!rm.hall && !hatchRooms.has(rm.id) && (RUG_TYPES2.includes(rm.type) || (rm.level === L0.id && rm.type === 'kitchen'))) {
      decor.push({ kind: 'rug', x: (rm.x + rm.w / 2) * CS, z: (rm.y + rm.h / 2) * CS, rot: rm.w >= rm.h ? 0 : 1, variant: rng.int(0, 2), room: rm.id });
    }
  }

  // --- места для предметов ---
  interface Spot { x: number; y: number; z: number; room: number; furn: number; hidden: boolean; used: boolean }
  const spots: Spot[] = [];
  for (const f of furniture) {
    if (f.type === 'safe' || f.type === 'raft' || f.type === 'mound') continue;
    const sp = FURN[f.type];
    if (sp.container && sp.cpos) {
      const [wx, wz] = furnToWorld(f, sp.cpos[0], sp.cpos[2]);
      spots.push({ x: wx, y: sp.cpos[1], z: wz, room: f.room, furn: f.id, hidden: true, used: false });
    }
    if (sp.surf) {
      const [wx, wz] = furnToWorld(f, sp.surf[0], sp.surf[2]);
      spots.push({ x: wx, y: sp.surf[1], z: wz, room: f.room, furn: -1, hidden: false, used: false });
    }
  }
  for (const rm of rooms) {
    if (rm.type === 'yard' || rm.type === 'river') continue;
    const x0 = rm.x * CS + 0.7, x1 = (rm.x + rm.w) * CS - 0.7;
    const z0 = rm.y * CS + 0.7, z1 = (rm.y + rm.h) * CS - 0.7;
    const rf = furniture.filter((f) => f.room === rm.id);
    for (let k = 0; k < 6; k++) {
      const px = rng.range(x0, x1), pz = rng.range(z0, z1);
      const c = Math.floor(pz / CS) * W + Math.floor(px / CS);
      if (used.has(c) || blocked[c] || cellRoom[c] !== rm.id) continue;
      let overlaps = false;
      for (const f of rf) {
        const hw = f.rot % 2 === 0 ? f.w / 2 : f.d / 2, hd = f.rot % 2 === 0 ? f.d / 2 : f.w / 2;
        if (Math.abs(px - f.x) < hw + 0.38 && Math.abs(pz - f.z) < hd + 0.38) { overlaps = true; break; }
      }
      if (!overlaps) spots.push({ x: px, y: 0.02, z: pz, room: rm.id, furn: -1, hidden: false, used: false });
    }
  }

  const items: Item[] = [];
  const repeatableKinds = new Set<ItemKind>(['jam', 'chestkey', 'pie', 'bolt']);
  const putItem = (kind: ItemKind, roomIds: number[], fallback: number[], visibleOnly = false): Item | null => {
    if (!repeatableKinds.has(kind) && items.some((it) => it.kind === kind)) return null;
    const free = (s: Spot) => !s.used && !(s.furn >= 0 && furniture[s.furn].locked) && (!visibleOnly || !s.hidden);
    let pool = spots.filter((s) => free(s) && roomIds.includes(s.room));
    if (!pool.length) pool = spots.filter((s) => free(s) && fallback.includes(s.room));
    if (!pool.length) return null;
    const wantHidden = rng.chance(0.5);
    const pref = pool.filter((s) => s.hidden === wantHidden);
    const s = rng.pick(pref.length ? pref : pool);
    s.used = true;
    const it: Item = { id: items.length, kind, x: s.x, y: s.y, z: s.z, room: s.room, furn: s.furn, hidden: s.hidden, taken: false };
    items.push(it);
    if (s.furn >= 0) furniture[s.furn].item = it.id;
    return it;
  };

  // --- пути побега ---
  const tfr = edgeFrame(tunnelEdge), tin = tunnelEdge.a < 0 ? 1 : -1;
  const dfr = edgeFrame(exitEdge), din = exitEdge.a < 0 ? 1 : -1;
  const needsOf = (r: RouteId) => ROUTES[r].items.slice(0, diff.exitItems);
  const exits: ExitDef[] = [
    { route: 'door', needs: needsOf('door'), edge: exitEdge, room: exitEdge.a < 0 ? exitEdge.b : exitEdge.a, x: dfr.x, z: dfr.z, nx: -dfr.nx * din, nz: -dfr.nz * din, furn: -1 },
    { route: 'car', needs: needsOf('car'), edge: garage.edge, room: garage.room.id, x: gfr.x, z: gfr.z, nx: outX, nz: outZ, furn: car.id },
    { route: 'tunnel', needs: needsOf('tunnel'), edge: tunnelEdge, room: tunnelEdge.a < 0 ? tunnelEdge.b : tunnelEdge.a, x: tfr.x, z: tfr.z, nx: -tfr.nx * tin, nz: -tfr.nz * tin, furn: -1 },
  ];
  if (full && platform && locoF) {
    const railGateEdge = [...edges.values()].find((e) => e.type === 'railgate')!;
    exits.push({
      route: 'train',
      needs: [...ROUTES.train.items],
      edge: railGateEdge,
      room: platform.id,
      x: locoX,
      z: locoZ,
      nx: 1,
      nz: 0,
      furn: locoF.id,
    });
  }
  if (v12 && sewerLv && riverRoom && raftF) {
    const riverEdge = [...edges.values()].find((e) => e.type === 'riverpass')!;
    exits.push({
      route: 'raft',
      needs: [...ROUTES.raft.items],
      edge: riverEdge,
      room: riverRoom.id,
      x: raftX,
      z: raftZ,
      nx: 1,
      nz: 0,
      furn: raftF.id,
    });
  }
  const zoneRooms = (zone: number) => housePlain.filter((q) => zoneOf(q.id) === zone).map((q) => q.id);
  const rootRooms = zoneRooms(-1);
  const rootNoStart = rootRooms.filter((id) => id !== start.id);
  const exitPool = rng.shuffle(ROUTE_ORDER.flatMap((r) => needsOf(r)));
  const n = lockedRooms.length;
  const keyPlaced = new Array<boolean>(n).fill(false);
  const hasChildZone = (q: Room) => lockedRooms.some((p) => p !== q && zoneOf(p.parent) === q.id);
  for (let i = n - 1; i >= 0; i--) {
    const q = lockedRooms[i];
    const zr = zoneRooms(q.id);
    const chain = i < n - 1 && !keyPlaced[i + 1] && (exitPool.length === 0 || rng.chance(0.4));
    if (chain) {
      if (putItem(KEY_KINDS[i + 1], zr, zr)) keyPlaced[i + 1] = true;
    } else if (exitPool.length && (!hasChildZone(q) || rng.chance(0.5))) {
      if (!putItem(exitPool[exitPool.length - 1], zr, zr)) return null;
      exitPool.pop();
    }
  }
  for (let i = 0; i < n; i++) {
    if (keyPlaced[i]) continue;
    const pref = rng.chance(0.3) && secretRooms.length ? secretRooms.filter((s) => zoneOf(s.id) === -1).map((s) => s.id) : rootNoStart;
    if (!putItem(KEY_KINDS[i], pref.length ? pref : rootNoStart, rootRooms)) return null;
  }
  // в версии 1.1 один предмет для побега спрятан в сарае
  if (full) {
    const shedNeed = exitPool.length ? exitPool.pop()! : null;
    if (shedNeed && !putItem(shedNeed, [shed!.id], [shed!.id], true)) return null;
  }
  const secIds = rng.shuffle(secretRooms.map((s) => s.id));
  while (exitPool.length) {
    const kind = exitPool.pop()!;
    const sid = secIds.pop();
    if (!putItem(kind, sid !== undefined ? [sid] : rootNoStart, rootRooms)) return null;
  }
  const allRooms = housePlain.map((q) => q.id);
  if (diff.granny) {
    putItem('crossbow', rootNoStart, allRooms);
    for (let i = 0; i < diff.bolts; i++) putItem('bolt', allRooms, allRooms);
    for (let i = 0; i < diff.jams; i++) putItem('jam', i === 0 ? [start.id] : allRooms, allRooms);
  }
  for (let i = 0; i < 3; i++) putItem('pie', allRooms, allRooms);
  putItem('map', rootRooms, allRooms);
  const openRoot = housePlain.filter((q) => zoneOf(q.id) === -1).map((q) => q.id);
  putItem('screwdriver', openRoot, rootRooms);
  if (size.id === 'large') putItem('screwdriver', openRoot, rootRooms);
  for (let i = 0; i < lockedChests.length; i++) {
    if (!putItem('chestkey', i % 2 ? allRooms : openRoot, rootRooms, true)) putItem('chestkey', allRooms, rootRooms, true);
  }
  const bonus: ItemKind[] = diff.granny ? ['bolt', 'jam', 'pie', 'bolt'] : ['pie', 'jam', 'map', 'pie'];
  lockedChests.forEach((f, i) => {
    const cp = FURN[f.type].cpos!;
    const [wx, wz] = furnToWorld(f, cp[0], cp[2]);
    const it: Item = { id: items.length, kind: bonus[i % bonus.length], x: wx, y: cp[1], z: wz, room: f.room, furn: f.id, hidden: true, taken: false };
    items.push(it);
    f.item = it.id;
  });

  const domesticOpen = domestic.filter((q) => rootOpen(q)).map((q) => q.id);
  if (full) {
    // ручка для колодца — на виду в открытой части дома
    if (!putItem('crank', domesticOpen, openRoot, true)) return null;
    // содержимое колодца: иногда ключ от сарая, чаще случайный полезный предмет (чтобы не спавнился один и тот же!)
    const shedInWell = rng.chance(0.25);
    const wellPool: ItemKind[] = diff.granny ? ['pie', 'jam', 'bolt', 'chestkey', 'screwdriver', 'map'] : ['pie', 'jam', 'chestkey', 'screwdriver', 'map'];
    const wellKind: ItemKind = shedInWell ? 'shed_key' : rng.pick(wellPool);
    const wellItem: Item = { id: items.length, kind: wellKind, x: wellX, y: 0.28, z: wellZ, room: yardMain!.id, furn: -1, hidden: true, taken: false, well: true };
    items.push(wellItem);
    // если ключ от сарая не в колодце — кладём его в открытую часть дома, в будку или в грядку
    let shedKeyPlaced = shedInWell;
    // ключ от депо открывает люк под сеном — спрятан в обычной части темницы (не в потайных комнатах!)
    if (!putItem('depot_key', rooms.filter((q) => q.level === dungeonLv!.id && !q.hall && q !== safeRoom && q !== brickRoom).map((q) => q.id), [], true)) return null;
    // станция: в v1.2 уголь, ключ машиниста и рычаг могут лежать вообще где угодно — в доме, во дворе, в темнице, на станции и в канализации
    if (v12) {
      const trainPool = rooms.filter((q) => q !== safeRoom && q !== brickRoom).map((q) => q.id);
      for (const tk of ['coal', 'loco_key', 'regulator'] as ItemKind[]) {
        if (!putItem(tk, trainPool, trainPool, true)) return null;
      }
    } else {
      if (!putItem('coal', [coalRoom!.id], [coalRoom!.id], true)) return null;
      if (!putItem('loco_key', [driverRoom!.id], [driverRoom!.id], true)) return null;
      if (!putItem('regulator', [depotRoom!.id], [depotRoom!.id], true)) return null;
    }
    putItem('jam', stationRooms.map((q) => q.id), stationRooms.map((q) => q.id));
    // хранилище варенья
    const vaultRooms = rooms.filter((q) => q.level === vaultLv!.id).map((q) => q.id);
    for (let i = 0; i < 4; i++) putItem('jam', vaultRooms, vaultRooms, true);
    putItem('pie', vaultRooms, vaultRooms);
    if (diff.granny) putItem('bolt', vaultRooms, vaultRooms);
    // чердак
    const atticRooms = rooms.filter((q) => q.level === atticLv!.id).map((q) => q.id);
    putItem(diff.granny ? 'bolt' : 'pie', atticRooms, atticRooms);
    putItem('pie', atticRooms, atticRooms);
    // сарай
    putItem('pie', [shed!.id], [shed!.id]);
    // лопата: во дворе или в открытой комнате дома
    if (rng.chance(0.55)) {
      const yCells: number[] = [];
      for (let z = yardMain!.y; z < yardMain!.y + yardMain!.h; z++) for (let x = yardMain!.x; x < yardMain!.x + yardMain!.w; x++) {
        const c = z * W + x;
        if (!used.has(c) && !blocked[c] && cellRoom[c] === yardMain!.id) yCells.push(c);
      }
      if (yCells.length) {
        const c = rng.pick(yCells);
        items.push({ id: items.length, kind: 'shovel', x: (c % W + 0.5) * CS, y: 0.02, z: (Math.floor(c / W) + 0.5) * CS, room: yardMain!.id, furn: -1, hidden: false, taken: false });
      } else putItem('shovel', domesticOpen, openRoot, true);
    } else putItem('shovel', domesticOpen, openRoot, true);
    // собачья будка: полая, внутри видно предмет (иногда ключ от сарая, чаще полезная находка)
    const bedPool: ItemKind[] = ['pie', 'jam', 'bolt', 'chestkey'];
    if (doghouseF && rng.chance(0.85)) {
      const [dx, dz] = furnToWorld(doghouseF, 0, 0.14);
      const dk: ItemKind = !shedKeyPlaced && rng.chance(0.35) ? (shedKeyPlaced = true, 'shed_key') : rng.pick(bedPool);
      items.push({ id: items.length, kind: dk, x: dx, y: 0.08, z: dz, room: doghouseF.room, furn: -1, hidden: false, taken: false });
    }
    // грядки: как минимум в одной зарыт предмет (раскапывается лопатой!)
    gbeds.forEach((f, idx) => {
      if (idx > 0 && !rng.chance(0.65)) return;
      const bk: ItemKind = !shedKeyPlaced && rng.chance(0.35) ? (shedKeyPlaced = true, 'shed_key') : rng.pick(bedPool);
      const it: Item = { id: items.length, kind: bk, x: f.x, y: 0.28, z: f.z, room: f.room, furn: f.id, hidden: true, taken: false, dug: true };
      items.push(it);
      f.item = it.id;
    });
    // v1.2: кучи земли в тоннелях — предмет лежит прямо на дне раскопанной ямы (не летает в воздухе!)
    moundFurns.forEach((f, idx) => {
      if (idx > 0 && !rng.chance(0.55)) return;
      const bk: ItemKind = rng.pick(bedPool);
      const it: Item = { id: items.length, kind: bk, x: f.x, y: 0.025, z: f.z, room: f.room, furn: f.id, hidden: true, taken: false, dug: true };
      items.push(it);
      f.item = it.id;
    });
    if (!shedKeyPlaced) {
      if (!putItem('shed_key', domesticOpen, openRoot)) return null;
    }
  }

  // --- v1.2: сейф в темнице, листочек с паролем (в любом месте) и детали плота в канализации ---
  let safeObj: SafeDef | null = null;
  if (v12 && safeRoom && safeF && torchEdge) {
    const safeCode = String(rng.int(1, 9)) + String(rng.int(0, 9)) + String(rng.int(0, 9)) + String(rng.int(0, 9));
    const cp = FURN.safe.cpos!;
    const [wx, wz] = furnToWorld(safeF, cp[0], cp[2]);
    const safeRewardItem: Item = { id: items.length, kind: 'raft_sail', x: wx, y: cp[1], z: wz, room: safeRoom.id, furn: safeF.id, hidden: true, taken: false };
    items.push(safeRewardItem);
    safeF.item = safeRewardItem.id;
    safeObj = { furn: safeF.id, room: safeRoom.id, code: safeCode, opened: false, edgeKey: torchEdge.key, torchDecor: -1, torchPulled: false };
    // дополнительная награда в комнате с сейфом (на полу рядом)
    const srSpots = spots.filter((s) => !s.used && s.room === safeRoom.id && s.furn < 0);
    if (srSpots.length) {
      const sp = rng.pick(srSpots);
      sp.used = true;
      items.push({ id: items.length, kind: 'pie', x: sp.x, y: sp.y, z: sp.z, room: sp.room, furn: -1, hidden: false, taken: false });
    }
    // листочек с паролем может заспавниться в ЛЮБОМ доступном месте дома, двора, чердака, подвала, темницы и канализации!
    const noteRooms = rooms.filter((r) => r !== safeRoom && r.type !== 'station' && r.type !== 'river').map((r) => r.id);
    const noteSpot = rng.pick(spots.filter((s) => !s.used && !(s.furn >= 0 && furniture[s.furn].locked) && noteRooms.includes(s.room)));
    if (!noteSpot) return null;
    noteSpot.used = true;
    items.push({ id: items.length, kind: 'safe_note', x: noteSpot.x, y: noteSpot.y, z: noteSpot.z, room: noteSpot.room, furn: noteSpot.furn, hidden: noteSpot.hidden, taken: false });

    // ключ от канализации лежит где-то в доме (открытая часть, без потайных комнат)
    if (!putItem('sewer_key', domesticOpen.length ? domesticOpen : openRoot, openRoot)) return null;
    // канализация: полезные мелочи в комнатах + две из трёх деталей плота могут лежать где угодно (третья — парус — уже в сейфе)
    if (sewerLv) {
      const sewerIds = sewerRooms.filter((r) => r.type !== 'river').map((r) => r.id);
      putItem('jam', sewerIds, sewerIds);
      putItem('pie', sewerIds, sewerIds);
      if (diff.granny) putItem('bolt', sewerIds, sewerIds);
      const raftPool = rooms.filter((r) => r !== safeRoom && r !== brickRoom && r.type !== 'river').map((r) => r.id);
      if (!putItem('raft_planks', raftPool, raftPool, true)) return null;
      if (!putItem('raft_rope', raftPool, raftPool, true)) return null;
    }
    // гарантированная банка варенья для отвлечения дворового пса
    putItem('jam', domesticOpen.length ? domesticOpen : openRoot, openRoot, true);
    safeObj.torchDecor = decor.findIndex((d) => d.secretTorch && d.edgeKey === torchEdge!.key);
    if (safeObj.torchDecor < 0) return null;
  }

  // --- стартовая позиция ---
  const se = edges.get(start.parentEdge)!;
  const sc = se.o === 'H' ? [[se.cx, se.cz - 1], [se.cx, se.cz]] : [[se.cx - 1, se.cz], [se.cx, se.cz]];
  const scell = roomAt(sc[0][0], sc[0][1]) === start.id ? sc[0] : sc[1];
  const sx = (scell[0] + 0.5) * CS, sz = (scell[1] + 0.5) * CS;
  let dx = (start.x + start.w / 2) * CS - sx, dz = (start.y + start.h / 2) * CS - sz;
  if (Math.hypot(dx, dz) < 0.3) { const f = edgeFrame(se); dx = sx - f.x; dz = sz - f.z; }
  const startCell = scell[1] * W + scell[0];

  const house: House = {
    seed, full, v12, diffId: diff.id, w: W, h: H, levels, rooms, cellRoom, cellLevel, edges, furniture, items, decor, traps: [], links, linkAt, exits, blocked,
    creaky: new Uint8Array(W * H),
    start: { x: sx, z: sz, yaw: Math.atan2(-dx, -dz) + 0.07, cell: startCell },
    grannyCell: 0, attempt, houseH,
    yard: full ? { x0: L0.ox, z0: houseH, w: L0.w, h: YH } : null,
    yardRooms: full ? [yardMain!.id, yardSide!.id] : [],
    shedRoom: full ? shed!.id : -1,
    well: full && wellFurn ? { x: wellX, z: wellZ, room: yardMain!.id, furn: wellFurn.id, itemId: items.find((it) => it.well)!.id } : null,
    secret: full ? { needs: ['coal', 'loco_key', 'regulator'], room: platform!.id, level: stationLv!.id, x: locoX, z: locoZ, furn: locoF!.id, gateEdge: [...edges.values()].find((e) => e.type === 'railgate')!, nx: 1, nz: 0 } : null,
    raft: v12 && sewerLv && riverRoom && raftF ? { furn: raftF.id, room: riverRoom.id, level: sewerLv.id, x: raftX, z: raftZ, nx: 1, nz: 0 } : null,
    brickRoom: brickRoom ? brickRoom.id : -1,
    safeRoom: safeRoom ? safeRoom.id : -1,
    safe: safeObj,
    fridge: full && fridgeFurn && vaultEdge && fridgeInfo ? { furn: fridgeFurn.id, edge: vaultEdge.key, ...fridgeInfo } : null,
  };

  for (let i = 0; i < W * H; i++) {
    const r = cellRoom[i];
    if (r < 0 || r === start.id || blocked[i] || used.has(i) || !isDomesticLv(cellLevel[i]) || isYard(r) || rooms[r].type === 'garage') continue;
    if (rng.chance(diff.creak)) house.creaky[i] = 1;
  }

  const g = bfs(house, startCell, 'granny');
  let best = -1, bestD = -1;
  for (let i = 0; i < W * H; i++) {
    const r = cellRoom[i];
    if (r < 0 || blocked[i] || r === start.id || !isHouseLv(cellLevel[i]) || isYard(r)) continue;
    if (g.dist[i] > bestD) { bestD = g.dist[i]; best = i; }
  }
  if (best < 0 || bestD < 4) return null;
  house.grannyCell = best;

  if (!validate(house)) return null;
  return house;
}

/** Симуляция прохождения: всё достижимо, у каждого побега (включая секретный и сейф в 1.2) есть все предметы. */
export function validate(house: House): boolean {
  const have = new Set<ItemKind>();
  const n = house.w * house.h;
  for (let iter = 0; iter < 24; iter++) {
    const seen = new Uint8Array(n);
    const q = [house.start.cell];
    seen[house.start.cell] = 1;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi];
      const x = c % house.w, z = (c / house.w) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DIRS[d][0], nz = z + DIRS[d][1];
        if (nx < 0 || nz < 0 || nx >= house.w || nz >= house.h) continue;
        const ni = nz * house.w + nx;
        if (seen[ni] || house.cellRoom[ni] < 0) continue;
        if (house.safeRoom >= 0 && house.cellRoom[ni] === house.safeRoom && !have.has('safe_note')) continue;
        const e = house.edges.get(edgeOf(x, z, d));
        if (e) {
          if (e.type === 'wall' || e.type === 'window' || e.type === 'exit' || e.type === 'garage' || e.type === 'tunnel' || e.type === 'railgate' || e.type === 'riverpass' || e.type === 'cryptexit' || e.type === 'liftexit' || e.type === 'roofexit') continue;
          if (e.type === 'locked' && !have.has(e.keyKind!)) continue;
          if (e.type === 'grate' && !have.has('screwdriver')) continue;
          if (e.type === 'boarded' && !have.has('hammer')) continue;
          if (e.type === 'mirrorpass' && !have.has('lens')) continue;
          if (e.type === 'torchpass' && !have.has('safe_note')) continue;
          if (e.type === 'earth' && !have.has('shovel')) continue;
          if (e.type === 'brickpass' && !have.has('safe_note')) continue;
        }
        seen[ni] = 1;
        q.push(ni);
      }
      for (const l of house.linkAt.get(c) ?? []) {
        if (l.lockedBy && !have.has(l.lockedBy)) continue;
        const ni = l.a === c ? l.b : l.a;
        if (!seen[ni]) { seen[ni] = 1; q.push(ni); }
      }
    }
    const reach = new Set<number>();
    for (let i = 0; i < n; i++) if (seen[i]) reach.add(house.cellRoom[i]);
    let grew = false;
    for (const it of house.items) {
      if (!reach.has(it.room) || have.has(it.kind)) continue;
      if (it.well && !have.has('crank')) continue;
      if (it.dug && !have.has('shovel')) continue;
      if (it.kind === 'raft_sail' && !have.has('safe_note')) continue;
      have.add(it.kind);
      grew = true;
    }
    if (!grew) {
      if (house.rooms.some((r) => r.type !== 'river' && !reach.has(r.id))) return false;
      break;
    }
  }
  if (!house.exits.every((ex) => ex.needs.every((k) => have.has(k)))) return false;
  if (house.secret && !house.secret.needs.every((k) => have.has(k))) return false;
  if (house.raft && !house.exits.filter((ex) => ex.route === 'raft').every((ex) => ex.needs.every((k) => have.has(k)))) return false;
  if (house.v12 && !have.has('safe_note')) return false;
  if (house.v12 && !have.has('sewer_key')) return false;
  if (house.well && !have.has('crank')) return false;
  if (house.yard && !have.has('shed_key')) return false;
  if (house.full && !have.has('depot_key')) return false;
  return true;
}

export function generateHouse(seed: string, diff: Difficulty, size: SizeDef, floor2: boolean, full = true, v12 = false): House {
  for (let attempt = 0; attempt < 600; attempt++) {
    const h = tryGen(seed, diff, size, floor2, full, v12, attempt);
    if (h) return h;
  }
  throw new Error('Не удалось построить дом');
}
