import type { Item } from './types';

export const DAY = 864e5;
/** Durée pendant laquelle un achat reste visible. */
export const KEEP = 14 * DAY;

/** Compare des noms d'articles sans tenir compte des accents, majuscules et pluriels. */
export const norm = (s: string) =>
  s.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ').split(/\s+/).filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ');

/** « 3 citrons » → quantité 3, titre Citrons. */
export function parse(raw: string) {
  const m = raw.trim().match(/^(\d+(?:[.,]\d+)?(?:\s?(?:kg|g|l|cl|ml))?)\s+(.+)$/i);
  const t = (m ? m[2] : raw).trim();
  return { title: t && t[0].toUpperCase() + t.slice(1), qty: m ? m[1] : '1' };
}

export function when(iso: string, now = new Date()) {
  const d = new Date(iso);
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((day(now) - day(d)) / DAY);
  if (n < 1) {
    if (now.getTime() - d.getTime() < 6e4) return 'à l’instant';
    return `aujourd’hui à ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return n === 1 ? 'hier' : `il y a ${n} jours`;
}

const time = (s: string | null) => (s ? Date.parse(s) : 0);

export const toBuy = (items: Item[]) =>
  items.filter((i) => !i.bought).sort((a, b) => +b.priority - +a.priority || time(b.created_at) - time(a.created_at));

export const recent = (items: Item[], now = Date.now()) =>
  items.filter((i) => i.bought && now - time(i.bought_at) < KEEP).sort((a, b) => time(b.bought_at) - time(a.bought_at));
