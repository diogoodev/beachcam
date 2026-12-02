import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useLocalState } from "./useLocalState";
import { formatTime } from "../utils/gameLogic";
import { vibrate } from "../utils/helpers";
import {
  applyAddPoint,
  applyRemovePoint,
  applyUndoLastPoint,
  applyRevertSet,
  getTargetGames,
  getScoreLabels,
  getMatchPointTeam,
} from "../utils/scoringEngine";

function generateClientMatchId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * useMatchScoring — manages points, games/sets, tie-breaks, undo stack,
 * serve indicator, and imperative match-win notification.
 */
export function useMatchScoring(onSyncRef, onMatchWonRef, onUnsaveRef, onAudioEventRef) {
  const [pointIdxA, setPointIdxA] = useLocalState("bc_pointIdxA", 0);
  const [pointIdxB, setPointIdxB] = useLocalState("bc_pointIdxB", 0);
  const [setsA, setSetsA] = useLocalState("bc_setsA", 0);
  const [setsB, setSetsB] = useLocalState("bc_setsB", 0);
  const [bestOf, setBestOfState] = useLocalState("bc_bestOf", 3);
  const [matchMode, setMatchModeState] = useLocalState("bc_matchMode", "quick");
  const [isTiebreak, setIsTiebreak] = useLocalState("bc_isTiebreak", false);
  const [tiebreakA, setTiebreakA] = useLocalState("bc_tiebreakA", 0);
  const [tiebreakB, setTiebreakB] = useLocalState("bc_tiebreakB", 0);
  const [matchWinner, setMatchWinner] = useLocalState("bc_matchWinner", null);
  const [matchSaved, setMatchSaved] = useLocalState("bc_matchSaved", false);
  const [lastSavedMatchId, setLastSavedMatchId] = useLocalState("bc_lastSavedMatchId", null);
  const [lastClientMatchId, setLastClientMatchId] = useLocalState("bc_lastClientMatchId", null);
  const [gameLog, setGameLog] = useLocalState("bc_gameLog", []);
  const [matchSetHistory, setMatchSetHistory] = useLocalState("bc_setHistory", []);
  const [undoStack, setUndoStack] = useLocalState("bc_undoStack", []);
  const [servingTeam, setServingTeam] = useLocalState("bc_servingTeam", null);
  const [autoServe, setAutoServe] = useLocalState("bc_autoServe", false);

  const [flash, setFlash] = useState(null);
  const [sideChangeNotice, setSideChangeNotice] = useState(false);

  const setsToWin = getTargetGames(matchMode, bestOf);
  const { labelA, labelB } = getScoreLabels({ pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB });
  const matchPointTeam = useMemo(
    () => getMatchPointTeam({ matchMode, bestOf, setsA, setsB, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, matchWinner }),
    [matchMode, bestOf, setsA, setsB, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, matchWinner]
  );

  const flashTimerRef = useRef(null);
  const sideChangeTimerRef = useRef(null);
  const lastPointTime = useRef(0);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (sideChangeTimerRef.current) clearTimeout(sideChangeTimerRef.current);
    };
  }, []);

  const triggerFlash = useCallback((val) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlash(val);
    flashTimerRef.current = setTimeout(() => {
      setFlash(null);
      flashTimerRef.current = null;
    }, 600);
    vibrate(45);
  }, []);

  const triggerSideChangeNotice = useCallback(() => {
    if (sideChangeTimerRef.current) clearTimeout(sideChangeTimerRef.current);
    setSideChangeNotice(true);
    sideChangeTimerRef.current = setTimeout(() => {
      setSideChangeNotice(false);
      sideChangeTimerRef.current = null;
    }, 4000);
  }, []);

  const setBestOf = useCallback((newBestOf) => {
    setBestOfState(newBestOf);
    onSyncRef.current?.({ bestOf: newBestOf });
  }, [setBestOfState, onSyncRef]);

  const setMatchMode = useCallback((newMode) => {
    setMatchModeState(newMode);
    onSyncRef.current?.({ matchMode: newMode });
  }, [setMatchModeState, onSyncRef]);

  const toggleServe = useCallback((team) => {
    setServingTeam(prev => (prev === team ? null : team));
  }, [setServingTeam]);

  const addPoint = useCallback((team) => {
    if (matchWinner) return;
    const now = Date.now();
    if (now - lastPointTime.current < 350) return;
    lastPointTime.current = now;

    const currentState = {
      matchMode,
      bestOf,
      setsA,
      setsB,
      pointIdxA,
      pointIdxB,
      isTiebreak,
      tiebreakA,
      tiebreakB,
      matchWinner,
      matchSetHistory,
      undoStack,
    };

    const result = applyAddPoint(currentState, team);
    if (!result) return;

    triggerFlash(team);
    const { nextState, eventType, winner, sideChange } = result;

    setPointIdxA(nextState.pointIdxA);
    setPointIdxB(nextState.pointIdxB);
    setIsTiebreak(nextState.isTiebreak);
    setTiebreakA(nextState.tiebreakA);
    setTiebreakB(nextState.tiebreakB);
    setSetsA(nextState.setsA);
    setSetsB(nextState.setsB);
    setMatchSetHistory(nextState.matchSetHistory);
    setUndoStack(nextState.undoStack);

    // Serve indicator management on game/set transition
    if (eventType === "set" || eventType === "tiebreak_start") {
      if (autoServe) {
        setServingTeam(prev => (prev === "A" ? "B" : prev === "B" ? "A" : null));
      } else {
        setServingTeam(null);
      }
      if (sideChange && (autoServe || matchMode !== "quick")) {
        triggerSideChangeNotice();
      }
    } else if (eventType === "point" && sideChange && nextState.isTiebreak) {
      triggerSideChangeNotice();
    }

    const logType = eventType === "point" ? "point" : "set";
    setGameLog(prev => [{ time: formatTime(), team: winner || team, type: logType }, ...prev].slice(0, 50));

    let clientMatchId = lastClientMatchId;

    if (eventType === "match" && nextState.matchWinner) {
      clientMatchId = generateClientMatchId();
      setMatchWinner(nextState.matchWinner);
      setMatchSaved(true);
      setLastClientMatchId(clientMatchId);
      vibrate([80, 60, 80, 60, 150]);

      // Imperatively save ONLY on the device that scored the match-winning point!
      onMatchWonRef.current?.({
        winner: nextState.matchWinner,
        setsA: nextState.setsA,
        setsB: nextState.setsB,
        clientMatchId,
      });
    } else if (eventType === "set" || eventType === "tiebreak_start") {
      vibrate([50, 40, 100]);
    }

    const nextLabels = getScoreLabels(nextState);
    onAudioEventRef?.current?.({
      eventType,
      winner: winner || team,
      labelA: nextLabels.labelA,
      labelB: nextLabels.labelB,
      setsA: nextState.setsA,
      setsB: nextState.setsB,
      sideChange: sideChange && (autoServe || matchMode !== "quick"),
      isTiebreak: nextState.isTiebreak,
    });

    onSyncRef.current?.({
      pointIdxA: nextState.pointIdxA,
      pointIdxB: nextState.pointIdxB,
      isTiebreak: nextState.isTiebreak,
      tiebreakA: nextState.tiebreakA,
      tiebreakB: nextState.tiebreakB,
      setsA: nextState.setsA,
      setsB: nextState.setsB,
      matchWinner: nextState.matchWinner,
      matchSetHistory: nextState.matchSetHistory,
      lastClientMatchId: clientMatchId,
    });
  }, [
    matchWinner, matchMode, bestOf, setsA, setsB, pointIdxA, pointIdxB,
    isTiebreak, tiebreakA, tiebreakB, matchSetHistory, undoStack, autoServe,
    lastClientMatchId, triggerFlash, triggerSideChangeNotice,
    setPointIdxA, setPointIdxB, setIsTiebreak, setTiebreakA, setTiebreakB,
    setSetsA, setSetsB, setMatchSetHistory, setUndoStack, setServingTeam,
    setGameLog, setMatchWinner, setMatchSaved, setLastClientMatchId,
    onMatchWonRef, onAudioEventRef, onSyncRef,
  ]);

  const removePoint = useCallback((team) => {
    const next = applyRemovePoint({ matchWinner, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, undoStack }, team);
    if (!next) return;

    setPointIdxA(next.pointIdxA);
    setPointIdxB(next.pointIdxB);
    setTiebreakA(next.tiebreakA);
    setTiebreakB(next.tiebreakB);
    setUndoStack(next.undoStack);
    vibrate(30);
    onAudioEventRef?.current?.({ eventType: "undo" });
    onSyncRef.current?.({
      pointIdxA: next.pointIdxA,
      pointIdxB: next.pointIdxB,
      tiebreakA: next.tiebreakA,
      tiebreakB: next.tiebreakB,
    });
  }, [
    matchWinner, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, undoStack,
    setPointIdxA, setPointIdxB, setTiebreakA, setTiebreakB, setUndoStack, onAudioEventRef, onSyncRef,
  ]);

  const undoLastPoint = useCallback(() => {
    const next = applyUndoLastPoint({ matchWinner, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, undoStack });
    if (!next) return;

    setPointIdxA(next.pointIdxA);
    setPointIdxB(next.pointIdxB);
    setTiebreakA(next.tiebreakA);
    setTiebreakB(next.tiebreakB);
    setUndoStack(next.undoStack);
    vibrate(30);
    onAudioEventRef?.current?.({ eventType: "undo" });
    onSyncRef.current?.({
      pointIdxA: next.pointIdxA,
      pointIdxB: next.pointIdxB,
      tiebreakA: next.tiebreakA,
      tiebreakB: next.tiebreakB,
    });
  }, [
    matchWinner, pointIdxA, pointIdxB, isTiebreak, tiebreakA, tiebreakB, undoStack,
    setPointIdxA, setPointIdxB, setTiebreakA, setTiebreakB, setUndoStack, onAudioEventRef, onSyncRef,
  ]);

  const revertSet = useCallback(() => {
    const next = applyRevertSet({ setsA, setsB, matchSetHistory });
    if (!next) return;

    vibrate(50);
    const hadWinner = matchWinner !== null;

    setSetsA(next.setsA);
    setSetsB(next.setsB);
    setIsTiebreak(next.isTiebreak);
    setPointIdxA(next.pointIdxA);
    setPointIdxB(next.pointIdxB);
    setTiebreakA(next.tiebreakA);
    setTiebreakB(next.tiebreakB);
    setMatchSetHistory(next.matchSetHistory);
    setUndoStack([]);
    setGameLog(prev => [{ time: formatTime(), team: "system", type: "revert_set" }, ...prev].slice(0, 50));

    if (hadWinner) {
      setMatchWinner(null);
      if (matchSaved) {
        onUnsaveRef.current?.(lastSavedMatchId, lastClientMatchId);
      }
      setMatchSaved(false);
      setLastSavedMatchId(null);
      setLastClientMatchId(null);
    }

    onSyncRef.current?.({
      setsA: next.setsA,
      setsB: next.setsB,
      isTiebreak: next.isTiebreak,
      pointIdxA: next.pointIdxA,
      pointIdxB: next.pointIdxB,
      tiebreakA: next.tiebreakA,
      tiebreakB: next.tiebreakB,
      matchSetHistory: next.matchSetHistory,
      ...(hadWinner ? { matchWinner: null, lastClientMatchId: null } : {}),
    });
  }, [
    setsA, setsB, matchWinner, matchSaved, matchSetHistory, lastSavedMatchId, lastClientMatchId,
    setSetsA, setSetsB, setIsTiebreak, setPointIdxA, setPointIdxB, setTiebreakA, setTiebreakB,
    setMatchSetHistory, setUndoStack, setGameLog, setMatchWinner, setMatchSaved,
    setLastSavedMatchId, setLastClientMatchId, onUnsaveRef, onSyncRef,
  ]);

  const resetMatch = useCallback((sync = true) => {
    setPointIdxA(0);
    setPointIdxB(0);
    setSetsA(0);
    setSetsB(0);
    setIsTiebreak(false);
    setTiebreakA(0);
    setTiebreakB(0);
    setMatchWinner(null);
    setMatchSetHistory([]);
    setUndoStack([]);
    setGameLog([]);
    setMatchSaved(false);
    setLastSavedMatchId(null);
    setLastClientMatchId(null);
    setServingTeam(null);
    setSideChangeNotice(false);
    if (sync) {
      onSyncRef.current?.({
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
    }
  }, [
    onSyncRef, setPointIdxA, setPointIdxB, setSetsA, setSetsB, setIsTiebreak,
    setTiebreakA, setTiebreakB, setMatchWinner, setMatchSetHistory, setUndoStack,
    setGameLog, setMatchSaved, setLastSavedMatchId, setLastClientMatchId, setServingTeam,
  ]);

  const _setters = useMemo(() => ({
    setPointIdxA,
    setPointIdxB,
    setSetsA,
    setSetsB,
    setBestOf: setBestOfState,
    setMatchMode: setMatchModeState,
    setIsTiebreak,
    setTiebreakA,
    setTiebreakB,
    setMatchWinner,
    setMatchSaved,
    setLastSavedMatchId,
    setLastClientMatchId,
    setMatchSetHistory,
    setUndoStack,
    setGameLog,
    setServingTeam,
  }), [
    setPointIdxA, setPointIdxB, setSetsA, setSetsB, setBestOfState, setMatchModeState,
    setIsTiebreak, setTiebreakA, setTiebreakB, setMatchWinner, setMatchSaved,
    setLastSavedMatchId, setLastClientMatchId, setMatchSetHistory, setUndoStack,
    setGameLog, setServingTeam,
  ]);

  return {
    pointIdxA,
    pointIdxB,
    setsA,
    setsB,
    bestOf,
    setBestOf,
    matchMode,
    setMatchMode,
    isTiebreak,
    tiebreakA,
    tiebreakB,
    labelA,
    labelB,
    setsToWin,
    matchPointTeam,
    matchWinner,
    setMatchWinner,
    matchSaved,
    setMatchSaved,
    lastSavedMatchId,
    lastClientMatchId,
    flash,
    gameLog,
    matchSetHistory,
    undoStack,
    servingTeam,
    toggleServe,
    autoServe,
    setAutoServe,
    sideChangeNotice,
    addPoint,
    removePoint,
    revertSet,
    resetMatch,
    triggerFlash,
    undoLastPoint,
    _setters,
  };
}
