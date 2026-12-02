import React, { useEffect, useMemo, useRef, useState } from "react";
import { getColorForName } from "../../utils/helpers";
import { useBodyScrollLock, useEscapeKey } from "../../hooks/useBodyScrollLock";

/**
 * Bottom-sheet for adding players to the current arena session.
 * Shows registered DB players not currently checked-in (plus frequent ranked players)
 * so returning/excluded players can be added in 1 tap.
 */
export function AddPlayerSheet({ players = [], sessionPlayers = [], addPlayer, rankingRows = [], onClose }) {
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const inputRef = useRef(null);

  useBodyScrollLock(true);
  useEscapeKey(onClose, true);

  useEffect(() => {
    const id = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(id);
  }, []);

  const sessionSet = useMemo(
    () => new Set(sessionPlayers.map(p => p.toUpperCase())),
    [sessionPlayers]
  );

  // Merge registered DB players outside today's session + frequent ranked players
  const suggestions = useMemo(() => {
    const gamesByName = new Map();
    rankingRows.forEach(r => {
      if (r.player_name) gamesByName.set(r.player_name.toUpperCase(), r.games ?? 0);
    });

    const candidateNames = new Map();
    players.forEach(p => {
      const upper = p.toUpperCase();
      if (!sessionSet.has(upper)) candidateNames.set(upper, p);
    });
    rankingRows.forEach(r => {
      if (!r.player_name) return;
      const upper = r.player_name.toUpperCase();
      if (!sessionSet.has(upper) && !candidateNames.has(upper)) {
        candidateNames.set(upper, r.player_name.toUpperCase());
      }
    });

    return Array.from(candidateNames.entries())
      .map(([upper, display]) => ({ name: display, games: gamesByName.get(upper) ?? 0 }))
      .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))
      .slice(0, 16);
  }, [players, rankingRows, sessionSet]);

  const handleAdd = async (name) => {
    const trimmed = name.trim().toUpperCase();
    if (!trimmed || adding) return;
    if (sessionSet.has(trimmed)) {
      setNewName("");
      return;
    }
    setAdding(true);
    const ok = await addPlayer(trimmed);
    setAdding(false);
    if (ok !== false) setNewName("");
  };

  const alreadyInSession = Boolean(newName.trim()) && sessionSet.has(newName.trim().toUpperCase());

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] animate-[fade-in_0.2s_ease-out]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Adicionar jogador à Arena"
        className="fixed bottom-0 left-0 right-0 z-[90] bg-[#0f0f0f] border-t border-white/10 rounded-t-3xl p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] shadow-2xl animate-[slide-up_0.3s_ease-out]"
      >
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5" />

        <div className="text-xs font-bold text-[var(--neon-green)] tracking-widest uppercase mb-1">
          Adicionar à Arena
        </div>

        {suggestions.length > 0 && (
          <div className="mb-5">
            <p className="text-white/40 text-[10px] mb-3 uppercase tracking-wide font-bold">
              Jogadores cadastrados / frequentes
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {suggestions.map(({ name }) => {
                const color = getColorForName(name);
                return (
                  <button
                    type="button"
                    key={name}
                    onClick={() => handleAdd(name)}
                    className="flex flex-col items-center gap-1.5 min-w-[56px] active:scale-90 transition-transform"
                  >
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-black text-sm shadow-lg"
                      style={{ backgroundColor: color }}
                    >
                      {name.slice(0, 2)}
                    </div>
                    <span className="text-[9px] text-white/60 font-bold uppercase truncate max-w-[56px]">
                      {name.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <p className="text-white/40 text-[10px] uppercase tracking-wide font-bold mb-2">Novo jogador</p>
        <div className="flex gap-3">
          <input
            ref={inputRef}
            className="flex-1 bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white font-bold placeholder:text-white/30 focus:outline-none focus:border-[var(--neon-green)] transition-colors"
            placeholder="Nome do jogador..."
            value={newName}
            maxLength={20}
            onChange={e => setNewName(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && handleAdd(newName)}
          />
          <button
            type="button"
            onClick={() => handleAdd(newName)}
            disabled={!newName.trim() || adding || alreadyInSession}
            className="btn-shimmer bg-[var(--neon-green)] text-black px-5 py-3 rounded-xl font-black uppercase text-sm active:scale-95 transition-all disabled:opacity-30 disabled:pointer-events-none shadow-[0_0_16px_rgba(198,255,0,0.25)] flex items-center justify-center"
          >
            {adding ? "..." : "OK"}
          </button>
        </div>

        {alreadyInSession && (
          <p className="text-red-400 text-xs font-bold mt-2">
            "{newName.trim()}" já está na sessão.
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-3 rounded-xl bg-white/5 border border-white/10 text-white/40 text-xs font-bold uppercase tracking-widest hover:text-white transition-colors"
        >
          Fechar
        </button>
      </div>
    </>
  );
}
