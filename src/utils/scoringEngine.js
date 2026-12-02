import { POINT_SEQUENCE, POINT_LABELS, MATCH_MODES } from "./constants";

/**
 * Pure scoring engine for BeachCam.
 * Supports both daily quick mode (bestOf 3/5/7) and official Beach Tennis sets (set4 / set6 with tie-break).
 */

export function getTargetGames(matchMode = "quick", bestOf = 3) {
  if (matchMode === "set4") return MATCH_MODES.set4.targetGames;
  if (matchMode === "set6") return MATCH_MODES.set6.targetGames;
  return Math.ceil((bestOf || 3) / 2);
}

export function getScoreLabels(state) {
  if (state.isTiebreak) {
    return {
      labelA: String(state.tiebreakA ?? 0),
      labelB: String(state.tiebreakB ?? 0),
    };
  }
  return {
    labelA: POINT_LABELS[POINT_SEQUENCE[state.pointIdxA ?? 0]] ?? "0",
    labelB: POINT_LABELS[POINT_SEQUENCE[state.pointIdxB ?? 0]] ?? "0",
  };
}

/**
 * Checks whether a side change is due per Beach Tennis rules:
 * - After any odd-numbered game (1, 3, 5, 7...)
 * - Every 6 points during a tie-break
 */
export function isSideChangeDue(setsA, setsB, isTiebreak = false, tiebreakA = 0, tiebreakB = 0) {
  if (isTiebreak) {
    const totalTb = tiebreakA + tiebreakB;
    return totalTb > 0 && totalTb % 6 === 0;
  }
  const totalGames = setsA + setsB;
  return totalGames > 0 && totalGames % 2 === 1;
}

/**
 * Checks if either team is 1 point away from winning the match.
 * Returns 'A', 'B', 'BOTH', or null.
 */
export function getMatchPointTeam(state) {
  if (state.matchWinner) return null;
  const mode = state.matchMode || "quick";

  if (state.isTiebreak) {
    const target = MATCH_MODES[mode]?.tiebreakTarget ?? 7;
    const a = state.tiebreakA ?? 0;
    const b = state.tiebreakB ?? 0;
    const aCanWin = a + 1 >= target && (a + 1) - b >= 2;
    const bCanWin = b + 1 >= target && (b + 1) - a >= 2;
    if (aCanWin && bCanWin) return "BOTH";
    if (aCanWin) return "A";
    if (bCanWin) return "B";
    return null;
  }

  const aAt40 = (state.pointIdxA ?? 0) === 3;
  const bAt40 = (state.pointIdxB ?? 0) === 3;
  if (!aAt40 && !bAt40) return null;

  const checkGameWinGivesMatch = (team) => {
    const nextA = team === "A" ? (state.setsA ?? 0) + 1 : (state.setsA ?? 0);
    const nextB = team === "B" ? (state.setsB ?? 0) + 1 : (state.setsB ?? 0);
    return checkMatchWinner(mode, state.bestOf, nextA, nextB) === team;
  };

  const aMP = aAt40 && checkGameWinGivesMatch("A");
  const bMP = bAt40 && checkGameWinGivesMatch("B");
  if (aMP && bMP) return "BOTH";
  if (aMP) return "A";
  if (bMP) return "B";
  return null;
}

export function checkMatchWinner(matchMode = "quick", bestOf = 3, setsA = 0, setsB = 0) {
  if (matchMode === "set4" || matchMode === "set6") {
    const cfg = MATCH_MODES[matchMode];
    // Win by 2 games upon reaching targetGames (e.g. 6-4, 7-5, or 4-2, 5-3)
    // Or win the tiebreak decider (e.g. 5-4 in set4 when tiebreakAt=4, or 7-6 in set6)
    if (setsA >= cfg.targetGames && setsA - setsB >= 2) return "A";
    if (setsB >= cfg.targetGames && setsB - setsA >= 2) return "B";
    if (setsA === cfg.tiebreakAt + 1 && setsB === cfg.tiebreakAt) return "A";
    if (setsB === cfg.tiebreakAt + 1 && setsA === cfg.tiebreakAt) return "B";
    return null;
  }

  const target = Math.ceil((bestOf || 3) / 2);
  if (setsA >= target) return "A";
  if (setsB >= target) return "B";
  return null;
}

/**
 * Pure transition for adding a point to team 'A' or 'B'.
 */
export function applyAddPoint(state, team) {
  if (state.matchWinner) return null;

  const mode = state.matchMode || "quick";
  const bestOf = state.bestOf || 3;
  const setsA = state.setsA ?? 0;
  const setsB = state.setsB ?? 0;
  const pointIdxA = state.pointIdxA ?? 0;
  const pointIdxB = state.pointIdxB ?? 0;
  const isTiebreak = Boolean(state.isTiebreak);
  const tiebreakA = state.tiebreakA ?? 0;
  const tiebreakB = state.tiebreakB ?? 0;
  const matchSetHistory = state.matchSetHistory || [];
  const undoStack = state.undoStack || [];

  const snapshotBefore = {
    team,
    pointIdxA,
    pointIdxB,
    isTiebreak,
    tiebreakA,
    tiebreakB,
  };

  // ── Tie-Break scoring ──
  if (isTiebreak) {
    const cfg = MATCH_MODES[mode] || MATCH_MODES.set6;
    const nextTbA = team === "A" ? tiebreakA + 1 : tiebreakA;
    const nextTbB = team === "B" ? tiebreakB + 1 : tiebreakB;
    const target = cfg.tiebreakTarget ?? 7;

    const aWonTb = nextTbA >= target && nextTbA - nextTbB >= 2;
    const bWonTb = nextTbB >= target && nextTbB - nextTbA >= 2;

    if (aWonTb || bWonTb) {
      const sw = aWonTb ? "A" : "B";
      const newSA = sw === "A" ? setsA + 1 : setsA;
      const newSB = sw === "B" ? setsB + 1 : setsB;
      const setEntry = {
        setNum: matchSetHistory.length + 1,
        winner: sw,
        labelA: String(nextTbA),
        labelB: String(nextTbB),
        isTiebreak: true,
        pointIdxA: 0,
        pointIdxB: 0,
        tiebreakA,
        tiebreakB,
      };
      return {
        eventType: "match",
        winner: sw,
        sideChange: false,
        nextState: {
          pointIdxA: 0,
          pointIdxB: 0,
          isTiebreak: false,
          tiebreakA: 0,
          tiebreakB: 0,
          setsA: newSA,
          setsB: newSB,
          matchWinner: sw,
          matchSetHistory: [...matchSetHistory, setEntry],
          undoStack: [],
        },
      };
    }

    return {
      eventType: "point",
      winner: null,
      sideChange: isSideChangeDue(setsA, setsB, true, nextTbA, nextTbB),
      nextState: {
        pointIdxA: 0,
        pointIdxB: 0,
        isTiebreak: true,
        tiebreakA: nextTbA,
        tiebreakB: nextTbB,
        setsA,
        setsB,
        matchWinner: null,
        matchSetHistory,
        undoStack: [...undoStack, snapshotBefore].slice(-60),
      },
    };
  }

  // ── Standard Game scoring (0 -> 15 -> 30 -> 40 -> SET/GAME) ──
  const nextIdxA = team === "A" ? pointIdxA + 1 : pointIdxA;
  const nextIdxB = team === "B" ? pointIdxB + 1 : pointIdxB;
  const pA = POINT_SEQUENCE[nextIdxA];
  const pB = POINT_SEQUENCE[nextIdxB];

  if (pA === "SET" || pB === "SET") {
    const sw = pA === "SET" ? "A" : "B";
    const newSA = sw === "A" ? setsA + 1 : setsA;
    const newSB = sw === "B" ? setsB + 1 : setsB;

    const setEntry = {
      setNum: matchSetHistory.length + 1,
      winner: sw,
      labelA: pA === "SET" ? "SET" : POINT_LABELS[POINT_SEQUENCE[pointIdxA]],
      labelB: pB === "SET" ? "SET" : POINT_LABELS[POINT_SEQUENCE[pointIdxB]],
      isTiebreak: false,
      pointIdxA,
      pointIdxB,
      tiebreakA: 0,
      tiebreakB: 0,
    };

    const mw = checkMatchWinner(mode, bestOf, newSA, newSB);

    // Check if entering tie-break (4-4 in set4 or 6-6 in set6)
    const cfg = MATCH_MODES[mode];
    const entersTiebreak = !mw && Boolean(cfg?.tiebreakAt) && newSA === cfg.tiebreakAt && newSB === cfg.tiebreakAt;

    return {
      eventType: mw ? "match" : entersTiebreak ? "tiebreak_start" : "set",
      winner: sw,
      sideChange: !mw && isSideChangeDue(newSA, newSB, false),
      nextState: {
        pointIdxA: 0,
        pointIdxB: 0,
        isTiebreak: entersTiebreak,
        tiebreakA: 0,
        tiebreakB: 0,
        setsA: newSA,
        setsB: newSB,
        matchWinner: mw,
        matchSetHistory: [...matchSetHistory, setEntry],
        undoStack: [],
      },
    };
  }

  return {
    eventType: "point",
    winner: null,
    sideChange: false,
    nextState: {
      pointIdxA: nextIdxA,
      pointIdxB: nextIdxB,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      setsA,
      setsB,
      matchWinner: null,
      matchSetHistory,
      undoStack: [...undoStack, snapshotBefore].slice(-60),
    },
  };
}

/**
 * Decrements one point from a specific team (UI individual undo button)
 * and keeps undoStack synchronized so remote/headphone undo never drifts.
 */
export function applyRemovePoint(state, team) {
  if (state.matchWinner) return null;
  const undoStack = state.undoStack || [];

  if (state.isTiebreak) {
    const tbA = state.tiebreakA ?? 0;
    const tbB = state.tiebreakB ?? 0;
    if (team === "A" && tbA === 0) return null;
    if (team === "B" && tbB === 0) return null;
    const nextTbA = team === "A" ? tbA - 1 : tbA;
    const nextTbB = team === "B" ? tbB - 1 : tbB;
    const newStack = removeLastTeamEntry(undoStack, team);
    return {
      pointIdxA: 0,
      pointIdxB: 0,
      isTiebreak: true,
      tiebreakA: nextTbA,
      tiebreakB: nextTbB,
      undoStack: newStack,
    };
  }

  const pA = state.pointIdxA ?? 0;
  const pB = state.pointIdxB ?? 0;
  if (team === "A" && pA === 0) return null;
  if (team === "B" && pB === 0) return null;
  const nextA = team === "A" ? pA - 1 : pA;
  const nextB = team === "B" ? pB - 1 : pB;
  const newStack = removeLastTeamEntry(undoStack, team);
  return {
    pointIdxA: nextA,
    pointIdxB: nextB,
    isTiebreak: false,
    tiebreakA: 0,
    tiebreakB: 0,
    undoStack: newStack,
  };
}

function removeLastTeamEntry(stack, team) {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].team === team) {
      return [...stack.slice(0, i), ...stack.slice(i + 1)];
    }
  }
  return stack;
}

/**
 * Undoes the most recent point within the current game/tie-break.
 * Never leaks across set/game boundaries because undoStack resets when a game ends.
 */
export function applyUndoLastPoint(state) {
  if (state.matchWinner) return null;
  const undoStack = state.undoStack || [];
  if (undoStack.length === 0) return null;

  const last = undoStack[undoStack.length - 1];
  const remaining = undoStack.slice(0, -1);

  // Decrement specifically the team that scored that entry (safe even if removePoint adjusted the other team)
  if (state.isTiebreak) {
    const nextTbA = last.team === "A" ? Math.max(0, (state.tiebreakA ?? 0) - 1) : (state.tiebreakA ?? 0);
    const nextTbB = last.team === "B" ? Math.max(0, (state.tiebreakB ?? 0) - 1) : (state.tiebreakB ?? 0);
    if (nextTbA === state.tiebreakA && nextTbB === state.tiebreakB) return null;
    return {
      pointIdxA: 0,
      pointIdxB: 0,
      isTiebreak: true,
      tiebreakA: nextTbA,
      tiebreakB: nextTbB,
      undoStack: remaining,
    };
  }

  const nextA = last.team === "A" ? Math.max(0, (state.pointIdxA ?? 0) - 1) : (state.pointIdxA ?? 0);
  const nextB = last.team === "B" ? Math.max(0, (state.pointIdxB ?? 0) - 1) : (state.pointIdxB ?? 0);
  if (nextA === state.pointIdxA && nextB === state.pointIdxB) return null;

  return {
    pointIdxA: nextA,
    pointIdxB: nextB,
    isTiebreak: false,
    tiebreakA: 0,
    tiebreakB: 0,
    undoStack: remaining,
  };
}

/**
 * Reverts the last completed set/game, restoring exact pre-winning-point state.
 */
export function applyRevertSet(state) {
  const setsA = state.setsA ?? 0;
  const setsB = state.setsB ?? 0;
  const history = state.matchSetHistory || [];
  if (setsA + setsB === 0 || history.length === 0) return null;

  const lastSet = history[history.length - 1];
  const newSA = lastSet.winner === "A" ? Math.max(0, setsA - 1) : setsA;
  const newSB = lastSet.winner === "B" ? Math.max(0, setsB - 1) : setsB;

  return {
    setsA: newSA,
    setsB: newSB,
    isTiebreak: Boolean(lastSet.isTiebreak),
    pointIdxA: lastSet.isTiebreak ? 0 : (lastSet.pointIdxA ?? 0),
    pointIdxB: lastSet.isTiebreak ? 0 : (lastSet.pointIdxB ?? 0),
    tiebreakA: lastSet.isTiebreak ? (lastSet.tiebreakA ?? 0) : 0,
    tiebreakB: lastSet.isTiebreak ? (lastSet.tiebreakB ?? 0) : 0,
    matchWinner: null,
    matchSetHistory: history.slice(0, -1),
    undoStack: [],
  };
}
