const ECHAPPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Tout texte saisi ou importé passe par ici avant d'entrer dans du HTML. */
export const echapper = (s: string): string => s.replace(/[&<>"']/g, (c) => ECHAPPE[c]!);
export const jour = (iso: string): string => { const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso); return Number.isNaN(+d) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };
export const nomFichier = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "recette";
