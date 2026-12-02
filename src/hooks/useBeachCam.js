import { useEffect, useCallback, useRef, useMemo } from "react";
import { flushSync } from "react-dom";
import { useMatchScoring } from "./useMatchScoring";
import { useRotation } from "./useRotation";
import { useSupabaseSync } from "./useSupabaseSync";
import { useRemoteControl } from "./useRemoteControl";
import { useWakeLock } from "./useWakeLock";
import { useLocalState } from "./useLocalState";
import { announceScore, playBeep } from "../utils/audioFeedback";
import { COURT_IDS } from "../utils/constants";

/**
 * Generates a 1-second silent PCM WAV data URI (8kHz 8-bit mono) so MediaSession
 * stays active for Bluetooth headphone controls without spinning CPU in a micro-loop.
 */
function createSilentWavUrl() {
  try {
    const sampleRate = 8000;
    const numSamples = sampleRate;
    const buffer = new ArrayBuffer(44 + numSamples);
    const view = new DataView(buffer);
    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples, true);
    new Uint8Array(buffer, 44).fill(128);
    const blob = new Blob([buffer], { type: "audio/wav" });
    return URL.createObjectURL(blob);
  } catch {
    return "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
  }
}

function getInitialCourtId() {
  if (typeof window !== "undefined") {
    const param = Number(new URLSearchParams(window.location.search).get("quadra"));
    if (COURT_IDS.includes(param)) return param;
  }
  return 1;
}

/**
 * useBeachCam — central orchestrator composing sync, scoring, rotation,
 * persistent remote control, headphone mode, audio feedback, and screen wake lock.
 */
export function useBeachCam() {
  const [courtId, setCourtId] = useLocalState("bc_courtId", getInitialCourtId());
  const [remoteEnabled, setRemoteEnabled] = useLocalState("bc_remoteEnabled", false);
  const [headphoneMode, setHeadphoneMode] = useLocalState("bc_headphoneMode", false);
  const [headphonePrimary, setHeadphonePrimary] = useLocalState("bc_headphonePrimary", null);
  const [voiceEnabled, setVoiceEnabled] = useLocalState("bc_voiceEnabled", false);

  const onSyncRef = useRef(null);
  const onMatchWonRef = useRef(null);
  const onUnsaveRef = useRef(null);
  const onAudioEventRef = useRef(null);
  const onRemoteUpdateRef = useRef(null);

  const sync = useSupabaseSync(courtId, onRemoteUpdateRef);
  const scoring = useMatchScoring(onSyncRef, onMatchWonRef, onUnsaveRef, onAudioEventRef);

  const {
    resetMatch: scoringResetMatch,
    addPoint: scoringAddPoint,
    undoLastPoint: scoringUndoLastPoint,
    _setters: scoringSetters,
  } = scoring;

  const {
    syncState,
    saveMatch,
    unsaveMatch,
    addPlayerToList,
    setActiveLiveMatch,
    players: syncPlayers,
    clientId: syncClientId,
    localTimestampRef: syncLocalTimestampRef,
    activeLiveMatch: syncActiveLiveMatch,
  } = sync;

  const resetScoringFn = useCallback(() => {
    scoringResetMatch(false);
  }, [scoringResetMatch]);

  const rotation = useRotation(onSyncRef, resetScoringFn, scoring.bestOf, scoring.matchMode);
  const {
    startGame: rotationStartGame,
    doRotation: rotationDoRotation,
    playRevanche: rotationPlayRevanche,
    includePlayerInSession,
    _setters: rotationSetters,
  } = rotation;

  // Players visible in Setup (global players minus locally excluded ones for today's session)
  const sessionPlayers = useMemo(() => {
    const excludedSet = new Set((rotation.excludedFromSession || []).map(p => p.toUpperCase()));
    return syncPlayers.filter(p => !excludedSet.has(p.toUpperCase()));
  }, [syncPlayers, rotation.excludedFromSession]);

  const isMatchLive =
    Array.isArray(rotation.teamA) &&
    rotation.teamA.length === 2 &&
    Array.isArray(rotation.teamB) &&
    rotation.teamB.length === 2;

  const wakeLockActive = useWakeLock(isMatchLive && rotation.screen === "game");

  // ── Wire sync callback ──
  useEffect(() => {
    onSyncRef.current = (overrides = {}) => {
      const tA = overrides.teamA ?? rotation.teamA;
      const tB = overrides.teamB ?? rotation.teamB;
      const hasLiveTeams = Array.isArray(tA) && tA.length === 2 && Array.isArray(tB) && tB.length === 2;

      const st = {
        screen: hasLiveTeams ? "game" : "session",
        teamA: rotation.teamA,
        teamB: rotation.teamB,
        bench: rotation.bench,
        pointIdxA: scoring.pointIdxA,
        pointIdxB: scoring.pointIdxB,
        isTiebreak: scoring.isTiebreak,
        tiebreakA: scoring.tiebreakA,
        tiebreakB: scoring.tiebreakB,
        setsA: scoring.setsA,
        setsB: scoring.setsB,
        matchWinner: scoring.matchWinner,
        matchSetHistory: scoring.matchSetHistory,
        lastClientMatchId: scoring.lastClientMatchId,
        bestOf: scoring.bestOf,
        matchMode: scoring.matchMode,
        gamesPlayed: rotation.gamesPlayed,
        benchSince: rotation.benchSince,
        ...overrides,
      };
      syncState(st);
    };
  }, [
    rotation.teamA, rotation.teamB, rotation.bench, rotation.gamesPlayed, rotation.benchSince,
    scoring.pointIdxA, scoring.pointIdxB, scoring.isTiebreak, scoring.tiebreakA, scoring.tiebreakB,
    scoring.setsA, scoring.setsB, scoring.matchWinner, scoring.matchSetHistory,
    scoring.lastClientMatchId, scoring.bestOf, scoring.matchMode,
    syncState,
  ]);

  // ── Imperative match-win save (runs ONLY on the device that scored the winning point) ──
  useEffect(() => {
    onMatchWonRef.current = ({ winner, setsA, setsB, clientMatchId }) => {
      if (rotation.teamA.length < 2 || rotation.teamB.length < 2) return;
      saveMatch(winner, rotation.teamA, rotation.teamB, setsA, setsB, clientMatchId).then(res => {
        if (res?.id) {
          scoringSetters.setLastSavedMatchId(res.id);
        }
      });
    };
  }, [rotation.teamA, rotation.teamB, saveMatch, scoringSetters]);

  // ── Wire unsave callback ──
  useEffect(() => {
    onUnsaveRef.current = (matchId, clientMatchId) => {
      const expectedPlayers = [...rotation.teamA, ...rotation.teamB];
      unsaveMatch(matchId, expectedPlayers, clientMatchId);
    };
  }, [rotation.teamA, rotation.teamB, unsaveMatch]);

  // ── Wire voice/beep audio feedback ──
  useEffect(() => {
    onAudioEventRef.current = (evt) => {
      if (!voiceEnabled && !headphoneMode) return;
      if (evt.eventType === "undo") {
        playBeep("undo");
        return;
      }
      if (voiceEnabled) {
        announceScore({
          ...evt,
          teamA: rotation.teamA,
          teamB: rotation.teamB,
        });
      } else if (headphoneMode) {
        if (evt.eventType === "match") playBeep("match");
        else if (evt.eventType === "set" || evt.eventType === "tiebreak_start") playBeep("set");
        else playBeep(evt.winner === "A" ? "pointA" : "pointB");
      }
    };
  }, [voiceEnabled, headphoneMode, rotation.teamA, rotation.teamB]);

  // ── Handle remote Supabase updates ──
  const applyRemoteState = useCallback((st) => {
    flushSync(() => {
      if (st.screen) rotationSetters.setScreen(st.screen);
      if (st.teamA !== undefined) rotationSetters.setTeamA(st.teamA);
      if (st.teamB !== undefined) rotationSetters.setTeamB(st.teamB);
      if (st.bench !== undefined) rotationSetters.setBench(st.bench);
      if (st.pointIdxA !== undefined) scoringSetters.setPointIdxA(st.pointIdxA);
      if (st.pointIdxB !== undefined) scoringSetters.setPointIdxB(st.pointIdxB);
      if (st.isTiebreak !== undefined) scoringSetters.setIsTiebreak(Boolean(st.isTiebreak));
      if (st.tiebreakA !== undefined) scoringSetters.setTiebreakA(st.tiebreakA);
      if (st.tiebreakB !== undefined) scoringSetters.setTiebreakB(st.tiebreakB);
      if (st.setsA !== undefined) scoringSetters.setSetsA(st.setsA);
      if (st.setsB !== undefined) scoringSetters.setSetsB(st.setsB);
      if (st.bestOf !== undefined) scoringSetters.setBestOf(st.bestOf);
      if (st.matchMode !== undefined) scoringSetters.setMatchMode(st.matchMode);
      if (st.matchWinner !== undefined) {
        scoringSetters.setMatchWinner(st.matchWinner);
        scoringSetters.setMatchSaved(Boolean(st.matchWinner));
      }
      if (st.matchSetHistory !== undefined) scoringSetters.setMatchSetHistory(st.matchSetHistory);
      if (st.lastClientMatchId !== undefined) scoringSetters.setLastClientMatchId(st.lastClientMatchId);
      if (st.gamesPlayed) rotationSetters.setGamesPlayed(st.gamesPlayed);
      if (st.benchSince) rotationSetters.setBenchSince(st.benchSince);
    });
  }, [rotationSetters, scoringSetters]);

  const handleRemoteUpdate = useCallback((st) => {
    if (!st) return;

    if (st.clientId && st.clientId === syncClientId) {
      return;
    }

    setActiveLiveMatch(st);

    const remoteTime = typeof st.localTimestamp === "number"
      ? st.localTimestamp
      : st.updated_at
        ? new Date(st.updated_at).getTime()
        : 0;

    if (remoteTime > 0 && syncLocalTimestampRef.current > remoteTime) {
      onSyncRef.current?.();
      return;
    }

    applyRemoteState(st);
  }, [applyRemoteState, syncClientId, syncLocalTimestampRef, setActiveLiveMatch]);

  useEffect(() => {
    onRemoteUpdateRef.current = handleRemoteUpdate;
  }, [handleRemoteUpdate]);

  // ── Persistent Remote Control ──
  const onRemotePointA = useCallback(() => scoringAddPoint("A"), [scoringAddPoint]);
  const onRemotePointB = useCallback(() => scoringAddPoint("B"), [scoringAddPoint]);
  const onRemoteUndo = useCallback(() => scoringUndoLastPoint(), [scoringUndoLastPoint]);

  const liveSnapshot = useMemo(() => ({
    teamA: rotation.teamA,
    teamB: rotation.teamB,
    labelA: scoring.labelA,
    labelB: scoring.labelB,
    setsA: scoring.setsA,
    setsB: scoring.setsB,
    isTiebreak: scoring.isTiebreak,
    matchWinner: scoring.matchWinner,
  }), [
    rotation.teamA, rotation.teamB, scoring.labelA, scoring.labelB,
    scoring.setsA, scoring.setsB, scoring.isTiebreak, scoring.matchWinner,
  ]);

  const remote = useRemoteControl({
    onPointA: onRemotePointA,
    onPointB: onRemotePointB,
    onUndo: onRemoteUndo,
    isActive: remoteEnabled && isMatchLive,
    liveSnapshot,
  });

  // ── Persistent MediaSession API — "Modo Headphone" ──
  const addPointRef = useRef(scoringAddPoint);
  const undoLastPointRef = useRef(scoringUndoLastPoint);
  const headphonePrimaryRef = useRef(headphonePrimary);

  useEffect(() => {
    addPointRef.current = scoringAddPoint;
    undoLastPointRef.current = scoringUndoLastPoint;
    headphonePrimaryRef.current = headphonePrimary;
  }, [scoringAddPoint, scoringUndoLastPoint, headphonePrimary]);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      !isMatchLive ||
      scoring.matchWinner ||
      !headphoneMode ||
      !headphonePrimary
    ) {
      return;
    }

    const wavUrl = createSilentWavUrl();
    const audio = document.createElement("audio");
    audio.src = wavUrl;
    audio.loop = true;
    const tryPlay = () => audio.play().catch(() => {});
    tryPlay();
    window.addEventListener("click", tryPlay, { once: true });
    window.addEventListener("touchend", tryPlay, { once: true });

    if (typeof MediaMetadata !== "undefined") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `BeachCam • ${scoring.labelA} × ${scoring.labelB} (${scoring.setsA}–${scoring.setsB})`,
        artist: headphonePrimary === "A"
          ? `Sua dupla: ${rotation.teamA.join(" & ")}`
          : `Sua dupla: ${rotation.teamB.join(" & ")}`,
      });
    }

    const primary = () => headphonePrimaryRef.current;
    const rival = () => (primary() === "A" ? "B" : "A");

    navigator.mediaSession.setActionHandler("play", () => addPointRef.current(primary()));
    navigator.mediaSession.setActionHandler("pause", () => addPointRef.current(primary()));
    navigator.mediaSession.setActionHandler("nexttrack", () => addPointRef.current(rival()));
    navigator.mediaSession.setActionHandler("previoustrack", () => undoLastPointRef.current());

    return () => {
      audio.pause();
      audio.remove();
      if (wavUrl.startsWith("blob:")) URL.revokeObjectURL(wavUrl);
      window.removeEventListener("click", tryPlay);
      window.removeEventListener("touchend", tryPlay);
      ["play", "pause", "nexttrack", "previoustrack"].forEach(a => {
        try {
          navigator.mediaSession.setActionHandler(a, null);
        } catch {
          // ignore unsupported action
        }
      });
    };
  }, [
    isMatchLive, scoring.matchWinner, scoring.labelA, scoring.labelB, scoring.setsA, scoring.setsB,
    headphoneMode, headphonePrimary, rotation.teamA, rotation.teamB,
  ]);

  const joinLiveMatch = useCallback(() => {
    if (syncActiveLiveMatch) {
      applyRemoteState(syncActiveLiveMatch);
      rotationSetters.setScreen("game");
    }
  }, [syncActiveLiveMatch, applyRemoteState, rotationSetters]);

  const addPlayerToSession = useCallback(async (name) => {
    const trimmed = name.trim().toUpperCase();
    if (!trimmed) return false;
    includePlayerInSession(trimmed);
    const existsInDb = syncPlayers.some(p => p.toUpperCase() === trimmed);
    if (existsInDb) return true;
    return await addPlayerToList(trimmed);
  }, [includePlayerInSession, syncPlayers, addPlayerToList]);

  const addPlayerMidGame = useCallback(async (name) => {
    const trimmed = name.trim().toUpperCase();
    if (!trimmed) return false;

    const inActiveSession = [...rotation.teamA, ...rotation.teamB, ...rotation.bench]
      .some(p => p.toUpperCase() === trimmed);
    if (inActiveSession) return false;

    const existsInDb = syncPlayers.some(p => p.toUpperCase() === trimmed);
    if (!existsInDb) {
      const ok = await addPlayerToList(trimmed);
      if (!ok) return false;
    }

    includePlayerInSession(trimmed);

    const newBench = [...rotation.bench, trimmed];
    const newGP = { ...rotation.gamesPlayed, [trimmed]: rotation.gamesPlayed[trimmed] ?? 0 };
    const newBS = { ...rotation.benchSince, [trimmed]: 0 };

    flushSync(() => {
      rotationSetters.setGamesPlayed(newGP);
      rotationSetters.setBenchSince(newBS);
      rotationSetters.setBench(newBench);
    });

    onSyncRef.current?.({
      bench: newBench,
      gamesPlayed: newGP,
      benchSince: newBS,
    });
    return true;
  }, [
    syncPlayers, addPlayerToList, includePlayerInSession,
    rotation.teamA, rotation.teamB, rotation.bench, rotation.gamesPlayed, rotation.benchSince,
    rotationSetters,
  ]);

  const startGame = useCallback((tA, tB, b) => {
    const st = rotationStartGame(tA, tB, b);
    syncState(st);
  }, [rotationStartGame, syncState]);

  const doRotation = useCallback((winner) => {
    const st = rotationDoRotation(winner);
    syncState(st);
  }, [rotationDoRotation, syncState]);

  const playRevanche = useCallback(() => {
    const st = rotationPlayRevanche();
    syncState(st);
  }, [rotationPlayRevanche, syncState]);

  const cancelMatch = useCallback(() => {
    scoringResetMatch(false);

    const onCourt = [...rotation.teamA, ...rotation.teamB];
    const newBench = [...rotation.bench, ...onCourt];

    const newGP = { ...rotation.gamesPlayed };
    const newBS = { ...rotation.benchSince };
    for (const p of onCourt) {
      if (newGP[p] > 0) newGP[p] -= 1;
      newBS[p] = 0;
    }

    flushSync(() => {
      rotationSetters.setTeamA([]);
      rotationSetters.setTeamB([]);
      rotationSetters.setBench(newBench);
      rotationSetters.setGamesPlayed(newGP);
      rotationSetters.setBenchSince(newBS);
      rotationSetters.setScreen("session");
    });

    onSyncRef.current?.({
      teamA: [],
      teamB: [],
      bench: newBench,
      screen: "session",
      gamesPlayed: newGP,
      benchSince: newBS,
      pointIdxA: 0,
      pointIdxB: 0,
      isTiebreak: false,
      tiebreakA: 0,
      tiebreakB: 0,
      setsA: 0,
      setsB: 0,
      matchWinner: null,
      matchSetHistory: [],
      lastClientMatchId: null,
    });
  }, [rotation.teamA, rotation.teamB, rotation.bench, rotation.gamesPlayed, rotation.benchSince, scoringResetMatch, rotationSetters]);

  return {
    courtId,
    setCourtId,
    isMatchLive,
    wakeLockActive,

    screen: rotation.screen,
    setScreen: rotationSetters.setScreen,
    players: syncPlayers,
    sessionPlayers,
    excludedFromSession: rotation.excludedFromSession,
    excludePlayerFromSession: rotation.excludePlayerFromSession,
    includePlayerInSession,
    restoreAllSessionPlayers: rotation.restoreAllSessionPlayers,
    addPlayer: addPlayerToSession,
    removePlayer: sync.removePlayer,
    addPlayerMidGame,

    teamA: rotation.teamA,
    setTeamA: rotationSetters.setTeamA,
    teamB: rotation.teamB,
    setTeamB: rotationSetters.setTeamB,
    bench: rotation.bench,
    setBench: rotationSetters.setBench,
    gamesPlayed: rotation.gamesPlayed,
    benchSince: rotation.benchSince,
    sortedBench: rotation.sortedBench,

    pointIdxA: scoring.pointIdxA,
    pointIdxB: scoring.pointIdxB,
    labelA: scoring.labelA,
    labelB: scoring.labelB,
    setsA: scoring.setsA,
    setsB: scoring.setsB,
    isTiebreak: scoring.isTiebreak,
    tiebreakA: scoring.tiebreakA,
    tiebreakB: scoring.tiebreakB,
    bestOf: scoring.bestOf,
    setBestOf: scoring.setBestOf,
    matchMode: scoring.matchMode,
    setMatchMode: scoring.setMatchMode,
    setsToWin: scoring.setsToWin,
    matchPointTeam: scoring.matchPointTeam,
    matchWinner: scoring.matchWinner,
    setMatchWinner: scoringSetters.setMatchWinner,
    servingTeam: scoring.servingTeam,
    toggleServe: scoring.toggleServe,
    autoServe: scoring.autoServe,
    setAutoServe: scoring.setAutoServe,
    sideChangeNotice: scoring.sideChangeNotice,
    addPoint: scoringAddPoint,
    removePoint: scoring.removePoint,
    undoLastPoint: scoringUndoLastPoint,
    revertSet: scoring.revertSet,
    resetMatch: scoringResetMatch,
    flash: scoring.flash,
    triggerFlash: scoring.triggerFlash,
    gameLog: scoring.gameLog,
    matchSetHistory: scoring.matchSetHistory,

    remoteEnabled,
    setRemoteEnabled,
    sessionCode: remote.sessionCode,
    remoteConnected: remote.remoteConnected,
    lastRemoteAction: remote.lastRemoteAction,
    headphoneMode,
    setHeadphoneMode,
    headphonePrimary,
    setHeadphonePrimary,
    voiceEnabled,
    setVoiceEnabled,

    rankingRows: sync.rankingRows,
    matchHistory: sync.matchHistory,
    resetRanking: sync.resetRanking,
    restoreBackup: sync.restoreBackup,
    pendingMatches: sync.pendingMatches,
    lastSaveFailed: sync.lastSaveFailed,
    flushPendingMatches: sync.flushPendingMatches,
    syncStatus: sync.syncStatus,
    activeLiveMatch: syncActiveLiveMatch,
    joinLiveMatch,
    todayMatches: sync.todayMatches,
    todayRanking: sync.todayRanking,
    todayDuoRanking: sync.todayDuoRanking,
    calculateDuoRanking: sync.calculateDuoRanking,

    startGame,
    doRotation,
    playRevanche,
    endSession: rotation.endSession,
    promotePlayersToNext: rotation.promotePlayersToNext,
    removePlayerFromBench: rotation.removePlayerFromBench,
    reorderBench: rotation.reorderBench,
    substitutePlayer: rotation.substitutePlayer,
    cancelMatch,
  };
}
