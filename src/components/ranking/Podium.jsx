import React from "react";
import { getInitials } from "../../utils/helpers";

export function Podium({ items, isDuo = false, onPlayerClick }) {
  if (items.length === 0) {
    return <div className="text-gray-500 text-center py-4 italic">Sem dados suficientes</div>;
  }

  const first = items[0];
  const second = items[1];
  const third = items[2];

  const renderSlot = (item, place) => {
    if (!item) return null;
    const isClickable = !isDuo && Boolean(onPlayerClick);
    const Tag = isClickable ? "button" : "div";

    const isFirst = place === 1;
    const isSecond = place === 2;
    const accentVar = isFirst ? "var(--neon-green)" : isSecond ? "var(--neon-blue)" : "rgba(255,255,255,0.5)";

    const cardClass = isFirst
      ? `bg-[#0a0a0a] border border-[var(--neon-green)] rounded-3xl p-4 flex flex-col items-center flex-1 max-w-32 md:max-w-36 shadow-[0_0_25px_rgba(198,255,0,0.15)] relative -translate-y-2 ${
          isClickable ? "cursor-pointer hover:shadow-[0_0_35px_rgba(198,255,0,0.25)] active:scale-[0.97] transition-all" : ""
        }`
      : `bg-card border border-white/10 rounded-3xl p-3 flex flex-col items-center flex-1 max-w-28 md:max-w-32 shadow-lg ${
          isSecond ? "mb-4" : "mb-2"
        } ${isClickable ? "cursor-pointer hover:border-white/30 active:scale-[0.97] transition-all" : ""}`;

    const wr = item.games > 0 ? Math.round((item.wins / item.games) * 100) : 0;

    return (
      <Tag
        key={place}
        type={isClickable ? "button" : undefined}
        onClick={isClickable ? () => onPlayerClick(item.player_name) : undefined}
        className={cardClass}
      >
        {isFirst && <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-3xl">👑</div>}
        <div
          className={`${isFirst ? "text-[10px] text-[var(--neon-green)] mb-3" : "text-[9px] text-gray-sub mb-2"} tracking-widest font-bold uppercase`}
        >
          {place}º - {item.wins} Vitórias
        </div>

        <div className={`flex justify-center ${isDuo ? "avatar-stack" : ""}`}>
          {isDuo ? (
            item.players.map((p, i) => (
              <div
                key={p}
                className={`${isFirst ? "w-12 h-12 text-sm border-[2px] bg-[#0a0a0a]" : "w-10 h-10 text-xs border-[1.5px] bg-card"} rounded-full flex items-center justify-center font-bold`}
                style={{
                  zIndex: 10 - i,
                  borderColor: accentVar,
                  color: isFirst ? "var(--neon-green)" : isSecond ? "var(--neon-blue)" : "rgba(255,255,255,0.8)",
                }}
              >
                {getInitials(p)}
              </div>
            ))
          ) : (
            <div
              className={`${isFirst ? "w-14 h-14 text-base bg-[#0a0a0a]" : "w-12 h-12 text-sm bg-card"} rounded-full border-[2px] flex items-center justify-center font-bold`}
              style={{
                borderColor: accentVar,
                color: isFirst ? "var(--neon-green)" : isSecond ? "var(--neon-blue)" : "rgba(255,255,255,0.8)",
              }}
            >
              {getInitials(item.player_name)}
            </div>
          )}
        </div>

        <div
          className={`${isFirst ? "mt-4 text-xs md:text-sm font-black" : "mt-3 text-[10px] md:text-xs font-bold line-clamp-2"} text-white text-center leading-tight uppercase`}
        >
          {isDuo ? item.name : item.player_name}
        </div>

        {isDuo && (
          <div
            className={
              isFirst
                ? "mt-2 text-[11px] bg-[var(--neon-green)] text-black px-3 py-0.5 rounded-full font-black"
                : isSecond
                  ? "mt-2 text-[10px] text-[var(--neon-blue)] font-bold"
                  : "mt-2 text-[10px] text-white/50 font-bold"
            }
          >
            Taxa Vitória {wr}%
          </div>
        )}
      </Tag>
    );
  };

  return (
    <div className="flex items-end justify-center gap-2 md:gap-4 mb-8 mt-4">
      {renderSlot(second, 2)}
      {renderSlot(first, 1)}
      {renderSlot(third, 3)}
    </div>
  );
}
