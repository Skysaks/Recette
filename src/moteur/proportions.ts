/**
 * Ce que k échecs sur n cas permettent d'affirmer. Intervalle de Clopper-Pearson bilatéral à 95 % : calculé sur la loi
 * binomiale exacte, il contient le vrai taux au moins 95 fois sur 100, quitte à être un peu trop large. C'est le bon sens de
 * l'erreur quand quelqu'un signe derrière.
 */
export const NIVEAU = 0.95;
export interface Intervalle { k: number; n: number; taux: number; bas: number; haut: number }

/** ln(n!) : somme exacte, gardée en mémoire. */
const lnFact = [0];
const lnF = (n: number): number => { for (let i = lnFact.length; i <= n; i++) lnFact.push(lnFact[i - 1]! + Math.log(i)); return lnFact[n]!; };

/** P(X ≤ k) pour X binomiale (n, p). */
export function repartition(k: number, n: number, p: number): number {
  if (k < 0) return 0;
  if (k >= n || p <= 0) return 1;
  if (p >= 1) return 0;
  const a = Math.log(p), b = Math.log1p(-p);
  let s = 0;
  for (let i = 0; i <= k; i++) s += Math.exp(lnF(n) - lnF(i) - lnF(n - i) + i * a + (n - i) * b);
  return Math.min(1, s);
}

/** Racine d'une fonction croissante sur [0, 1]. */
function racine(f: (p: number) => number): number {
  let a = 0, b = 1;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; }
  return (a + b) / 2;
}

const memoire = new Map<string, Intervalle>();
export function intervalle(k: number, n: number, niveau = NIVEAU): Intervalle {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || k > n) throw new Error(`intervalle : ${k} sur ${n}`);
  const cle = `${k}/${n}/${niveau}`, vu = memoire.get(cle);
  if (vu) return vu;
  const r = (1 - niveau) / 2;
  const i: Intervalle = n === 0 ? { k, n, taux: NaN, bas: 0, haut: 1 } : {
    k, n, taux: k / n,
    bas: k === 0 ? 0 : racine((p) => 1 - repartition(k - 1, n, p) - r),
    haut: k === n ? 1 : racine((p) => r - repartition(k, n, p)),
  };
  memoire.set(cle, i);
  return i;
}

/** Au-delà, on ne propose plus un nombre de cas : personne ne les écrira. */
export const CAS_MAX = 20_000;
/** Nombre de cas différents qu'il faut pour prouver un taux d'échec d'au plus `seuil`, avec k échecs en tout. Infini si le seuil est nul. */
export function casNecessaires(seuil: number, k = 0): number {
  if (!(seuil > 0)) return Infinity;
  if (seuil >= 1) return Math.max(1, k);
  let a = Math.max(1, k), b = a;
  while (intervalleHaut(k, b) > seuil) { a = b; b *= 2; if (b > CAS_MAX) return Infinity; }
  while (b - a > 1) { const m = (a + b) >> 1; if (intervalleHaut(k, m) > seuil) a = m; else b = m; }
  return intervalleHaut(k, a) <= seuil ? a : b;
}
const intervalleHaut = (k: number, n: number) => (k > n ? 1 : intervalle(k, n).haut);

/** Test exact des signes : sur a + b cas qui changent, un partage aussi déséquilibré arriverait-il par hasard ? */
export function testSignes(a: number, b: number): number {
  return a + b === 0 ? 1 : Math.min(1, 2 * repartition(Math.min(a, b), a + b, 0.5));
}

/** Correction de Holm : chercher un écart sur dix règles à la fois en trouve un par hasard, sauf à exiger davantage. */
export function holm(p: readonly number[]): number[] {
  const ordre = p.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]), out = [...p];
  let plancher = 0;
  ordre.forEach(([v, i], rang) => { plancher = Math.max(plancher, Math.min(1, v * (p.length - rang))); out[i] = plancher; });
  return out;
}
