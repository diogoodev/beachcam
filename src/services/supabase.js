import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

if (!isSupabaseConfigured) {
  console.warn("⚠️ VITE_SUPABASE_URL e/ou VITE_SUPABASE_KEY não definidas. O BeachCam rodará em modo local/offline.");
}

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

function requireClient() {
  if (!supabase) {
    throw new Error("Supabase não configurado (verifique .env)");
  }
  return supabase;
}

function withSignal(query, signal) {
  return signal && typeof query.abortSignal === "function"
    ? query.abortSignal(signal)
    : query;
}

export const playersService = {
  async fetchAll(signal) {
    const sb = requireClient();
    const { data, error } = await withSignal(
      sb.from("players").select("name").order("created_at"),
      signal
    );
    if (error) throw error;
    return (data || []).map(p => p.name);
  },
  async add(name) {
    const sb = requireClient();
    const { data, error } = await sb.from("players").insert({ name }).select();
    if (error) throw error;
    return data;
  },
  async remove(name) {
    const sb = requireClient();
    const { data, error } = await sb.from("players").delete().eq("name", name);
    if (error) throw error;
    return data;
  },
};

export const rankingService = {
  async fetchAll(signal) {
    const sb = requireClient();
    const { data, error } = await withSignal(
      sb.from("ranking").select("*").order("wins", { ascending: false }),
      signal
    );
    if (error) throw error;
    return data || [];
  },
  async upsert(playerName, wins, games, signal) {
    const sb = requireClient();
    const { data, error } = await withSignal(
      sb.from("ranking").upsert(
        {
          player_name: playerName,
          wins,
          games,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "player_name" }
      ),
      signal
    );
    if (error) throw error;
    return data;
  },
  getLocalBackups() {
    if (typeof window === "undefined") return [];
    try {
      return Object.keys(window.localStorage)
        .filter(k => k.startsWith("bc_backup_"))
        .sort()
        .reverse()
        .map(key => {
          try {
            const parsed = JSON.parse(window.localStorage.getItem(key) || "{}");
            return {
              key,
              timestamp: parsed.timestamp,
              rankingCount: Array.isArray(parsed.ranking) ? parsed.ranking.length : 0,
              matchesCount: Array.isArray(parsed.matches) ? parsed.matches.length : 0,
              data: parsed,
            };
          } catch {
            return null;
          }
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  },
  async restoreLocalBackup(backupKey) {
    const sb = requireClient();
    const raw = window.localStorage.getItem(backupKey);
    if (!raw) throw new Error("Backup não encontrado");
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed.ranking) && parsed.ranking.length > 0) {
      const { error: rankErr } = await sb.from("ranking").upsert(
        parsed.ranking.map(r => ({
          player_name: r.player_name,
          wins: r.wins,
          games: r.games,
          updated_at: r.updated_at || new Date().toISOString(),
        })),
        { onConflict: "player_name" }
      );
      if (rankErr) throw rankErr;
    }

    if (Array.isArray(parsed.matches) && parsed.matches.length > 0) {
      const { error: matchErr } = await sb.from("matches").upsert(
        parsed.matches,
        { onConflict: "id" }
      );
      if (matchErr) throw matchErr;
    }
    return parsed;
  },
  async reset() {
    const sb = requireClient();
    try {
      const { data: currentRanking } = await sb.from("ranking").select("*");
      const { data: currentMatches } = await sb.from("matches").select("*");

      const backup = {
        timestamp: new Date().toISOString(),
        ranking: currentRanking || [],
        matches: currentMatches || [],
      };
      window.localStorage.setItem(`bc_backup_${Date.now()}`, JSON.stringify(backup));

      const backupKeys = Object.keys(window.localStorage)
        .filter(k => k.startsWith("bc_backup_"))
        .sort();
      while (backupKeys.length > 3) {
        window.localStorage.removeItem(backupKeys.shift());
      }
    } catch (e) {
      console.warn("Failed to create backup before reset", e);
    }

    const { error: rankErr } = await sb.from("ranking").delete().neq("player_name", "");
    if (rankErr) throw rankErr;

    const { error: matchErr } = await sb
      .from("matches")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (matchErr) throw matchErr;
  },
};

export const matchesService = {
  /**
   * Fetches full match history in paginated chunks so Duo Ranking, Calendar,
   * and Player Head-to-Head stay consistent with the unbounded `ranking` table.
   */
  async fetchAll(maxRows = 2000, signal) {
    const sb = requireClient();
    const pageSize = 500;
    const all = [];
    for (let offset = 0; offset < maxRows; offset += pageSize) {
      const { data, error } = await withSignal(
        sb
          .from("matches")
          .select("*")
          .order("played_at", { ascending: false })
          .range(offset, offset + pageSize - 1),
        signal
      );
      if (error) throw error;
      if (!data || data.length === 0) break;
      all.push(...data);
      if (data.length < pageSize) break;
    }
    return all;
  },
  async fetchRecent(limit = 500, signal) {
    const sb = requireClient();
    const { data, error } = await withSignal(
      sb.from("matches").select("*").order("played_at", { ascending: false }).limit(limit),
      signal
    );
    if (error) throw error;
    return data || [];
  },
  async save(_winner, winTeam, loseTeam, sW, sL, signal) {
    const sb = requireClient();
    const { data, error } = await withSignal(
      sb
        .from("matches")
        .insert({
          winner_1: winTeam[0],
          winner_2: winTeam[1],
          loser_1: loseTeam[0],
          loser_2: loseTeam[1],
          sets_winner: sW,
          sets_loser: sL,
        })
        .select(),
      signal
    );
    if (error) throw error;
    return data;
  },
  async deleteById(id) {
    const sb = requireClient();
    const { data, error: fetchErr } = await sb
      .from("matches")
      .select("id, winner_1, winner_2, loser_1, loser_2")
      .eq("id", id)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!data) return null;

    const { error: delErr } = await sb.from("matches").delete().eq("id", id);
    if (delErr) throw delErr;
    return data;
  },
  async deleteLast(expectedPlayers = null) {
    const sb = requireClient();
    const { data, error: fetchErr } = await sb
      .from("matches")
      .select("id, winner_1, winner_2, loser_1, loser_2")
      .order("played_at", { ascending: false })
      .limit(1);
    if (fetchErr) throw fetchErr;
    if (!data || data.length === 0) return null;
    const match = data[0];

    // Safety guard: when expectedPlayers are supplied, verify the newest DB row matches this match
    if (Array.isArray(expectedPlayers) && expectedPlayers.length === 4) {
      const matchSet = new Set([match.winner_1, match.winner_2, match.loser_1, match.loser_2].filter(Boolean));
      const allMatch = expectedPlayers.every(p => matchSet.has(p));
      if (!allMatch) {
        console.warn("Aborting deleteLast: newest match in DB does not match current teams.");
        return null;
      }
    }

    const { error: delErr } = await sb.from("matches").delete().eq("id", match.id);
    if (delErr) throw delErr;
    return match;
  },
};

export const liveMatchService = {
  async fetch(courtId = 1) {
    const sb = requireClient();
    const { data, error } = await sb
      .from("live_match")
      .select("state, updated_at")
      .eq("id", courtId)
      .maybeSingle();
    if (error) throw error;
    if (!data?.state) return null;
    return { ...data.state, updated_at: data.updated_at };
  },
  async sync(state, courtId = 1) {
    const sb = requireClient();
    const { data, error } = await sb
      .from("live_match")
      .upsert(
        { id: courtId, state, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
    if (error) throw error;
    return data;
  },
};
