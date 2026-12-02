/**
 * Lightweight audio & voice feedback for hands-free play (Headphone Mode / Remote Control).
 * Uses Web Audio API for crisp distinct beeps and Web Speech API (pt-BR) for score announcements.
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, durationMs = 110, startOffset = 0, type = "sine", gainVal = 0.14) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startOffset);
    osc.stop(ctx.currentTime + startOffset + durationMs / 1000);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function playBeep(kind) {
  switch (kind) {
    case "pointA":
      playTone(880, 110, 0, "sine", 0.14);
      break;
    case "pointB":
      playTone(620, 110, 0, "triangle", 0.16);
      break;
    case "undo":
      playTone(340, 130, 0, "sine", 0.12);
      break;
    case "set":
      playTone(660, 100, 0, "sine", 0.14);
      playTone(990, 160, 0.11, "sine", 0.16);
      break;
    case "match":
      playTone(523.25, 110, 0, "sine", 0.15);
      playTone(659.25, 110, 0.12, "sine", 0.15);
      playTone(783.99, 130, 0.24, "sine", 0.16);
      playTone(1046.5, 250, 0.38, "sine", 0.18);
      break;
    default:
      break;
  }
}

export function speakPtBr(text) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "pt-BR";
    utter.rate = 1.12;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // SpeechSynthesis unavailable
  }
}

export function announceScore({ eventType, winner, labelA, labelB, setsA, setsB, teamA, teamB, sideChange, isTiebreak }) {
  const nameA = teamA?.[0]?.split(" ")[0] || "Azul";
  const nameB = teamB?.[0]?.split(" ")[0] || "Verde";

  if (eventType === "match") {
    playBeep("match");
    const winName = winner === "A" ? nameA : nameB;
    speakPtBr(`Vitória de ${winName}! ${setsA} a ${setsB}.`);
    return;
  }

  if (eventType === "tiebreak_start") {
    playBeep("set");
    speakPtBr(`Empate em ${setsA} a ${setsB}. Início do tie-break!`);
    return;
  }

  if (eventType === "set") {
    playBeep("set");
    const winName = winner === "A" ? nameA : nameB;
    const changeNote = sideChange ? " Troca de lado!" : "";
    speakPtBr(`Game ${winName}! ${setsA} a ${setsB}.${changeNote}`);
    return;
  }

  if (eventType === "point") {
    playBeep(winner === "A" ? "pointA" : "pointB");
    if (isTiebreak) {
      const changeNote = sideChange ? " Troca de lado!" : "";
      speakPtBr(`${labelA} a ${labelB}.${changeNote}`);
    } else if (labelA === "40" && labelB === "40") {
      speakPtBr("Quarenta iguais, ponto decisivo!");
    } else {
      speakPtBr(`${labelA} a ${labelB}`);
    }
  }
}
