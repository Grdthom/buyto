/** Rangement des rubriques : l'ordre choisi d'abord, les nouvelles à la suite. */
export function sortByOrder<T extends { id: string }>(rows: T[], order: string[]): T[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.id) ?? order.length) - (at.get(b.id) ?? order.length));
}

export function move<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** Quand on ne range qu'une partie (filtre), elle garde les mêmes places parmi le reste. */
export function merge(all: string[], shown: string[]): string[] {
  const set = new Set(shown);
  let i = 0;
  return all.map((id) => (set.has(id) ? shown[i++] : id));
}
