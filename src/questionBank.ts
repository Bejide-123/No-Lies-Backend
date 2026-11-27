import { prisma } from './prisma';
import type { ModeId, RoomConfig } from './shared';

export interface BankQuestion {
  id: string;
  mode: ModeId;
  text: string;
  options: string[];
  rating: 'GENERAL' | 'ADULT';
  tags: string[];
}

// Modes the server can actually run right now. Add a mode here once its
// round flow is built. Anything else the host picks is ignored for now.
export const PLAYABLE_MODES: ModeId[] = [
  'MOST_LIKELY_TO',
  'HOT_TAKES',
  'WOULD_YOU_RATHER',
  'NEVER_HAVE_I_EVER',
  'RED_GREEN_FLAG',
];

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
    const current = a[i];
    const target = a[j];
    if (current !== undefined && target !== undefined) {
      a[i] = target;
      a[j] = current;
    }
  }
  return a;
}

/**
 * Builds the question deck for one game.
 *
 * - Filters by the host's modes, content level and category packs.
 * - Mixes the modes round-robin (in a random order each game) so the host
 *   doesn't get all of one mode in a row.
 * - Never repeats a question inside a game.
 * - Returns `rounds + spares` questions. The engine plays the first `rounds`;
 *   when someone skips a question, it just moves on to the next one in the deck.
 * - If there aren't enough questions, the deck is shorter than `rounds`, and
 *   the engine should cap the game at deck length (minus spares).
 */
export function buildDeck(config: RoomConfig, spares = 5): BankQuestion[] {
  const modes = shuffle(config.modes.filter((m) => PLAYABLE_MODES.includes(m)));
  if (modes.length === 0) return [];

  const allowAdult = config.contentLevel === 'MIXED';
  const wantedTags = config.packs;

  const pools = new Map<ModeId, BankQuestion[]>();
  for (const mode of modes) {
    pools.set(
      mode,
      shuffle(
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
  const deck: BankQuestion[] = [];
  let i = 0;
  let emptyStreak = 0;

  while (deck.length < target) {
    const mode = modes[i % modes.length];
    if (mode === undefined) break;
    i++;
    const next = pools.get(mode)?.pop();
    if (next) {
      deck.push(next);
      emptyStreak = 0;
    } else if (++emptyStreak >= modes.length) {
      break; // every pool is empty
    }
  }
  return deck;
}