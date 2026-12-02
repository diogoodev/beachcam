import { describe, it, expect } from "vitest";
import {
  sortPlayerRankings,
  calculateRankingFromMatches,
  calculateDuoRanking,
  calculatePlayerStats,
  pickHighlightPlayer,
} from "../utils/rankingUtils";

const sampleMatches = [
  { id: 3, winner_1: "ANA", winner_2: "BIA", loser_1: "CAIO", loser_2: "DANI", sets_winner: 2, sets_loser: 0 },
  { id: 2, winner_1: "ANA", winner_2: "CAIO", loser_1: "BIA", loser_2: "DANI", sets_winner: 2, sets_loser: 1 },
  { id: 1, winner_1: "CAIO", winner_2: "DANI", loser_1: "ANA", loser_2: "BIA", sets_winner: 2, sets_loser: 0 },
];

describe("rankingUtils", () => {
  it("sorts player rankings by wins desc and breaks ties by higher win rate", () => {
    const rows = [
      { player_name: "CARLOS", wins: 5, games: 10 }, // 50%
      { player_name: "ANA", wins: 5, games: 6 },     // 83%
      { player_name: "BRUNO", wins: 7, games: 12 },  // 7 wins
    ];

    expect(sortPlayerRankings(rows).map(r => r.player_name)).toEqual(["BRUNO", "ANA", "CARLOS"]);
  });

  it("computes exact per-match totals in calculatePlayerStats (never doubled per opponent!)", () => {
    const stats = calculatePlayerStats("ANA", sampleMatches);

    // ANA played 3 matches total: won 2 (id 3, id 2), lost 1 (id 1)
    expect(stats.totalWins).toBe(2);
    expect(stats.totalLosses).toBe(1);
    expect(stats.totalGames).toBe(3);
    expect(stats.overallRate).toBe(67);
    expect(stats.streak).toEqual({ type: "win", count: 2 });

    // Head-to-head vs DANI: beat DANI in matches 3 and 2, lost to DANI in match 1 -> 2W-1L
    const vsDani = stats.headToHead.find(o => o.name === "DANI");
    expect(vsDani).toEqual({ name: "DANI", wins: 2, losses: 1, games: 3, rate: 67 });

    // Partner stats: played with BIA (1W-1L = 50%) and CAIO (1W-0L = 100%)
    const withBia = stats.partners.find(p => p.name === "BIA");
    const withCaio = stats.partners.find(p => p.name === "CAIO");
    expect(withBia).toEqual({ name: "BIA", wins: 1, losses: 1, games: 2, rate: 50 });
    expect(withCaio).toEqual({ name: "CAIO", wins: 1, losses: 0, games: 1, rate: 100 });
  });

  it("calculates ranking and duo ranking consistently from matches", () => {
    const ranking = calculateRankingFromMatches(sampleMatches);
    expect(ranking[0].player_name).toBe("ANA");
    expect(ranking[0].wins).toBe(2);

    const duos = calculateDuoRanking(sampleMatches);
    // ANA / CAIO: 1W-0L (100%), ANA / BIA: 1W-1L (50%), CAIO / DANI: 1W-1L (50%), BIA / DANI: 0W-1L (0%)
    expect(duos[0].name).toBe("ANA / CAIO");
    expect(duos[0].wins).toBe(1);
  });

  it("pickHighlightPlayer prefers players meeting minimum games threshold", () => {
    const rows = [
      { player_name: "NOVATO", wins: 1, games: 1 },   // 100%, but only 1 game
      { player_name: "CRAQUE", wins: 9, games: 10 },  // 90%, 10 games
      { player_name: "MEDIO", wins: 4, games: 8 },    // 50%, 8 games
    ];
    const { player, winRate } = pickHighlightPlayer(rows, 3);
    expect(player.player_name).toBe("CRAQUE");
    expect(winRate).toBe(90);
  });
});
