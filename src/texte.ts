const ECHAPPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Tout texte saisi ou importé passe par ici avant d'entrer dans du HTML. */
export const echapper = (s: string): string => s.replace(/[&<>"']/g, (c) => ECHAPPE[c]!);
const ANGLAIS = /(?:^|[^\p{L}])(?:the|and|you|your|is|are|of|for|with|please|can|my|we|this|not)(?![\p{L}])/giu, FRANCAIS = /(?:^|[^\p{L}])(?:le|la|les|des|du|une|un|et|est|vous|votre|je|nous|pour|pas|que|qui|au|sur)(?![\p{L}])/giu;
/** Paroles d'une personne ou d'un agent : jamais traduites avec l'écran, et annoncées dans leur langue par une synthèse vocale. */
export const dit = (s: string): string => `<span translate="no" lang="${(s.match(ANGLAIS)?.length ?? 0) > (s.match(FRANCAIS)?.length ?? 0) ? "en" : "fr"}">${echapper(s)}</span>`;
/** Explication du code : « Refus : je ne peux pas… ». Le passage cité, après le premier deux-points, garde sa langue. */
export const expliquer = (s: string): string => { const i = s.indexOf(" : "); return i < 0 ? echapper(s) : `${echapper(s.slice(0, i))} : ${dit(s.slice(i + 3))}`; };
export const jour = (iso: string): string => { const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso); return Number.isNaN(+d) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };
export const nomFichier = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "recette";
