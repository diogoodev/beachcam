import React, { useState, useEffect } from "react";
import { SubstitutionSheet } from "./SubstitutionSheet";
import { ShareSheet } from "./ShareSheet";
import { ConfirmModal } from "./ui/ConfirmModal";
import { MatchSettingsModal } from "./MatchSettingsModal";
import { MATCH_MODES } from "../utils/constants";
import { useEscapeKey } from "../hooks/useBodyScrollLock";
import confetti from "canvas-confetti";

export function GameScreen({
  addPoint,
  removePoint,
  labelA = "0",
  labelB = "0",
  setsA,
  setsB,
  setsToWin,
  bestOf,
  setBestOf,
  matchMode = "quick",
  setMatchMode,
  isTiebreak = false,
  matchPointTeam = null,
  servingTeam = null,
  toggleServe,
  autoServe = false,
  setAutoServe,
  sideChangeNotice = false,
  flash = null,
  cancelMatch,
  teamA,
  teamB,
  matchWinner,
  bench,
  sortedBench,
  doRotation,
  playRevanche,
  endSession,
  setScreen,
  revertSet,
  substitutePlayer,
  matchSetHistory = [],
  remoteEnabled = false,
  setRemoteEnabled,
  sessionCode = null,
  remoteConnected = false,
  lastRemoteAction = null,
  headphoneMode = false,
  setHeadphoneMode,
  headphonePrimary = null,
  setHeadphonePrimary,
  voiceEnabled = false,
  setVoiceEnabled,
  lastSaveFailed = false,
  pendingMatchesCount = 0,
  flushPendingMatches,
}) {
  const [showSubstitution, setShowSubstitution] = useState(false);
  const [shareMatchData, setShareMatchData] = useState(null);
  const [showRemotePanel, setShowRemotePanel] = useState(false);
  const [confirmEndSession, setConfirmEndSession] = useState(false);
  const [confirmRevanche, setConfirmRevanche] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEscapeKey(() => setShowRemotePanel(false), showRemotePanel);

  // Neon confetti burst on match win
  useEffect(() => {
    if (!matchWinner) return;
    try {
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.5 },
        colors: ["#00f5ff", "#c6ff00", "#ff6b00", "#ffffff"],
        gravity: 0.8,
        scalar: 1.1,
      });
    } catch {
      /* confetti not available */
    }
  }, [matchWinner]);

  const getDigits = (score) => {
    if (score === "SET") return ["S", "T"];
    const str = String(score);
    if (str.length === 1) return ["", str];
    if (str.length === 2) return [str[0], str[1]];
    return [str.slice(0, -1), str.slice(-1)];
  };

  const digitsA = getDigits(labelA);
  const digitsB = getDigits(labelB);

  const renderSetDots = (won) => {
    const dotsCount = Math.max(setsToWin, won);
    return Array.from({ length: dotsCount }, (_, i) => i < won);
  };

  const remoteUrl = sessionCode ? `${window.location.origin}/remote.html?code=${sessionCode}` : "";
  const canRevertSet = setsA + setsB > 0 && matchSetHistory.length > 0;

  const handleCopyRemoteUrl = async () => {
    if (!remoteUrl) return;
    try {
      await navigator.clipboard.writeText(remoteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const remoteBadgeActive = remoteConnected || (headphoneMode && headphonePrimary);
  const remoteBadgeLabel = remoteConnected
    ? "🟢"
    : headphoneMode && headphonePrimary
      ? "🎧"
      : remoteEnabled
        ? "..."
        : "OFF";

  return (
    <div className="text-white flex flex-col items-center justify-center relative min-h-[calc(100dvh-10rem)] pb-8 pt-2">
      <div className="central-glow" />
      <div className="center-separator" />

      {/* Remote Control + Headphone + Voice Panel */}
      {showRemotePanel && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[190]" onClick={() => setShowRemotePanel(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Controle Remoto e Modo Headphone"
            className="fixed top-20 left-4 right-4 max-w-md mx-auto z-[200] bg-black/95 border border-[var(--neon-blue)] rounded-2xl p-4 backdrop-blur-xl shadow-[0_0_30px_rgba(0,245,255,0.3)] max-h-[75vh] overflow-y-auto custom-scrollbar"
          >
            <div className="text-[var(--neon-blue)] font-bold uppercase tracking-widest text-[10px] mb-3">
              ⌚ Controle Remoto (Contínuo na Sessão)
            </div>

            {!remoteEnabled ? (
              <div className="flex flex-col gap-3">
                <p className="text-white/60 text-[11px]">
                  Controle o placar de outro celular ou smartwatch. A conexão permanece ativa entre partidas!
                </p>
                <button
                  type="button"
                  onClick={() => setRemoteEnabled(true)}
                  className="w-full bg-[var(--neon-blue)] text-black px-4 py-3 rounded-xl font-black uppercase text-xs tracking-wider active:scale-95 transition-all"
                >
                  Ativar Controle Remoto
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="bg-white/5 p-3 rounded-xl border border-white/10 text-center">
                  <div className="text-white/40 text-[9px] uppercase tracking-widest mb-1">Código da Sessão</div>
                  <div className="text-4xl font-black tracking-[12px] text-[var(--neon-green)] pl-3">
                    {sessionCode || "----"}
                  </div>
                </div>

                {remoteUrl && (
                  <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-lg border border-white/10">
                    <div className="text-[var(--neon-blue)] font-mono text-[10px] break-all select-all flex-1">
                      {remoteUrl}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyRemoteUrl}
                      className="shrink-0 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase text-white transition-colors"
                    >
                      {copiedLink ? "Copiado!" : "Copiar"}
                    </button>
                  </div>
                )}

                <div className={`flex items-center gap-2 px-3 py-2 rounded-xl label-text ${remoteConnected ? "bg-[var(--neon-green)]/10 text-[var(--neon-green)]" : "bg-white/5 text-white/40"}`}>
                  <div className={`w-2 h-2 rounded-full ${remoteConnected ? "bg-[var(--neon-green)] animate-pulse shadow-[0_0_8px_var(--neon-green)]" : "bg-white/20"}`} />
                  {remoteConnected ? "Dispositivo conectado" : "Aguardando conexão..."}
                </div>

                {lastRemoteAction && (
                  <div className="text-[9px] text-white/30 text-center">
                    Último: {lastRemoteAction.action} de {lastRemoteAction.device}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setRemoteEnabled(false)}
                  className="w-full bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider"
                >
                  Desativar Remoto
                </button>
              </div>
            )}

            <div className="h-px bg-white/10 my-3" />

            {/* Headphone Mode */}
            <div className="text-white/60 font-bold uppercase tracking-widest text-[10px] mb-2">🎧 Modo Headphone</div>
            {!headphoneMode ? (
              <div className="flex flex-col gap-2">
                <p className="text-white/40 text-[10px]">
                  Controle o placar pelos botões do fone Bluetooth sem olhar a tela.
                </p>
                <button
                  type="button"
                  onClick={() => setHeadphoneMode(true)}
                  className="w-full bg-white/10 border border-white/20 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
                >
                  Ativar Modo Headphone
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-[9px] text-white/40 mb-1">Qual é a sua dupla? (botão ▶ marca ponto para ela)</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHeadphonePrimary("A")}
                    className={`flex-1 py-2.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border truncate ${
                      headphonePrimary === "A"
                        ? "bg-[var(--neon-blue)] text-black border-transparent shadow-[0_0_12px_rgba(0,245,255,0.4)]"
                        : "border-white/20 text-white/60 hover:bg-white/10"
                    }`}
                  >
                    {teamA.map(n => n.split(" ")[0]).join(" & ") || "Dupla A"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeadphonePrimary("B")}
                    className={`flex-1 py-2.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border truncate ${
                      headphonePrimary === "B"
                        ? "bg-[var(--neon-green)] text-black border-transparent shadow-[0_0_12px_rgba(198,255,0,0.4)]"
                        : "border-white/20 text-white/60 hover:bg-white/10"
                    }`}
                  >
                    {teamB.map(n => n.split(" ")[0]).join(" & ") || "Dupla B"}
                  </button>
                </div>
                {headphonePrimary && (
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10 text-[9px] text-white/50 space-y-1.5 mt-1">
                    <div className="flex justify-between"><span>▶ Play / ⏸ Pause</span><span className="text-white font-bold">Ponto sua dupla</span></div>
                    <div className="flex justify-between"><span>⏭ Próxima faixa</span><span className="text-white font-bold">Ponto adversário</span></div>
                    <div className="flex justify-between"><span>⏮ Faixa anterior</span><span className="text-white font-bold">Desfazer ponto</span></div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHeadphoneMode(false);
                    setHeadphonePrimary(null);
                  }}
                  className="w-full bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider mt-1"
                >
                  Desativar Headphone
                </button>
              </div>
            )}

            <div className="h-px bg-white/10 my-3" />

            {/* Voice / Audio Score Announcer */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/80">🔊 Narração de Placar</div>
                <div className="text-[9px] text-white/40">Fala o placar em voz alta (ótimo para fone/remoto)</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={voiceEnabled}
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  voiceEnabled ? "bg-[var(--neon-green)]" : "bg-white/15"
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-black transition-transform ${voiceEnabled ? "translate-x-6" : "translate-x-0"}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowRemotePanel(false)}
              className="mt-4 w-full bg-white/10 border border-white/20 rounded-xl py-2.5 text-white/80 label-text hover:bg-white/15 transition-colors"
            >
              Fechar
            </button>
          </div>
        </>
      )}

      {/* VICTORY OVERLAY */}
      {matchWinner && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fim da partida"
          className="fixed inset-0 bg-black/85 z-[150] flex flex-col items-center justify-center backdrop-blur-md p-4 text-center"
        >
          <div className="text-6xl mb-4">🏆</div>
          <div className="font-black text-2xl uppercase tracking-widest text-[var(--sand)]">
            {(matchWinner === "A" ? teamA : teamB).join(" & ")}
            <br />
            <span className="text-white text-xl">VENCEU!</span>
          </div>
          <div className="font-black text-4xl text-[var(--neon-green)] my-5">
            {setsA} × {setsB}
          </div>

          {lastSaveFailed && pendingMatchesCount > 0 && (
            <button
              type="button"
              onClick={() => flushPendingMatches?.(false)}
              className="mb-4 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-transform"
            >
              <span className="material-symbols-outlined text-[16px]">cloud_upload</span>
              Salvo offline — Tentar sincronizar agora
            </button>
          )}

          <div className="flex flex-col gap-3 w-full max-w-sm mt-1">
            <div className="flex gap-4">
              <button
                type="button"
                className="btn-shimmer flex-[1.5] bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl py-4 font-bold uppercase transition-colors text-sm md:text-base flex items-center justify-center gap-2"
                onClick={() => {
                  setShareMatchData({
                    winner_1: matchWinner === "A" ? teamA[0] : teamB[0],
                    winner_2: matchWinner === "A" ? teamA[1] : teamB[1],
                    loser_1: matchWinner === "A" ? teamB[0] : teamA[0],
                    loser_2: matchWinner === "A" ? teamB[1] : teamA[1],
                    sets_winner: matchWinner === "A" ? setsA : setsB,
                    sets_loser: matchWinner === "A" ? setsB : setsA,
                  });
                }}
              >
                <span className="material-symbols-outlined text-[18px]">share</span>
                Share
              </button>
              <button
                type="button"
                className="btn-shimmer flex-1 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl py-4 font-bold uppercase transition-colors text-sm md:text-base"
                onClick={() => setConfirmRevanche(true)}
              >
                Revanche
              </button>
            </div>
            <button
              type="button"
              className="btn-shimmer w-full bg-[var(--neon-blue)] text-black rounded-xl py-4 font-black uppercase shadow-[0_0_20px_rgba(0,245,255,0.4)] active:scale-95 transition-all text-sm md:text-base"
              onClick={() => doRotation(matchWinner)}
            >
              🔄 Próxima Dupla
            </button>
            <div className="flex gap-3">
              {canRevertSet && (
                <button
                  type="button"
                  className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 rounded-xl py-3 font-bold uppercase text-xs tracking-widest transition-all active:scale-95 flex items-center justify-center gap-1.5"
                  onClick={revertSet}
                >
                  <span className="material-symbols-outlined text-[16px]">history</span>
                  Reverter Set
                </button>
              )}
              <button
                type="button"
                className="btn-shimmer flex-1 bg-red-600/80 hover:bg-red-600 text-white rounded-xl py-3 font-bold uppercase border border-red-500/50 shadow-[0_0_15px_rgba(220,38,38,0.3)] active:scale-95 transition-all text-xs tracking-widest"
                onClick={() => setConfirmEndSession(true)}
              >
                Encerrar Sessão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Revanche Modal */}
      <ConfirmModal
        isOpen={confirmRevanche}
        title="Jogar Revanche?"
        message="O placar atual será zerado e uma nova partida começa com as mesmas duplas."
        confirmText="Jogar Revanche"
        isDestructive={false}
        onConfirm={() => {
          playRevanche();
          setConfirmRevanche(false);
        }}
        onCancel={() => setConfirmRevanche(false)}
      />

      {/* Confirm End Session Modal */}
      <ConfirmModal
        isOpen={confirmEndSession}
        title="Encerrar Sessão"
        message="Certeza que deseja encerrar a sessão de jogos? Todos os jogadores sairão de quadra e da fila."
        confirmText="Encerrar"
        isDestructive={true}
        onConfirm={() => {
          endSession();
          setConfirmEndSession(false);
        }}
        onCancel={() => setConfirmEndSession(false)}
      />

      {/* SCOREBOARD MAIN CONTAINER (supports Portrait & Landscape Court TV Mode!) */}
      <main className="flex-1 w-full max-w-sm landscape:sm:max-w-4xl px-4 flex flex-col justify-center gap-6 relative z-10">
        {/* Top Controls Row */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-1.5 backdrop-blur-md px-2.5 py-1.5 rounded-full border bg-black/40 border-white/10 transition-colors hover:bg-white/10"
            title="Ajustes da Partida"
          >
            <span className="material-symbols-outlined text-[14px] text-white/60">settings</span>
            <span className="text-[9px] uppercase font-bold tracking-widest text-white/60">
              {matchMode === "quick" ? `MD${bestOf}` : MATCH_MODES[matchMode]?.shortLabel || "Ajustes"}
            </span>
          </button>

          {/* Dynamic Match Badges (Tie-Break / Match Point / Side Change) */}
          <div className="flex items-center gap-1.5">
            {isTiebreak && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--neon-orange)]/20 border border-[var(--neon-orange)]/50 text-[var(--neon-orange)] text-[9px] font-black uppercase tracking-widest animate-pulse">
                Tie-Break 7
              </span>
            )}
            {!isTiebreak && matchPointTeam && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--sand)]/20 border border-[var(--sand)]/50 text-[var(--sand)] text-[9px] font-black uppercase tracking-widest animate-pulse">
                Match Point
              </span>
            )}
            {sideChangeNotice && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--neon-blue)]/20 border border-[var(--neon-blue)]/50 text-[var(--neon-blue)] text-[9px] font-black uppercase tracking-widest">
                ⇄ Troca de lado
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowRemotePanel(true)}
            className={`flex items-center gap-1.5 backdrop-blur-md px-2.5 py-1.5 rounded-full border transition-colors ${
              remoteBadgeActive
                ? "bg-[var(--neon-green)]/10 border-[var(--neon-green)]/40"
                : "bg-black/40 border-white/10 hover:bg-white/10"
            }`}
            title="Controle Remoto / Headphone"
          >
            <span
              className={`material-symbols-outlined text-[14px] ${
                remoteBadgeActive ? "text-[var(--neon-green)]" : "text-[var(--neon-blue)]"
              } ${remoteEnabled && !remoteConnected ? "animate-pulse" : ""}`}
            >
              {remoteConnected ? "watch" : headphoneMode && headphonePrimary ? "headphones" : "settings_remote"}
            </span>
            <span className={`text-[9px] uppercase font-bold tracking-widest ${remoteBadgeActive ? "text-[var(--neon-green)]" : "text-white/50"}`}>
              {remoteBadgeLabel}
            </span>
          </button>
        </div>

        {/* TEAMS SCOREBOARD GRID (stacks vertically in portrait, side-by-side in landscape!) */}
        <div className="flex flex-col landscape:sm:flex-row landscape:sm:items-center landscape:sm:justify-around gap-8 landscape:sm:gap-6">
          {/* Team A (Blue) */}
          <section className="flex flex-col items-center gap-4 relative group">
            <div className="flex flex-col items-center gap-2">
              <div className="text-xl md:text-2xl font-black tracking-[0.18em] uppercase opacity-95 text-center px-4 line-clamp-2 text-[var(--neon-blue)]">
                {teamA.join(" & ")}
              </div>
              <div className="flex items-center gap-2.5 relative">
                <button
                  type="button"
                  onClick={() => toggleServe("A")}
                  aria-label={servingTeam === "A" ? "Sacando: Dupla A" : "Marcar saque para Dupla A"}
                  className={`text-sm transition-all ${
                    servingTeam === "A" ? "opacity-100 scale-125 drop-shadow-[0_0_8px_var(--neon-blue)]" : "opacity-25 hover:opacity-60"
                  }`}
                  title={servingTeam === "A" ? "Sacando: Dupla A (toque para alterar)" : "Marcar saque para Dupla A"}
                >
                  🎾
                </button>
                {renderSetDots(setsA).map((isActive, idx) => (
                  <div key={idx} className={`set-dot ${isActive ? "dot-blue-active" : "dot-blue"}`} />
                ))}
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label={`Adicionar ponto para ${teamA.join(" e ")}. Placar atual: ${labelA}`}
                onClick={() => addPoint("A")}
                className="flex gap-3 sm:gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neon-blue)] rounded-2xl"
              >
                <div className={`digit-block team-blue-block ${flash === "A" ? "team-blue-flash" : ""}`}>
                  <div className="hinge-line" />
                  <span className="digit-text team-blue-text">{digitsA[0]}</span>
                </div>
                <div className={`digit-block team-blue-block ${flash === "A" ? "team-blue-flash" : ""}`}>
                  <div className="hinge-line" />
                  <span className="digit-text team-blue-text">{digitsA[1]}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removePoint("A");
                }}
                className="absolute -right-3 -bottom-3 bg-black/85 border border-white/20 text-white p-2.5 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 active:scale-95 transition-all z-20 backdrop-blur-md"
                aria-label={`Desfazer ponto da dupla ${teamA.join(" e ")}`}
                title="Desfazer Ponto"
              >
                <span className="material-symbols-outlined font-black text-xl">undo</span>
              </button>
            </div>
          </section>

          {/* Team B (Green) */}
          <section className="flex flex-col landscape:sm:flex-col-reverse items-center gap-4 relative group">
            <div className="relative">
              <button
                type="button"
                aria-label={`Adicionar ponto para ${teamB.join(" e ")}. Placar atual: ${labelB}`}
                onClick={() => addPoint("B")}
                className="flex gap-3 sm:gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--neon-green)] rounded-2xl"
              >
                <div className={`digit-block team-green-block ${flash === "B" ? "team-green-flash" : ""}`}>
                  <div className="hinge-line" />
                  <span className="digit-text team-green-text">{digitsB[0]}</span>
                </div>
                <div className={`digit-block team-green-block ${flash === "B" ? "team-green-flash" : ""}`}>
                  <div className="hinge-line" />
                  <span className="digit-text team-green-text">{digitsB[1]}</span>
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removePoint("B");
                }}
                className="absolute -left-3 -bottom-3 bg-black/85 border border-white/20 text-white p-2.5 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 active:scale-95 transition-all z-20 backdrop-blur-md"
                aria-label={`Desfazer ponto da dupla ${teamB.join(" e ")}`}
                title="Desfazer Ponto"
              >
                <span className="material-symbols-outlined font-black text-xl">undo</span>
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2.5 relative">
                {renderSetDots(setsB).map((isActive, idx) => (
                  <div key={idx} className={`set-dot ${isActive ? "dot-green-active" : "dot-green"}`} />
                ))}
                <button
                  type="button"
                  onClick={() => toggleServe("B")}
                  aria-label={servingTeam === "B" ? "Sacando: Dupla B" : "Marcar saque para Dupla B"}
                  className={`text-sm transition-all ${
                    servingTeam === "B" ? "opacity-100 scale-125 drop-shadow-[0_0_8px_var(--neon-green)]" : "opacity-25 hover:opacity-60"
                  }`}
                  title={servingTeam === "B" ? "Sacando: Dupla B (toque para alterar)" : "Marcar saque para Dupla B"}
                >
                  🎾
                </button>
              </div>
              <div className="text-xl md:text-2xl font-black tracking-[0.18em] uppercase opacity-95 text-center px-4 line-clamp-2 text-[var(--neon-green)]">
                {teamB.join(" & ")}
              </div>
            </div>
          </section>
        </div>

        {/* Set History Strip + Centered Revert Set Button */}
        {canRevertSet && (
          <div className="flex items-center justify-center flex-wrap gap-2">
            {matchSetHistory.map((s, i) => (
              <div key={i} className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-full px-2.5 py-1">
                <span className={`text-[9px] font-black ${s.winner === "A" ? "text-[var(--neon-blue)]" : "text-[var(--neon-green)]"}`}>
                  {s.isTiebreak ? "TB" : `G${i + 1}`}
                </span>
                <span className="text-[9px] text-white/50 font-mono">
                  {s.winner === "A" ? `${s.labelA}-${s.labelB}` : `${s.labelB}-${s.labelA}`}
                </span>
              </div>
            ))}
            {!matchWinner && (
              <button
                type="button"
                onClick={revertSet}
                className="flex items-center gap-1 bg-white/5 hover:bg-white/15 border border-white/15 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-white/60 hover:text-white active:scale-95 transition-all"
                title="Reverter último set/game"
              >
                <span className="material-symbols-outlined text-[13px]">history</span>
                Desfazer
              </button>
            )}
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="flex gap-3 mt-1 max-w-md w-full mx-auto">
          <button
            type="button"
            onClick={() => setShowSubstitution(true)}
            disabled={bench.length === 0}
            className="flex-1 bg-[#0a0a0a] border border-white/10 rounded-2xl p-3 flex items-center justify-center gap-2 hover:bg-white/5 transition-all shadow-xl active:scale-95 disabled:opacity-30 disabled:pointer-events-none group"
          >
            <div className="bg-white/5 p-1.5 rounded-lg group-hover:bg-white/10 transition-colors shrink-0">
              <span className="material-symbols-outlined font-black text-[18px]">swap_horiz</span>
            </div>
            <span className="text-white font-bold uppercase tracking-wider text-xs font-['Outfit']">Substituir</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen("session")}
            className="flex-[2] bg-[#0a0a0a] border border-white/10 rounded-2xl p-3 flex items-center justify-between group hover:bg-white/5 transition-all shadow-xl active:scale-95 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--neon-orange)]/0 via-[var(--neon-orange)]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            <div className="flex items-center gap-3 relative z-10 w-full">
              <div className="bg-white/5 p-1.5 rounded-lg border border-white/5 group-hover:bg-[var(--neon-orange)] group-hover:text-black transition-colors duration-300 shrink-0">
                <span className="material-symbols-outlined font-black text-[18px]">queue</span>
              </div>
              <div className="text-left overflow-hidden flex-1">
                <div className="text-[var(--neon-orange)] font-black uppercase tracking-wider text-[10px] font-['Outfit'] mb-0.5">
                  Próxima Dupla
                </div>
                <div className="text-white text-xs font-medium truncate">
                  {bench.length >= 2 ? (
                    (() => {
                      const next = sortedBench.slice(0, 2);
                      return `${next[0].split(" ")[0]} & ${next[1].split(" ")[0]}`;
                    })()
                  ) : bench.length === 1 ? (
                    <span className="text-white/50 italic">Fila isolada ({bench[0].split(" ")[0]})</span>
                  ) : (
                    <span className="text-white/50 italic">Ninguém na fila</span>
                  )}
                </div>
              </div>
              <span className="material-symbols-outlined text-white/30 group-hover:text-white transition-colors text-[18px]">
                chevron_right
              </span>
            </div>
          </button>
        </div>
      </main>

      {showSubstitution && (
        <SubstitutionSheet
          teamA={teamA}
          teamB={teamB}
          sortedBench={sortedBench}
          substitutePlayer={substitutePlayer}
          onClose={() => setShowSubstitution(false)}
        />
      )}

      {shareMatchData && (
        <ShareSheet type="match" data={shareMatchData} isDuo={false} onClose={() => setShareMatchData(null)} />
      )}

      {isSettingsOpen && (
        <MatchSettingsModal
          bestOf={bestOf}
          setBestOf={setBestOf}
          matchMode={matchMode}
          setMatchMode={setMatchMode}
          autoServe={autoServe}
          setAutoServe={setAutoServe}
          voiceEnabled={voiceEnabled}
          setVoiceEnabled={setVoiceEnabled}
          setsA={setsA}
          setsB={setsB}
          cancelMatch={() => {
            cancelMatch();
            setIsSettingsOpen(false);
          }}
          endSession={() => {
            endSession();
            setIsSettingsOpen(false);
          }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
}
