import React from "react";

/**
 * Shared Bento Card banner shown whenever a match is live and the user is on
 * another tab or on the Rotation screen.
 */
export function LiveMatchBanner({ onClick, subtitle = "Toque para voltar ao jogo", scoreText = null, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`cursor-pointer group w-full flex items-center gap-4 bg-white/5 backdrop-blur-md border border-[var(--neon-green)]/25 rounded-2xl px-5 py-4 hover:bg-[var(--neon-green)]/10 hover:border-[var(--neon-green)]/50 active:scale-[0.98] transition-all duration-200 shadow-[0_0_24px_rgba(198,255,0,0.08)] overflow-hidden relative ${className}`}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--neon-green)]/0 via-[var(--neon-green)]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="shrink-0 relative z-10 bg-[var(--neon-green)]/15 group-hover:bg-[var(--neon-green)]/25 border border-[var(--neon-green)]/30 rounded-xl p-2.5 transition-colors">
        <span className="material-symbols-outlined text-[var(--neon-green)] text-[22px]">sports_tennis</span>
      </div>

      <div className="flex-1 text-left relative z-10 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <div className="w-1.5 h-1.5 rounded-full bg-[var(--neon-green)] animate-pulse shadow-[0_0_6px_var(--neon-green)]" />
          <span className="text-[10px] text-[var(--neon-green)] font-black uppercase tracking-widest">
            Partida em andamento
          </span>
        </div>
        <p className="text-white font-black text-base leading-tight truncate">{subtitle}</p>
      </div>

      {scoreText && (
        <span className="relative z-10 text-xs font-black px-2.5 py-1 rounded-lg bg-black/50 border border-white/10 text-[var(--neon-green)] shrink-0">
          {scoreText}
        </span>
      )}

      <span className="material-symbols-outlined text-white/30 group-hover:text-[var(--neon-green)] transition-colors relative z-10 text-[20px]">
        chevron_right
      </span>
    </button>
  );
}
