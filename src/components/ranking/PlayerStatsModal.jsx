import React, { useMemo, useState } from "react";
import { getInitials } from "../../utils/helpers";
import { calculatePlayerStats } from "../../utils/rankingUtils";
import { useBodyScrollLock, useEscapeKey } from "../../hooks/useBodyScrollLock";

/**
 * PlayerStatsModal — Accurate per-match stats, Head-to-Head vs opponents,
 * Partner synergy stats, and current win/loss streak.
 */
export function PlayerStatsModal({ player, matchHistory = [], onClose }) {
  const [section, setSection] = useState("opponents"); // 'opponents' | 'partners'

  useBodyScrollLock(true);
  useEscapeKey(onClose, true);

  const stats = useMemo(
    () => calculatePlayerStats(player, matchHistory),
    [player, matchHistory]
  );

  const activeList = section === "opponents" ? stats.headToHead : stats.partners;

  return (
    <>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Estatísticas de ${player}`}
        className="fixed bottom-0 left-0 right-0 bg-[var(--surface-1)] border-t border-[var(--neon-blue)]/20 rounded-t-3xl p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] z-[101] shadow-[0_-10px_40px_rgba(0,245,255,0.1)] max-h-[85vh] overflow-y-auto custom-scrollbar"
      >
        <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-5" />

        {/* Player header */}
        <div className="flex items-center gap-4 mb-5">
          <div className="w-16 h-16 rounded-full border-2 border-[var(--neon-green)] flex items-center justify-center bg-[var(--neon-green)]/10 text-[var(--neon-green)] text-xl font-black shadow-[0_0_20px_rgba(198,255,0,0.2)] shrink-0">
            {getInitials(player)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="text-xl font-black uppercase tracking-widest text-white truncate">
                {player.split(" ")[0]}
              </div>
              {stats.streak && (
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                    stats.streak.type === "win"
                      ? "text-[var(--neon-green)] border-[var(--neon-green)]/30 bg-[var(--neon-green)]/10"
                      : "text-red-400 border-red-400/30 bg-red-400/10"
                  }`}
                >
                  {stats.streak.type === "win" ? "🔥" : "🧊"} {stats.streak.count}
                </span>
              )}
            </div>
            <div className="text-xs text-white/50 font-bold uppercase tracking-wider truncate">{player}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar estatísticas"
            className="ml-auto bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-sm text-white/50">close</span>
          </button>
        </div>

        {/* Exact per-match overall summary bar */}
        <div className="flex gap-3 mb-5">
          {[
            { label: "Vitórias", value: stats.totalWins, color: "text-[var(--neon-green)]" },
            { label: "Derrotas", value: stats.totalLosses, color: "text-red-400" },
            { label: "Partidas", value: stats.totalGames, color: "text-white" },
            { label: "Taxa", value: `${stats.overallRate}%`, color: "text-[var(--neon-blue)]" },
          ].map(({ label, value, color }) => (
            <div key={label} className="flex-1 bg-white/5 border border-white/5 rounded-2xl p-3 flex flex-col items-center gap-0.5">
              <div className={`text-lg font-black ${color}`}>{value}</div>
              <div className="text-[9px] text-white/40 font-bold uppercase tracking-wider">{label}</div>
            </div>
          ))}
        </div>

        {/* Section toggle: Opponents (H2H) vs Partners */}
        <div className="flex bg-white/5 p-1 rounded-full border border-white/10 mb-4">
          <button
            type="button"
            onClick={() => setSection("opponents")}
            className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all ${
              section === "opponents" ? "bg-[var(--neon-blue)]/20 text-[var(--neon-blue)]" : "text-white/40 hover:text-white"
            }`}
          >
            Head-to-Head ({stats.headToHead.length})
          </button>
          <button
            type="button"
            onClick={() => setSection("partners")}
            className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-widest rounded-full transition-all ${
              section === "partners" ? "bg-[var(--neon-green)]/20 text-[var(--neon-green)]" : "text-white/40 hover:text-white"
            }`}
          >
            Parceiros ({stats.partners.length})
          </button>
        </div>

        {activeList.length === 0 ? (
          <div className="text-center text-white/30 text-sm py-6 italic">Nenhuma partida registrada ainda.</div>
        ) : (
          <div className="flex flex-col gap-2">
            {activeList.map(({ name, wins, losses, games, rate }) => (
              <div key={name} className="flex items-center gap-3 bg-white/5 border border-white/5 rounded-2xl p-3">
                <div className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center bg-white/5 text-white text-xs font-bold shrink-0">
                  {getInitials(name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white uppercase truncate">{name.split(" ")[0]}</div>
                  <div className="text-[10px] text-white/40 font-bold">
                    {wins}V – {losses}D · {games} {games === 1 ? "jogo" : "jogos"}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className={`text-sm font-black ${rate >= 50 ? "text-[var(--neon-green)]" : "text-red-400"}`}>
                    {rate}%
                  </div>
                  <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${rate >= 50 ? "bg-[var(--neon-green)]" : "bg-red-400"}`}
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
