import { useState, useEffect, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "../services/supabase";

function generateFourDigitCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/**
 * useRemoteControl — Manages a Supabase Broadcast channel for remote scoring.
 *
 * Stays alive across matches and tab switches once enabled, broadcasts live score
 * & team names back to remote.html, and handles disconnect notifications.
 */
export function useRemoteControl({ onPointA, onPointB, onUndo, isActive = false, liveSnapshot = null }) {
  const [code, setCode] = useState(generateFourDigitCode);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [lastRemoteAction, setLastRemoteAction] = useState(null);
  const channelRef = useRef(null);

  const onPointARef = useRef(onPointA);
  const onPointBRef = useRef(onPointB);
  const onUndoRef = useRef(onUndo);
  const liveSnapshotRef = useRef(liveSnapshot);

  useEffect(() => {
    onPointARef.current = onPointA;
    onPointBRef.current = onPointB;
    onUndoRef.current = onUndo;
    liveSnapshotRef.current = liveSnapshot;
  }, [onPointA, onPointB, onUndo, liveSnapshot]);

  const activeSessionCode = isActive && isSupabaseConfigured ? code : null;

  // Synchronize external Supabase Broadcast channel strictly inside useEffect
  useEffect(() => {
    if (!activeSessionCode || !supabase) return;

    const channel = supabase.channel(`remote-control:${activeSessionCode}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "command" }, (payload) => {
        const { action, device } = payload?.payload || {};
        setLastRemoteAction({ action, device, time: Date.now() });
        setRemoteConnected(true);

        switch (action) {
          case "ADD_POINT_A":
            onPointARef.current?.();
            break;
          case "ADD_POINT_B":
            onPointBRef.current?.();
            break;
          case "UNDO":
            onUndoRef.current?.();
            break;
          default:
            break;
        }
      })
      .on("broadcast", { event: "ping" }, () => {
        setRemoteConnected(true);
        channel.send({
          type: "broadcast",
          event: "pong",
          payload: { status: "connected", state: liveSnapshotRef.current },
        });
      })
      .on("broadcast", { event: "disconnect" }, () => {
        setRemoteConnected(false);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
      setRemoteConnected(false);
      setLastRemoteAction(null);
    };
  }, [activeSessionCode]);

  // Push live score & teams to connected remotes whenever the snapshot changes
  useEffect(() => {
    if (!channelRef.current || !remoteConnected || !liveSnapshot) return;
    channelRef.current.send({
      type: "broadcast",
      event: "state",
      payload: liveSnapshot,
    });
  }, [remoteConnected, liveSnapshot]);

  const regenerateCode = useCallback(() => {
    setCode(generateFourDigitCode());
  }, []);

  return {
    sessionCode: activeSessionCode,
    remoteConnected: Boolean(activeSessionCode && remoteConnected),
    lastRemoteAction: activeSessionCode ? lastRemoteAction : null,
    regenerateCode,
  };
}
