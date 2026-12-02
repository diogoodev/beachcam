import React, { useState, useEffect, useCallback } from "react";
import { useBeachCam } from "./hooks/useBeachCam";
import { SessionDashboard } from "./components/SessionDashboard";
import { GameScreen } from "./components/GameScreen";
import { RankingScreen } from "./components/RankingScreen";
import { SettingsPanel } from "./components/SettingsPanel";
import { SplashScreen } from "./components/SplashScreen";
import { ReloadPrompt } from "./components/ReloadPrompt";
import { LiveMatchBanner } from "./components/ui/LiveMatchBanner";

const SYNC_LABELS = {
  synced: "Sincronizado",
  syncing: "Sincronizando",
  offline: "Offline",
  error: "Offline",
};

function getInitialTabFromUrl() {
  if (typeof window === "undefined") return "session";
  const params = new URLSearchParams(window.location.search);
  const action = params.get("action");
  if (action === "ranking") return "ranking";
  if (action === "new") return "session";

  const route = params.get("route");
  if (route) {
    try {
      const urlObj = new URL(route);
      if (urlObj.pathname === "/ranking") return "ranking";
      if (urlObj.pathname === "/new") return "session";
    } catch {
      if (route.includes("ranking")) return "ranking";
    }
  }
  return "session";
}

export default function App() {
  const h = useBeachCam();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !window.sessionStorage.getItem("bc_splash_seen");
    } catch {
      return true;
    }
  });

  const [activeTab, setActiveTab] = useState(getInitialTabFromUrl);

  const handleSplashComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem("bc_splash_seen", "1");
    } catch {
      // ignore
    }
    setShowSplash(false);
  }, []);

  // Clean up handled PWA shortcut query parameters from address bar
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("action") || params.has("route")) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const hasPending = h.pendingMatches.length > 0;
  const isErrorOrOffline = h.syncStatus === "error" || h.syncStatus === "offline";

  return (
    <div className="min-h-screen text-white select-none relative font-['Outfit']">
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
      <div className="fixed inset-0 court-bg -z-10" />

      {/* HEADER GLOBAL */}
      <header className="fixed top-0 left-0 right-0 p-4 sm:p-6 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent z-50">
        <div className="flex items-center gap-2">
          <img
            src="/logoBeachCam-192.png"
            alt="BeachCam Logo"
            className="w-8 h-8 object-contain drop-shadow-[0_0_8px_var(--neon-green)]"
          />
          <h1 className="heading-font text-2xl font-black tracking-tighter italic">BeachCam</h1>
          {h.courtId > 1 && (
            <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-[var(--neon-blue)]/15 border border-[var(--neon-blue)]/30 text-[var(--neon-blue)]">
              Q{h.courtId}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasPending && (
            <button
              type="button"
              onClick={() => h.flushPendingMatches(false)}
              className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 active:scale-95 transition-transform"
              title="Toque para sincronizar partidas salvas offline"
            >
              <span className="material-symbols-outlined text-[13px]">cloud_upload</span>
              {h.pendingMatches.length}
            </button>
          )}
          <div
            className={`px-3 py-1 backdrop-blur-md rounded-full border flex items-center gap-2 transition-colors ${
              isErrorOrOffline ? "bg-red-500/20 border-red-500/50" : "bg-black/40 border-white/20"
            }`}
          >
            {h.syncStatus === "synced" && (
              <div className="w-2 h-2 rounded-full bg-[var(--neon-green)] animate-pulse shadow-[0_0_10px_var(--neon-green)]" />
            )}
            {h.syncStatus === "syncing" && (
              <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
            )}
            {h.syncStatus === "error" && (
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_#ef4444]" />
            )}
            {h.syncStatus === "offline" && (
              <div className="w-2 h-2 rounded-full bg-gray-400" />
            )}
            <span className={`text-[10px] uppercase font-black tracking-widest ${isErrorOrOffline ? "text-red-300" : ""}`}>
              {SYNC_LABELS[h.syncStatus] || h.syncStatus}
            </span>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="relative pt-24 pb-32">
        {/* Live match banner — visible on non-session tabs when a match is active */}
        {activeTab !== "session" && h.isMatchLive && (
          <div className="px-4 pt-2 pb-1 max-w-lg mx-auto">
            <LiveMatchBanner
              onClick={() => setActiveTab("session")}
              scoreText={`${h.setsA} × ${h.setsB}`}
            />
          </div>
        )}

        {/* SESSION TAB: routes internally between Setup → Rotation → Game */}
        {activeTab === "session" && h.screen === "game" && h.isMatchLive && (
          <GameScreen
            addPoint={h.addPoint}
            removePoint={h.removePoint}
            undoLastPoint={h.undoLastPoint}
            labelA={h.labelA}
            labelB={h.labelB}
            setsA={h.setsA}
            setsB={h.setsB}
            setsToWin={h.setsToWin}
            bestOf={h.bestOf}
            setBestOf={h.setBestOf}
            matchMode={h.matchMode}
            setMatchMode={h.setMatchMode}
            isTiebreak={h.isTiebreak}
            matchPointTeam={h.matchPointTeam}
            servingTeam={h.servingTeam}
            toggleServe={h.toggleServe}
            autoServe={h.autoServe}
            setAutoServe={h.setAutoServe}
            sideChangeNotice={h.sideChangeNotice}
            flash={h.flash}
            cancelMatch={h.cancelMatch}
            teamA={h.teamA}
            teamB={h.teamB}
            matchWinner={h.matchWinner}
            bench={h.bench}
            sortedBench={h.sortedBench}
            doRotation={h.doRotation}
            playRevanche={h.playRevanche}
            endSession={h.endSession}
            setScreen={h.setScreen}
            revertSet={h.revertSet}
            substitutePlayer={h.substitutePlayer}
            matchSetHistory={h.matchSetHistory}
            remoteEnabled={h.remoteEnabled}
            setRemoteEnabled={h.setRemoteEnabled}
            sessionCode={h.sessionCode}
            remoteConnected={h.remoteConnected}
            lastRemoteAction={h.lastRemoteAction}
            headphoneMode={h.headphoneMode}
            setHeadphoneMode={h.setHeadphoneMode}
            headphonePrimary={h.headphonePrimary}
            setHeadphonePrimary={h.setHeadphonePrimary}
            voiceEnabled={h.voiceEnabled}
            setVoiceEnabled={h.setVoiceEnabled}
            lastSaveFailed={h.lastSaveFailed}
            pendingMatchesCount={h.pendingMatches.length}
            flushPendingMatches={h.flushPendingMatches}
          />
        )}

        {activeTab === "session" && !(h.screen === "game" && h.isMatchLive) && (
          <SessionDashboard
            courtId={h.courtId}
            players={h.players}
            sessionPlayers={h.sessionPlayers}
            excludedFromSession={h.excludedFromSession}
            excludePlayerFromSession={h.excludePlayerFromSession}
            restoreAllSessionPlayers={h.restoreAllSessionPlayers}
            addPlayer={h.addPlayer}
            teamA={h.teamA}
            teamB={h.teamB}
            bench={h.bench}
            startGame={h.startGame}
            setsA={h.setsA}
            setsB={h.setsB}
            sortedBench={h.sortedBench}
            gamesPlayed={h.gamesPlayed}
            rankingRows={h.rankingRows}
            setScreen={h.setScreen}
            reorderBench={h.reorderBench}
            endSession={h.endSession}
            removePlayerFromBench={h.removePlayerFromBench}
            promotePlayersToNext={h.promotePlayersToNext}
            addPlayerMidGame={h.addPlayerMidGame}
            isMatchLive={h.isMatchLive}
          />
        )}

        {/* RANKING TAB */}
        {activeTab === "ranking" && (
          <RankingScreen
            rankingRows={h.rankingRows}
            matchHistory={h.matchHistory}
            todayMatches={h.todayMatches}
            todayRanking={h.todayRanking}
            calculateDuoRanking={h.calculateDuoRanking}
          />
        )}
      </main>

      <ReloadPrompt />

      {/* BOTTOM NAVIGATION — 3 fixed tabs */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-xl border-t border-white/10 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 flex justify-around items-center z-50"
      >
        <button
          type="button"
          onClick={() => setActiveTab("session")}
          className={`flex flex-col items-center gap-1 transition-colors relative ${
            activeTab === "session" ? "text-[var(--neon-blue)]" : "text-white/50 hover:text-white"
          }`}
        >
          <span className="material-symbols-outlined text-2xl">groups</span>
          <span className="text-[10px] font-bold uppercase tracking-widest">Sessão</span>
          {h.isMatchLive && (
            <div className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--neon-green)] shadow-[0_0_6px_var(--neon-green)] animate-pulse" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ranking")}
          className={`flex flex-col items-center gap-1 transition-colors ${
            activeTab === "ranking" ? "text-[var(--neon-blue)]" : "text-white/50 hover:text-white"
          }`}
        >
          <span className="material-symbols-outlined text-2xl">leaderboard</span>
          <span className="text-[10px] font-bold uppercase tracking-widest">Ranking</span>
        </button>

        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="flex flex-col items-center gap-1 transition-colors text-white/50 hover:text-white"
        >
          <span className="material-symbols-outlined text-2xl">settings</span>
          <span className="text-[10px] font-bold uppercase tracking-widest">Config</span>
        </button>
      </nav>

      {/* SETTINGS BOTTOM SHEET */}
      {isSettingsOpen && (
        <SettingsPanel
          players={h.players}
          removePlayer={h.removePlayer}
          resetRanking={h.resetRanking}
          restoreBackup={h.restoreBackup}
          courtId={h.courtId}
          setCourtId={h.setCourtId}
          teamA={h.teamA}
          teamB={h.teamB}
          bench={h.bench}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
}
