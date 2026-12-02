export const POINT_SEQUENCE = [0, 15, 30, 40, "SET"];
export const POINT_LABELS   = { 0: "0", 15: "15", 30: "30", 40: "40" };

/**
 * Supported match formats:
 * - 'quick': Default practical mode for daily games (Best of 3, 5, or 7 games; no tie-break).
 * - 'set4':  Beach Tennis Short Set (first to 4 games, win by 2, tie-break to 7 at 4-4).
 * - 'set6':  Beach Tennis Official Set (first to 6 games, win by 2, tie-break to 7 at 6-6).
 */
export const MATCH_MODES = {
  quick: {
    id: "quick",
    label: "Rachão Rápido",
    shortLabel: "Rápido",
    description: "Melhor de 3, 5 ou 7 games (4 pontos sem vantagem)",
  },
  set4: {
    id: "set4",
    label: "Mini-Set (4 Games)",
    shortLabel: "Set 4",
    targetGames: 4,
    tiebreakAt: 4,
    tiebreakTarget: 7,
    description: "Vai a 4 games (dif. 2) com Tie-Break até 7 em 4×4",
  },
  set6: {
    id: "set6",
    label: "Set Oficial (6 Games)",
    shortLabel: "Set 6",
    targetGames: 6,
    tiebreakAt: 6,
    tiebreakTarget: 7,
    description: "Vai a 6 games (dif. 2) com Tie-Break até 7 em 6×6",
  },
};

export const COURT_IDS = [1, 2, 3, 4];
