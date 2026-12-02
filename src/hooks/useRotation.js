import { useMemo, useCallback } from "react";
import { flushSync } from "react-dom";
import { useLocalState } from "./useLocalState";
import { pickNextFour, updateStats, sortBenchPlayers } from "../utils/gameLogic";

/**
 * useRotation — manages teams, bench, session check-in exclusions, rotation,
 * revanche stats, and mid-match player substitutions.
 */
export function useRotation(onSyncRef, resetScoringFn, bestOf, matchMode = "quick") {
  const [screen, setScreen] = useLocalState("bc_screen", "session");
  const [teamA, setTeamA] = useLocalState("bc_teamA", []);
  const [teamB, setTeamB] = useLocalState("bc_teamB", []);
  const [bench, setBench] = useLocalState("bc_bench", []);
  const [gamesPlayed, setGamesPlayed] = useLocalState("bc_gamesPlayed", {});
  const [benchSince, setBenchSince] = useLocalState("bc_benchSince", {});
  const [excludedFromSession, setExcludedFromSession] = useLocalState("bc_excludedPlayers", []);

  const sortedBench = useMemo(() => {
    return sortBenchPlayers(bench, benchSince, gamesPlayed);
  }, [bench, benchSince, gamesPlayed]);

  const excludePlayerFromSession = useCallback((name) => {
    const upper = (name || "").trim().toUpperCase();
    if (!upper) return;
    setExcludedFromSession(prev => (prev.includes(upper) ? prev : [...prev, upper]));
  }, [setExcludedFromSession]);

  const includePlayerInSession = useCallback((name) => {
    const upper = (name || "").trim().toUpperCase();
    if (!upper) return;
    setExcludedFromSession(prev => prev.filter(p => p !== upper));
  }, [setExcludedFromSession]);

  const restoreAllSessionPlayers = useCallback(() => {
    setExcludedFromSession([]);
  }, [setExcludedFromSession]);

  const substitutePlayer = useCallback((playerOut, playerIn) => {
    if (!playerOut || !playerIn) return;
    if (teamA.includes(playerIn) || teamB.includes(playerIn)) return;

    const isInTeamA = teamA.includes(playerOut);
    const isInTeamB = teamB.includes(playerOut);
    if (!isInTeamA && !isInTeamB) return;

    const newTeamA = isInTeamA ? teamA.map(p => (p === playerOut ? playerIn : p)) : teamA;
    const newTeamB = isInTeamB ? teamB.map(p => (p === playerOut ? playerIn : p)) : teamB;
    const filteredBench = bench.filter(p => p !== playerIn);
    const newBench = [...filteredBench, playerOut];

    // Update both benchSince and gamesPlayed consistently
    const newBS = { ...benchSince, [playerOut]: 0, [playerIn]: 0 };
    const newGP = { ...gamesPlayed, [playerIn]: (gamesPlayed[playerIn] ?? 0) + 1 };

    flushSync(() => {
      setTeamA(newTeamA);
      setTeamB(newTeamB);
      setBench(newBench);
      setBenchSince(newBS);
      setGamesPlayed(newGP);
    });

    onSyncRef.current?.({
      teamA: newTeamA,
      teamB: newTeamB,
      bench: newBench,
      benchSince: newBS,
      gamesPlayed: newGP,
    });
  }, [teamA, teamB, bench, benchSince, gamesPlayed, onSyncRef, setTeamA, setTeamB, setBench, setBenchSince, setGamesPlayed]);

  const removePlayerFromBench = useCallback((name) => {
    const newBench = bench.filter(p => p !== name);
    const newGP = { ...gamesPlayed };
    const newBS = { ...benchSince };
    delete newGP[name];
    delete newBS[name];

    flushSync(() => {
      setBench(newBench);
      setGamesPlayed(newGP);
      setBenchSince(newBS);
    });

    onSyncRef.current?.({
      bench: newBench,
      gamesPlayed: newGP,
      benchSince: newBS,
    });
  }, [bench, gamesPlayed, benchSince, onSyncRef, setBench, setGamesPlayed, setBenchSince]);

  const reorderBench = useCallback((newOrder) => {
    const newBS = { ...benchSince };
    newOrder.forEach((p, i) => {
      newBS[p] = newOrder.length - i;
    });

    flushSync(() => {
      setBenchSince(newBS);
    });

    onSyncRef.current?.({ benchSince: newBS });
  }, [benchSince, onSyncRef, setBenchSince]);

  const promotePlayersToNext = useCallback((playerNames) => {
    if (!playerNames || playerNames.length === 0) return;

    let currentMaxSince = 0;
    Object.values(benchSince).forEach(val => {
      if (val > currentMaxSince) currentMaxSince = val;
    });

    const overrides = {};
    playerNames.forEach((p, idx) => {
      overrides[p] = currentMaxSince + 10 + (playerNames.length - idx);
    });

    const newBS = { ...benchSince, ...overrides };
    flushSync(() => {
      setBenchSince(newBS);
    });
    onSyncRef.current?.({ benchSince: newBS });
  }, [benchSince, onSyncRef, setBenchSince]);

  const startGame = useCallback((tA, tB, b) => {
    const initGP = {};
    const initBS = {};
    [...tA, ...tB, ...b].forEach(p => {
      initGP[p] = 0;
      initBS[p] = 0;
    });
    [...tA, ...tB].forEach(p => {
      initGP[p] = 1;
    });

    flushSync(() => {
      setTeamA(tA);
      setTeamB(tB);
      setBench(b);
      setGamesPlayed(initGP);
      setBenchSince(initBS);
      resetScoringFn();
      setScreen("game");
    });

    return {
      screen: "game",
      teamA: tA,
      teamB: tB,
      bench: b,
      pointIdxA: 0,
      pointIdxB: 0,
      setsA: 0,
      setsB: 0,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      matchWinner: null,
      matchSetHistory: [],
      lastClientMatchId: null,
      bestOf,
      matchMode,
      gamesPlayed: initGP,
      benchSince: initBS,
    };
  }, [bestOf, matchMode, resetScoringFn, setTeamA, setTeamB, setBench, setGamesPlayed, setBenchSince, setScreen]);

  const doRotation = useCallback((winner) => {
    const losers = winner === "A" ? [...teamB] : [...teamA];
    const winners = winner === "A" ? [...teamA] : [...teamB];
    const { nextTeamA, nextTeamB, nextBench } = pickNextFour(winners, losers, bench, gamesPlayed, benchSince);
    const { newGP, newBS } = updateStats(gamesPlayed, benchSince, nextTeamA, nextTeamB, nextBench);

    flushSync(() => {
      setTeamA(nextTeamA);
      setTeamB(nextTeamB);
      setBench(nextBench);
      setGamesPlayed(newGP);
      setBenchSince(newBS);
      resetScoringFn();
      setScreen("game");
    });

    return {
      screen: "game",
      teamA: nextTeamA,
      teamB: nextTeamB,
      bench: nextBench,
      pointIdxA: 0,
      pointIdxB: 0,
      setsA: 0,
      setsB: 0,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      matchWinner: null,
      matchSetHistory: [],
      lastClientMatchId: null,
      bestOf,
      matchMode,
      gamesPlayed: newGP,
      benchSince: newBS,
    };
  }, [teamA, teamB, bench, gamesPlayed, benchSince, bestOf, matchMode, resetScoringFn, setTeamA, setTeamB, setBench, setGamesPlayed, setBenchSince, setScreen]);

  /**
   * Revanche: keeps the exact same teams, properly increments gamesPlayed and benchSince,
   * resets scoring, and returns the unified state to sync.
   */
  const playRevanche = useCallback(() => {
    const { newGP, newBS } = updateStats(gamesPlayed, benchSince, teamA, teamB, bench);

    flushSync(() => {
      setGamesPlayed(newGP);
      setBenchSince(newBS);
      resetScoringFn();
      setScreen("game");
    });

    return {
      screen: "game",
      teamA,
      teamB,
      bench,
      pointIdxA: 0,
      pointIdxB: 0,
      setsA: 0,
      setsB: 0,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      matchWinner: null,
      matchSetHistory: [],
      lastClientMatchId: null,
      bestOf,
      matchMode,
      gamesPlayed: newGP,
      benchSince: newBS,
    };
  }, [teamA, teamB, bench, gamesPlayed, benchSince, bestOf, matchMode, resetScoringFn, setGamesPlayed, setBenchSince, setScreen]);

  const endSession = useCallback(() => {
    flushSync(() => {
      setScreen("session");
      setTeamA([]);
      setTeamB([]);
      setBench([]);
      setGamesPlayed({});
      setBenchSince({});
      resetScoringFn();
    });
    onSyncRef.current?.({
      screen: "session",
      teamA: [],
      teamB: [],
      bench: [],
      gamesPlayed: {},
      benchSince: {},
      pointIdxA: 0,
      pointIdxB: 0,
      setsA: 0,
      setsB: 0,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      matchWinner: null,
      matchSetHistory: [],
      lastClientMatchId: null,
    });
  }, [onSyncRef, resetScoringFn, setScreen, setTeamA, setTeamB, setBench, setGamesPlayed, setBenchSince]);

  const _setters = useMemo(() => ({
    setScreen,
    setTeamA,
    setTeamB,
    setBench,
    setGamesPlayed,
    setBenchSince,
  }), [setScreen, setTeamA, setTeamB, setBench, setGamesPlayed, setBenchSince]);

  return {
    screen,
    setScreen,
    teamA,
    setTeamA,
    teamB,
    setTeamB,
    bench,
    setBench,
    gamesPlayed,
    benchSince,
    sortedBench,
    excludedFromSession,
    excludePlayerFromSession,
    includePlayerInSession,
    restoreAllSessionPlayers,
    startGame,
    doRotation,
    playRevanche,
    endSession,
    substitutePlayer,
    removePlayerFromBench,
    reorderBench,
    promotePlayersToNext,
    _setters,
  };
}
