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

/** « 02031985 » → « 02/03/1985 » pendant la saisie. */
export const typeDate = (s: string) => {
  const d = s.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};
/** « 02/03/1985 » → « 1985-03-02 », ou null si la date n'existe pas. */
export function readDate(s: string) {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`, d = new Date(`${iso}T00:00:00Z`);
  return +m[3] >= 1900 && !isNaN(+d) && d.toISOString().slice(0, 10) === iso && +d <= Date.now() ? iso : null;
}
export const showDate = (iso: string) => iso.split('-').reverse().join('/');
/** Âge minimum : 13 ans (vérifié aussi par le serveur). */
export function oldEnough(iso: string, now = new Date()) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y + 13, m - 1, d) <= now;
}
