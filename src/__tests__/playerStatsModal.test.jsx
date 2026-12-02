import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PlayerStatsModal } from "../components/ranking/PlayerStatsModal";

describe("PlayerStatsModal", () => {
  const matches = [
    { id: 1, winner_1: "ANA", winner_2: "BIA", loser_1: "CAIO", loser_2: "DANI", sets_winner: 2, sets_loser: 0 },
    { id: 2, winner_1: "CAIO", winner_2: "DANI", loser_1: "ANA", loser_2: "EVA", sets_winner: 2, sets_loser: 1 },
  ];

  it("displays exact match counts (1W, 1L, 2G) and switches between Head-to-Head and Parceiros", () => {
    render(<PlayerStatsModal player="ANA" matchHistory={matches} onClose={vi.fn()} />);

    // Verify exact summary numbers (NOT doubled 2W/2L/4G!)
    const summaryContainer = screen.getByText("Vitórias").parentElement.parentElement;
    expect(summaryContainer).toHaveTextContent("1Vitórias");
    expect(summaryContainer).toHaveTextContent("1Derrotas");
    expect(summaryContainer).toHaveTextContent("2Partidas");
    expect(summaryContainer).toHaveTextContent("50%Taxa");

    // Switch to Partners tab
    fireEvent.click(screen.getByRole("button", { name: /Parceiros/i }));
    expect(screen.getByText("BIA")).toBeInTheDocument();
    expect(screen.getByText("EVA")).toBeInTheDocument();
  });
});
