import { prisma } from './db';
import type { ModeId, RoomConfig } from './shared';

export interface BankQuestion {
  id: string;
  mode: ModeId;
  text: string;
  options: string[];
  rating: 'GENERAL' | 'ADULT';
  tags: string[];
}

// A card in a game's deck. Cards made from players' own content (confessions,
// two-truths sets) carry `meta`; bank questions don't.
export interface DeckItem extends BankQuestion {
  meta?: { authorId: string; lieIndex?: number };
}

// Modes whose questions come straight from the bank.
export const PLAYABLE_MODES: ModeId[] = [
  'MOST_LIKELY_TO',
  'PREDICT_THE_GROUP',
  'HOT_TAKES',
  'WOULD_YOU_RATHER',
  'NEVER_HAVE_I_EVER',
  'RED_GREEN_FLAG',
  'THINK_ALIKE',
  'RANK_IT',
  'WHO_KNOWS_WHO',
  'LIE_DETECTOR',
];

// Modes built from what the players write at the start of the game.
// The bank only holds inspiration prompts for these.
export const DYNAMIC_MODES: ModeId[] = ['WHO_SAID_IT', 'TWO_TRUTHS'];

// The whole bank lives in memory (a few hundred rows). Loaded once at startup.
let bank: BankQuestion[] = [];

export async function loadQuestionBank() {
  const rows = await prisma.question.findMany({ where: { active: true } });
  bank = rows.map((r) => ({
    id: r.id,
    mode: r.mode as ModeId,
    text: r.text,
    options: r.options,
    rating: r.rating,
    tags: r.tags,
  }));
  console.log(`Question bank loaded: ${bank.length} active questions`);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const left = a[i];
    const right = a[j];
    if (left !== undefined && right !== undefined) [a[i], a[j]] = [right, left];
  }
  return a;
}

/** A few inspiration prompts for the "drop your confession / write your statements" screen. */
export function pickPrompts(mode: ModeId, config: RoomConfig, count = 6): string[] {
  const allowAdult = config.contentLevel === 'MIXED';
  let pool = bank.filter((q) => q.mode === mode && (allowAdult || q.rating === 'GENERAL'));
  if (mode === 'WHO_SAID_IT') {
    const starters = pool.filter((q) => q.tags.includes('starter'));
    if (starters.length) pool = starters;
  }
  return shuffle(pool)
    .slice(0, count)
    .map((q) => q.text);
}

/**
 * Builds the deck for one game.
 *
 * - Bank modes are filtered by the host's content level and category packs.
 * - `extra` holds ready-made cards for the dynamic modes (confessions, two-truths sets).
 * - Modes are mixed round-robin, in a random order each game, never repeating a card.
 * - Returns `rounds + spares` cards. The engine plays the first `rounds`; a skip just
 *   moves on to the next card in the deck.
 */
export function buildDeck(
  config: RoomConfig,
  extra: Partial<Record<ModeId, DeckItem[]>> = {},
  spares = 5
): DeckItem[] {
  const modes = shuffle(
    config.modes.filter((m) => PLAYABLE_MODES.includes(m) || (extra[m]?.length ?? 0) > 0)
  );
  if (modes.length === 0) return [];

  const allowAdult = config.contentLevel === 'MIXED';
  const wantedTags = config.packs;

  const pools = new Map<ModeId, DeckItem[]>();
  for (const mode of modes) {
    const ready = extra[mode];
    pools.set(
      mode,
      ready
        ? shuffle(ready)
        : shuffle(
            bank.filter(
              (q) =>
                q.mode === mode &&
                (allowAdult || q.rating === 'GENERAL') &&
                (wantedTags.length === 0 || q.tags.some((t) => wantedTags.includes(t)))
            )
          )
    );
  }

  const target = config.rounds + spares;
  const deck: DeckItem[] = [];
  let i = 0;
  let emptyStreak = 0;

  while (deck.length < target) {
    const mode = modes[i % modes.length];
    if (!mode) break;
    i++;
    const next = pools.get(mode)!.pop();
    if (next) {
      deck.push(next);
      emptyStreak = 0;
    } else if (++emptyStreak >= modes.length) {
      break; // every pool is empty
    }
  }
  return deck;
}
