/**
 * Single source of truth for player rankings, duo rankings, highlight selection,
 * streaks, and head-to-head / partner statistics.
 */

export function sortPlayerRankings(rows = []) {
  return [...rows].sort((a, b) => {
    const winsDiff = (b.wins ?? 0) - (a.wins ?? 0);
    if (winsDiff !== 0) return winsDiff;
    const wrA = a.games > 0 ? a.wins / a.games : 0;
    const wrB = b.games > 0 ? b.wins / b.games : 0;
    if (wrB !== wrA) return wrB - wrA;
    const gamesDiff = (b.games ?? 0) - (a.games ?? 0);
    if (gamesDiff !== 0) return gamesDiff;
    return (a.player_name || "").localeCompare(b.player_name || "");
  });
}

export function calculateRankingFromMatches(matches = []) {
  const stats = {};
  for (const m of matches) {
    for (const p of [m.winner_1, m.winner_2]) {
      if (!p) continue;
      if (!stats[p]) stats[p] = { player_name: p, wins: 0, games: 0 };
      stats[p].wins += 1;
      stats[p].games += 1;
    }
    for (const p of [m.loser_1, m.loser_2]) {
      if (!p) continue;
      if (!stats[p]) stats[p] = { player_name: p, wins: 0, games: 0 };
      stats[p].games += 1;
    }
  }
  return sortPlayerRankings(Object.values(stats));
}

export function calculateDuoRanking(matches = []) {
  const stats = {};
  for (const m of matches) {
    const winners = [m.winner_1, m.winner_2].filter(Boolean).sort();
    const losers = [m.loser_1, m.loser_2].filter(Boolean).sort();
    if (winners.length === 2) {
      const duo = winners.join(" / ");
      if (!stats[duo]) stats[duo] = { name: duo, players: winners, wins: 0, games: 0 };
      stats[duo].wins += 1;
      stats[duo].games += 1;
    }
    if (losers.length === 2) {
      const loserDuo = losers.join(" / ");
      if (!stats[loserDuo]) stats[loserDuo] = { name: loserDuo, players: losers, wins: 0, games: 0 };
      stats[loserDuo].games += 1;
    }
  }
  return Object.values(stats).sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    const wrA = a.games > 0 ? a.wins / a.games : 0;
    const wrB = b.games > 0 ? b.wins / b.games : 0;
    if (wrB !== wrA) return wrB - wrA;
    return b.games - a.games;
  });
}

/**
 * Picks the highlight player ("Jogador Destaque") for RotationScreen.
 * Prefers players with at least `minGames` matches so a 1-for-1 (100%)
 * doesn't beat a player with 15-for-17 (88%). Falls back if nobody reached minGames.
 */
export function pickHighlightPlayer(rankingRows = [], minGames = 3) {
  const eligible = rankingRows.filter(r => (r.games ?? 0) >= minGames);
  const pool = eligible.length > 0 ? eligible : rankingRows.filter(r => (r.games ?? 0) > 0);
  if (pool.length === 0) return { player: null, winRate: 0 };

  let best = null;
  let bestWR = -1;
  let bestWins = -1;
  for (const row of pool) {
    const wr = Math.round((row.wins / row.games) * 100);
    if (wr > bestWR || (wr === bestWR && row.wins > bestWins)) {
      bestWR = wr;
      bestWins = row.wins;
      best = row;
    }
  }
  return { player: best, winRate: bestWR >= 0 ? bestWR : 0 };
}

/**
 * Calculates accurate per-match summary, head-to-head vs opponents,
 * partner synergy stats, and current win/loss streak for a single player.
 */
export function calculatePlayerStats(player, matchHistory = []) {
  let totalWins = 0;
  let totalLosses = 0;
  const h2hMap = {};
  const partnerMap = {};

  let streak = 0;
  let streakType = null;
  let streakEnded = false;

  for (const m of matchHistory) {
    const isWinner = m.winner_1 === player || m.winner_2 === player;
    const isLoser = m.loser_1 === player || m.loser_2 === player;
    if (!isWinner && !isLoser) continue;

    // 1. Exact per-match counters (NOT per-opponent!)
    if (isWinner) totalWins += 1;
    else totalLosses += 1;

    // 2. Current streak (matchHistory is newest-first)
    if (!streakEnded) {
      const thisType = isWinner ? "win" : "loss";
      if (streakType === null) {
        streakType = thisType;
        streak = 1;
      } else if (thisType === streakType) {
        streak += 1;
      } else {
        streakEnded = true;
      }
    }

    // 3. Head-to-head against opponents
    const opponents = isWinner
      ? [m.loser_1, m.loser_2].filter(Boolean)
      : [m.winner_1, m.winner_2].filter(Boolean);

    for (const opp of opponents) {
      if (!h2hMap[opp]) h2hMap[opp] = { wins: 0, losses: 0 };
      if (isWinner) h2hMap[opp].wins += 1;
      else h2hMap[opp].losses += 1;
    }

    // 4. Partner stats (playing alongside teammate)
    const teammates = (isWinner ? [m.winner_1, m.winner_2] : [m.loser_1, m.loser_2])
      .filter(p => p && p !== player);

    for (const mate of teammates) {
      if (!partnerMap[mate]) partnerMap[mate] = { wins: 0, losses: 0 };
      if (isWinner) partnerMap[mate].wins += 1;
      else partnerMap[mate].losses += 1;
    }
  }

  const formatEntries = (map) =>
    Object.entries(map)
      .map(([name, { wins, losses }]) => {
        const games = wins + losses;
        return {
          name,
          wins,
          losses,
          games,
          rate: games > 0 ? Math.round((wins / games) * 100) : 0,
        };
      })
      .sort((a, b) => b.games - a.games || b.rate - a.rate);

  const totalGames = totalWins + totalLosses;
  const overallRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  return {
    totalWins,
    totalLosses,
    totalGames,
    overallRate,
    streak: streakType && streak >= 2 ? { type: streakType, count: streak } : null,
    headToHead: formatEntries(h2hMap),
    partners: formatEntries(partnerMap),
  };
}
