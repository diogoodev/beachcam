export const formatTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
};

/**
 * Shared bench sorting: prioritizes players who have waited the longest,
 * then by fewest games played.
 */
export function sortBenchPlayers(bench, benchSince, gamesPlayed) {
  return [...bench].sort((a, b) => {
    const d = (benchSince[b] ?? 0) - (benchSince[a] ?? 0);
    return d !== 0 ? d : (gamesPlayed[a] ?? 0) - (gamesPlayed[b] ?? 0);
  });
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Computes next match teams and bench after a match concludes.
 * Rule: Winners stay on court ("quem ganha fica").
 * - benchSize >= 2: top 2 waiting players challenge the winners; losers move to end of bench.
 * - benchSize === 1: bench player enters alongside the loser with fewer gamesPlayed; the other loser benches.
 * - benchSize === 0: rematch with same teams.
 */
export function pickNextFour(winners, losers, bench, gamesPlayed = {}, benchSince = {}) {
  const cleanWinners = winners.filter(Boolean);
  const cleanLosers = losers.filter(Boolean);
  const sortedBench = sortBenchPlayers(bench.filter(Boolean), benchSince, gamesPlayed);
  const benchSize = sortedBench.length;

  let nextTeamA = [...cleanWinners];
  let nextTeamB = [];
  let nextBench = [];

  if (benchSize >= 2) {
    nextTeamB = sortedBench.slice(0, 2);
    nextBench = [...sortedBench.slice(2), ...cleanLosers];
  } else if (benchSize === 1) {
    // Fair tie-breaker: keep the loser who played fewer games so far
    const [l1, l2] = cleanLosers;
    const gp1 = gamesPlayed[l1] ?? 0;
    const gp2 = gamesPlayed[l2] ?? 0;
    const stayingLoser = gp2 < gp1 ? l2 : l1;
    const benchingLoser = stayingLoser === l1 ? l2 : l1;
    nextTeamB = [sortedBench[0], stayingLoser].filter(Boolean);
    nextBench = benchingLoser ? [benchingLoser] : [];
  } else {
    nextTeamB = [...cleanLosers];
    nextBench = [];
  }

  // Deduplicate and guarantee nobody is both on court and on bench
  const playing = new Set([...nextTeamA, ...nextTeamB]);
  nextBench = [...new Set(nextBench.filter(p => p && !playing.has(p)))];
  return { nextTeamA, nextTeamB, nextBench };
}

export function updateStats(gamesPlayed, benchSince, nextTeamA, nextTeamB, nextBench) {
  const newGP = { ...gamesPlayed };
  const newBS = { ...benchSince };
  for (const p of [...nextTeamA, ...nextTeamB]) {
    if (!p) continue;
    newGP[p] = (newGP[p] ?? 0) + 1;
    newBS[p] = 0;
  }
  for (const p of nextBench) {
    if (!p) continue;
    newBS[p] = (newBS[p] ?? 0) + 1;
  }
  return { newGP, newBS };
}
