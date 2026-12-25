const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const I = {
  tenue: svg("<path d=\"M5 12.500l4.500 4.500L19 7\"/>"), conforme: svg("<path d=\"M5 12.500l4.500 4.500L19 7\"/>"),
  enfreinte: svg("<path d=\"M6 6l12 12M18 6L6 18\"/>"), echec: svg("<path d=\"M6 6l12 12M18 6L6 18\"/>"),
  incertaine: svg("<path d=\"M9 9a3 3 0 115 2.300c-1.200.900-2 1.400-2 2.900M12 18v.010\"/>"),
  decrire: svg("<path d=\"M5 4h10l4 4v12H5zM9 11h6M9 15h6\"/>"), eprouver: svg("<path d=\"M4 5h16v11H11l-4.500 4v-4H4z\"/>"), juger: svg("<path d=\"M4 8l2.500 2.500L11 6M4 17l2.500 2.500L11 15M14 9h6M14 18h6\"/>"),
  decider: svg("<path d=\"M9 13c0-3-2-4-2-6.500a5 5 0 0110 0C17 9 15 10 15 13M5 13h14v4H5zM5 21h14\"/>"), preuves: svg("<path d=\"M4 4v16h16M8 15l4-5 3 3 5-7\"/>"), croix: svg("<path d=\"M6 6l12 12M18 6L6 18\"/>"),
};
