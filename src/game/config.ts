export const CS = 2.4; // размер клетки дома, м
export const WH = 2.9; // высота стен
export const WT = 0.2; // толщина стен
export const FLOOR_Y = 3.3; // высота этажа
export const GAP = 14; // зазор между этажами на общей сетке, клеток

export type DifficultyId = 'peaceful' | 'easy' | 'normal' | 'hard' | 'extreme';

export interface Difficulty {
  id: DifficultyId;
  name: string;
  desc: string;
  granny: boolean;
  days: number;
  locks: number;
  exitItems: number;
  secretRooms: number;
  extra: number;
  grannyWalk: number;
  grannyChase: number;
  viewDist: number;
  hearing: number;
  loseTime: number;
  detectRate: number;
  checkHide: number;
  creak: number;
  hunt: number;
  jams: number;
  bolts: number;
  stun: number;
}

export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  peaceful: {
    id: 'peaceful', name: 'Мирная', desc: 'Бабули нет дома. Спокойно исследуй дом, ищи тайники и выбирайся любым путём.',
    granny: false, days: 1, locks: 3, exitItems: 3, secretRooms: 2, extra: 3,
    grannyWalk: 0, grannyChase: 0, viewDist: 0, hearing: 0, loseTime: 0, detectRate: 0,
    checkHide: 0, creak: 0.05, hunt: 0, jams: 0, bolts: 0, stun: 0,
  },
  easy: {
    id: 'easy', name: 'Лёгкая', desc: 'Бабуля глуховата и нетороплива. 5 дней, по 2 предмета на каждый путь побега, оглушение на 14 секунд.',
    granny: true, days: 5, locks: 2, exitItems: 2, secretRooms: 1, extra: 3,
    grannyWalk: 1.4, grannyChase: 2.75, viewDist: 9, hearing: 0.7, loseTime: 2.5, detectRate: 0.9,
    checkHide: 0, creak: 0.04, hunt: 0.12, jams: 4, bolts: 5, stun: 14,
  },
  normal: {
    id: 'normal', name: 'Нормальная', desc: 'Бабуля слышит бег и скрип половиц. 4 дня, по 3 предмета на путь побега, оглушение на 10 секунд.',
    granny: true, days: 4, locks: 3, exitItems: 3, secretRooms: 2, extra: 3,
    grannyWalk: 2.1, grannyChase: 4.1, viewDist: 12, hearing: 1.0, loseTime: 3.5, detectRate: 1.5,
    checkHide: 0.15, creak: 0.06, hunt: 0.25, jams: 3, bolts: 4, stun: 10,
  },
  hard: {
    id: 'hard', name: 'Сложная', desc: 'Бабуля быстрая, слышит через весь этаж и заглядывает в шкафы. 3 дня, больше замков.',
    granny: true, days: 3, locks: 4, exitItems: 3, secretRooms: 2, extra: 3,
    grannyWalk: 2.5, grannyChase: 4.7, viewDist: 15, hearing: 1.3, loseTime: 4.5, detectRate: 2.4,
    checkHide: 0.35, creak: 0.09, hunt: 0.4, jams: 3, bolts: 3, stun: 8,
  },
  extreme: {
    id: 'extreme', name: 'Кошмар', desc: 'Один день. Бабуля быстрее тебя, оглушение всего 6 с. В v1.2 пролезает через люки и вентиляцию!',
    granny: true, days: 1, locks: 4, exitItems: 4, secretRooms: 2, extra: 4,
    grannyWalk: 2.9, grannyChase: 5.25, viewDist: 18, hearing: 1.6, loseTime: 6, detectRate: 4,
    checkHide: 0.6, creak: 0.12, hunt: 0.55, jams: 2, bolts: 3, stun: 6,
  },
};

export const DIFF_ORDER: DifficultyId[] = ['peaceful', 'easy', 'normal', 'hard', 'extreme'];

export type SizeId = 'small' | 'medium' | 'large';

export interface SizeDef {
  id: SizeId;
  name: string;
  w: number; h: number; // первый этаж
  w2: number; h2: number; // второй этаж
  wb: number; hb: number; // подвал
  locks: number; // добавка к числу запертых комнат
  secret: number;
}

export const SIZES: Record<SizeId, SizeDef> = {
  small: { id: 'small', name: 'Небольшой', w: 9, h: 8, w2: 7, h2: 6, wb: 6, hb: 5, locks: 0, secret: 0 },
  medium: { id: 'medium', name: 'Большой', w: 11, h: 9, w2: 9, h2: 7, wb: 7, hb: 5, locks: 1, secret: 1 },
  large: { id: 'large', name: 'Огромный', w: 13, h: 10, w2: 11, h2: 8, wb: 8, hb: 6, locks: 2, secret: 1 },
};
export const SIZE_ORDER: SizeId[] = ['small', 'medium', 'large'];

export type ItemKind =
  | 'key_red' | 'key_blue' | 'key_green' | 'key_yellow' | 'key_purple' | 'key_orange'
  | 'master' | 'crowbar' | 'cutters' | 'handle'
  | 'car_key' | 'gas' | 'battery' | 'spark'
  | 'hammer' | 'wrench' | 'saw'
  | 'jam' | 'pie' | 'crossbow' | 'bolt' | 'map' | 'screwdriver' | 'chestkey'
  | 'shed_key' | 'crank' | 'coal' | 'loco_key' | 'regulator' | 'depot_key' | 'shovel'
  | 'safe_note' | 'raft_planks' | 'raft_rope' | 'raft_sail' | 'sewer_key'
  // --- часть 2: лесной особняк ---
  | 'plank' | 'rope_ladder' | 'winch_handle' | 'lockpick' | 'smoke'
  | 'bronze_key' | 'bell' | 'gem' | 'oil'
  | 'pickaxe' | 'rope' | 'candle' | 'charm' | 'board' | 'scissors' | 'flaregun' | 'flare' | 'lift_key' | 'gear' | 'fuse' | 'lens' | 'salt';

export const KEY_KINDS: ItemKind[] = ['key_red', 'key_blue', 'key_green', 'key_yellow', 'key_purple', 'key_orange'];

export const ITEM_INFO: Record<ItemKind, { name: string; color: string; acc: string }> = {
  key_red: { name: 'Красный ключ', color: '#d6334c', acc: 'красный ключ' },
  key_blue: { name: 'Синий ключ', color: '#3f7fd9', acc: 'синий ключ' },
  key_green: { name: 'Зелёный ключ', color: '#4fa64a', acc: 'зелёный ключ' },
  key_yellow: { name: 'Жёлтый ключ', color: '#e8b21e', acc: 'жёлтый ключ' },
  key_purple: { name: 'Фиолетовый ключ', color: '#8e5bd0', acc: 'фиолетовый ключ' },
  key_orange: { name: 'Оранжевый ключ', color: '#ee7b2a', acc: 'оранжевый ключ' },
  master: { name: 'Главный ключ', color: '#d9a441', acc: 'главный ключ' },
  crowbar: { name: 'Гвоздодёр', color: '#7c8791', acc: 'гвоздодёр' },
  cutters: { name: 'Кусачки', color: '#e2574c', acc: 'кусачки' },
  handle: { name: 'Дверная ручка', color: '#c9a45a', acc: 'дверную ручку' },
  car_key: { name: 'Ключ зажигания', color: '#aeb6bd', acc: 'ключ зажигания' },
  gas: { name: 'Канистра бензина', color: '#d63a2f', acc: 'канистру бензина' },
  battery: { name: 'Аккумулятор', color: '#3b4654', acc: 'аккумулятор' },
  spark: { name: 'Свеча зажигания', color: '#e9e4da', acc: 'свечу зажигания' },
  hammer: { name: 'Молоток', color: '#8a6a45', acc: 'молоток' },
  wrench: { name: 'Разводной ключ', color: '#9aa5ad', acc: 'разводной ключ' },
  saw: { name: 'Ножовка', color: '#c7ced4', acc: 'ножовку' },
  jam: { name: 'Банка варенья', color: '#a3123a', acc: 'банку варенья' },
  pie: { name: 'Пирожок', color: '#d99a3d', acc: 'пирожок' },
  crossbow: { name: 'Арбалет деда', color: '#7a5230', acc: 'арбалет' },
  bolt: { name: 'Болт с присоской', color: '#e8534a', acc: 'болт' },
  map: { name: 'План дома', color: '#f3e3b8', acc: 'план дома' },
  screwdriver: { name: 'Отвёртка', color: '#f2b632', acc: 'отвёртку' },
  chestkey: { name: 'Ключ от сундука', color: '#d9aa45', acc: 'ключ от сундука' },
  shed_key: { name: 'Ключ от сарая', color: '#b57038', acc: 'ключ от сарая' },
  crank: { name: 'Ручка для колодца', color: '#d95f43', acc: 'ручку для колодца' },
  coal: { name: 'Мешок угля', color: '#2f2b2c', acc: 'мешок угля' },
  loco_key: { name: 'Ключ машиниста', color: '#c9a03a', acc: 'ключ машиниста' },
  regulator: { name: 'Рычаг регулятора', color: '#c23b3b', acc: 'рычаг регулятора' },
  depot_key: { name: 'Ключ от депо', color: '#5b8fb5', acc: 'ключ от депо' },
  shovel: { name: 'Лопата', color: '#8a6a45', acc: 'лопату' },
  safe_note: { name: 'Листочек с паролем', color: '#fff3c4', acc: 'листочек с паролем' },
  raft_planks: { name: 'Связка досок', color: '#b07a45', acc: 'связку досок' },
  raft_rope: { name: 'Канат для плота', color: '#c9a45a', acc: 'канат для плота' },
  raft_sail: { name: 'Парус для плота', color: '#f3e9d2', acc: 'парус для плота' },
  sewer_key: { name: 'Ключ от канализации', color: '#3f8f7a', acc: 'ключ от канализации' },
  plank: { name: 'Доска-мостик', color: '#b07a45', acc: 'доску-мостик' },
  rope_ladder: { name: 'Верёвочная лестница', color: '#c9a45a', acc: 'верёвочную лестницу' },
  winch_handle: { name: 'Ручка лебёдки', color: '#8a6a45', acc: 'ручку лебёдки' },
  lockpick: { name: 'Отмычка', color: '#4fc3d9', acc: 'отмычку' },
  smoke: { name: 'Дымовая шашка', color: '#8d9aa5', acc: 'дымовую шашку' },
  bronze_key: { name: 'Бронзовый ключ', color: '#c98a2e', acc: 'бронзовый ключ' },
  bell: { name: 'Старинный колокол', color: '#d9a441', acc: 'старинный колокол' },
  gem: { name: 'Слеза графини', color: '#4fc3d9', acc: 'слезу графини' },
  oil: { name: 'Флакон масла', color: '#a8b04a', acc: 'флакон масла' },
  pickaxe: { name: 'Кирка', color: '#7c8791', acc: 'кирку' },
  rope: { name: 'Канат', color: '#c9a45a', acc: 'канат' },
  candle: { name: 'Церковная свеча', color: '#f5e6c0', acc: 'церковную свечу' },
  charm: { name: 'Оберег графини', color: '#8e5bd0', acc: 'оберег графини' },
  board: { name: 'Длинная доска', color: '#c4935f', acc: 'длинную доску' },
  scissors: { name: 'Ножницы', color: '#d9b446', acc: 'ножницы' },
  flaregun: { name: 'Ракетница', color: '#e36742', acc: 'ракетницу' },
  flare: { name: 'Сигнальная ракета', color: '#ff844d', acc: 'сигнальную ракету' },
  lift_key: { name: 'Ключ от лифта', color: '#64b8a8', acc: 'ключ от лифта' },
  gear: { name: 'Латунная шестерня', color: '#b59a44', acc: 'латунную шестерню' },
  fuse: { name: 'Предохранитель', color: '#8fd0a8', acc: 'предохранитель' },
  lens: { name: 'Кварцевая линза', color: '#a8dce4', acc: 'кварцевую линзу' },
  salt: { name: 'Соляной кристалл', color: '#d4e5dc', acc: 'соляной кристалл' },
};

export type RouteId = 'door' | 'car' | 'tunnel' | 'train' | 'raft' | 'roof' | 'crypt' | 'lift';
export const ROUTE_ORDER: RouteId[] = ['door', 'car', 'tunnel'];
export const ROUTE_ORDER_11: RouteId[] = ['door', 'car', 'tunnel', 'train'];
export const ROUTE_ORDER_12: RouteId[] = ['door', 'car', 'tunnel', 'train', 'raft'];
/** Часть 2 — лесной особняк: главная дверь, заваленный проход в подвале, спуск с крыши и тайный ход в склепе. */
export const ROUTE_ORDER_MANSION: RouteId[] = ['door', 'tunnel', 'roof', 'crypt', 'lift'];

export const ROUTES: Record<RouteId, { name: string; where: string; items: ItemKind[]; go: string; done: Partial<Record<ItemKind, string>> }> = {
  door: {
    name: 'Входная дверь', where: '1 этаж, коридор', items: ['master', 'crowbar', 'cutters', 'handle'], go: 'Открыть дверь и бежать!',
    done: { master: 'Навесной замок снят!', crowbar: 'Доски оторваны! (громко...)', cutters: 'Провод сигнализации перекушен.', handle: 'Ручка на месте.' },
  },
  car: {
    name: 'Машина деда', where: '1 этаж, гараж', items: ['car_key', 'gas', 'battery', 'spark'], go: 'Завести мотор и уехать!',
    done: { car_key: 'Ключ в замке зажигания — фары горят!', gas: 'Бак залит под горлышко.', battery: 'Аккумулятор на месте, капот закрыт.', spark: 'Свеча вкручена.' },
  },
  tunnel: {
    name: 'Подземный ход', where: 'подвал', items: ['hammer', 'wrench', 'saw'], go: 'Лезть в подземный ход!',
    done: { hammer: 'Кирпичная кладка разбита! (очень громко...)', wrench: 'Болты откручены — решётка снята.', saw: 'Цепь перепилена.' },
  },
  train: {
    name: 'Паровоз деда', where: 'заброшенная станция', items: ['coal', 'loco_key', 'regulator'], go: 'Дать гудок и уехать на паровозе!',
    done: { coal: 'Уголь в топке — паровоз начинает пыхтеть!', loco_key: 'Ключ машиниста повернулся в замке.', regulator: 'Рычаг регулятора встал на место.' },
  },
  raft: {
    name: 'Плот в канализации', where: 'подземная река (канализация)', items: ['raft_planks', 'raft_rope', 'raft_sail'], go: 'Оттолкнуться и уплыть по подземной реке!',
    done: {
      raft_planks: 'Доски уложены на бревна — дыры в настиле нет!',
      raft_rope: 'Канат крепко стянул брёвна и парус!',
      raft_sail: 'Парус поднят — плот готов к отплытию!',
    },
  },
  roof: {
    name: 'Побег с крыши', where: 'крыша особняка (люк с 3 этажа, бронзовый ключ)', items: ['plank', 'rope_ladder'], go: 'Подняться на крышу, переложить доску через пролом и скинуть верёвочную лестницу вниз!',
    done: {
      plank: 'Доска перекинута через пролом в настиле крыши.',
      rope_ladder: 'Верёвочная лестница сброшена с карниза вниз по стене. Путь свободен!',
    },
  },
  crypt: {
    name: 'Склеп графини', where: 'подвал · тайная усыпальница (за статуей)',
    items: ['gem', 'pickaxe', 'rope'],
    go: 'Вставить слезу в глаз статуи, разбить печать и спуститься по канату в катакомбы!',
    done: {
      gem: 'Слеза графини встала в глаз статуи — камера щёлкнула, плита качнулась!',
      pickaxe: 'Каменная плита разбита киркой! За ней — колодец вниз.',
      rope: 'Канат закреплён на кованом крюке. Путь вниз свободен!',
    },
  },
  lift: {
    name: 'Гидравлический лифт', where: 'подвал · секретная камера лифта',
    items: ['lift_key', 'gear', 'fuse'],
    go: 'Запустить лифт и уехать в лесной тоннель!',
    done: { lift_key: 'Ключ повернулся — кабина разблокирована.', gear: 'Шестерня установлена. Механизм работает!', fuse: 'Предохранитель вставлен — лифт готов к запуску.' },
  },
};

export const LOUD_ITEMS: ItemKind[] = ['crowbar', 'hammer', 'pickaxe'];

export type VersionId = '1.0' | '1.1' | '1.2';

export interface ControlMap {
  forward: string; backward: string; left: string; right: string;
  interact: string; use: string; crouch: string; flashlight: string; sprint: string; map: string; pause: string;
}
export const DEFAULT_CONTROLS: ControlMap = {
  forward: 'KeyW', backward: 'KeyS', left: 'KeyA', right: 'KeyD',
  interact: 'KeyE', use: 'KeyR', crouch: 'KeyC', flashlight: 'KeyF', sprint: 'ShiftLeft', map: 'KeyM', pause: 'Escape',
};

export interface TouchControlLayout {
  x: number;
  y: number;
  size: number;
  opacity: number;
}
export interface TouchLayout {
  joystick: TouchControlLayout;
  leftClick: TouchControlLayout;
  rightClick: TouchControlLayout;
  crouch: TouchControlLayout;
  run: TouchControlLayout;
}

export const DEFAULT_TOUCH_LAYOUT: TouchLayout = {
  // Сетка 2×2 справа и стик слева — кнопки не перекрывают друг друга даже на 360 px.
  joystick: { x: 18, y: 76, size: 124, opacity: 0.5 },
  leftClick: { x: 84, y: 76, size: 62, opacity: 0.9 },
  rightClick: { x: 84, y: 54, size: 62, opacity: 0.9 },
  crouch: { x: 58, y: 54, size: 58, opacity: 0.9 },
  run: { x: 58, y: 76, size: 58, opacity: 0.9 },
};

export interface Settings {
  touchLayout: TouchLayout;
  /** Часть игры: 1 — классический дом бабки, 2 — лесной особняк (3 этажа + подвал). */
  part: 1 | 2;
  version: VersionId;
  difficulty: DifficultyId;
  seed: string;
  size: SizeId;
  floor2: boolean;
  dark: boolean;
  grandpa: boolean;
  granny: boolean;
  sens: number;
  volume: number;
  voice: boolean;
  minimap: boolean;
  routesHud: boolean;
  controls: ControlMap;
}

export const DEFAULT_SETTINGS: Settings = {
  part: 1,
  version: '1.2',
  difficulty: 'normal',
  seed: '',
  size: 'medium',
  floor2: true,
  dark: false,
  grandpa: false,
  granny: true,
  sens: 1,
  volume: 0.7,
  voice: true,
  minimap: true,
  routesHud: true,
  controls: DEFAULT_CONTROLS,
  touchLayout: DEFAULT_TOUCH_LAYOUT,
};
