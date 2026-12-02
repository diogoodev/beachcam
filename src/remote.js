import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;

const connectScreen = document.getElementById("connect-screen");
const controlScreen = document.getElementById("control-screen");
const codeInput = document.getElementById("code-input");
const connectBtn = document.getElementById("connect-btn");
const disconnectBtn = document.getElementById("disconnect-btn");
const errorMsg = document.getElementById("error-msg");
const statusBar = document.getElementById("status-bar");
const liveSetsEl = document.getElementById("live-sets");
const scoreAEl = document.getElementById("score-a");
const scoreBEl = document.getElementById("score-b");
const namesAEl = document.getElementById("names-a");
const namesBEl = document.getElementById("names-b");
const btnA = document.getElementById("btn-a");
const btnB = document.getElementById("btn-b");
const btnUndo = document.getElementById("btn-undo");

const sb = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

let channel = null;
let pingInterval = null;
let isPaired = false;

let deviceId = localStorage.getItem("bc_remote_device");
if (!deviceId) {
  deviceId = "remote-" + Math.random().toString(36).substring(2, 8);
  localStorage.setItem("bc_remote_device", deviceId);
}

function setStatus(text, cls = "") {
  statusBar.textContent = text;
  statusBar.className = cls;
}

function updateLiveDisplay(state) {
  if (!state) return;
  const setsA = state.setsA ?? 0;
  const setsB = state.setsB ?? 0;
  const prefix = state.matchWinner
    ? "🏆 Fim de jogo • "
    : state.isTiebreak
      ? "Tie-Break • "
      : "";
  liveSetsEl.textContent = `${prefix}Sets: ${setsA} × ${setsB}`;
  scoreAEl.textContent = state.labelA ?? "0";
  scoreBEl.textContent = state.labelB ?? "0";
  if (Array.isArray(state.teamA) && state.teamA.length > 0) {
    namesAEl.textContent = state.teamA.map(n => n.split(" ")[0]).join(" & ");
  }
  if (Array.isArray(state.teamB) && state.teamB.length > 0) {
    namesBEl.textContent = state.teamB.map(n => n.split(" ")[0]).join(" & ");
  }
}

function disconnect() {
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
  if (channel && sb) {
    try {
      channel.send({ type: "broadcast", event: "disconnect", payload: { device: deviceId } });
    } catch {
      // ignore
    }
    sb.removeChannel(channel);
    channel = null;
  }
  isPaired = false;
  connectBtn.disabled = false;
  controlScreen.style.display = "none";
  connectScreen.style.display = "block";
  codeInput.focus();
}

function connect() {
  errorMsg.textContent = "";
  if (!sb) {
    errorMsg.textContent = "Supabase não configurado neste ambiente.";
    return;
  }

  const code = codeInput.value.trim();
  if (code.length !== 4 || !/^\d{4}$/.test(code)) {
    errorMsg.textContent = "Digite um código de 4 números.";
    return;
  }

  connectBtn.disabled = true;
  if (channel) {
    sb.removeChannel(channel);
    channel = null;
  }

  channel = sb.channel(`remote-control:${code}`, {
    config: { broadcast: { self: false } },
  });

  channel
    .on("broadcast", { event: "pong" }, (msg) => {
      isPaired = true;
      setStatus("🟢 Conectado", "connected");
      if (msg?.payload?.state) updateLiveDisplay(msg.payload.state);
      if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
    })
    .on("broadcast", { event: "state" }, (msg) => {
      isPaired = true;
      setStatus("🟢 Conectado", "connected");
      updateLiveDisplay(msg?.payload);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        connectScreen.style.display = "none";
        controlScreen.style.display = "flex";
        setStatus("Aguardando placar...", "");

        const sendPing = () => {
          if (!channel) return;
          channel.send({
            type: "broadcast",
            event: "ping",
            payload: { device: deviceId },
          });
        };

        sendPing();
        // Retry ping every 2.5s until host replies with pong/state
        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(() => {
          if (isPaired) {
            clearInterval(pingInterval);
            pingInterval = null;
            return;
          }
          sendPing();
        }, 2500);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        connectBtn.disabled = false;
        setStatus("Erro de conexão", "error");
        errorMsg.textContent = "Não foi possível conectar. Tente novamente.";
        if (controlScreen.style.display !== "flex") {
          connectScreen.style.display = "block";
        }
      }
    });
}

function sendCmd(action) {
  if (!channel) return;

  channel.send({
    type: "broadcast",
    event: "command",
    payload: { action, device: deviceId, ts: Date.now() },
  });

  if (navigator.vibrate) navigator.vibrate(30);

  const btnMap = { ADD_POINT_A: btnA, ADD_POINT_B: btnB, UNDO: btnUndo };
  const btn = btnMap[action];
  if (btn) {
    btn.classList.remove("flash");
    void btn.offsetWidth;
    btn.classList.add("flash");
  }
}

connectBtn.addEventListener("click", connect);
disconnectBtn.addEventListener("click", disconnect);
btnA.addEventListener("click", () => sendCmd("ADD_POINT_A"));
btnB.addEventListener("click", () => sendCmd("ADD_POINT_B"));
btnUndo.addEventListener("click", () => sendCmd("UNDO"));
codeInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") connect();
});

window.addEventListener("beforeunload", () => {
  if (channel) {
    try {
      channel.send({ type: "broadcast", event: "disconnect", payload: { device: deviceId } });
    } catch {
      // ignore
    }
  }
});

// Auto-fill and auto-connect if opened with ?code=XXXX
const urlCode = new URLSearchParams(window.location.search).get("code");
if (urlCode && /^\d{4}$/.test(urlCode)) {
  codeInput.value = urlCode;
  connect();
} else {
  codeInput.focus();
}
