import React, { useState } from "react";
import { COURT_IDS } from "../utils/constants";
import { rankingService } from "../services/supabase";
import { useBodyScrollLock, useEscapeKey } from "../hooks/useBodyScrollLock";

export function SettingsPanel({
  players,
  removePlayer,
  resetRanking,
  restoreBackup,
  courtId = 1,
  setCourtId,
  teamA = [],
  teamB = [],
  bench = [],
  onClose,
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [playerToDelete, setPlayerToDelete] = useState(null);
  const [restoringKey, setRestoringKey] = useState(null);
  const [backups, setBackups] = useState(() => rankingService.getLocalBackups());

  useBodyScrollLock(true);
  useEscapeKey(onClose, true);

  const handleExportBackup = (backup) => {
    const blob = new Blob([JSON.stringify(backup.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${backup.key}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRestore = async (backupKey) => {
    if (!restoreBackup || restoringKey) return;
    setRestoringKey(backupKey);
    await restoreBackup(backupKey);
    setBackups(rankingService.getLocalBackups());
    setRestoringKey(null);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] transition-opacity" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configurações"
        className="fixed bottom-0 left-0 right-0 bg-[#0a0a0a] border-t border-white/10 rounded-t-3xl p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] z-[101] shadow-[0_-10px_40px_rgba(0,0,0,0.5)] transform transition-transform animate-slideUp max-h-[90vh] overflow-y-auto custom-scrollbar"
      >
        <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />

        <div className="flex justify-between items-center mb-6">
          <h2 className="heading-font text-2xl font-black italic text-white uppercase tracking-widest">
            Configurações
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="bg-white/10 p-2 rounded-full text-white/50 hover:text-white transition-colors"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-6">
          {/* Court Selector (Multi-Court live_match isolation) */}
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold tracking-widest uppercase text-[var(--neon-green)]">
              Quadra Ativa (Sincronização)
            </h3>
            <div className="grid grid-cols-4 gap-2 bg-white/5 p-1 rounded-xl">
              {COURT_IDS.map(id => (
                <button
                  type="button"
                  key={id}
                  onClick={() => setCourtId?.(id)}
                  className={`py-2.5 rounded-lg font-black text-xs uppercase transition-all ${
                    courtId === id
                      ? "bg-[var(--neon-green)] text-black shadow-lg"
                      : "text-white/50 hover:text-white"
                  }`}
                >
                  Quadra {id}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-white/40 text-center">
              Selecione quadras diferentes para jogar simultaneamente sem interferência no placar ao vivo.
            </p>
          </section>

          <div className="h-px bg-white/5 w-full" />

          {/* DB Management */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-bold tracking-widest uppercase text-[var(--neon-blue)]">
              Gestão de Jogadores
            </h3>
            <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden max-h-[28vh] overflow-y-auto custom-scrollbar">
              {players.length === 0 ? (
                <div className="p-4 text-center text-white/50 text-xs">Nenhum jogador no banco de dados.</div>
              ) : (
                players.map(p => {
                  const isOnCourt = [...teamA, ...teamB].includes(p);
                  const isOnBench = bench.includes(p);
                  const isInSession = isOnCourt || isOnBench;

                  return (
                    <div
                      key={p}
                      className="flex items-center justify-between p-3 border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-sm truncate">{p}</span>
                        {isInSession && (
                          <span className="text-[9px] font-bold uppercase tracking-wider text-yellow-400 bg-yellow-400/10 px-1.5 py-0.5 rounded-full border border-yellow-400/20 shrink-0">
                            {isOnCourt ? "em quadra" : "na fila"}
                          </span>
                        )}
                      </div>

                      {playerToDelete === p ? (
                        <div className="flex flex-col gap-1 items-end shrink-0">
                          {isInSession && (
                            <span className="text-yellow-400 text-[9px] font-bold">
                              Saia da sessão antes de excluir!
                            </span>
                          )}
                          <div className="flex gap-2">
                            {!isInSession && (
                              <button
                                type="button"
                                onClick={() => {
                                  removePlayer(p);
                                  setPlayerToDelete(null);
                                }}
                                className="text-xs bg-red-500/20 text-red-400 px-3 py-1 rounded-lg font-bold"
                              >
                                Confirmar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPlayerToDelete(null)}
                              className="text-xs bg-white/10 text-white px-3 py-1 rounded-lg"
                            >
                              {isInSession ? "OK" : "Cancelar"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPlayerToDelete(p)}
                          aria-label={`Excluir jogador ${p}`}
                          className={`transition-colors p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 ${
                            isInSession ? "text-white/15 cursor-not-allowed" : "text-white/30 hover:text-red-400"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <p className="text-[10px] text-white/40 text-center uppercase tracking-widest mt-1">
              Excluir remove permanentemente do cadastro da arena.
            </p>
          </section>

          <div className="h-px bg-white/5 w-full" />

          {/* Local Backups (safety net from previous resets) */}
          {backups.length > 0 && (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="text-xs font-bold tracking-widest uppercase text-white/60">
                  Backups Locais
                </h3>
                <div className="flex flex-col gap-2">
                  {backups.map(b => (
                    <div
                      key={b.key}
                      className="flex items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {b.timestamp ? new Date(b.timestamp).toLocaleString("pt-BR") : b.key}
                        </div>
                        <div className="text-[10px] text-white/40">
                          {b.rankingCount} jogadores · {b.matchesCount} partidas
                        </div>
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleExportBackup(b)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold uppercase text-white/80"
                        >
                          JSON
                        </button>
                        <button
                          type="button"
                          disabled={restoringKey === b.key}
                          onClick={() => handleRestore(b.key)}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--neon-blue)]/20 border border-[var(--neon-blue)]/40 text-[10px] font-black uppercase text-[var(--neon-blue)] disabled:opacity-40"
                        >
                          {restoringKey === b.key ? "..." : "Restaurar"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <div className="h-px bg-white/5 w-full" />
            </>
          )}

          {/* System / Danger Zone */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-bold text-gray-sub tracking-widest uppercase mb-1">Sistema</h3>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="btn-shimmer w-full bg-white/5 hover:bg-white/10 border border-white/10 py-4 rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors text-white/50"
              >
                <span className="material-symbols-outlined">delete_forever</span>
                Zerar Todo o Ranking
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetRanking();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="btn-shimmer flex-[2] bg-red-900/80 hover:bg-red-700 border border-red-500/30 py-4 rounded-xl font-black uppercase tracking-wider text-white transition-colors"
                >
                  Confirmar Reset Geral
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 bg-white/10 py-4 rounded-xl font-bold uppercase transition-colors"
                >
                  Cancelar
                </button>
              </div>
            )}
          </section>

          <section className="text-center mt-2">
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest">
              BeachCam {import.meta.env.VITE_APP_VERSION ?? "v4.2"}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
