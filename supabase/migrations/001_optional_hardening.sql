-- BeachCam Optional Database Hardening Migration
-- Safe to run on your existing Supabase project (SQL Editor).
-- The frontend already works 100% with the current schema without running this file.

-- 1. Optional idempotency key on matches to guarantee zero duplicates even under extreme network retries
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS client_match_id text;

CREATE UNIQUE INDEX IF NOT EXISTS matches_client_match_id_uidx
  ON public.matches (client_match_id)
  WHERE client_match_id IS NOT NULL;

-- 2. Helpful index for fast chronological history & calendar queries
CREATE INDEX IF NOT EXISTS matches_played_at_desc_idx
  ON public.matches (played_at DESC);

-- 3. Atomic RPC to record a match + update player rankings in a single transaction
CREATE OR REPLACE FUNCTION public.record_match_atomic(
  p_winner_1 text,
  p_winner_2 text,
  p_loser_1 text,
  p_loser_2 text,
  p_sets_winner int,
  p_sets_loser int,
  p_client_match_id text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_match_id uuid;
  v_player text;
BEGIN
  IF p_client_match_id IS NOT NULL THEN
    SELECT id INTO v_match_id FROM public.matches WHERE client_match_id = p_client_match_id;
    IF v_match_id IS NOT NULL THEN
      RETURN v_match_id;
    END IF;
  END IF;

  INSERT INTO public.matches (winner_1, winner_2, loser_1, loser_2, sets_winner, sets_loser, client_match_id)
  VALUES (p_winner_1, p_winner_2, p_loser_1, p_loser_2, p_sets_winner, p_sets_loser, p_client_match_id)
  RETURNING id INTO v_match_id;

  FOREACH v_player IN ARRAY ARRAY[p_winner_1, p_winner_2] LOOP
    IF v_player IS NOT NULL AND v_player <> '' THEN
      INSERT INTO public.ranking (player_name, wins, games, updated_at)
      VALUES (v_player, 1, 1, now())
      ON CONFLICT (player_name) DO UPDATE
      SET wins = public.ranking.wins + 1,
          games = public.ranking.games + 1,
          updated_at = now();
    END IF;
  END LOOP;

  FOREACH v_player IN ARRAY ARRAY[p_loser_1, p_loser_2] LOOP
    IF v_player IS NOT NULL AND v_player <> '' THEN
      INSERT INTO public.ranking (player_name, wins, games, updated_at)
      VALUES (v_player, 0, 1, now())
      ON CONFLICT (player_name) DO UPDATE
      SET games = public.ranking.games + 1,
          updated_at = now();
    END IF;
  END LOOP;

  RETURN v_match_id;
END;
$$;
