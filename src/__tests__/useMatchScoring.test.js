import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMatchScoring } from "../hooks/useMatchScoring";

describe("useMatchScoring — imperative match save & sync guarantees", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("triggers onMatchWonRef ONLY when addPoint scores the final point, never when setMatchWinner is applied remotely", () => {
    const onSyncRef = { current: vi.fn() };
    const onMatchWonRef = { current: vi.fn() };
    const onUnsaveRef = { current: vi.fn() };
    const onAudioRef = { current: vi.fn() };

    const { result } = renderHook(() =>
      useMatchScoring(onSyncRef, onMatchWonRef, onUnsaveRef, onAudioRef)
    );

    // Simulate secondary device receiving remote matchWinner via _setters
    act(() => {
      result.current._setters.setMatchWinner("A");
      result.current._setters.setMatchSaved(true);
    });

    // Secondary device MUST NOT call onMatchWonRef (fixes duplicate match saves!)
    expect(onMatchWonRef.current).not.toHaveBeenCalled();

    // Reset and simulate primary device scoring the winning point
    act(() => {
      result.current.resetMatch(false);
    });
    act(() => {
      result.current._setters.setSetsA(1);
      result.current._setters.setPointIdxA(3); // 40
    });

    act(() => {
      result.current.addPoint("A");
    });

    expect(result.current.matchWinner).toBe("A");
    expect(onMatchWonRef.current).toHaveBeenCalledTimes(1);
    expect(onMatchWonRef.current).toHaveBeenCalledWith(
      expect.objectContaining({ winner: "A", setsA: 2, setsB: 0 })
    );
  });

  it("broadcasts bestOf and matchMode changes through onSyncRef", () => {
    const onSyncRef = { current: vi.fn() };
    const { result } = renderHook(() =>
      useMatchScoring(onSyncRef, { current: vi.fn() }, { current: vi.fn() }, { current: vi.fn() })
    );

    act(() => {
      result.current.setBestOf(5);
    });
    expect(onSyncRef.current).toHaveBeenCalledWith({ bestOf: 5 });

    act(() => {
      result.current.setMatchMode("set6");
    });
    expect(onSyncRef.current).toHaveBeenCalledWith({ matchMode: "set6" });
  });
});
