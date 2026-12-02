import { getInitials } from "./helpers";

// Polyfill for roundRect (Safari < 16)
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
    const r = typeof radii === "number" ? radii : (Array.isArray(radii) ? radii[0] : 0);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}

async function waitForFonts() {
  if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
}

function getFormattedDate() {
  const date = new Date();
  return date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function truncateText(text = "", maxLen = 22) {
  const str = String(text || "");
  return str.length > maxLen ? `${str.substring(0, maxLen - 1)}…` : str;
}

function createBaseCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle court lines
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.rect(50, 50, width - 100, height - 100);
  ctx.moveTo(50, height / 2);
  ctx.lineTo(width - 50, height / 2);
  ctx.stroke();

  // Watermark
  ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
  ctx.font = 'bold 24px "Outfit", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("beachcam.app", width / 2, height - 30);

  // Logo / Title
  ctx.fillStyle = "#00F5FF";
  ctx.font = 'italic 900 64px "Montserrat", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("BEACHCAM", width / 2, 120);

  ctx.fillStyle = "#8E8E93";
  ctx.font = '600 28px "Outfit", sans-serif';
  ctx.fillText(getFormattedDate().toUpperCase(), width / 2, 170);

  return { canvas, ctx };
}

function drawAvatar(ctx, x, y, radius, name, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#0a0a0a";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = `bold ${Math.round(radius * 0.8)}px "Outfit", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getInitials(name), x, y);
}

// ----------------------------------------------------------------------
// EXPORTS
// ----------------------------------------------------------------------

export async function renderRankingCard(players, _isDuo = false, format = "story", rankingType = "jogadores", duoPlayers = []) {
  await waitForFonts();
  return new Promise((resolve) => {
    const w = 1080;
    const isBoth = rankingType === "ambos";
    const h = format === "story" ? 1920 : (isBoth ? 1350 : 1080);
    const { canvas, ctx } = createBaseCanvas(w, h);

    const title = rankingType === "duplas"
      ? "RANKING DUPLAS"
      : rankingType === "ambos"
        ? "RANKING DO DIA"
        : "RANKING JOGADORES";

    ctx.fillStyle = "#C6FF00";
    ctx.font = '900 50px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(title, w / 2, 280);

    const drawPodiumSection = (items, startY, sectionIsDuo, sectionLabel) => {
      let podiumTop = startY;

      if (sectionLabel && isBoth) {
        ctx.fillStyle = sectionIsDuo ? "#FF6B4A" : "#00F5FF";
        ctx.font = '800 30px "Outfit", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(sectionLabel, w / 2, startY);
        podiumTop = startY + 80;
      }

      const p1 = items[0], p2 = items[1], p3 = items[2];

      const drawPodiumPlayer = (p, x, y, pos, color, radius) => {
        if (!p) return;
        const nameStr = sectionIsDuo ? p.name : p.player_name;
        const displayName = truncateText(nameStr, 14);

        if (sectionIsDuo && p.players) {
          drawAvatar(ctx, x - radius * 0.6, y, radius * 0.85, p.players[0], color);
          drawAvatar(ctx, x + radius * 0.6, y, radius * 0.85, p.players[1], color);
        } else {
          drawAvatar(ctx, x, y, radius, nameStr, color);
        }

        ctx.fillStyle = "white";
        ctx.font = '900 28px "Outfit", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(displayName, x, y + radius + 18, 260);

        ctx.fillStyle = color;
        ctx.font = '700 20px "Outfit", sans-serif';
        ctx.fillText(`${p.wins} VITÓRIAS`, x, y + radius + 54);

        if (pos === 1) {
          ctx.font = "40px Arial";
          ctx.textBaseline = "bottom";
          ctx.fillText("👑", x, y - radius - 10);
        }
      };

      const firstY = podiumTop + 120;
      drawPodiumPlayer(p2, w / 2 - 280, firstY + 60, 2, "#00F5FF", 55);
      drawPodiumPlayer(p1, w / 2, firstY, 1, "#C6FF00", 70);
      drawPodiumPlayer(p3, w / 2 + 280, firstY + 90, 3, "#FFFFFF", 50);

      return firstY + 90 + 50 + 54 + 30;
    };

    const drawListItems = (items, startY, listIsDuo) => {
      const remaining = items.slice(3, 8);
      remaining.forEach((p, idx) => {
        const y = startY + idx * 90;
        const nameStr = listIsDuo ? p.name : p.player_name;

        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.beginPath();
        ctx.roundRect(100, y - 35, w - 200, 75, 16);
        ctx.fill();

        ctx.fillStyle = "#8E8E93";
        ctx.font = '700 28px "Outfit", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(`${idx + 4}º`, 140, y);

        ctx.fillStyle = "white";
        ctx.fillText(truncateText(nameStr, 20), 210, y, w - 450);

        ctx.fillStyle = "#00F5FF";
        ctx.textAlign = "right";
        ctx.fillText(`${p.wins} V`, w - 140, y);
      });
      return startY + remaining.length * 90;
    };

    if (rankingType === "ambos") {
      const afterPlayers = drawPodiumSection(players, 340, false, "JOGADORES");

      const sepY = afterPlayers + 20;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(150, sepY);
      ctx.lineTo(w - 150, sepY);
      ctx.stroke();

      drawPodiumSection(duoPlayers, sepY + 30, true, "DUPLAS");
    } else {
      const isD = rankingType === "duplas";
      const data = isD ? duoPlayers : players;
      const podiumY = format === "story" ? 380 : 400;
      const afterPodium = drawPodiumSection(data, podiumY, isD, null);
      if (format === "story" && data.length > 3) {
        drawListItems(data, afterPodium + 40, isD);
      }
    }

    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}

export async function renderMatchResultCard(match, format = "story") {
  await waitForFonts();
  return new Promise((resolve) => {
    const w = 1080;
    const h = format === "story" ? 1920 : 1080;
    const { canvas, ctx } = createBaseCanvas(w, h);

    ctx.fillStyle = "#FF8C00";
    ctx.font = '900 50px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("RESULTADO DA PARTIDA", w / 2, 280);

    const matchCenterY = h / 2;
    const maxNameWidth = w - 420; // leaves generous room for score on the right

    // Winner Box
    ctx.fillStyle = "rgba(198, 255, 0, 0.1)";
    ctx.strokeStyle = "#C6FF00";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(100, matchCenterY - 300, w - 200, 220, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#C6FF00";
    ctx.font = '900 32px "Outfit", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("VENCEDORES", 140, matchCenterY - 265);

    const winnersText = truncateText(`${match.winner_1 || ""} & ${match.winner_2 || ""}`, 24);
    ctx.fillStyle = "white";
    ctx.font = '900 52px "Outfit", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(winnersText, 140, matchCenterY - 160, maxNameWidth);

    ctx.fillStyle = "#C6FF00";
    ctx.font = '900 100px "Outfit", sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(String(match.sets_winner ?? 0), w - 140, matchCenterY - 185);

    // VS Badge
    ctx.fillStyle = "#0a0a0a";
    ctx.beginPath();
    ctx.arc(w / 2, matchCenterY - 30, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#8E8E93";
    ctx.font = '900 34px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VS", w / 2, matchCenterY - 30);

    // Loser Box
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(100, matchCenterY + 30, w - 200, 220, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#8E8E93";
    ctx.font = '900 32px "Outfit", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("DESAFIANTES", 140, matchCenterY + 65);

    const losersText = truncateText(`${match.loser_1 || ""} & ${match.loser_2 || ""}`, 24);
    ctx.fillStyle = "white";
    ctx.font = '700 46px "Outfit", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(losersText, 140, matchCenterY + 170, maxNameWidth);

    ctx.fillStyle = "#8E8E93";
    ctx.font = '900 84px "Outfit", sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(String(match.sets_loser ?? 0), w - 140, matchCenterY + 145);

    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}
