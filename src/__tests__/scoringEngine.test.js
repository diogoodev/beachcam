import { describe, it, expect } from "vitest";
import {
  applyAddPoint,
  applyRemovePoint,
  applyUndoLastPoint,
  applyRevertSet,
  getMatchPointTeam,
  getScoreLabels,
  isSideChangeDue,
} from "../utils/scoringEngine";

function createInitialState(overrides = {}) {
  return {
    matchMode: "quick",
    bestOf: 3,
    setsA: 0,
    setsB: 0,
    pointIdxA: 0,
    pointIdxB: 0,
    isTiebreak: false,
    tiebreakA: 0,
    tiebreakB: 0,
    matchWinner: null,
    matchSetHistory: [],
    undoStack: [],
    ...overrides,
  };
}

function scorePoints(state, ...teams) {
  let s = state;
  let lastResult = null;
  for (const t of teams) {
    lastResult = applyAddPoint(s, t);
    s = { ...s, ...lastResult.nextState };
  }
  return { state: s, lastResult };
}

describe("scoringEngine — Quick Mode (Daily Default)", () => {
  it("progresses 0 -> 15 -> 30 -> 40 -> SET and wins Best of 3 at 2 sets", () => {
    let s = createInitialState({ matchMode: "quick", bestOf: 3 });

    // Game 1 to A (4 points)
    let res = scorePoints(s, "A", "A", "A");
    expect(getScoreLabels(res.state)).toEqual({ labelA: "40", labelB: "0" });

    res = scorePoints(res.state, "A");
    expect(res.lastResult.eventType).toBe("set");
    expect(res.state.setsA).toBe(1);
    expect(res.state.pointIdxA).toBe(0);
    expect(res.state.matchWinner).toBeNull();

    // Game 2: A reaches 40 -> Match Point!
    res = scorePoints(res.state, "A", "A", "A");
    expect(getMatchPointTeam(res.state)).toBe("A");

    // 4th point wins match
    res = scorePoints(res.state, "A");
    expect(res.lastResult.eventType).toBe("match");
    expect(res.state.setsA).toBe(2);
    expect(res.state.matchWinner).toBe("A");
  });

  it("keeps removePoint and undoLastPoint synchronized and never leaks across set boundaries", () => {
    let s = createInitialState();
    // Win Set 1 for A
    s = scorePoints(s, "A", "A", "A", "A").state;
    expect(s.setsA).toBe(1);
    expect(s.undoStack).toEqual([]);

    // Set 2: A scores 15, B scores 15, A scores 30
    s = scorePoints(s, "A", "B", "A").state;
    expect(s.pointIdxA).toBe(2);
    expect(s.pointIdxB).toBe(1);

    // UI individual removePoint on A -> A goes back to 15
    const afterRemove = applyRemovePoint(s, "A");
    s = { ...s, ...afterRemove };
    expect(s.pointIdxA).toBe(1);

    // Remote undoLastPoint -> undoes B's point (15 -> 0), NOT A again
    const afterUndo1 = applyUndoLastPoint(s);
    s = { ...s, ...afterUndo1 };
    expect(s.pointIdxA).toBe(1);
    expect(s.pointIdxB).toBe(0);

    // Remote undoLastPoint -> undoes A's first point (15 -> 0)
    const afterUndo2 = applyUndoLastPoint(s);
    s = { ...s, ...afterUndo2 };
    expect(s.pointIdxA).toBe(0);
    expect(s.pointIdxB).toBe(0);

    // Another undo must be null — NEVER crosses into Set 1!
    expect(applyUndoLastPoint(s)).toBeNull();
  });

  it("reverts a completed set (even after matchWinner) restoring exact pre-winning score", () => {
    let s = createInitialState({ bestOf: 3, setsA: 1, setsB: 1 });
    // Score to 40-30, then win match
    s = scorePoints(s, "A", "B", "A", "B", "A", "A").state;
    expect(s.matchWinner).toBe("A");
    expect(s.setsA).toBe(2);

    const reverted = applyRevertSet(s);
    expect(reverted.matchWinner).toBeNull();
    expect(reverted.setsA).toBe(1);
    expect(reverted.setsB).toBe(1);
    expect(reverted.pointIdxA).toBe(3); // 40
    expect(reverted.pointIdxB).toBe(2); // 30
  });
});

describe("scoringEngine — Official Beach Tennis Sets (set4 / set6 + Tie-Break)", () => {
  it("requires winning by 2 games in set4 (4-3 continues, 5-3 wins) and triggers tie-break at 4-4", () => {
    let s = createInitialState({ matchMode: "set4", setsA: 3, setsB: 3 });

    // A wins 4th game -> 4-3 (does NOT end match yet because diff is 1!)
    let res = scorePoints(s, "A", "A", "A", "A");
    expect(res.state.setsA).toBe(4);
    expect(res.state.setsB).toBe(3);
    expect(res.state.matchWinner).toBeNull();
    expect(res.state.isTiebreak).toBe(false);

    // B ties 4-4 -> automatically enters Tie-Break!
    res = scorePoints(res.state, "B", "B", "B", "B");
    expect(res.lastResult.eventType).toBe("tiebreak_start");
    expect(res.state.setsA).toBe(4);
    expect(res.state.setsB).toBe(4);
    expect(res.state.isTiebreak).toBe(true);

    // Tie-Break goes 6-6 (no winner yet, must win by 2)
    res = scorePoints(res.state, "A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B");
    expect(res.state.tiebreakA).toBe(6);
    expect(res.state.tiebreakB).toBe(6);
    expect(res.state.matchWinner).toBeNull();

    // 7-6 still continues -> A has match point!
    res = scorePoints(res.state, "A");
    expect(res.state.matchWinner).toBeNull();
    expect(getMatchPointTeam(res.state)).toBe("A");

    // 8-6 wins tie-break and match (5-4)!
    res = scorePoints(res.state, "A");
    expect(res.lastResult.eventType).toBe("match");
    expect(res.state.matchWinner).toBe("A");
    expect(res.state.setsA).toBe(5);
    expect(res.state.setsB).toBe(4);

    // Reverting tie-break set restores 7-6 tie-break state!
    const reverted = applyRevertSet(res.state);
    expect(reverted.isTiebreak).toBe(true);
    expect(reverted.tiebreakA).toBe(7);
    expect(reverted.tiebreakB).toBe(6);
    expect(reverted.setsA).toBe(4);
    expect(reverted.setsB).toBe(4);
    expect(reverted.matchWinner).toBeNull();
  });

  it("detects side change on odd games and every 6 tie-break points", () => {
    expect(isSideChangeDue(1, 0, false)).toBe(true);
    expect(isSideChangeDue(1, 1, false)).toBe(false);
    expect(isSideChangeDue(2, 1, false)).toBe(true);
    expect(isSideChangeDue(4, 4, true, 3, 3)).toBe(true);
    expect(isSideChangeDue(4, 4, true, 4, 3)).toBe(false);
    expect(isSideChangeDue(4, 4, true, 6, 6)).toBe(true);
  });
});
