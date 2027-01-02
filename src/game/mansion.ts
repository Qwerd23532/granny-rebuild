// Часть 2 — «Лесной особняк»: процедурная генерация уникальной готической локации.
// Планировка, набор комнат, запертые двери, тайные проходы, мебель и предметы — всё зависит от сида.
//
// Особенности, которых нет в первой части:
//   • тайные проходы за каменной статуей и за тяжёлым камином (statuepass / fireplacepass)
//   • люки: под ковром, под стогом сена, на цепях и запертые ключом
//   • лес за каждым окном (панорама в builder.ts)
//   • побег через люк на крыше с верёвочной лестницей по стене особняка
import { CS, WT, GAP, FLOOR_Y, Difficulty, ItemKind, KEY_KINDS, ROUTES, RouteId } from './config';
import { RNG } from './rng';
import {
  Decor, Edge, EdgeType, ExitDef, Furn, FurnType, FURN, House, Item, Level, Link, Room, RoomType, TrapDef,
  bfs, edgeFrame, edgeOf, furnToWorld, validate,
} from './generator';

const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const ROT_BY_SIDE = [0, 3, 2, 1];

/** Набор мебели для каждого типа зала особняка */
const M_RECIPES: Partial<Record<RoomType, FurnType[]>> = {
  m_foyer: ['m_fireplace', 'm_armor', 'sofa', 'armchair', 'chest', 'dresser', 'bench', 'bookshelf', 'plant', 'clock'],
  m_dining: ['table', 'bench', 'm_armor', 'm_fireplace', 'chest', 'counter', 'jars', 'dresser', 'barrel', 'table'],
  m_library: ['bookshelf', 'bookshelf', 'desk', 'armchair', 'chest', 'table', 'clock', 'bookshelf', 'wardrobe', 'dresser'],
  m_bedroom: ['bed', 'nightstand', 'wardrobe', 'dresser', 'desk', 'bookshelf', 'chest', 'sofa', 'plant', 'nightstand'],
  m_hunting: ['m_fireplace', 'm_armor', 'table', 'armchair', 'chest', 'dresser', 'bench', 'boxes', 'barrel', 'wardrobe'],
  m_greenhouse: ['plant', 'plant', 'bench', 'table', 'jars', 'boxes', 'barrel', 'plant', 'dresser'],
  m_laundry: ['counter', 'sink', 'boxes', 'barrel', 'dresser', 'table', 'workbench', 'jars', 'chest'],
  m_gallery: ['bench', 'sofa', 'm_armor', 'chest', 'dresser', 'table', 'clock', 'armchair', 'bookshelf'],
  m_chamber: ['bed', 'nightstand', 'wardrobe', 'dresser', 'm_fireplace', 'desk', 'chest', 'sofa', 'clock', 'bookshelf'],
  m_ballroom: ['m_organ', 'sofa', 'armchair', 'table', 'bench', 'dresser', 'chest', 'clock', 'bookshelf', 'm_armor'],
  m_alchemy: ['workbench', 'm_cauldron', 'jars', 'boxes', 'desk', 'barrel', 'chest', 'bookshelf', 'table', 'jars'],
  m_billiards: ['table', 'sofa', 'armchair', 'clock', 'chest', 'dresser', 'bench', 'bookshelf', 'wardrobe'],
  m_clocktower: ['clock', 'clock', 'boxes', 'workbench', 'barrel', 'chest', 'desk', 'dresser', 'bookshelf'],
  m_observatory: ['m_astrolabe', 'desk', 'bookshelf', 'table', 'chest', 'boxes', 'clock', 'armchair'],
  m_armory: ['m_armor', 'm_armor', 'chest', 'workbench', 'boxes', 'barrel', 'bench', 'dresser', 'wardrobe'],
  m_mansard: ['m_draped', 'm_draped', 'boxes', 'barrel', 'chest', 'bed', 'dresser', 'bookshelf', 'nightstand'],
  m_terrace: ['bench', 'table', 'plant', 'boxes', 'chest', 'barrel'],
  m_roof: ['chest'],
  m_archive: ['bookshelf', 'desk', 'chest', 'boxes'],
  m_mirrorhall: ['dresser', 'sofa', 'chest'],
  m_ice: ['boxes', 'barrel', 'chest'],
  m_lift: ['workbench', 'chest', 'boxes'],
  m_crypt: ['m_sarcophagus', 'm_sarcophagus', 'bones', 'chest', 'barrel', 'boxes', 'bench', 'm_sarcophagus'],
  m_winevault: ['m_cask', 'barrel', 'barrel', 'boxes', 'jars', 'chest', 'barrel', 'm_cask'],
  m_catacombs: ['m_cask', 'barrel', 'boxes', 'bones', 'chest', 'jars', 'bench', 'barrel'],
  m_secret: ['chest', 'boxes', 'm_sarcophagus', 'jars', 'dresser', 'barrel'],
  cellar: ['jars', 'barrel', 'boxes', 'chest', 'jars', 'm_cask', 'barrel', 'dresser'],
  boiler: ['boiler', 'barrel', 'boxes', 'workbench', 'chest', 'jars', 'barrel'],
  workshop: ['workbench', 'chest', 'boxes', 'barrel', 'table', 'dresser', 'bookshelf', 'boxes'],
};

/** Пул типов комнат для каждого этажа (перемешивается сидом) */
const TYPE_POOLS: Record<number, RoomType[]> = {
  0: ['m_foyer', 'm_dining', 'm_library', 'm_bedroom', 'm_hunting', 'm_greenhouse', 'm_laundry', 'm_gallery', 'm_chamber', 'm_ballroom'],
  1: ['m_chamber', 'm_gallery', 'm_ballroom', 'm_alchemy', 'm_billiards', 'm_clocktower', 'm_library', 'm_bedroom', 'm_hunting', 'm_foyer'],
  2: ['m_observatory', 'm_armory', 'm_clocktower', 'm_mansard', 'm_chamber', 'm_laundry', 'm_billiards', 'm_gallery', 'm_terrace'],
  3: ['m_crypt', 'm_winevault', 'cellar', 'workshop', 'boiler', 'm_catacombs', 'm_secret'],
};

interface LevelSpec { w: number; h: number; corridorZ: number; kind: Level['kind']; name: string; y: number }

/** Размер особняка — как в первой части: от тесного до огромного (больше комнат, длиннее галереи) */
const MANSION_SIZES: Record<'small' | 'medium' | 'large', [number, number, number, number, number, number, number, number]> = {
  //       1 этаж      2 этаж      3 этаж     подвал
  small: [10, 9, 10, 9, 8, 8, 9, 8],
  medium: [13, 9, 13, 9, 11, 8, 12, 8],
  large: [17, 9, 17, 9, 14, 8, 15, 8],
};

function levelSpecs(size: 'small' | 'medium' | 'large'): LevelSpec[] {
  const [w1, h1, w2, h2, w3, h3, wb, hb] = MANSION_SIZES[size];
  return [
    { w: w1, h: h1, corridorZ: 4, kind: 'ground', name: '1 этаж', y: 0 },
    { w: w2, h: h2, corridorZ: 4, kind: 'upper', name: '2 этаж', y: FLOOR_Y },
    { w: w3, h: h3, corridorZ: 3, kind: 'upper', name: '3 этаж · башня', y: 2 * FLOOR_Y },
    { w: wb, h: hb, corridorZ: 3, kind: 'base', name: 'Подвал · катакомбы', y: -FLOOR_Y },
  ];
}

export function generateMansion(seed: string, diff: Difficulty, size: 'small' | 'medium' | 'large' = 'medium'): House {
  const rng = new RNG(`${seed}|mansion2|${diff.id}|${size}`);
  const needsOf = (r: RouteId) => (r==='crypt'||r==='lift') ? [...ROUTES[r].items] : ROUTES[r].items.slice(0, diff.exitItems);
  const LEVEL_SPECS = levelSpecs(size);

  // ================= УРОВНИ =================
  const levels: Level[] = [];
  let ox = 0;
  for (const sp of LEVEL_SPECS) {
    levels.push({ id: levels.length, kind: sp.kind, name: sp.name, ox, w: sp.w, h: sp.h, y: sp.y, r: sp.corridorZ });
    ox += sp.w + GAP;
  }
  // Крыша особняка — отдельный верхний уровень: по люку с 3 этажа игрок реально выходит на кровлю.
  const ROOF_LV = levels.length;
  const roofW = Math.max(8, LEVEL_SPECS[2].w - 2);
  const roofH = LEVEL_SPECS[2].h;
  levels.push({ id: ROOF_LV, kind: 'upper', name: 'Крыша особняка', ox, w: roofW, h: roofH, y: 3 * FLOOR_Y, r: 0 });
  ox += roofW + GAP;
  const W = ox - GAP;
  const H = Math.max(...LEVEL_SPECS.map((s) => s.h), roofH);

  // ================= КОМНАТЫ =================
  const rooms: Room[] = [];
  /** комнаты этажа: коридор, верхний ряд, нижний ряд */
  const lvRooms: { hall: Room; top: Room[]; bottom: Room[]; all: Room[] }[] = [];

  /** Разбить ряд преимущественно на узкие отрезки по 2 клетки: комнат больше, площадь меньше */
  const splitRow = (total: number): number[] => {
    const out: number[] = [];
    let left = total;
    while (left > 0) {
      let w = left <= 3 ? left : (rng.chance(0.78) ? 2 : 3);
      if (left - w === 1) w = Math.min(left, w + 1);
      out.push(w);
      left -= w;
    }
    return out;
  };

  for (let li = 0; li < LEVEL_SPECS.length; li++) {
    const sp = LEVEL_SPECS[li];
    const lv = levels[li];
    const mk = (x: number, z: number, w: number, h: number, hall: boolean, type: RoomType, name: string) => {
      const r: Room = {
        id: rooms.length, x: lv.ox + x, y: z, w, h, hall, level: li, type, name,
        locked: false, secret: type === 'm_secret',
        parent: -1, parentEdge: '', children: [], depth: 0, visited: false,
      };
      rooms.push(r);
      return r;
    };
    const hall = mk(0, sp.corridorZ, sp.w, 1, true, 'm_corridor', `Галерея · ${sp.name}`);
    const top: Room[] = [];
    const bottom: Room[] = [];
    // Глубокий ряд из 4 клеток часто делим ещё и по глубине:
    // получается маленькая внешняя комната и маленькая комната у коридора — их больше, а площадь меньше.
    const addSegment = (list: Room[], x: number, z: number, w: number, h: number, topRow: boolean) => {
      if (h >= 4 && rng.chance(0.55)) {
        const hOuter = 2, hInner = h - 2;
        if (topRow) {
          list.push(mk(x, z, w, hOuter, false, 'hall', ''));
          list.push(mk(x, z + hOuter, w, hInner, false, 'hall', ''));
        } else {
          list.push(mk(x, z, w, hInner, false, 'hall', ''));
          list.push(mk(x, z + hInner, w, hOuter, false, 'hall', ''));
        }
        return;
      }
      list.push(mk(x, z, w, h, false, 'hall', ''));
    };
    let cx = 0;
    for (const w of splitRow(sp.w)) { addSegment(top, cx, 0, w, sp.corridorZ, true); cx += w; }
    cx = 0;
    for (const w of splitRow(sp.w)) { addSegment(bottom, cx, sp.corridorZ + 1, w, sp.h - sp.corridorZ - 1, false); cx += w; }

    // раздаём типы из перемешанного пула
    const pool = rng.shuffle([...TYPE_POOLS[li]]);
    const ordinary = [...top, ...bottom];
    ordinary.forEach((r, i) => {
      const t = pool[i % pool.length];
      r.type = t;
      r.name = '';
    });
    // имена: уникальны в пределах этажа (добавляем порядковый номер при совпадении)
    const usedNames = new Set<string>([hall.name]);
    for (const r of ordinary) {
      const base = baseName(r.type);
      let n = base;
      let k = 2;
      while (usedNames.has(n)) n = `${base} №${k++}`;
      usedNames.add(n);
      r.name = n;
    }
    lvRooms.push({ hall, top, bottom, all: [hall, ...ordinary] });
  }

  // Игрок ВСЕГДА просыпается в своей спальне на 1 этаже у коридора:
  // эту комнату нельзя запирать, делать потайной, вложенной или комнатой выхода.
  const playerRoom: Room = (() => {
    const corrZ = LEVEL_SPECS[0].corridorZ;
    const adjacent = lvRooms[0].bottom.filter((r) => r.y === corrZ + 1);
    const spacious = adjacent.filter((r) => r.w * r.h >= 8);
    const pool = spacious.length ? spacious : adjacent;
    const room = rng.pick(pool.length ? pool : lvRooms[0].bottom);
    room.type = 'm_bedroom';
    room.name = 'Твоя комната';
    return room;
  })();

  const roofRoom: Room = {
    id: rooms.length, x: levels[ROOF_LV].ox, y: 0, w: roofW, h: roofH,
    hall: false, level: ROOF_LV, type: 'm_roof', name: 'Крыша особняка',
    locked: false, secret: false,
    parent: -1, parentEdge: '', children: [], depth: 0, visited: false,
  };
  rooms.push(roofRoom);

  function baseName(t: RoomType): string {
    const map: Record<string, string> = {
      m_foyer: 'Парадный вестибюль', m_hunting: 'Охотничий зал', m_ballroom: 'Бальный зал',
      m_gallery: 'Портретная галерея', m_greenhouse: 'Оранжерея', m_library: 'Библиотека',
      m_dining: 'Рыцарский зал', m_alchemy: 'Лаборатория алхимика', m_clocktower: 'Зал часов',
      m_crypt: 'Фамильный склеп', m_winevault: 'Винный погреб', m_armory: 'Оружейная палата',
      m_observatory: 'Обсерватория', m_mansard: 'Мансарда', m_terrace: 'Терраса',
      m_chamber: 'Покои', m_billiards: 'Бильярдный салон', m_secret: 'Тайник',
      m_catacombs: 'Катакомбы', m_bedroom: 'Спальня', m_corridor: 'Галерея', m_laundry: 'Прачечная', m_roof: 'Крыша особняка', m_archive: 'Секретный архив', m_mirrorhall: 'Зеркальная галерея', m_ice: 'Соляной грот', m_lift: 'Камера лифта',
      cellar: 'Погреб', boiler: 'Котельная', workshop: 'Мастерская',
    };
    return map[t] ?? 'Комната';
  }

  const cellRoom = new Int16Array(W * H).fill(-1);
  const cellLevel = new Int8Array(W * H).fill(-1);
  for (const rm of rooms) for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
    cellRoom[z * W + x] = rm.id;
    cellLevel[z * W + x] = rm.level;
  }
  const roomAt = (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= H ? -1 : cellRoom[z * W + x]);

  // ================= ГРАНИ =================
  const edges = new Map<string, Edge>();
  const addEdge = (o: 'V' | 'H', cx: number, cz: number, a: number, b: number) => {
    if (a === b) return;
    const key = `${o}${cx},${cz}`;
    edges.set(key, { key, o, cx, cz, type: 'wall', a, b, side: 1, open: false, locked: false, found: false });
  };
  for (let cz = 0; cz <= H; cz++) for (let cx = 0; cx < W; cx++) addEdge('H', cx, cz, roomAt(cx, cz - 1), roomAt(cx, cz));
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx <= W; cx++) addEdge('V', cx, cz, roomAt(cx - 1, cz), roomAt(cx, cz));

  const setE = (lv: number, lx: number, lz: number, d: number, type: EdgeType, keyKind?: ItemKind): Edge | null => {
    const e = edges.get(edgeOf(levels[lv].ox + lx, lz, d));
    if (!e) return null;
    e.type = type;
    if (keyKind) { e.keyKind = keyKind; e.locked = true; }
    if (type === 'boarded' || type === 'grate' || type === 'earth') e.locked = true;
    return e;
  };
  const isOpening = (e?: Edge) => !!e && e.type !== 'wall' && e.type !== 'window';

  // ================= ПЕРЕХОДЫ ЭТАЖ / КОРИДОР =================
  /** вырезать дверь между комнатой ряда и коридором в случайной клетке стены */
  const corridorDoor = (rm: Room, top: boolean, type: EdgeType = 'door', keyKind?: ItemKind) => {
    const z = top ? LEVEL_SPECS[rm.level].corridorZ : LEVEL_SPECS[rm.level].corridorZ;
    const lx0 = rm.x - levels[rm.level].ox;
    const lx = lx0 + rng.int(0, rm.w - 1);
    return setE(rm.level, lx, z, top ? 0 : 2, type, keyKind);
  };

  // Запертые комнаты: по две на особняк, ключи разных цветов
  const allOrdinary = lvRooms.flatMap((l) => [...l.top, ...l.bottom]);
  const lockPool = rng.shuffle(allOrdinary.filter((r) => {
    const cz = LEVEL_SPECS[r.level].corridorZ;
    const adjacent = r.y + r.h === cz || r.y === cz + 1;
    return adjacent && r.w * r.h >= 6 && r.id !== playerRoom.id;
  }));
  const lockedRooms = lockPool.slice(0, 2);
  const keyColors = rng.shuffle([...KEY_KINDS]);
  const lockedKey = new Map<number, ItemKind>();
  lockedRooms.forEach((r, i) => {
    const k = keyColors[i % keyColors.length];
    lockedKey.set(r.id, k);
    r.locked = true;
    r.type = i === 0 ? 'm_library' : 'm_chamber';
    r.name = i === 0 ? 'Библиотека под замком' : 'Опоясанные покои';
  });

  // ---------- Соседние пары комнат одного этажа (для вложенных комнат и тайных проходов) ----------
  const wallPairs: [Room, Room, Edge][] = [];
  for (const e of edges.values()) {
    if (e.a < 0 || e.b < 0 || e.type !== 'wall') continue;
    const ra = rooms[e.a], rb = rooms[e.b];
    if (ra.level !== rb.level) continue;
    if (ra.hall || rb.hall) continue;
    wallPairs.push([ra, rb, e]);
  }
  const pairsOf = (r: Room) => wallPairs.filter(([a, b]) => a === r || b === r);

  // ---------- Вложенные комнаты: часть покоев не имеет двери в коридор,
  // в них попадают только через соседнюю комнату (как в первой части «дом → комната → комната») ----------
  const enSuite = new Set<Room>();
  const ordinary = lvRooms.flatMap((l) => [...l.top, ...l.bottom]);
  // Комната становится «вложенной» только если у неё есть сосед с прямым выходом в коридор:
  // иначе она может отрезаться от дома.
  const corridorAdjacent = (r: Room) => {
    const cz = LEVEL_SPECS[r.level].corridorZ;
    return r.y + r.h === cz || r.y === cz + 1;
  };
  for (const r of rng.shuffle([...ordinary])) {
    if (r.locked || r.secret || r.id === playerRoom.id) continue;
    if (!corridorAdjacent(r)) { enSuite.add(r); continue; } // внешняя комната после деления по глубине — всегда вложенная
    if (!rng.chance(0.22)) continue;
    const openNeighbors = pairsOf(r).filter(([a, b, e]) => e.type === 'wall' && !enSuite.has(a === r ? b : a) && !(a === r ? b : a).locked);
    if (openNeighbors.length) enSuite.add(r);
  }

  // Обычные двери в коридор (для комнат с прямым выходом)
  const doorEdges: Edge[] = [];
  for (const l of lvRooms) {
    for (const r of [...l.top, ...l.bottom]) {
      if (enSuite.has(r) || !corridorAdjacent(r)) continue;
      const isTop = l.top.includes(r);
      const key = lockedKey.get(r.id);
      const t: EdgeType = key ? 'locked' : rng.chance(0.12) ? 'arch' : 'door';
      const e = corridorDoor(r, isTop, t, key);
      if (e) doorEdges.push(e);
    }
  }

  // Двери из соседних комнат в «вложенные» покои
  for (const r of enSuite) {
    // соединяем только с соседом, у которого есть свой выход в коридор
    const cands = rng.shuffle(pairsOf(r)).filter(([a, b, e]) => {
      const other = a === r ? b : a;
      return e.type === 'wall' && !enSuite.has(other) && !other.locked && !other.secret && corridorAdjacent(other);
    });
    let opened = false;
    for (const [, , e] of cands) {
      e.type = 'door';
      opened = true;
      break;
    }
    if (!opened) {
      // запасной вариант: дверь в любого незапертого и непотайного соседа
      for (const [ra, rb, e] of rng.shuffle(pairsOf(r))) {
        const other = ra === r ? rb : ra;
        if (e.type === 'wall' && !other.locked && !other.secret) {
          e.type = 'door';
          opened = true;
          break;
        }
      }
    }
    if (!opened && corridorAdjacent(r)) {
      // страховка: возвращаем прямой выход в коридор
      enSuite.delete(r);
      const isTop = lvRooms[r.level].top.includes(r);
      const e = corridorDoor(r, isTop, 'door');
      if (e) doorEdges.push(e);
    }
  }

  // ================= ТАЙНЫЕ ПРОХОДЫ (новые, которых нет в первой части) =================
  const adjacentPairs: [Room, Room, Edge][] = wallPairs.filter(
    ([ra, rb, e]) => e.type === 'wall' && !ra.locked && !rb.locked && !ra.secret && !rb.secret,
  );
  const secretKinds: EdgeType[] = ['statuepass', 'fireplacepass', 'shelf', 'clockpass', 'carpet', 'statuepass', 'fireplacepass'];
  rng.shuffle(adjacentPairs);
  const secretRooms: Room[] = [];
  const reservedRooms = new Set<number>();
  const specialSpecs: { lv: number; type: RoomType; name: string; edge: EdgeType }[] = [
    { lv: 0, type: 'm_archive', name: 'Секретный архив', edge: 'paintingpass' },
    { lv: 1, type: 'm_mirrorhall', name: 'Зеркальная галерея', edge: 'mirrorpass' },
    { lv: 2, type: 'm_ice', name: 'Соляной грот', edge: 'leverpass' },
    { lv: 3, type: 'm_lift', name: 'Камера лифта', edge: 'sealpass' },
  ];
  const specialRooms = new Map<RoomType, Room>();
  for (const spec of specialSpecs) {
    const pool = [...lvRooms[spec.lv].top, ...lvRooms[spec.lv].bottom].filter((r) =>
      r.id !== playerRoom.id && !r.locked && !r.secret && !reservedRooms.has(r.id) && !(spec.lv===3 && r===lvRooms[3].bottom[lvRooms[3].bottom.length-1]) &&
      (spec.lv!==3 || r.y===0 || r.y+r.h===levels[3].h || r.x===levels[3].ox || r.x+r.w===levels[3].ox+levels[3].w) &&
      pairsOf(r).some(([a,b,e]) => e.type === 'wall' && !(a === r ? b : a).locked && (a === r ? b : a).id !== playerRoom.id));
    const chosen = pool.length ? rng.pick(pool) : rng.pick([...lvRooms[spec.lv].top,...lvRooms[spec.lv].bottom].filter((r)=>r.id!==playerRoom.id&&!r.locked&&!reservedRooms.has(r.id)));
    if (chosen) { reservedRooms.add(chosen.id); specialRooms.set(spec.type, chosen); }
  }

  const secretHosts = new Set<number>(); // комнаты, уже служащие хозяином тайной двери, не могут стать потайными позже
  let secretsMade = 0;
  for (const [ra, rb, e] of adjacentPairs) {
    if (secretsMade >= 7) break;
    // одна из комнат становится потайной (только через этот проход), вторая — «хозяин»:
    // фасад статуи/камина/шкафа обязан смотреть именно в комнату хозяина.
    // Конвенция строителя (как в первой части): side=-1, если хозяин — комната a; side=1, если хозяин — комната b.
    const secret = rng.chance(0.5) ? ra : rb;
    const host = secret === ra ? rb : ra;
    // ни секретная комната, ни её «хозяин» не должны быть потайными сами по себе:
    // иначе фасад окажется в другой потайной комнате, а не в жилой
    if (secretRooms.includes(secret) || secretRooms.includes(host)) continue;
    if (secret.secret || host.secret) continue;
    if (secretHosts.has(secret.id) || reservedRooms.has(secret.id) || reservedRooms.has(host.id)) continue;
    if (secret.id === playerRoom.id || host.id === playerRoom.id) continue;
    // потайная комната не должна оставаться обычной «вложенной»: её единственный вход — этот проход
    if (enSuite.has(secret)) continue;
    const kind = secretKinds[secretsMade % secretKinds.length];
    e.type = kind;
    e.side = e.a === host.id ? -1 : 1;
    secret.secret = true;
    secret.type = 'm_secret';
    const secretNames = ['Тайник стража', 'Пепельный тайник', 'Тайная библиотека', 'Хранилище графини', 'Кукольный чулан', 'Сокровищница рода', 'Потайная комната'];
    secret.name = secretNames[secretsMade % secretNames.length];
    secretRooms.push(secret);
    secretHosts.add(host.id);
    // закрываем все остальные проходы в потайную комнату, чтобы вход был только через тайную дверь
    for (const e2 of edges.values()) {
      if (e2 === e || e2.type === 'wall' || e2.type === 'window') continue;
      if ((e2.a === secret.id || e2.b === secret.id) && e2.a >= 0 && e2.b >= 0) {
        e2.type = 'wall';
        e2.locked = false;
        e2.keyKind = undefined;
      }
    }
    secretsMade++;
  }

  // Вентиляционные лазы, заколоченные двери и завинченные люки между комнатами
  let extra = 0;
  for (const [ra, rb, e] of wallPairs) {
    if (extra >= 6) break;
    if (e.type !== 'wall') continue;
    if (ra.secret || rb.secret) continue;
    const t: EdgeType = extra % 3 === 0 ? 'vent' : extra % 3 === 1 ? 'boarded' : 'grate';
    e.type = t;
    extra++;
  }

  // ---------- Страховка связности: ни одна комната не должна остаться отрезанной ----------
  const isPassage = (e?: Edge) => {
    if (!e) return false;
    return !['wall', 'window', 'exit', 'garage', 'tunnel', 'railgate', 'riverpass', 'cryptexit', 'roofexit'].includes(e.type);
  };
  const ensureConnected = () => {
    for (let pass = 0; pass < 3; pass++) {
      for (const l of lvRooms) {
        const seen = new Set<number>([l.hall.id]);
        const q = [l.hall.id];
        while (q.length) {
          const id = q.pop()!;
          for (const e of edges.values()) {
            if (!isPassage(e)) continue;
            const other = e.a === id ? e.b : e.b === id ? e.a : -1;
            if (other < 0 || seen.has(other)) continue;
            if (rooms[other].level !== l.hall.level) continue;
            seen.add(other);
            q.push(other);
          }
        }
        for (const r of [...l.top, ...l.bottom]) {
          if (seen.has(r.id)) continue;
          // внешняя (не коридорная) комната соединяется дверью с уже достижимым соседом
          let fixed = false;
          for (const [ra, rb, e] of pairsOf(r)) {
            const other = ra === r ? rb : ra;
            if (seen.has(other.id) && e.type === 'wall') {
              e.type = 'door';
              fixed = true;
              break;
            }
          }
          if (fixed) { seen.add(r.id); continue; }
          if (!corridorAdjacent(r)) continue;
          const isTop = l.top.includes(r);
          const e = corridorDoor(r, isTop, 'door');
          if (e) {
            seen.add(r.id);
            doorEdges.push(e);
            enSuite.delete(r);
          }
        }
      }
    }
  };
  ensureConnected();

  // ================= ОКНА (за ними — лес) =================
  for (const e of edges.values()) {
    if (e.type !== 'wall' || (e.a < 0) === (e.b < 0)) continue;
    const inside = rooms[e.a >= 0 ? e.a : e.b];
    if (inside.level === 3 || inside.level === ROOF_LV) continue; // в подвале и на крыше окон нет
    if (inside.secret) continue;
    const p = inside.hall ? 0.22 : 0.62;
    if (rng.chance(p)) e.type = 'window';
  }

  // ================= ВЫХОДЫ =================
  // Комнаты выходов НИКОГДА не бывают запертыми или потайными: иначе ключ от них
  // может оказаться за самой дверью, и весь этаж останется недоступен.
  const forceExitRoom = (rm: Room) => {
    const wasSecret = rm.secret;
    rm.locked = false;
    rm.secret = false;
    const li = lockedRooms.indexOf(rm);
    if (li >= 0) lockedRooms.splice(li, 1);
    lockedKey.delete(rm.id);
    const si = secretRooms.indexOf(rm);
    if (si >= 0) secretRooms.splice(si, 1);
    secretHosts.delete(rm.id);
    for (const e of edges.values()) {
      if ((e.a === rm.id || e.b === rm.id) && e.type === 'locked') {
        const other = rooms[e.a === rm.id ? e.b : e.a];
        if (other && other.hall) {
          e.type = 'door';
          e.locked = false;
          e.keyKind = undefined;
        }
      }
      // если комната была потайной, её тайная дверь становится обычной — комната больше не секретная
      if (wasSecret && (e.a === rm.id || e.b === rm.id) && ['statuepass', 'fireplacepass', 'shelf', 'clockpass', 'carpet'].includes(e.type)) {
        const other = rooms[e.a === rm.id ? e.b : e.a];
        if (other && !other.secret) {
          e.type = 'door';
          e.locked = false;
          e.keyKind = undefined;
        }
      }
    }
  };
  const pickExitRoom = (pool: Room[]) => {
    const okPool = pool.filter((r) => !lockedKey.has(r.id) && !r.secret && r.id !== playerRoom.id);
    const src = okPool.length ? okPool : pool;
    return src.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
  };
  // Парадная дверь: южная стена нижнего ряда 1 этажа (самый просторный зал = вестибюль)
  const groundBottom = lvRooms[0].bottom;
  const entryRoom = pickExitRoom(groundBottom);
  entryRoom.type = 'm_foyer';
  entryRoom.name = 'Парадный вестибюль';
  forceExitRoom(entryRoom);
  const entryX = entryRoom.x - levels[0].ox + Math.floor(entryRoom.w / 2);
  const exitEdge = setE(0, entryX, LEVEL_SPECS[0].h - 1, 2, 'exit')!;

  // Побег с крыши: брешь в парапете на восточной стороне кровли.
  // Игрок сначала поднимается на крышу по люку с 3 этажа (бронзовый ключ), кладёт доску через пролом
  // в настиле и сбрасывает верёвочную лестницу вниз по стене особняка.
  const roofEdge = setE(ROOF_LV, roofW - 1, Math.floor(roofH / 2), 1, 'roofexit')!;

  // Заваленный тоннель: восточная стена катакомб в подвале
  const baseBottom = lvRooms[3].bottom;
  const tunnelRoom = pickExitRoom([baseBottom[baseBottom.length - 1]]);
  tunnelRoom.type = 'm_catacombs';
  tunnelRoom.name = 'Катакомбы за завалом';
  forceExitRoom(tunnelRoom);
  const tunnelEdge = setE(3, tunnelRoom.x - levels[3].ox + tunnelRoom.w - 1, tunnelRoom.y + Math.floor(tunnelRoom.h / 2), 1, 'tunnel')!;

  const mkExit = (route: RouteId, e: Edge, override?: number): ExitDef => {
    const fr = edgeFrame(e);
    const room = override ?? (e.a < 0 ? e.b : e.a);
    const din = room === e.b ? 1 : -1;
    return {
      route, needs: needsOf(route), edge: e,
      room,
      x: fr.x, z: fr.z, nx: -fr.nx * din, nz: -fr.nz * din, furn: -1,
    };
  };
  const exits: ExitDef[] = [mkExit('door', exitEdge), mkExit('tunnel', tunnelEdge), mkExit('roof', roofEdge)];

  // ---------- Новый побег в секретной локации: тайный ход в фамильном склепе ----------
  // В подвале обязательно есть потайная комната, доступная только через скрытый проход.
  // В ней — каменная плита с глазом статуи: слеза графини, кирка и канат.
  const baseRooms = lvRooms[3].all.filter((r) => !r.hall);
  const exteriorEdge = (r: Room) => [...edges.values()].find((e) => (e.a === r.id && e.b < 0) || (e.b === r.id && e.a < 0));
  let cryptRoom = baseRooms.find((r) => r.secret && !reservedRooms.has(r.id) && r.id !== tunnelRoom.id && exteriorEdge(r)) ?? null;
  if (!cryptRoom) {
    const cand = rng.pick(baseRooms.filter((r) => !reservedRooms.has(r.id) && r.id !== tunnelRoom.id && exteriorEdge(r)));
    cryptRoom = cand;
    cryptRoom.secret = true;
    cryptRoom.type = 'm_crypt';
    cryptRoom.name = 'Тайная усыпальница';
    cryptRoom.locked = false;
    // вход — только через скрытый проход из соседней комнаты, фасадом в комнату хозяина
    const ps = rng.shuffle(pairsOf(cryptRoom)).filter(([ra, rb, e]) => {
      const other = ra === cryptRoom ? rb : ra;
      return e.type === 'wall' && !other.secret;
    });
    if (ps.length) {
      const [ra, rb, e] = ps[0];
      const host = ra === cryptRoom ? rb : ra;
      e.type = rng.chance(0.5) ? 'fireplacepass' : 'statuepass';
      e.side = e.a === host.id ? -1 : 1;
      // остальные входы в усыпальницу закрываем: только тайный проход
      for (const e2 of edges.values()) {
        if (e2 === e || e2.type === 'wall' || e2.type === 'window') continue;
        if ((e2.a === cryptRoom.id || e2.b === cryptRoom.id) && e2.a >= 0 && e2.b >= 0) {
          e2.type = 'wall';
          e2.locked = false;
          e2.keyKind = undefined;
        }
      }
    }
  }
  cryptRoom.type = 'm_crypt';
  cryptRoom.name = 'Тайная усыпальница графини';
  // внешняя стена склепа — каменная плита с тайным ходом вниз
  let cryptEdge: Edge | null = null;
  for (const e of edges.values()) {
    if ((e.a === cryptRoom.id && e.b < 0) || (e.b === cryptRoom.id && e.a < 0)) {
      if (e.type === 'wall') { cryptEdge = e; break; }
    }
  }
  if (!cryptEdge) cryptEdge = [...edges.values()].find((e) => e.type === 'wall' && (e.a === cryptRoom.id || e.b === cryptRoom.id)) ?? null;
  if (cryptEdge) {
    cryptEdge.type = 'cryptexit';
    exits.push(mkExit('crypt', cryptEdge, cryptRoom.id));
  }
  // Четыре гарантированных новых локаций: зеркало, картина, рычаг и печать.
  // Каждый вход — единственный, остальные двери закрыты; мебель и предметы — тематические.
  for (const spec of specialSpecs) {
    const rm = specialRooms.get(spec.type);
    if (!rm) continue;
    rm.secret = true; rm.locked = false; rm.type = spec.type; rm.name = spec.name;
    const choices = rng.shuffle(pairsOf(rm)).filter(([a,b,e]) => {
      const host = a === rm ? b : a;
      return (e.type === 'wall' || e.type === 'door') && !host.secret && !host.locked && host.id !== playerRoom.id && !reservedRooms.has(host.id);
    });
    if (choices.length) {
      const [a,b,e] = choices[0], host = a === rm ? b : a;
      e.type = spec.edge; e.side = e.a === host.id ? -1 : 1; e.open = false; e.found = false;
      for (const e2 of edges.values()) {
        if (e2 === e || e2.type === 'wall' || e2.type === 'window') continue;
        if ((e2.a === rm.id || e2.b === rm.id) && e2.a >= 0 && e2.b >= 0) {
          e2.type = 'wall'; e2.locked = false; e2.keyKind = undefined;
        }
      }
    }
    secretRooms.push(rm);
  }
  const liftRoom = specialRooms.get('m_lift');
  if (liftRoom) {
    const wall = exteriorEdge(liftRoom) ?? [...edges.values()].find((e) => e.type === 'wall' && (e.a === liftRoom.id || e.b === liftRoom.id) && (e.a<0||e.b<0||!rooms[e.a===liftRoom.id?e.b:e.a].hall));
    if (wall) { wall.type = 'liftexit'; exits.push(mkExit('lift', wall, liftRoom.id)); }
  }
  // после закрытия лишних входов в усыпальницу убеждаемся, что никто не отрезался от коридора
  ensureConnected();

  // ================= МЕБЕЛЬ =================
  const furniture: Furn[] = [];
  const blocked = new Uint8Array(W * H);
  const usedCells = new Set<number>();

  const mkFurn = (type: FurnType, x: number, z: number, rot: number, room: number): Furn => {
    const sp = FURN[type];
    const f: Furn = {
      id: furniture.length, type, x, z, rot, w: sp.w, d: sp.d, h: sp.h, room,
      opened: false, item: -1, variant: rng.int(0, 999), link: -1,
    };
    furniture.push(f);
    return f;
  };

  /** свободные клетки комнаты, где мебель НЕ перекроет ни один проём */
  const wallSlotsOf = (rm: Room): { x: number; z: number; d: number }[] => {
    const res: { x: number; z: number; d: number }[] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const c = z * W + x;
      if (usedCells.has(c)) continue;
      let bad = false;
      for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) bad = true;
      if (bad) continue;
      const ws: number[] = [];
      for (let d = 0; d < 4; d++) {
        const e = edges.get(edgeOf(x, z, d));
        if (e && (e.type === 'wall' || e.type === 'window')) ws.push(d);
      }
      if (!ws.length) continue;
      res.push({ x, z, d: ws[rng.int(0, ws.length - 1)] });
    }
    return rng.shuffle(res);
  };
  /** свободные «внутренние» клетки комнаты (для столов, сундуков посреди зала) */
  const centerSlotsOf = (rm: Room): { x: number; z: number }[] => {
    const res: { x: number; z: number }[] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const c = z * W + x;
      if (usedCells.has(c)) continue;
      // посреди зала ставим только в настоящие внутренние клетки — никогда вплотную к дверному проёму
      if (z === rm.y || z === rm.y + rm.h - 1 || x === rm.x || x === rm.x + rm.w - 1) continue;
      let bad = false;
      for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) bad = true;
      if (bad) continue;
      res.push({ x, z });
    }
    return rng.shuffle(res);
  };

  /** клетки, где стоит высокая мебель — на этих стенах нельзя вешать бра и картины */
  const tallCells = new Set<number>();
  /** клетки лестниц и люков: их нельзя блокировать для бабки */
  const linkCells = new Set<number>();
  const markTall = (f: Furn, cell: number, center: boolean) => {
    if (f.h > 1.35) tallCells.add(cell);
    // Как в первой части: преграждают путь только крупные предметы ПОСРЕДИ комнаты.
    // Мебель вдоль стен не блокируется, иначе бабка не сможет пройти по комнате.
    if (center && !linkCells.has(cell)) blocked[cell] = 1;
  };
  const placeAt = (type: FurnType, rm: Room, slot: { x: number; z: number; d: number }): Furn => {
    const sp = FURN[type];
    const cx = (slot.x + 0.5) * CS, cz = (slot.z + 0.5) * CS;
    const off = CS / 2 - WT / 2 - 0.03 - sp.d / 2;
    const f = mkFurn(type, cx + DIRS[slot.d][0] * off, cz + DIRS[slot.d][1] * off, ROT_BY_SIDE[slot.d], rm.id);
    usedCells.add(slot.z * W + slot.x);
    markTall(f, slot.z * W + slot.x, false);
    return f;
  };
  const placeCenterAt = (type: FurnType, rm: Room, slot: { x: number; z: number }, rot: number): Furn => {
    const f = mkFurn(type, (slot.x + 0.5) * CS, (slot.z + 0.5) * CS, rot, rm.id);
    usedCells.add(slot.z * W + slot.x);
    markTall(f, slot.z * W + slot.x, true);
    return f;
  };
  /** свободные участки стен для настенного декора (бра, картины, трофеи, факелы) */
  const decorSlotsOf = (rm: Room): { x: number; z: number; d: number }[] => {
    const res: { x: number; z: number; d: number }[] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      const c = z * W + x;
      if (tallCells.has(c)) continue;
      let bad = false;
      for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) bad = true;
      if (bad) continue;
      for (let d = 0; d < 4; d++) {
        const e = edges.get(edgeOf(x, z, d));
        // бра, картины и факелы — только на глухих стенах, никогда на окнах
        if (e && e.type === 'wall') res.push({ x, z, d });
      }
    }
    return rng.shuffle(res);
  };

  // Расстановка мебели: по стенам, много и плотно.
  // ВАЖНО: вызывается ПОСЛЕ того, как заняты клетки под лестницы и люки, иначе люки некуда ставить.
  const placeAllFurniture = () => {
  for (const rm of rooms) {
    if (rm.hall) {
      // в галереях — скамьи, латы, часы вдоль стен
      const slots = wallSlotsOf(rm);
      const n = Math.min(slots.length, Math.max(2, Math.floor((rm.w + rm.h) / 2)));
      const pickList = rng.shuffle(['bench', 'm_armor', 'clock', 'chest', 'barrel', 'boxes'] as FurnType[]);
      for (let i = 0; i < n && i < slots.length; i++) placeAt(pickList[i % pickList.length], rm, slots[i]);
      continue;
    }
    const recipe = M_RECIPES[rm.type] ?? ['chest', 'boxes', 'barrel', 'table'];
    if (['m_archive','m_mirrorhall','m_ice','m_lift'].includes(rm.type)) {
      const slots=wallSlotsOf(rm); const types:FurnType[]=rm.type==='m_archive'?['desk','chest']:rm.type==='m_lift'?['workbench','chest']:['chest','chest'];
      for(let i=0;i<Math.min(2,slots.length);i++) placeAt(types[i],rm,slots[i]);
      continue;
    }
    if (rm.type === 'm_roof') {
      // Крыша пустая: только три сундука у парапета.
      const rslots = wallSlotsOf(rm);
      rslots.filter((s) => !linkCells.has(s.z*W+s.x)).slice(0,3).forEach((slot) => placeAt('chest', rm, slot));
      continue;
    }
    const slots = wallSlotsOf(rm);
    const want = Math.min(slots.length, 4 + Math.floor((rm.w * rm.h) / 3));
    for (let i = 0; i < want && i < slots.length; i++) {
      placeAt(recipe[i % recipe.length], rm, slots[i]);
    }
    // одна-две крупные вещи посреди зала
    const centers = centerSlotsOf(rm);
    const centerType: FurnType | null =
      rm.type === 'm_dining' || rm.type === 'm_billiards' ? 'table'
        : rm.type === 'm_ballroom' ? 'm_organ'
          : rm.type === 'm_crypt' ? 'm_sarcophagus'
            : rm.type === 'm_winevault' || rm.type === 'm_catacombs' ? 'm_cask'
              : rm.type === 'm_alchemy' ? 'm_cauldron'
                : rm.type === 'm_observatory' ? 'm_astrolabe'
                  : rm.type === 'm_terrace' ? 'bench'
                    : ['m_library', 'm_study', 'm_gallery'].includes(rm.type) ? 'table' : null;
    if (centerType && centers.length) {
      placeCenterAt(centerType, rm, centers[0], rng.int(0, 3));
      if (centers.length > 1 && rng.chance(0.5)) {
        placeCenterAt(rng.pick<FurnType>(['chest', 'boxes', 'barrel', 'armchair']), rm, centers[1], rng.int(0, 3));
      }
    }
  }
  };

  // ================= ПЕРЕХОДЫ МЕЖДУ ЭТАЖАМИ =================
  const links: Link[] = [];
  const decor: Decor[] = [];
  const traps: TrapDef[] = [];

  const freeCellIn = (rm: Room, center = false): { x: number; z: number; d: number } | null => {
    const list = center ? centerSlotsOf(rm).map((c) => ({ ...c, d: rng.int(0, 3) })) : wallSlotsOf(rm);
    return list.length ? list[0] : null;
  };

  const addStairs = (up: Room, down: Room) => {
    // Как в первой части: ОБА конца — у стены и с ориентацией от стены.
    // Раньше верхний конец ставился в центр со случайным поворотом, из-за чего
    // марш визуально шёл не в ту сторону (лестница «вверх», а ведёт вниз).
    // Ищем пару слотов у ОДНОЙ стены: тогда шахта лестницы выглядит цельно сверху донизу.
    const suList = wallSlotsOf(up);
    const sdList = wallSlotsOf(down);
    let suWall: { x: number; z: number; d: number } | undefined;
    let sdWall: { x: number; z: number; d: number } | undefined;
    for (const cand of suList) {
      const match = sdList.find((x) => x.d === cand.d);
      if (match) { suWall = cand; sdWall = match; break; }
    }
    let fu: Furn, fl: Furn;
    let su: { x: number; z: number }, sd: { x: number; z: number };
    if (suWall && sdWall) {
      linkCells.add(suWall.z * W + suWall.x);
      linkCells.add(sdWall.z * W + sdWall.x);
      fu = placeAt('stairwell', up, suWall);
      fl = placeAt('stairs', down, sdWall);
      su = suWall;
      sd = sdWall;
    } else {
      const suC = centerSlotsOf(up)[0];
      const sdC = centerSlotsOf(down)[0];
      if (!suC || !sdC) return;
      linkCells.add(suC.z * W + suC.x);
      linkCells.add(sdC.z * W + sdC.x);
      fu = placeCenterAt('stairwell', up, suC, rng.int(0, 3));
      fl = placeCenterAt('stairs', down, sdC, rng.int(0, 3));
      su = suC;
      sd = sdC;
    }
    fu.link = fl.link = links.length;
    links.push({
      id: links.length, kind: 'stairs',
      a: su.z * W + su.x, b: sd.z * W + sd.x,
      fa: fu.id, fb: fl.id, hidden: false, found: true,
    });
  };
  // Парадная лестница 1 -> 2, башенная 2 -> 3, каменная 1 -> подвал
  const pickRoom = (lv: number, preferBottom = false) => {
    const l = lvRooms[lv];
    const pool = preferBottom ? l.bottom : [...l.top, ...l.bottom];
    return rng.pick(pool);
  };
  for (const [u, d, bottom] of [[1, 0, false], [2, 1, true], [0, 3, false]] as [number, number, boolean][]) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const before = links.length;
      addStairs(pickRoom(u, rng.chance(0.5)), pickRoom(d, bottom || rng.chance(0.5)));
      if (links.length > before) break;
    }
  }

  const addHatch = (up: Room, down: Room, opts: { cover?: Link['cover']; lockedBy?: ItemKind }) => {
    const su = freeCellIn(up, true) ?? freeCellIn(up);
    const sd = freeCellIn(down, true) ?? freeCellIn(down);
    if (!su || !sd) return null;
    linkCells.add(su.z * W + su.x);
    linkCells.add(sd.z * W + sd.x);
    const fu = placeCenterAt('hatch', up, su, rng.int(0, 3));
    const fl = placeAt('ladder', down, sd);
    fu.link = fl.link = links.length;
    const link: Link = {
      id: links.length, kind: 'hatch', cover: opts.cover, lockedBy: opts.lockedBy,
      unlocked: opts.lockedBy ? false : undefined,
      a: su.z * W + su.x, b: sd.z * W + sd.x,
      fa: fu.id, fb: fl.id,
      hidden: !!opts.cover, found: !opts.cover && !opts.lockedBy,
    };
    links.push(link);
    return link;
  };

  // Ровно ОДИН люк на каждую соседнюю пару этажей (первым всегда верхний конец: люк в полу, внизу — лестница).
  const hatchPlan: [number, number, Link['cover']][] = [
    [1, 0, 'rug'],
    [2, 1, 'hay'],
    [0, 3, undefined],
  ];
  rng.shuffle(hatchPlan);
  const hatchLinks: (Link | null)[] = [];
  for (const [u, d, cover] of hatchPlan) {
    let link: Link | null = null;
    for (let attempt = 0; attempt < 12 && !link; attempt++) {
      link = addHatch(pickRoom(u, rng.chance(0.5)), pickRoom(d, rng.chance(0.5)), { cover });
    }
    hatchLinks.push(link);
  }
  // Люк на крышу: верхний конец — на кровле, внизу на 3 этаже приставная лестница. Открывается бронзовым ключом.
  {
    let roofLink: Link | null = null;
    for (let attempt = 0; attempt < 12 && !roofLink; attempt++) {
      roofLink = addHatch(roofRoom, pickRoom(2, rng.chance(0.5)), { lockedBy: 'bronze_key' });
    }
    hatchLinks.push(roofLink);
  }
  // один из люков прячем под ковром — добавляем ковёр-декор поверх
  for (const l of hatchLinks) {
    if (!l || l.cover !== 'rug') continue;
    const f = furniture[l.fa];
    decor.push({ kind: 'rug', x: f.x, z: f.z, rot: f.rot, variant: rng.int(0, 2), room: f.room, link: l.id });
  }

  const linkAt = new Map<number, Link[]>();
  for (const l of links) {
    for (const c of [l.a, l.b]) {
      if (!linkAt.has(c)) linkAt.set(c, []);
      linkAt.get(c)!.push(l);
    }
  }

  // Теперь, когда лестницы и люки заняли свои клетки, плотно заполняем комнаты мебелью
  placeAllFurniture();

  // ================= ПРЕДМЕТЫ =================
  const items: Item[] = [];
  const occupied = new Set<string>();
  const occupancyKey = (room: number, x: number, z: number) => `${room}:${Math.round(x * 3)}:${Math.round(z * 3)}`;
  const freeFloor = (room: number, x: number, z: number) => {
    const rm=rooms[room]; if(!rm) return {x,z};
    const tooClose=(px:number,pz:number)=>items.some((it)=>it.room===room&&Math.hypot(it.x-px,it.z-pz)<0.65);
    if(!tooClose(x,z)&&!occupied.has(occupancyKey(room,x,z))) return {x,z};
    const cands:{x:number;z:number;score:number}[]=[];
    for(let zz=rm.y*CS+0.55;zz<(rm.y+rm.h)*CS-0.3;zz+=0.65)
      for(let xx=rm.x*CS+0.55;xx<(rm.x+rm.w)*CS-0.3;xx+=0.65){
        if(tooClose(xx,zz)||occupied.has(occupancyKey(room,xx,zz))) continue;
        const nearFurniture=furniture.some(f=>f.room===room&&Math.hypot(f.x-xx,f.z-zz)<0.65);
        cands.push({x:xx,z:zz,score:Math.hypot(xx-x,zz-z)+(nearFurniture?8:0)});
      }
    cands.sort((a,b)=>a.score-b.score);
    return cands[0]??{x,z};
  };
  const pushItem = (kind: ItemKind, x: number, y: number, z: number, room: number, furn: number, hidden: boolean) => {
    if (furn < 0) { const p = freeFloor(room,x,z); x=p.x; z=p.z; }
    const it: Item = { id: items.length, kind, x, y, z, room, furn, hidden, taken: false };
    items.push(it);
    occupied.add(occupancyKey(room,x,z));
    return it;
  };
  // Комнаты, куда игрок попадает сразу, без ключей и инструментов:
  // сюда кладутся все ключи, инструменты и предметы побегов — иначе возможен софтлок
  // (ключ от запертой комнаты внутри неё самой, молоток за заколоченной дверью и т.п.).
  const trulyOpenIds = new Set<number>([playerRoom.id]);
  {
    // Блокируют доступ только замки/инструменты. Тайные проходы (статуя, камин, шкаф, часы,
    // ковёр, картина, рычаг, печать) открываются руками — значит их комнаты тоже доступны сразу.
    const blockedTypes = new Set(['wall', 'window', 'exit', 'tunnel', 'roofexit', 'cryptexit', 'liftexit', 'locked', 'boarded', 'grate', 'earth', 'mirrorpass']);
    const queue = [playerRoom.id];
    const tryAdd = (id: number) => {
      if (id < 0 || trulyOpenIds.has(id)) return;
      const rm = rooms[id];
      if (!rm || rm.locked) return;
      trulyOpenIds.add(id);
      queue.push(id);
    };
    while (queue.length) {
      const id = queue.pop()!;
      for (const e of edges.values()) {
        if (blockedTypes.has(e.type)) continue;
        if (e.a === id) tryAdd(e.b);
        else if (e.b === id) tryAdd(e.a);
      }
      for (const l of links) {
        if (l.lockedBy) continue;
        const ra = cellRoom[l.a], rb = cellRoom[l.b];
        if (ra === id) tryAdd(rb);
        else if (rb === id) tryAdd(ra);
      }
    }
  }
  const trulyOpen = (r: Room) => trulyOpenIds.has(r.id) && !r.locked;
  const openRooms = allOrdinary.filter(trulyOpen);

  // ================= РАСКЛАДКА ПРЕДМЕТОВ =================
  // Любой предмет может оказаться в любой комнате: сначала собираем ВСЕ места особняка
  // (поверхности мебели, ящики, сундуки и точки на полу), затем перемешиваем их сидом.
  // Единственное ограничение — проходимость: то, чем открывают замки и ловушки,
  // не может лежать за этим же замком. Всё остальное (оружие, еда, расходники) — где угодно,
  // включая потайные комнаты, запертые покои и сундуки на крыше.
  const startRoom = playerRoom;

  type Spot = { room: number; furn: number; x: number; y: number; z: number; hidden: boolean };
  const allSpots: Spot[] = [];
  for (const f of furniture) {
    if (f.link >= 0) continue;                 // лестницы и люки — не хранилище
    const sp = FURN[f.type];
    const cp = sp.container ? sp.cpos : sp.surf;
    if (!cp) continue;
    const [wx, wz] = furnToWorld(f, cp[0], cp[2]);
    allSpots.push({ room: f.room, furn: f.id, x: wx, y: cp[1], z: wz, hidden: !!sp.container });
  }
  // точки на полу: по нескольку в каждой комнате, вдали от проёмов и мебели
  for (const rm of rooms) {
    const n = Math.max(1, Math.min(4, Math.round(rm.w * rm.h / 4)));
    const cells: { x: number; z: number }[] = [];
    for (let z = rm.y; z < rm.y + rm.h; z++) for (let x = rm.x; x < rm.x + rm.w; x++) {
      if (usedCells.has(z * W + x)) continue;
      let nearOpening = false;
      for (let d = 0; d < 4; d++) if (isOpening(edges.get(edgeOf(x, z, d)))) nearOpening = true;
      if (nearOpening) continue;
      cells.push({ x, z });
    }
    for (const c of rng.shuffle(cells).slice(0, n)) {
      allSpots.push({ room: rm.id, furn: -1, x: (c.x + 0.5) * CS, y: 0.06, z: (c.z + 0.5) * CS, hidden: false });
    }
  }
  rng.shuffle(allSpots);
  const openSpots = allSpots.filter((sp) => trulyOpen(rooms[sp.room]));
  const usedSpots = new Set<Spot>();

  /** берёт случайное свободное место; openOnly — только достижимое без инструментов */
  const placeAnywhere = (kind: ItemKind, openOnly: boolean): boolean => {
    const pools = openOnly ? [openSpots, allSpots] : [allSpots];
    for (const pool of pools) {
      for (const spot of pool) {
        if (usedSpots.has(spot)) continue;
        if (spot.furn >= 0 && furniture[spot.furn].item >= 0) continue;
        usedSpots.add(spot);
        const it = pushItem(kind, spot.x, spot.y, spot.z, spot.room, spot.furn, spot.hidden);
        if (spot.furn >= 0) furniture[spot.furn].item = it.id;
        return true;
      }
    }
    // запасной вариант: свободная точка пола в любой доступной комнате
    const rm = rng.pick(openRooms.length ? openRooms : allOrdinary);
    if (!rm) return false;
    const pt = freeFloor(rm.id, (rm.x + rm.w / 2) * CS, (rm.y + rm.h / 2) * CS);
    pushItem(kind, pt.x, 0.06, pt.z, rm.id, -1, false);
    return true;
  };

  // --- что вообще нужно на этой сложности ---
  // Предметы побега существуют ТОЛЬКО если они входят в маршрут текущей сложности:
  // на «Лёгкой» дверная ручка, кусачки и ножовка не появляются вовсе.
  const needed = new Set<ItemKind>(exits.flatMap((e) => e.needs));
  for (const l of links) if (l.lockedBy) needed.add(l.lockedBy);
  for (const k of lockedKey.values()) needed.add(k);

  // Инструменты, которые нужны не только для побега, но и для быта особняка.
  // Линза открывает зеркальную галерею, поэтому она тоже обязана существовать.
  const utility: ItemKind[] = ['hammer', 'screwdriver', 'scissors', 'wrench', 'lens'];
  if ([...edges.values()].some((e) => e.type === 'earth')) utility.push('shovel');

  // 1. Критичное: ключи, предметы побега и инструменты — в доступной части дома, но в ЛЮБЫХ комнатах.
  const critical: ItemKind[] = [...needed, ...utility.filter((k) => !needed.has(k))];
  for (const kind of rng.shuffle(critical)) placeAnywhere(kind, true);

  // 2. Доски для трещин — не меньше, чем самих трещин будет в доме (минимум 3).
  for (let i = 0; i < 3; i++) placeAnywhere('board', true);

  // 3. Всё остальное — по всему особняку, включая тайники, запертые покои и крышу.
  const loot: ItemKind[] = [
    'crossbow', 'flaregun', 'lockpick', 'map', 'chestkey',
    'bolt', 'bolt', 'flare', 'flare', 'candle', 'candle', 'charm',
    'smoke', 'smoke', 'bell', 'bell', 'oil', 'oil', 'salt', 'salt',
    'jam', 'jam', 'jam', 'pie', 'pie', 'pie',
  ];
  for (const kind of rng.shuffle(loot)) placeAnywhere(kind, false);

  // 4. Один запертый сундук с наградой — сид решает, какой именно и где.
  // Внутри никогда не бывает критичного предмета: иначе ключ от сундука мог бы лежать в нём же.
  const criticalSet = new Set<ItemKind>([...critical, 'board']);
  const chests = furniture.filter((f) => {
    if (f.type !== 'chest' || f.item < 0 || f.locked) return false;
    const it = items[f.item];
    return !!it && !criticalSet.has(it.kind);
  });
  const bonusChest = chests.length ? rng.pick(chests) : null;
  if (bonusChest) bonusChest.locked = true;


  // Стартовая комната: кровать, тумбочка и письменный стол обязательны
  for (const need of ['bed', 'nightstand', 'desk'] as FurnType[]) {
    if (furniture.some((f) => f.room === startRoom.id && f.type === need)) continue;
    const sl = freeCellIn(startRoom);
    if (sl) { placeAt(need, startRoom, sl); continue; }
    // запасной вариант для крошечных комнат: любая незанятая клетка, спинкой к глухой стене
    outer: for (let cz = startRoom.y; cz < startRoom.y + startRoom.h; cz++) {
      for (let cx = startRoom.x; cx < startRoom.x + startRoom.w; cx++) {
        if (usedCells.has(cz * W + cx)) continue;
        let d = 0;
        for (let dd = 0; dd < 4; dd++) {
          const e = edges.get(edgeOf(cx, cz, dd));
          if (e && (e.type === 'wall' || e.type === 'window')) { d = dd; break; }
        }
        placeAt(need, startRoom, { x: cx, z: cz, d });
        break outer;
      }
    }
  }

  // Страховка: каждый предмет, нужный для любого из трёх побегов, обязан существовать
  const placedKinds = new Set(items.map((it) => it.kind));
  const required: ItemKind[] = exits.flatMap((e) => e.needs);
  const forcePlace = (kind: ItemKind) => {
    // крайний случай: кладём предмет в центр любой открытой комнаты, чтобы побег всегда был проходим
    const rm = rng.pick(openRooms.length ? openRooms : ordinary);
    const p = freeFloor(rm.id, (rm.x + rm.w / 2) * CS, (rm.y + rm.h / 2) * CS);
    pushItem(kind, p.x, 0.06, p.z, rm.id, -1, false);
  };
  for (const k of required) {
    if (placedKinds.has(k)) continue;
    placeAnywhere(k, true);
    placedKinds.add(k);
  }
  // и запасные ключи, чтобы запертые комнаты не оказались навсегда закрытыми
  for (const k of lockedKey.values()) if (!placedKinds.has(k)) { placeAnywhere(k, true); placedKinds.add(k); }
  for (const l of links) {
    if (!l.lockedBy || placedKinds.has(l.lockedBy)) continue;
    placeAnywhere(l.lockedBy, true);
    placedKinds.add(l.lockedBy);
  }
  void forcePlace;

  // Финальная ревизия: расходников может быть несколько, инструменты и ключи — строго по одному.
  const REPEATABLE = new Set<ItemKind>(['jam', 'pie', 'smoke', 'bell', 'oil', 'bolt', 'candle', 'board', 'flare', 'salt']);
  {
    const seen = new Set<ItemKind>();
    const kept: Item[] = [];
    const remap = new Map<number, number>();
    for (const it of items) {
      if (!REPEATABLE.has(it.kind)) {
        if (seen.has(it.kind)) { remap.set(it.id, -1); continue; }
        seen.add(it.kind);
      }
      remap.set(it.id, kept.length);
      kept.push(it);
    }
    kept.forEach((it, idx) => { it.id = idx; });
    items.splice(0, items.length, ...kept);
    for (const f of furniture) {
      if (f.item >= 0) f.item = remap.get(f.item) ?? -1;
    }
  }

  // ================= ДЕКОР =================
  // Подвесные люстры в больших залах
  for (const rm of rooms) {
    if (rm.hall || rm.type === 'm_roof') continue;
    // В бальном зале по центру стоит орган — люстра там пересекалась бы с трубами.
    if (rm.w * rm.h >= 6 && rm.type !== 'm_ballroom' && rng.chance(0.85)) {
      decor.push({
        kind: 'm_chandelier',
        x: (rm.x + rm.w / 2) * CS,
        z: (rm.y + rm.h / 2) * CS,
        rot: 0, variant: rng.int(0, 2), room: rm.id,
      });
    }
    // Настенный декор строго по стенам: бра со свечами, старинные портреты, охотничьи трофеи, факелы в подвале.
    // Никогда не посреди коридора и не в воздухе — только на свободных участках стены.
    const slots = decorSlotsOf(rm);
    const want = Math.min(slots.length, 3 + Math.floor((rm.w + rm.h) / 2));
    const taken = new Set<number>();
    for (let i = 0; i < want; i++) {
      const s = slots[i];
      // одна декорация на клетку и ось стены: ни поперёк угла, ни друг на друге
      const key = (s.z * W + s.x) * 2 + (s.d % 2);
      if (taken.has(key)) continue;
      taken.add(key);
      const off = CS / 2 - WT / 2 - 0.085;
      const wx = (s.x + 0.5) * CS + DIRS[s.d][0] * off;
      const wz = (s.z + 0.5) * CS + DIRS[s.d][1] * off;
      const roll = rng.next();
      const kind: Decor['kind'] =
        rm.level === 3 ? 'torch'
          : roll < 0.42 ? 'm_sconce'
            : roll < 0.66 ? 'm_portrait'
              : roll < 0.82 ? 'm_trophy'
                : roll < 0.92 ? 'mirror' : 'picture';
      decor.push({ kind, x: wx, z: wz, rot: ROT_BY_SIDE[s.d], variant: rng.int(0, 5), room: rm.id });
    }
  }
  // Галереи: факелы/бра по стенам и каменные гаргульи в углах
  for (const l of lvRooms) {
    const slots = decorSlotsOf(l.hall);
    const want = Math.min(slots.length, 5);
    const taken = new Set<number>();
    for (let i = 0; i < want; i++) {
      const s = slots[i];
      const key = (s.z * W + s.x) * 2 + (s.d % 2);
      if (taken.has(key)) continue;
      taken.add(key);
      const off = CS / 2 - WT / 2 - 0.085;
      const wx = (s.x + 0.5) * CS + DIRS[s.d][0] * off;
      const wz = (s.z + 0.5) * CS + DIRS[s.d][1] * off;
      const kind: Decor['kind'] = l.hall.level === 3 ? 'torch' : i % 3 === 2 ? 'm_portrait' : 'm_sconce';
      decor.push({ kind, x: wx, z: wz, rot: ROT_BY_SIDE[s.d], variant: rng.int(0, 5), room: l.hall.id });
    }
    if (rng.chance(0.8)) {
      const s = slots[slots.length - 1];
      if (s) {
        const off = CS / 2 - WT / 2 - 0.085;
        decor.push({
          kind: 'm_gargoyle',
          x: (s.x + 0.5) * CS + DIRS[s.d][0] * off,
          z: (s.z + 0.5) * CS + DIRS[s.d][1] * off,
          rot: ROT_BY_SIDE[s.d], variant: 0, room: l.hall.id,
        });
      }
    }
    // настенные часы в галерее
    if (slots.length) {
      const s = slots[Math.floor(slots.length / 2)];
      const off = CS / 2 - WT / 2 - 0.085;
      decor.push({
        kind: 'clock', x: (s.x + 0.5) * CS + DIRS[s.d][0] * off,
        z: (s.z + 0.5) * CS + DIRS[s.d][1] * off,
        rot: ROT_BY_SIDE[s.d], variant: 0, room: l.hall.id,
      });
    }
  }

  // Смотровая терраса и катакомбы: каменные гаргульи и факелы вокруг выходов
  for (const [rm, kind] of [[tunnelRoom, 'torch'], [entryRoom, 'm_sconce']] as [Room, Decor['kind']][]) {
    const slots = decorSlotsOf(rm).slice(0, 3);
    for (const s of slots) {
      const off = CS / 2 - WT / 2 - 0.085;
      decor.push({
        kind,
        x: (s.x + 0.5) * CS + DIRS[s.d][0] * off,
        z: (s.z + 0.5) * CS + DIRS[s.d][1] * off,
        rot: ROT_BY_SIDE[s.d], variant: 0, room: rm.id,
      });
    }
  }

  // ================= ЛОВУШКИ (новое в части 2) =================
  /**
   * 1) Трещины в полу: наступишь — пол проваливается, падаешь на этаж ниже,
   *    потомишься и ползёшь, пока не придёшь в себя.
   * 2) Растяжки у проходов: заденешь — звон разнесётся по дому, бабка примчится.
   *    Растяжку можно перерезать ножницами (ЛКМ).
   * 3) Маятники и газовые плиты: можно обойти или обезвредить.
   */
  // --- трещины в полу: большие, на дверных проходах ---
  // Падение — строго в соответствующую клетку этажом ниже (с поиском свободной клетки по соседству),
  // иначе игрок мог оказаться в пустоте между уровнями.
  const landingCellFor = (fromLevel: number, fallLevel: number, wx: number, wz: number) => {
    const localX = Math.floor(wx / CS) - levels[fromLevel].ox;
    const localZ = Math.floor(wz / CS);
    const below = levels[fallLevel];
    const bx = Math.max(0, Math.min(below.w - 1, localX));
    const bz = Math.max(0, Math.min(below.h - 1, localZ));
    const candidates: { x: number; z: number; dist: number }[] = [];
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const x = below.ox + bx + dx, z = bz + dz;
      if (x < below.ox || x >= below.ox + below.w || z < 0 || z >= below.h) continue;
      const c = z * W + x;
      const room = rooms[cellRoom[c]];
      if (!room || room.secret) continue;
      candidates.push({ x, z, dist: Math.abs(dx) + Math.abs(dz) });
    }
    candidates.sort((a, b) => a.dist - b.dist);
    for (const cand of candidates) {
      const c = cand.z * W + cand.x;
      if (!usedCells.has(c) && !blocked[c]) return cand;
    }
    return candidates[0] ?? { x: below.ox + bx, z: bz, dist: 0 };
  };
  const crackEdges = rng.shuffle(
    [...edges.values()].filter((e) => {
      if (e.a < 0 || e.b < 0) return false;
      if (!['door', 'arch', 'vent'].includes(e.type)) return false;
      const lv = rooms[e.a].level;
      if (lv === 3 || lv === ROOF_LV) return false;
      if (rooms[e.a].id === playerRoom.id || rooms[e.b].id === playerRoom.id) return false;
      return true;
    }),
  );
  const usedCrackEdges = new Set<string>();
  let cracksMade = 0;
  for (const e of crackEdges) {
    if (cracksMade >= 6) break;
    if (usedCrackEdges.has(e.key)) continue;
    usedCrackEdges.add(e.key);
    const lv = rooms[e.a].level;
    const fallLevel = lv === 0 ? 3 : lv - 1;
    const fr = edgeFrame(e);
    const land = landingCellFor(lv, fallLevel, fr.x, fr.z);
    usedCells.add(land.z * W + land.x);
    traps.push({
      kind: 'crack',
      x: fr.x, z: fr.z,
      level: lv, room: e.a, rot: e.o === 'H' ? 0 : 1, sprung: false, cut: false,
      fallLevel,
      fx: (land.x + 0.5) * CS,
      fz: (land.z + 0.5) * CS,
    });
    cracksMade++;
  }
  // --- растяжки на проходах ---
  const wireEdges = [...edges.values()].filter((e) => e.a >= 0 && e.b >= 0 && ['door', 'arch', 'vent'].includes(e.type) && !usedCrackEdges.has(e.key));
  rng.shuffle(wireEdges);
  for (let i = 0; i < Math.min(9, wireEdges.length); i++) {
    const e = wireEdges[i];
    const fr = edgeFrame(e);
    traps.push({
      kind: 'wire',
      x: fr.x, z: fr.z,
      level: rooms[e.a].level, room: e.a,
      rot: e.o === 'H' ? 0 : 1, sprung: false, cut: false,
      fallLevel: rooms[e.a].level, fx: fr.x, fz: fr.z,
    });
  }
  // --- маятник и газовые пластины: на проходах, не в стенах ---
  const extraEdges=rng.shuffle([...edges.values()].filter(e=>e.a>=0&&e.b>=0&&['door','arch'].includes(e.type)&&!usedCrackEdges.has(e.key)));
  const wireKeys=new Set(traps.filter(t=>t.kind==='wire').map(t=>`${t.level}:${t.x.toFixed(2)}:${t.z.toFixed(2)}`));
  let extraTraps=0;
  for(const e of extraEdges){
    if(extraTraps>=6) break;
    const fr=edgeFrame(e), lv=rooms[e.a].level;
    if(lv===ROOF_LV) continue;
    const key=`${lv}:${fr.x.toFixed(2)}:${fr.z.toFixed(2)}`;
    if(wireKeys.has(key)) continue;
    traps.push({kind:extraTraps%2?'gas':'pendulum',x:fr.x,z:fr.z,level:lv,room:e.a,rot:e.o==='H'?0:1,sprung:false,cut:false,fallLevel:lv,fx:fr.x,fz:fr.z});
    extraTraps++;
  }

  // Дедупликация декора: две декорации не могут стоять в одной точке —
  // иначе их грани накладываются друг на друга и картинка мигает.
  // Настенный декор: не больше одного на клетку и ось стены в комнате.
  // Люстра: не больше одной на комнату (дубли у входной комнаты больше не появятся).
  {
    const WALL_KINDS = new Set<Decor['kind']>(['torch', 'm_sconce', 'm_portrait', 'm_trophy', 'm_gargoyle', 'clock', 'picture', 'mirror']);
    const seen = new Set<string>();
    const kept: Decor[] = [];
    for (const d of decor) {
      let k: string | null = null;
      if (d.kind === 'm_chandelier') k = `${d.room}|chandelier`;
      else if (WALL_KINDS.has(d.kind)) {
        const cx = Math.floor(d.x / CS), cz = Math.floor(d.z / CS);
        k = `${d.room}|${cx}|${cz}|${d.rot & 1}`;
      }
      if (k) {
        if (seen.has(k)) continue;
        seen.add(k);
      }
      kept.push(d);
    }
    decor.splice(0, decor.length, ...kept);
  }

  // ================= СТАРТ И СКРИПУЧИЕ ПОЛОВИЦЫ =================
  const startCell = (() => {
    for (let z = startRoom.y; z < startRoom.y + startRoom.h; z++) {
      for (let x = startRoom.x; x < startRoom.x + startRoom.w; x++) {
        const c = z * W + x;
        if (!usedCells.has(c) && !isOpening(edges.get(edgeOf(x, z, 0)))) return c;
      }
    }
    return startRoom.y * W + startRoom.x;
  })();
  const creaky = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = cellRoom[i];
    if (r < 0 || r === startRoom.id || usedCells.has(i) || cellLevel[i] === 3) continue;
    if (rng.chance(diff.creak)) creaky[i] = 1;
  }

  const house: House = {
    seed, mansion: true, full: false, v12: false, diffId: diff.id, w: W, h: H,
    levels, rooms, cellRoom, cellLevel, edges, furniture, items, decor, traps, links, linkAt, exits, blocked,
    creaky,
    start: {
      x: ((startCell % W) + 0.5) * CS,
      z: (((startCell / W) | 0) + 0.5) * CS,
      // смотрим в центр своей комнаты, а не в случайную стену
      yaw: Math.atan2(-(((startRoom.x + startRoom.w / 2) * CS) - ((startCell % W) + 0.5) * CS), -(((startRoom.y + startRoom.h / 2) * CS) - (((startCell / W) | 0) + 0.5) * CS)),
      cell: startCell,
    },
    grannyCell: 0, attempt: 0, houseH: LEVEL_SPECS[0].h,
    yard: null, yardRooms: [], shedRoom: -1, well: null, secret: null, raft: null,
    brickRoom: -1, safeRoom: -1, safe: null, fridge: null,
  };

  // Бабка стартует как можно дальше от игрока
  const g = bfs(house, startCell, 'granny');
  let best = -1, bestD = -1;
  for (let i = 0; i < W * H; i++) {
    const r = cellRoom[i];
    if (r < 0 || usedCells.has(i) || blocked[i] || r === startRoom.id || cellLevel[i] < 0) continue;
    if (g.dist[i] > bestD) { bestD = g.dist[i]; best = i; }
  }
  if (best >= 0 && bestD >= 3) house.grannyCell = best;

  if (!validate(house)) {
    console.warn('[mansion] validate failed for seed', seed);
  }
  return house;
}
