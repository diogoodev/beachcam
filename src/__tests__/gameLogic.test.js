import { describe, it, expect } from "vitest";
import { pickNextFour, sortBenchPlayers, updateStats } from "../utils/gameLogic";

describe("gameLogic", () => {
  it("sorts bench by longest wait (benchSince desc), then fewest gamesPlayed asc", () => {
    const bench = ["ANA", "BIA", "CAIO", "DANI"];
    const benchSince = { ANA: 1, BIA: 2, CAIO: 2, DANI: 0 };
    const gamesPlayed = { ANA: 1, BIA: 3, CAIO: 1, DANI: 0 };

    expect(sortBenchPlayers(bench, benchSince, gamesPlayed)).toEqual([
      "CAIO", // wait 2, 1 game
      "BIA",  // wait 2, 3 games
      "ANA",  // wait 1
      "DANI", // wait 0
    ]);
  });

  it("keeps winners on court and brings top 2 from bench when benchSize >= 2", () => {
    const winners = ["ANA", "BIA"];
    const losers = ["CAIO", "DANI"];
    const bench = ["EVA", "FABI", "GUGA"];
    const gamesPlayed = { ANA: 2, BIA: 2, CAIO: 2, DANI: 2, EVA: 0, FABI: 1, GUGA: 1 };
    const benchSince = { ANA: 0, BIA: 0, CAIO: 0, DANI: 0, EVA: 2, FABI: 2, GUGA: 1 };

    const { nextTeamA, nextTeamB, nextBench } = pickNextFour(winners, losers, bench, gamesPlayed, benchSince);

    expect(nextTeamA).toEqual(["ANA", "BIA"]);
    expect(nextTeamB).toEqual(["EVA", "FABI"]);
    expect(nextBench).toEqual(["GUGA", "CAIO", "DANI"]);
  });

  it("uses fair gamesPlayed tie-breaker when benchSize === 1", () => {
    const winners = ["ANA", "BIA"];
    const losers = ["CAIO", "DANI"];
    const bench = ["EVA"];
    // DANI played fewer games than CAIO -> DANI should stay with EVA, CAIO benches
    const gamesPlayed = { ANA: 3, BIA: 3, CAIO: 4, DANI: 1, EVA: 1 };
    const benchSince = { EVA: 1 };

    const { nextTeamA, nextTeamB, nextBench } = pickNextFour(winners, losers, bench, gamesPlayed, benchSince);

    expect(nextTeamA).toEqual(["ANA", "BIA"]);
    expect(nextTeamB).toEqual(["EVA", "DANI"]);
    expect(nextBench).toEqual(["CAIO"]);
  });

  it("keeps same teams when bench is empty", () => {
    const { nextTeamA, nextTeamB, nextBench } = pickNextFour(["ANA", "BIA"], ["CAIO", "DANI"], [], {}, {});
    expect(nextTeamA).toEqual(["ANA", "BIA"]);
    expect(nextTeamB).toEqual(["CAIO", "DANI"]);
    expect(nextBench).toEqual([]);
  });

  it("updates gamesPlayed (+1) and resets benchSince (0) for court players, increments benchSince (+1) for bench", () => {
    const { newGP, newBS } = updateStats(
      { ANA: 1, BIA: 1, CAIO: 1, DANI: 1, EVA: 0 },
      { ANA: 0, BIA: 0, CAIO: 0, DANI: 0, EVA: 1 },
      ["ANA", "BIA"],
      ["EVA", "DANI"],
      ["CAIO"]
    );

    expect(newGP).toEqual({ ANA: 2, BIA: 2, CAIO: 1, DANI: 2, EVA: 1 });
    expect(newBS).toEqual({ ANA: 0, BIA: 0, CAIO: 1, DANI: 0, EVA: 0 });
  });
});
