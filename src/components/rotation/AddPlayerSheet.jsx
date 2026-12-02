import React, { useEffect, useMemo, useRef, useState } from "react";
import { getColorForName, getInitials } from "../../utils/helpers";
import { useBodyScrollLock, useEscapeKey } from "../../hooks/useBodyScrollLock";

export function AddPlayerSheet({
  players = [],
  teamA = [],
  teamB = [],
  bench = [],
  addPlayerMidGame,
  onClose,
  sortedBenchDisplay = [],
}) {
  const [newPlayerName, setNewPlayerName] = useState("");
  const [adding, setAdding] = useState(false);
  const inputRef = useRef(null);

  useBodyScrollLock(true);
  useEscapeKey(onClose, true);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(id);
  }, []);

  // Only players currently on court or in the waitlist count as "already in this session"!
  const activeSessionSet = useMemo(
    () => new Set([...teamA, ...teamB, ...bench].map(p => p.toUpperCase())),
    [teamA, teamB, bench]
  );

  // Registered DB players who arrived late and are NOT yet in the active session
  const availableRegistered = useMemo(
    () => players.filter(p => !activeSessionSet.has(p.toUpperCase())).slice(0, 16),
    [players, activeSessionSet]
  );

  const handleAddPlayer = async (nameToAdd = newPlayerName) => {
    const trimmed = nameToAdd.trim().toUpperCase();
    if (!trimmed || adding) return;
    if (activeSessionSet.has(trimmed)) {
      setNewPlayerName("");
      return;
    }
    setAdding(true);
    const success = await addPlayerMidGame(trimmed);
    setAdding(false);
    if (success === true) {
      setNewPlayerName("");
      onClose();
    }
  };

  const alreadyInSession =
    Boolean(newPlayerName.trim()) && activeSessionSet.has(newPlayerName.trim().toUpperCase());

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Adicionar jogador à fila"
        className="fixed bottom-0 left-0 right-0 z-[90] bg-[#0f0f0f] border-t border-white/10 rounded-t-3xl p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-2xl animate-[slide-up_0.3s_ease-out] max-h-[85vh] overflow-y-auto custom-scrollbar"
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5" />

        <div className="text-xs font-bold text-[var(--neon-green)] tracking-widest uppercase mb-1">
          Adicionar à fila
        </div>
        <p className="text-white/50 text-xs mb-5">
          O jogador entra no final da fila de espera sem reiniciar a sessão.
        </p>

        {/* Quick add registered players who arrived late */}
        {availableRegistered.length > 0 && (
          <div className="mb-5">
            <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-2.5">
              Chegou agora (cadastrados)
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {availableRegistered.map(p => {
                const color = getColorForName(p);
                return (
                  <button
                    type="button"
                    key={p}
                    disabled={adding}
                    onClick={() => handleAddPlayer(p)}
                    className="flex flex-col items-center gap-1.5 min-w-[56px] active:scale-90 transition-transform disabled:opacity-40"
                  >
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-black text-xs shadow-lg"
                      style={{ backgroundColor: color }}
                    >
                      {getInitials(p)}
                    </div>
                    <span className="text-[9px] text-white/70 font-bold uppercase truncate max-w-[56px]">
                      {p.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex gap-3 mb-4 flex-col sm:flex-row">
          <input
            ref={inputRef}
            className="flex-1 bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white font-bold placeholder:text-white/30 focus:outline-none focus:border-[var(--neon-green)] transition-colors"
            placeholder="Nome do novo jogador..."
            value={newPlayerName}
            maxLength={20}
            onChange={e => setNewPlayerName(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && handleAddPlayer()}
          />
          <button
            type="button"
            onClick={() => handleAddPlayer()}
            disabled={!newPlayerName.trim() || adding || alreadyInSession}
            className="btn-shimmer bg-[var(--neon-green)] text-black px-5 py-3 rounded-xl font-black uppercase text-sm active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none shadow-[0_0_16px_rgba(198,255,0,0.25)] flex items-center justify-center"
          >
            {adding ? "..." : "Entrar"}
          </button>
        </div>

        {alreadyInSession && (
          <p className="text-red-400 text-xs font-bold mb-4">
            "{newPlayerName.trim().toUpperCase()}" já está em quadra ou na fila.
          </p>
        )}

        {bench.length > 0 && (
          <div>
            <div className="text-[10px] text-white/30 font-bold uppercase tracking-widest mb-2">Na fila agora</div>
            <div className="flex flex-wrap gap-2">
              {sortedBenchDisplay.map(p => (
                <div key={p} className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
                  <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[9px] font-bold">
                    {getInitials(p)}
                  </div>
                  <span className="text-xs text-white/60 font-medium">{p}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
