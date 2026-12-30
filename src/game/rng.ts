// Детерминированный генератор случайных чисел: один сид — один и тот же дом.

export function hashSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class RNG {
  private s: number;
  constructor(seed: string | number) {
    this.s = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
    for (let i = 0; i < 4; i++) this.next();
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** целое из [a, b] включительно */
  int(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  range(a: number, b: number): number {
    return a + this.next() * (b - a);
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  weighted<T>(arr: T[], w: (t: T) => number): T {
    let total = 0;
    for (const a of arr) total += w(a);
    let r = this.next() * total;
    for (const a of arr) {
      r -= w(a);
      if (r <= 0) return a;
    }
    return arr[arr.length - 1];
  }
}

const SEED_WORDS = [
  'ВАРЕНЬЕ', 'ПИРОЖОК', 'ТАПОК', 'СКАЛКА', 'ХОЛОДЕЦ', 'ОГУРЧИК', 'КОВЁР', 'БОРЩ', 'ВНУЧОК',
  'ШАРФИК', 'КОМПОТ', 'СЕРВАНТ', 'ВАЛЕНОК', 'ГЕРАНЬ', 'САМОВАР', 'ОЛАДУШЕК', 'ПЛАТОК', 'КИСЕЛЬ',
];

export function randomSeedName(): string {
  const w = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  return `${w}-${Math.floor(1000 + Math.random() * 9000)}`;
}
