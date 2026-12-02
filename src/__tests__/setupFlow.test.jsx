import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SetupScreen } from "../components/SetupScreen";

describe("SetupScreen — Local exclusion & Manual Team Maker isolation", () => {
  const players = ["ANA", "BIA", "CAIO", "DANI", "EVA"];

  it("calls excludePlayerFromSession when clicking X on a player card in Step 0", () => {
    const excludeSpy = vi.fn();
    render(
      <SetupScreen
        players={players}
        sessionPlayers={players}
        excludedFromSession={[]}
        excludePlayerFromSession={excludeSpy}
        restoreAllSessionPlayers={vi.fn()}
        addPlayer={vi.fn()}
        startGame={vi.fn()}
      />
    );

    const removeAnaBtn = screen.getByRole("button", { name: /remover ANA da sessão atual/i });
    fireEvent.click(removeAnaBtn);
    expect(excludeSpy).toHaveBeenCalledWith("ANA");
  });

  it("keeps Step 1 in local draft state until INICIAR PARTIDA is clicked (does NOT trigger startGame prematurely)", () => {
    const startGameSpy = vi.fn();
    render(
      <SetupScreen
        players={players}
        sessionPlayers={players}
        excludedFromSession={[]}
        excludePlayerFromSession={vi.fn()}
        restoreAllSessionPlayers={vi.fn()}
        addPlayer={vi.fn()}
        startGame={startGameSpy}
      />
    );

    // Go to Step 1 (Manual)
    fireEvent.click(screen.getByRole("button", { name: /manual/i }));

    // Labels should reflect standardized colors: Dupla A (Azul) & Dupla B (Verde)
    expect(screen.getByText(/Dupla A \(Azul\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Dupla B \(Verde\)/i)).toBeInTheDocument();

    // Pick 2 players for Team A and 1 player for Team B -> startGame MUST NOT have been called yet!
    fireEvent.click(screen.getByRole("button", { name: "ANA" }));
    fireEvent.click(screen.getByRole("button", { name: "BIA" }));
    fireEvent.click(screen.getByRole("button", { name: "CAIO" }));

    expect(startGameSpy).not.toHaveBeenCalled();
    const startBtn = screen.getByRole("button", { name: /iniciar partida/i });
    expect(startBtn).toBeDisabled();

    // Pick 2nd player for Team B -> now enabled, still NOT auto-started!
    fireEvent.click(screen.getByRole("button", { name: "DANI" }));
    expect(startGameSpy).not.toHaveBeenCalled();
    expect(startBtn).not.toBeDisabled();

    // Click INICIAR PARTIDA -> calls startGame cleanly with both teams + remaining bench!
    fireEvent.click(startBtn);
    expect(startGameSpy).toHaveBeenCalledTimes(1);
    expect(startGameSpy).toHaveBeenCalledWith(["ANA", "BIA"], ["CAIO", "DANI"], ["EVA"]);
  });
});
