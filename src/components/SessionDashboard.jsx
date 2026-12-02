import React from "react";
import { SetupScreen } from "./SetupScreen";
import { RotationScreen } from "./RotationScreen";

/**
 * SessionDashboard — routes between SetupScreen (no live match) and
 * RotationScreen (active match with 2 full duos on court).
 */
export function SessionDashboard(props) {
  const {
    isMatchLive,
    courtId,
    players,
    sessionPlayers,
    excludedFromSession,
    excludePlayerFromSession,
    restoreAllSessionPlayers,
    addPlayer,
    teamA,
    teamB,
    bench,
    startGame,
    setsA,
    setsB,
    sortedBench,
    gamesPlayed,
    rankingRows,
    setScreen,
    reorderBench,
    endSession,
    removePlayerFromBench,
    promotePlayersToNext,
    addPlayerMidGame,
  } = props;

  if (isMatchLive) {
    return (
      <RotationScreen
        teamA={teamA}
        teamB={teamB}
        setsA={setsA}
        setsB={setsB}
        bench={bench}
        sortedBench={sortedBench}
        gamesPlayed={gamesPlayed}
        rankingRows={rankingRows}
        setScreen={setScreen}
        reorderBench={reorderBench}
        endSession={endSession}
        removePlayerFromBench={removePlayerFromBench}
        promotePlayersToNext={promotePlayersToNext}
        addPlayerMidGame={addPlayerMidGame}
        players={players}
        isMatchActive={isMatchLive}
      />
    );
  }

  return (
    <SetupScreen
      courtId={courtId}
      players={players}
      sessionPlayers={sessionPlayers}
      excludedFromSession={excludedFromSession}
      excludePlayerFromSession={excludePlayerFromSession}
      restoreAllSessionPlayers={restoreAllSessionPlayers}
      addPlayer={addPlayer}
      startGame={startGame}
      rankingRows={rankingRows}
    />
  );
}
