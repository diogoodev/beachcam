import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useLocalState } from "./useLocalState";
import {
  supabase,
  isSupabaseConfigured,
  playersService,
  rankingService,
  matchesService,
  liveMatchService,
} from "../services/supabase";
import { useToast } from "../components/ui/useToast";
import {
  calculateRankingFromMatches,
  calculateDuoRanking,
  sortPlayerRankings,
} from "../utils/rankingUtils";

function createClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * useSupabaseSync — manages Supabase data fetching, offline caching,
 * Realtime subscriptions (scoped by courtId), offline match retry queue,
 * and serialized match persistence/reversion.
 */
export function useSupabaseSync(courtId = 1, onRemoteUpdateRef = null) {
  const { showToast } = useToast();

  // Cached locally so the app opens instantly and remains usable offline on the beach
  const [players, setPlayers] = useLocalState("bc_cache_players", []);
  const [rankingRows, setRankingRows] = useLocalState("bc_cache_ranking", []);
  const [matchHistory, setMatchHistory] = useLocalState("bc_cache_matches", []);
  const [pendingMatches, setPendingMatches] = useLocalState("bc_pendingMatches", []);
  const [localTimestamp, setLocalTimestamp] = useLocalState("bc_localTimestamp", 0);

  const [syncStatus, setSyncStatus] = useState(
    !isSupabaseConfigured ? "offline" : typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "syncing"
  );
  const [activeLiveMatch, setActiveLiveMatch] = useState(null);
  const [lastSaveFailed, setLastSaveFailed] = useState(false);

  const [clientId] = useState(createClientId);
  const localTimestampRef = useRef(localTimestamp);
  useEffect(() => {
    localTimestampRef.current = localTimestamp;
  }, [localTimestamp]);

  const savePromiseRef = useRef(null);
  const flushingQueueRef = useRef(false);

  // ── Data Loading ──
  const loadPlayers = useCallback(async () => {
    if (!isSupabaseConfigured) return false;
    try {
      const names = await playersService.fetchAll();
      setPlayers(names);
      return true;
    } catch (err) {
      console.error("Failed to load players", err);
      return false;
    }
  }, [setPlayers]);

  const loadRanking = useCallback(async () => {
    if (!isSupabaseConfigured) return false;
    try {
      const data = await rankingService.fetchAll();
      setRankingRows(sortPlayerRankings(data));
      return true;
    } catch (err) {
      console.error("Failed to load ranking", err);
      return false;
    }
  }, [setRankingRows]);

  const loadMatches = useCallback(async () => {
    if (!isSupabaseConfigured) return false;
    try {
      const data = await matchesService.fetchAll();
      setMatchHistory(data);
      return true;
    } catch (err) {
      console.error("Failed to load matches", err);
      return false;
    }
  }, [setMatchHistory]);

  // ── Player Management ──
  const removePlayer = useCallback(async (name) => {
    const backup = [...players];
    setPlayers(pl => pl.filter(x => x !== name));
    if (!isSupabaseConfigured) return true;
    try {
      await playersService.remove(name);
      return true;
    } catch (e) {
      console.error("Failed to remove player", e);
      setPlayers(backup);
      showToast("Erro ao remover jogador", "error");
      return false;
    }
  }, [players, setPlayers, showToast]);

  const addPlayerToList = useCallback(async (name) => {
    const trimmed = name.trim().toUpperCase();
    if (!trimmed) return false;
    if (players.some(p => p.toUpperCase() === trimmed)) return false;

    setPlayers(p => [...p, trimmed]);
    if (!isSupabaseConfigured) return true;
    try {
      await playersService.add(trimmed);
      return true;
    } catch (e) {
      console.error("Failed to add player", e);
      setPlayers(pl => pl.filter(x => x.toUpperCase() !== trimmed));
      showToast("Erro ao adicionar jogador", "error");
      return false;
    }
  }, [players, setPlayers, showToast]);

  // Helper: persist a single match to Supabase with AbortController timeout
  const persistMatchRemote = useCallback(async ({ winner, winTeam, loseTeam, sW, sL }) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    try {
      const inserted = await matchesService.save(winner, winTeam, loseTeam, sW, sL, controller.signal);
      const insertedRow = Array.isArray(inserted) ? inserted[0] : inserted;

      const freshRanking = await rankingService.fetchAll(controller.signal);

      await Promise.all([
        ...winTeam.filter(Boolean).map(p => {
          const existing = freshRanking.find(r => r.player_name === p);
          return rankingService.upsert(p, (existing?.wins ?? 0) + 1, (existing?.games ?? 0) + 1, controller.signal);
        }),
        ...loseTeam.filter(Boolean).map(p => {
          const existing = freshRanking.find(r => r.player_name === p);
          return rankingService.upsert(p, existing?.wins ?? 0, (existing?.games ?? 0) + 1, controller.signal);
        }),
      ]);

      clearTimeout(timeoutId);
      return insertedRow;
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }, []);

  // ── Offline Pending Queue Flush ──
  const flushPendingMatches = useCallback(async (silent = false) => {
    if (!isSupabaseConfigured || flushingQueueRef.current) return 0;
    if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
    if (!pendingMatches || pendingMatches.length === 0) return 0;

    flushingQueueRef.current = true;
    setSyncStatus("syncing");
    let syncedCount = 0;
    const remaining = [];

    for (const item of pendingMatches) {
      try {
        await persistMatchRemote(item);
        syncedCount += 1;
      } catch (err) {
        console.error("Failed to flush pending match", err);
        remaining.push(item);
      }
    }

    setPendingMatches(remaining);
    flushingQueueRef.current = false;

    if (syncedCount > 0) {
      await Promise.all([loadMatches(), loadRanking()]);
      setLastSaveFailed(remaining.length > 0);
      if (!silent) {
        showToast(
          syncedCount === 1
            ? "1 partida pendente sincronizada!"
            : `${syncedCount} partidas pendentes sincronizadas!`,
          "success",
          2500
        );
      }
    }

    setSyncStatus(remaining.length > 0 ? "error" : "synced");
    return syncedCount;
  }, [pendingMatches, setPendingMatches, persistMatchRemote, loadMatches, loadRanking, showToast]);

  // ── Match Persistence (Serialized & Offline-Resilient) ──
  const saveMatch = useCallback((winner, tA, tB, sa, sb, clientMatchId = null) => {
    const winTeam = winner === "A" ? [...tA] : [...tB];
    const loseTeam = winner === "A" ? [...tB] : [...tA];
    const sW = winner === "A" ? sa : sb;
    const sL = winner === "A" ? sb : sa;

    const payload = {
      clientMatchId: clientMatchId || `m-${Date.now()}`,
      winner,
      winTeam,
      loseTeam,
      sW,
      sL,
      playedAt: new Date().toISOString(),
    };

    const run = async () => {
      setLastSaveFailed(false);

      if (!isSupabaseConfigured || (typeof navigator !== "undefined" && !navigator.onLine)) {
        setPendingMatches(prev => [...prev, payload]);
        setSyncStatus("offline");
        setLastSaveFailed(true);
        showToast("Sem conexão — partida salva na fila offline!", "info", 3000);
        return { ok: false, queued: true, id: null, clientMatchId: payload.clientMatchId };
      }

      setSyncStatus("syncing");
      try {
        const insertedRow = await persistMatchRemote(payload);
        // Proactively refresh local history & ranking (in case Realtime lags)
        await Promise.all([loadMatches(), loadRanking()]);
        setSyncStatus("synced");
        showToast("Partida salva!", "success", 2000);
        return { ok: true, queued: false, id: insertedRow?.id ?? null, clientMatchId: payload.clientMatchId };
      } catch (err) {
        console.error("Failed to save match", err);
        setPendingMatches(prev => [...prev, payload]);
        setSyncStatus("error");
        setLastSaveFailed(true);
        const msg = err?.name === "AbortError"
          ? "Timeout ao salvar — partida na fila de reenvio"
          : "Erro ao salvar — partida na fila de reenvio";
        showToast(msg, "error", 3500);
        return { ok: false, queued: true, id: null, clientMatchId: payload.clientMatchId };
      }
    };

    const promise = run();
    savePromiseRef.current = promise;
    promise.finally(() => {
      if (savePromiseRef.current === promise) {
        savePromiseRef.current = null;
      }
    });
    return promise;
  }, [persistMatchRemote, loadMatches, loadRanking, setPendingMatches, showToast]);

  // Undo the saved match safely (awaits any in-flight save first, deletes by exact ID!)
  const unsaveMatch = useCallback(async (matchId = null, expectedPlayers = null, clientMatchId = null) => {
    try {
      // Wait for an in-flight saveMatch to finish so we NEVER delete the previous match by mistake
      let resolvedId = matchId;
      if (savePromiseRef.current) {
        const saveRes = await savePromiseRef.current;
        if (!resolvedId && saveRes?.id) resolvedId = saveRes.id;
      }

      // If the match was queued offline, remove it from pendingMatches directly
      if (clientMatchId) {
        let removedFromQueue = false;
        setPendingMatches(prev => {
          const next = prev.filter(item => item.clientMatchId !== clientMatchId);
          if (next.length !== prev.length) removedFromQueue = true;
          return next;
        });
        if (removedFromQueue && !resolvedId) {
          setLastSaveFailed(false);
          showToast("Partida removida da fila offline", "success", 2000);
          return;
        }
      }

      if (!isSupabaseConfigured) return;

      setSyncStatus("syncing");
      const deleted = resolvedId
        ? await matchesService.deleteById(resolvedId)
        : await matchesService.deleteLast(expectedPlayers);

      if (!deleted) {
        setSyncStatus("synced");
        return;
      }

      const winners = [deleted.winner_1, deleted.winner_2].filter(Boolean);
      const losers = [deleted.loser_1, deleted.loser_2].filter(Boolean);
      const freshRanking = await rankingService.fetchAll();

      await Promise.all([
        ...winners.map(p => {
          const existing = freshRanking.find(r => r.player_name === p);
          if (!existing) return Promise.resolve();
          return rankingService.upsert(p, Math.max(0, existing.wins - 1), Math.max(0, existing.games - 1));
        }),
        ...losers.map(p => {
          const existing = freshRanking.find(r => r.player_name === p);
          if (!existing) return Promise.resolve();
          return rankingService.upsert(p, existing.wins, Math.max(0, existing.games - 1));
        }),
      ]);

      await Promise.all([loadMatches(), loadRanking()]);
      setSyncStatus("synced");
      showToast("Partida revertida do histórico", "success", 2000);
    } catch (err) {
      console.error("Failed to unsave match", err);
      setSyncStatus("error");
      showToast("Erro ao reverter partida", "error");
    }
  }, [setPendingMatches, loadMatches, loadRanking, showToast]);

  const resetRanking = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setRankingRows([]);
      setMatchHistory([]);
      setPendingMatches([]);
      return;
    }
    try {
      setSyncStatus("syncing");
      await rankingService.reset();
      setRankingRows([]);
      setMatchHistory([]);
      setPendingMatches([]);
      setSyncStatus("synced");
      showToast("Ranking zerado (backup salvo localmente)", "success", 2500);
    } catch (err) {
      console.error("Failed to reset ranking", err);
      setSyncStatus("error");
      showToast("Erro ao resetar ranking", "error");
    }
  }, [setRankingRows, setMatchHistory, setPendingMatches, showToast]);

  const restoreBackup = useCallback(async (backupKey) => {
    if (!isSupabaseConfigured) return false;
    try {
      setSyncStatus("syncing");
      await rankingService.restoreLocalBackup(backupKey);
      await Promise.all([loadRanking(), loadMatches()]);
      setSyncStatus("synced");
      showToast("Backup restaurado com sucesso!", "success", 2500);
      return true;
    } catch (err) {
      console.error("Failed to restore backup", err);
      setSyncStatus("error");
      showToast("Erro ao restaurar backup", "error");
      return false;
    }
  }, [loadRanking, loadMatches, showToast]);

  // ── Live Match Sync (Scoped by courtId + clientId anti-echo) ──
  const syncState = useCallback((fullState) => {
    const now = Date.now();
    localTimestampRef.current = now;
    setLocalTimestamp(now);
    const st = {
      ...fullState,
      localTimestamp: now,
      clientId,
    };
    setActiveLiveMatch(st);

    if (!isSupabaseConfigured || (typeof navigator !== "undefined" && !navigator.onLine)) {
      setSyncStatus("offline");
      return;
    }

    liveMatchService.sync(st, courtId).catch(err => {
      console.error("Failed to sync live match state", err);
      setSyncStatus("error");
    });
  }, [clientId, courtId, setLocalTimestamp]);

  // ── Ranking Computations (delegated to pure rankingUtils) ──
  const todayMatches = useMemo(() => {
    const todayStr = new Date().toLocaleDateString("sv-SE");
    return matchHistory.filter(m => {
      if (!m.played_at) return false;
      return new Date(m.played_at).toLocaleDateString("sv-SE") === todayStr;
    });
  }, [matchHistory]);

  const todayRanking = useMemo(() => calculateRankingFromMatches(todayMatches), [todayMatches]);
  const todayDuoRanking = useMemo(() => calculateDuoRanking(todayMatches), [todayMatches]);

  // ── Online / Offline listeners + Pending queue auto-flush ──
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => {
      setSyncStatus("syncing");
      Promise.all([loadPlayers(), loadRanking(), loadMatches()]).then(results => {
        setSyncStatus(results.every(Boolean) ? "synced" : "error");
      });
      flushPendingMatches(false);
    };
    const handleOffline = () => {
      setSyncStatus("offline");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [loadPlayers, loadRanking, loadMatches, flushPendingMatches]);

  // ── Initial load & Realtime subscriptions ──
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSyncStatus("offline");
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    setSyncStatus("syncing");
    Promise.all([loadPlayers(), loadRanking(), loadMatches()]).then(results => {
      setSyncStatus(results.every(Boolean) ? "synced" : "error");
    });

    liveMatchService
      .fetch(courtId)
      .then(st => {
        if (st && onRemoteUpdateRef?.current) {
          onRemoteUpdateRef.current(st);
        }
      })
      .catch(err => console.error("Failed to fetch live match", err));

    const rankCh = supabase
      .channel(`ranking-changes-${courtId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ranking" }, loadRanking)
      .subscribe();
    const matchCh = supabase
      .channel(`match-changes-${courtId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, loadMatches)
      .subscribe();
    const playerCh = supabase
      .channel(`player-changes-${courtId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, loadPlayers)
      .subscribe();
    const liveCh = supabase
      .channel(`live-match-changes-${courtId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "live_match", filter: `id=eq.${courtId}` },
        (payload) => {
          const state = payload?.new?.state;
          if (state && onRemoteUpdateRef?.current) {
            onRemoteUpdateRef.current({ ...state, updated_at: payload?.new?.updated_at });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rankCh);
      supabase.removeChannel(matchCh);
      supabase.removeChannel(playerCh);
      supabase.removeChannel(liveCh);
    };
  }, [courtId, loadPlayers, loadRanking, loadMatches, onRemoteUpdateRef]);

  // Flush queued matches automatically on mount if online
  useEffect(() => {
    if (pendingMatches.length > 0 && isSupabaseConfigured && (typeof navigator === "undefined" || navigator.onLine)) {
      flushPendingMatches(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    players,
    rankingRows,
    matchHistory,
    syncStatus,
    activeLiveMatch,
    localTimestamp,
    localTimestampRef,
    clientId,
    pendingMatches,
    lastSaveFailed,
    removePlayer,
    addPlayerToList,
    saveMatch,
    unsaveMatch,
    resetRanking,
    restoreBackup,
    flushPendingMatches,
    syncState,
    todayMatches,
    todayRanking,
    todayDuoRanking,
    calculateDuoRanking,
    setActiveLiveMatch,
  };
}
