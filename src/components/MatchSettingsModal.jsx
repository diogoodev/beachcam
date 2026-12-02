import React, { useState } from "react";
import { MATCH_MODES } from "../utils/constants";
import { checkMatchWinner } from "../utils/scoringEngine";
import { useBodyScrollLock, useEscapeKey } from "../hooks/useBodyScrollLock";

export function MatchSettingsModal({
  bestOf,
  setBestOf,
  matchMode = "quick",
  setMatchMode,
  autoServe = false,
  setAutoServe,
  voiceEnabled = false,
  setVoiceEnabled,
  setsA,
  setsB,
  cancelMatch,
  endSession,
  onClose,
}) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // Advanced Beach Tennis variations stay discreetly tucked away unless expanded or active
  const [showAdvanced, setShowAdvanced] = useState(matchMode !== "quick");

  useBodyScrollLock(true);
  useEscapeKey(onClose, true);

  const handleBestOfChange = (newBestOf) => {
    const newSetsToWin = Math.ceil(newBestOf / 2);
    if (setsA >= newSetsToWin || setsB >= newSetsToWin) return;
    if (matchMode !== "quick") setMatchMode?.("quick");
    setBestOf(newBestOf);
  };

  const handleModeChange = (modeId) => {
    if (checkMatchWinner(modeId, bestOf, setsA, setsB)) return;
    setMatchMode?.(modeId);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] transition-opacity" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ajustes da Partida"
        className="fixed bottom-0 left-0 right-0 bg-[#0a0a0a] border-t border-white/10 rounded-t-3xl p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] z-[101] shadow-[0_-10px_40px_rgba(0,0,0,0.5)] transform transition-transform animate-slideUp max-h-[90vh] overflow-y-auto custom-scrollbar"
      >
        <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />

        <div className="flex justify-between items-center mb-6">
          <h2 className="heading-font text-2xl font-black italic text-white uppercase tracking-widest">
            Ajustes da Partida
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ajustes da partida"
            className="bg-white/10 p-2 rounded-full text-white/50 hover:text-white transition-colors"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-5">
          {/* Primary Fast Mode (Practical Day-to-Day default) */}
          <section>
            <h3 className="text-xs font-bold text-gray-sub tracking-widest uppercase mb-3">
              Formato Rápido (Dia a Dia)
            </h3>
            <div className="flex gap-2 bg-white/5 p-1 rounded-xl">
              {[3, 5, 7].map(n => {
                const wouldBlock = Math.ceil(n / 2) <= setsA || Math.ceil(n / 2) <= setsB;
                const isSelected = matchMode === "quick" && bestOf === n;
                return (
                  <button
                    type="button"
                    key={n}
                    onClick={() => handleBestOfChange(n)}
                    disabled={wouldBlock}
                    className={`flex-1 py-3.5 rounded-lg font-bold text-xs uppercase transition-all ${
                      isSelected
                        ? "bg-[var(--neon-blue)] text-black shadow-lg"
                        : wouldBlock
                          ? "text-white/20 cursor-not-allowed"
                          : "text-white/50 hover:text-white"
                    }`}
                  >
                    Melhor de {n}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-white/40 mt-2 text-center">
              Formato prático para jogos rápidos e rotação ágil na quadra.
            </p>
          </section>

          {/* Discreet Collapsible Section: Official Beach Tennis Variations & Extras */}
          <section className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced(prev => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-white/40">tune</span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-white/60">
                  Mais modos & opções de quadra
                </span>
                {matchMode !== "quick" && (
                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-[var(--neon-green)]/15 text-[var(--neon-green)] border border-[var(--neon-green)]/30">
                    {MATCH_MODES[matchMode]?.shortLabel}
                  </span>
                )}
              </div>
              <span className={`material-symbols-outlined text-[18px] text-white/40 transition-transform ${showAdvanced ? "rotate-180" : ""}`}>
                expand_more
              </span>
            </button>

            {showAdvanced && (
              <div className="px-4 pb-4 pt-2 flex flex-col gap-4 border-t border-white/5 animate-fadeIn">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">
                    Beach Tennis Oficial (com Tie-Break)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {["set4", "set6"].map(modeId => {
                      const cfg = MATCH_MODES[modeId];
                      const wouldBlock = Boolean(checkMatchWinner(modeId, bestOf, setsA, setsB));
                      const isSelected = matchMode === modeId;
                      return (
                        <button
                          type="button"
                          key={modeId}
                          disabled={wouldBlock}
                          onClick={() => handleModeChange(modeId)}
                          className={`p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? "bg-[var(--neon-green)]/15 border-[var(--neon-green)] text-white"
                              : wouldBlock
                                ? "bg-white/[0.02] border-white/5 text-white/20 cursor-not-allowed"
                                : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                          }`}
                        >
                          <div className="text-xs font-black uppercase">{cfg.label}</div>
                          <div className="text-[10px] text-white/45 mt-0.5 leading-snug">{cfg.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Auto Serve & Side Change toggle */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-xs font-bold text-white/80">Alternar saque & troca de lado</div>
                    <div className="text-[10px] text-white/40">Alterna o sacador e avisa nos games ímpares</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoServe}
                    onClick={() => setAutoServe?.(!autoServe)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                      autoServe ? "bg-[var(--neon-blue)]" : "bg-white/15"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-black transition-transform ${autoServe ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>

                {/* Voice score toggle */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white/80">Narração de placar</div>
                    <div className="text-[10px] text-white/40">Fala os pontos em voz alta a cada marcação</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={voiceEnabled}
                    onClick={() => setVoiceEnabled?.(!voiceEnabled)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                      voiceEnabled ? "bg-[var(--neon-green)]" : "bg-white/15"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-black transition-transform ${voiceEnabled ? "translate-x-5" : "translate-x-0"}`} />
                  </button>
                </div>
              </div>
            )}
          </section>

          <div className="h-px bg-white/5 w-full" />

          {/* Critical Actions */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-bold text-gray-sub tracking-widest uppercase mb-1">Ações Críticas</h3>

            {!confirmCancel ? (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="btn-shimmer w-full bg-white/5 hover:bg-white/10 border border-white/10 py-4 rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors text-red-400"
              >
                <span className="material-symbols-outlined">cancel</span>
                Cancelar Partida Atual
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-red-400 text-xs text-center px-4">
                  Certeza? Os pontos desta partida serão descartados e todos voltarão para a Fila.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      cancelMatch();
                      setConfirmCancel(false);
                      onClose();
                    }}
                    className="btn-shimmer flex-[2] bg-red-900/80 hover:bg-red-700 border border-red-500/30 py-4 rounded-xl font-black uppercase tracking-wider text-white transition-colors"
                  >
                    Sim, Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="flex-1 bg-white/10 py-4 rounded-xl font-bold uppercase transition-colors"
                  >
                    Voltar
                  </button>
                </div>
              </div>
            )}

            <div className="h-px bg-white/5 w-full" />

            {!confirmEnd ? (
              <button
                type="button"
                onClick={() => setConfirmEnd(true)}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 py-4 rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors text-white/50"
              >
                <span className="material-symbols-outlined">logout</span>
                Encerrar Sessão
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    endSession();
                    setConfirmEnd(false);
                    onClose();
                  }}
                  className="btn-shimmer flex-[2] bg-red-900/80 hover:bg-red-700 border border-red-500/30 py-4 rounded-xl font-black uppercase tracking-wider text-white transition-colors"
                >
                  Confirmar Encerramento
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEnd(false)}
                  className="flex-1 bg-white/10 py-4 rounded-xl font-bold uppercase transition-colors"
                >
                  Cancelar
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
