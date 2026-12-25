/** Hasard reproductible : même graine, mêmes résultats. */
export type Alea = () => number;

export function alea(graine: number): Alea {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** n éléments distincts, dans l'ordre d'origine. */
export function echantillon<T>(l: readonly T[], n: number, h: Alea): T[] {
  const i = l.map((_, k) => k);
  for (let k = i.length - 1; k > 0; k--) { const j = Math.floor(h() * (k + 1)); [i[k], i[j]] = [i[j]!, i[k]!]; }
  return i.slice(0, n).sort((a, b) => a - b).map((k) => l[k]!);
}
