import { describe, it, expect, vi } from "vitest";
import { renderMatchResultCard, renderRankingCard } from "../utils/shareCardRenderer";

function createMockCanvas() {
  const assignedFonts = [];
  const ctx = {
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    rect: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    roundRect: vi.fn(),
    fillText: vi.fn(),
    set font(val) {
      assignedFonts.push(val);
      this._font = val;
    },
    get font() {
      return this._font;
    },
  };
  return {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toBlob: (cb) => cb(new Blob(["png"], { type: "image/png" })),
    _assignedFonts: assignedFonts,
  };
}

describe("shareCardRenderer", () => {
  it("never assigns invalid CSS font weights like 'black' in renderMatchResultCard", async () => {
    const mockCanvas = createMockCanvas();
    const origCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation((tag) => {
      if (tag === "canvas") return mockCanvas;
      return origCreate(tag);
    });

    const blob = await renderMatchResultCard(
      { winner_1: "ALEXANDRE SILVA", winner_2: "BERNARDO COSTA", loser_1: "CAIO", loser_2: "DANI", sets_winner: 2, sets_loser: 1 },
      "story"
    );

    spy.mockRestore();

    expect(blob).toBeInstanceOf(Blob);
    expect(mockCanvas._assignedFonts.length).toBeGreaterThan(0);
    for (const font of mockCanvas._assignedFonts) {
      expect(font).not.toMatch(/\bblack\b/i);
    }
  });

  it("renders ranking cards cleanly in 'ambos' mode without invalid fonts", async () => {
    const mockCanvas = createMockCanvas();
    const origCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, "createElement").mockImplementation((tag) => {
      if (tag === "canvas") return mockCanvas;
      return origCreate(tag);
    });

    const blob = await renderRankingCard(
      [{ player_name: "ANA", wins: 5, games: 6 }],
      false,
      "square",
      "ambos",
      [{ name: "ANA / BIA", players: ["ANA", "BIA"], wins: 3, games: 4 }]
    );

    spy.mockRestore();

    expect(blob).toBeInstanceOf(Blob);
    expect(mockCanvas.height).toBe(1350);
    for (const font of mockCanvas._assignedFonts) {
      expect(font).not.toMatch(/\bblack\b/i);
    }
  });
});
