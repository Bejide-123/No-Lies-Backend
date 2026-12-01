import { DYNAMIC_MODES, PLAYABLE_MODES, buildDeck, pickPrompts, type DeckItem } from './questionBank';
import { activePlayers, collectDoneFor, type PlayerRecord, type Room, type ServerRound } from './rooms';
import type { ModeId, RoundResult, ScoringRule, Step, Submission } from './shared';

const INTRO_MS = 2500;
// Safety net: if nobody taps "next" (host gone, everyone arguing), move on anyway.
const REVEAL_MAX_MS = 60_000;
const MAX_TEXT = 60;

// Lie Detector: the hot-seat player secretly picks what to say AND whether it's true.
const LD_CHOICES = [
  "Say YES (and it's true)",
  "Say YES (but I'm lying)",
  "Say NO (and it's true)",
  "Say NO (but I'm lying)",
];

// One timer per room. Scheduling a new one always cancels the previous one.
function schedule(room: Room, ms: number, fn: () => void) {
  if (room.phaseTimer) clearTimeout(room.phaseTimer);
  room.phaseTimer = setTimeout(fn, ms);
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

const needsTarget = (mode: ModeId) => mode === 'WHO_KNOWS_WHO' || mode === 'LIE_DETECTOR';

// ───────────────────────── steps ─────────────────────────

// The first step(s) of a round. Target modes build their later steps on the fly
// (see nextStepFor), because those depend on what players answered.
function firstSteps(
  q: DeckItem,
  seconds: number,
  target?: { id: string; name: string }
): Step[] {
  switch (q.mode) {
    case 'MOST_LIKELY_TO':
      return [{ input: 'PICK_PLAYER', prompt: q.text, seconds }];
    case 'PREDICT_THE_GROUP':
      return [
        { input: 'PICK_PLAYER', prompt: `🔮 Predict the group: ${q.text}`, seconds },
        { input: 'PICK_PLAYER', prompt: `🗳️ Now your real vote: ${q.text}`, seconds },
      ];
    case 'HOT_TAKES':
      return [{ input: 'SCALE', prompt: q.text, seconds }];
    case 'WOULD_YOU_RATHER':
      return [{ input: 'PICK_OPTION', prompt: q.text, options: q.options, seconds }];
    case 'NEVER_HAVE_I_EVER':
      return [{ input: 'PICK_OPTION', prompt: q.text, options: ['I have', 'Never'], seconds }];
    case 'RED_GREEN_FLAG':
      return [
        { input: 'PICK_OPTION', prompt: q.text, options: ['Red flag 🚩', 'Green flag 💚'], seconds },
      ];
    case 'THINK_ALIKE':
      return [{ input: 'TEXT', prompt: q.text, seconds }];
    case 'RANK_IT':
      return [{ input: 'RANK', prompt: q.text, options: q.options, seconds }];
    case 'WHO_KNOWS_WHO':
      return [
        {
          input: 'TEXT',
          who: 'TARGET',
          targetPlayerId: target!.id,
          prompt: `About ${target!.name}: ${q.text}`,
          seconds,
        },
      ];
    case 'LIE_DETECTOR':
      return [
        {
          input: 'PICK_OPTION',
          who: 'TARGET',
          targetPlayerId: target!.id,
          prompt: `🕵️ ${target!.name} is in the hot seat: ${q.text}`,
          options: LD_CHOICES,
          seconds,
        },
      ];
    case 'WHO_SAID_IT':
      return [
        {
          input: 'PICK_PLAYER',
          who: 'OTHERS',
          targetPlayerId: target!.id,
          prompt: `🕵️ Who wrote this?  “${q.text}”`,
          seconds,
        },
      ];
    case 'TWO_TRUTHS':
      return [
        {
          input: 'PICK_OPTION',
          who: 'OTHERS',
          targetPlayerId: target!.id,
          prompt: `🤥 ${target!.name}'s three statements. Which one is the lie?`,
          options: q.options,
          seconds,
        },
      ];
    default:
      return [];
  }
}

/** The step after the current one, or null when the round is over (go to reveal). */
function nextStepFor(room: Room, round: ServerRound): Step | null {
  const seconds = room.config.stepSeconds;
  const targetId = round.targetId;
  const name = targetId ? room.players.get(targetId)?.name ?? 'Someone' : '';

  if (round.modeId === 'WHO_KNOWS_WHO' && targetId) {
    if (round.stepIndex === 0) {
      if (!round.submissions[targetId]) return null; // target never answered: void round
      return {
        input: 'TEXT',
        who: 'OTHERS',
        targetPlayerId: targetId,
        prompt: `Guess ${name}'s answer: ${round.prompt}`,
        seconds,
      };
    }
    if (round.stepIndex === 1) {
      const entries = Object.entries(round.submissions).flatMap(([pid, s]) =>
        s.kind === 'TEXT' ? [{ pid, text: s.text }] : []
      );
      if (entries.length === 0) return null; // nobody guessed
      const mixed = shuffle(entries); // so the order doesn't reveal who wrote what
      round.owners = mixed.map((e) => e.pid);
      return {
        input: 'PICK_MANY',
        who: 'TARGET',
        targetPlayerId: targetId,
        prompt: `${name}, tap every guess that's right`,
        options: mixed.map((e) => e.text),
        seconds,
      };
    }
    return null;
  }

  if (round.modeId === 'LIE_DETECTOR' && targetId) {
    if (round.stepIndex === 0) {
      const pick = round.submissions[targetId];
      if (!pick || pick.kind !== 'OPTION') return null; // no answer: void round
      const claim = pick.index < 2 ? 'YES' : 'NO';
      return {
        input: 'PICK_OPTION',
        who: 'OTHERS',
        targetPlayerId: targetId,
        prompt: `🕵️ ${name} says "${claim}" to: ${round.prompt}`,
        options: ['Telling the truth 😇', 'Lying 🤥'],
        seconds,
      };
    }
    return null;
  }

  // All other modes: every step was built up front.
  return round.steps[round.stepIndex + 1] ?? null;
}

function scoringFor(mode: ModeId): ScoringRule {
  switch (mode) {
    case 'PREDICT_THE_GROUP':
      return 'PREDICT_MAJORITY';
    case 'THINK_ALIKE':
      return 'MATCH_ONE';
    case 'LIE_DETECTOR':
    case 'TWO_TRUTHS':
      return 'CATCH_LIAR';
    case 'WHO_SAID_IT':
      return 'GUESS_AUTHOR';
    default:
      return 'MATCH_MAJORITY';
  }
}

// ───────────────────────── who answers a step ─────────────────────────

function answerers(room: Room, step: Step): PlayerRecord[] {
  const active = activePlayers(room); // connected + not spectators
  if (step.who === 'TARGET') return active.filter((p) => p.id === step.targetPlayerId);
  if (step.who === 'OTHERS') return active.filter((p) => p.id !== step.targetPlayerId);
  return active;
}

function stepDone(room: Room): boolean {
  const round = room.round;
  if (!round) return false;
  const step = round.steps[round.stepIndex];
  if (!step) return false;
  const need = answerers(room, step);
  // If the target (or everyone but the target) is gone, don't wait for the timer.
  if (need.length === 0) return step.who === 'TARGET' || step.who === 'OTHERS';
  return need.every((p) => round.submissions[p.id]);
}

// Picks the player who has been in the hot seat the fewest times.
function pickTarget(room: Room): string | undefined {
  const active = activePlayers(room);
  if (active.length < 2) return undefined;
  const count = (id: string) => room.targetCounts[id] ?? 0;
  const min = Math.min(...active.map((p) => count(p.id)));
  const pool = active.filter((p) => count(p.id) === min);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (!pick) return undefined;
  room.targetCounts[pick.id] = count(pick.id) + 1;
  return pick.id;
}

// ───────────────────────── game flow ─────────────────────────

/** Starts the game. Returns an error message for the host, or null on success. */
export function startGame(room: Room, emit: () => void): string | null {
  const modes = room.config.modes;
  if (!modes.some((m) => PLAYABLE_MODES.includes(m) || DYNAMIC_MODES.includes(m)))
    return 'None of the selected modes are ready to play yet. Pick another mode.';

  // Who Said It / Two Truths need the players to write something first.
  const needs = DYNAMIC_MODES.filter((m) => modes.includes(m)) as ('WHO_SAID_IT' | 'TWO_TRUTHS')[];
  const staticDeck = buildDeck(room.config); // bank modes only
  if (staticDeck.length === 0 && needs.length === 0)
    return 'No questions match these settings. Try more categories, or turn on 18+.';

  room.scores = Object.fromEntries(Object.keys(room.scores).map((id) => [id, 0]));
  room.targetCounts = {};
  room.history = [];
  delete room.lastResult;
  delete room.round;

  if (needs.length > 0) {
    startCollect(room, emit, needs);
    return null;
  }

  room.deck = staticDeck;
  room.deckIndex = 0;
  room.totalRounds = Math.min(room.config.rounds, staticDeck.length);
  startRound(room, emit, 0);
  return null;
}

function startRound(room: Room, emit: () => void, index: number) {
  const q = room.deck[room.deckIndex++];
  if (!q) return finishGame(room, emit); // deck ran out

  let target: { id: string; name: string } | undefined;
  if (needsTarget(q.mode)) {
    const id = pickTarget(room);
    if (!id) return startRound(room, emit, index); // nobody to ask: try the next card
    target = { id, name: room.players.get(id)!.name };
  } else if (q.meta?.authorId) {
    const author = room.players.get(q.meta.authorId);
    if (!author) return startRound(room, emit, index); // the author left: skip this card
    target = { id: author.id, name: author.name };
  }

  delete room.lastResult;
  room.round = {
    index,
    question: q,
    modeId: q.mode,
    prompt: q.text,
    scoring: scoringFor(q.mode),
    steps: firstSteps(q, room.config.stepSeconds, target),
    stepIndex: 0,
    submissions: {},
    previous: [],
    ...(target !== undefined && { targetId: target.id }),
  };

  room.phase = 'ROUND_INTRO';
  room.phaseEndsAt = Date.now() + INTRO_MS;
  emit();
  schedule(room, INTRO_MS, () => beginStep(room, emit));
}

function beginStep(room: Room, emit: () => void) {
  const round = room.round;
  if (!round) return;
  const step = round.steps[round.stepIndex];
  if (!step) return;

  room.phase = 'STEP_ACTIVE';
  room.phaseEndsAt = Date.now() + step.seconds * 1000;
  emit();
  schedule(room, step.seconds * 1000, () => closeStep(room, emit));
}

function finishGame(room: Room, emit: () => void) {
  if (room.phaseTimer) clearTimeout(room.phaseTimer);
  delete room.phaseTimer;
  room.phase = 'SUMMARY';
  delete room.phaseEndsAt;
  emit();
}

// ───────────────────────── player actions ─────────────────────────

function isValid(room: Room, step: Step, value: any): value is Submission {
  if (!value || typeof value !== 'object') return false;
  switch (step.input) {
    case 'PICK_PLAYER': {
      if (value.kind !== 'PLAYER') return false;
      const target = room.players.get(String(value.playerId));
      return !!target && !target.isSpectator;
    }
    case 'PICK_OPTION':
      return (
        value.kind === 'OPTION' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < (step.options?.length ?? 0)
      );
    case 'PICK_MANY': {
      const n = step.options?.length ?? 0;
      if (value.kind !== 'MANY' || !Array.isArray(value.indexes)) return false;
      const seen = new Set<number>();
      for (const i of value.indexes) {
        if (!Number.isInteger(i) || i < 0 || i >= n) return false;
        seen.add(i);
      }
      return seen.size === value.indexes.length; // no duplicates (an empty list is fine)
    }
    case 'SCALE':
      return value.kind === 'SCALE' && [1, 2, 3, 4, 5].includes(value.value);
    case 'TEXT': {
      if (value.kind !== 'TEXT' || typeof value.text !== 'string') return false;
      const len = value.text.trim().length;
      return len >= 1 && len <= MAX_TEXT;
    }
    case 'RANK': {
      const n = step.options?.length ?? 0;
      if (value.kind !== 'RANK' || !Array.isArray(value.order) || value.order.length !== n)
        return false;
      const seen = new Set<number>();
      for (const i of value.order) {
        if (!Number.isInteger(i) || i < 0 || i >= n) return false;
        seen.add(i);
      }
      return seen.size === n; // a real ranking: every option exactly once
    }
    default:
      return false;
  }
}

/** A player locks in an answer. Returns an error message, or null on success. */
export function submitAnswer(
  room: Room,
  player: PlayerRecord,
  value: unknown,
  emit: () => void
): string | null {
  const round = room.round;
  if (room.phase !== 'STEP_ACTIVE' || !round) return "Answers aren't open right now.";
  if (player.isSpectator) return "Spectators can't vote.";

  const step = round.steps[round.stepIndex];
  if (!step) return "That step is no longer available.";
  if (!answerers(room, step).some((p) => p.id === player.id))
    return "It's not your turn to answer.";
  if (round.submissions[player.id]) return 'Already locked in. No take-backs.';
  if (!isValid(room, step, value)) return 'That answer is not valid.';

  // Tidy up free text before storing it.
  round.submissions[player.id] =
    value.kind === 'TEXT'
      ? { kind: 'TEXT', text: value.text.trim().replace(/\s+/g, ' ').slice(0, MAX_TEXT) }
      : value;

  if (stepDone(room)) closeStep(room, emit);
  else emit(); // everyone sees "N of M locked in"
  return null;
}

/** Call after someone disconnects or leaves: the step may now be complete. */
export function checkProgress(room: Room, emit: () => void) {
  if (room.phase === 'COLLECT' && collectDone(room)) return finishCollect(room, emit);
  if (room.phase === 'STEP_ACTIVE' && room.round && stepDone(room)) closeStep(room, emit);
}

// ───────────────────────── host actions ─────────────────────────

export function nextRound(room: Room, emit: () => void): string | null {
  if (room.phase === 'COLLECT') {
    finishCollect(room, emit); // the host tapped "start now"
    return null;
  }
  if (room.phase !== 'REVEAL' || !room.round) return 'Nothing to move on from.';
  const next = room.round.index + 1;
  if (next >= room.totalRounds) finishGame(room, emit);
  else startRound(room, emit, next);
  return null;
}

/** Swap the current question for the next one in the deck (spares). */
export function skipQuestion(room: Room, emit: () => void): string | null {
  if (room.phase !== 'STEP_ACTIVE' || !room.round) return 'You can only skip while a question is open.';
  if (room.deckIndex >= room.deck.length) return 'No more questions to swap in.';
  startRound(room, emit, room.round.index); // same round number, new question
  return null;
}

// ───────────────────────── scoring + reveal ─────────────────────────

function topKeys(tally: Record<string, number>): string[] {
  const max = Math.max(0, ...Object.values(tally));
  if (max === 0) return [];
  return Object.keys(tally).filter((k) => tally[k] === max);
}

// "Jollof Rice!" and " jollof  rice " count as the same answer.
function normalizeAnswer(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
}

/** Ends the current step: opens the next one, or scores and reveals. */
function closeStep(room: Room, emit: () => void) {
  if (room.phase !== 'STEP_ACTIVE' || !room.round) return;
  const round = room.round;

  const next = nextStepFor(room, round);
  if (next) {
    round.previous.push(round.submissions);
    round.submissions = {};
    // Target modes create their later steps on the fly; others already have them.
    if (round.stepIndex + 1 >= round.steps.length) round.steps.push(next);
    round.stepIndex++;
    beginStep(room, emit);
    return;
  }

  const result = buildResult(room);
  for (const [id, d] of Object.entries(result.scoreDelta)) {
    room.scores[id] = (room.scores[id] ?? 0) + d;
  }
  room.lastResult = result;
  room.history.push(result);

  room.phase = 'REVEAL';
  delete room.phaseEndsAt;
  emit();
  schedule(room, REVEAL_MAX_MS, () => nextRound(room, emit));
}

function baseResult(room: Room, round: ServerRound): RoundResult {
  return {
    roundIndex: round.index,
    modeId: round.modeId,
    prompt: round.prompt,
    tally: {},
    winnerKeys: [],
    scoreDelta: Object.fromEntries([...room.players.keys()].map((id) => [id, 0])),
  };
}

// Who Knows Who: target answers, others guess, target marks the right guesses.
// Guessers get +2 per correct guess, the target gets +1 for each guesser who knew them.
function buildWhoKnowsWho(room: Room, round: ServerRound): RoundResult {
  const result = baseResult(room, round);
  const targetId = round.targetId!;
  result.targetId = targetId;

  // If we never left step 0, the "current" submissions ARE step 0.
  const first = round.previous[0] ?? round.submissions;
  const answer = first[targetId];
  if (!answer || answer.kind !== 'TEXT') {
    result.voided = true; // the target never answered
    return result;
  }
  result.targetAnswer = answer.text;

  const options = round.steps[2]?.options ?? [];
  const owners = round.owners ?? [];
  const judge = round.previous.length >= 2 ? round.submissions[targetId] : undefined;
  const correct = new Set<number>(judge?.kind === 'MANY' ? judge.indexes : []);

  const guesses = options.flatMap((text, i) => {
    const playerId = owners[i];
    return playerId ? [{ playerId, text, correct: correct.has(i) }] : [];
  });
  result.guesses = guesses;
  for (const g of guesses) {
    if (!g.correct) continue;
    result.scoreDelta[g.playerId] = (result.scoreDelta[g.playerId] ?? 0) + 2;
    result.scoreDelta[targetId] = (result.scoreDelta[targetId] ?? 0) + 1;
  }
  return result;
}

// Lie Detector: others +1 for judging correctly, the target +1 for each person fooled.
function buildLieDetector(room: Room, round: ServerRound): RoundResult {
  const result = baseResult(room, round);
  const targetId = round.targetId!;
  result.targetId = targetId;

  const first = round.previous[0] ?? round.submissions;
  const pick = first[targetId];
  if (!pick || pick.kind !== 'OPTION') {
    result.voided = true; // the hot-seat player never answered
    return result;
  }
  const claim = pick.index < 2 ? 'YES' : 'NO';
  const honest = pick.index === 0 || pick.index === 2;

  const votes = round.previous.length ? round.submissions : {};
  const correctIds: string[] = [];
  const fooledIds: string[] = [];
  result.tally = { '0': 0, '1': 0 }; // 0 = "truth", 1 = "lie"

  for (const [pid, s] of Object.entries(votes)) {
    if (s.kind !== 'OPTION') continue;
    result.tally[String(s.index)] = (result.tally[String(s.index)] ?? 0) + 1;
    const saidTruth = s.index === 0;
    if (saidTruth === honest) {
      correctIds.push(pid);
      result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
    } else {
      fooledIds.push(pid);
      result.scoreDelta[targetId] = (result.scoreDelta[targetId] ?? 0) + 1;
    }
  }
  result.correctKey = honest ? '0' : '1';
  result.liar = { claim, honest, correctIds, fooledIds };
  return result;
}

/*
  Scoring:
  - Most Likely To / Would You Rather / Never Have I Ever / Red-Green: +1 for answering with the majority
  - Hot Takes: +1 for landing within 1 point of the group average
  - Predict the Group: +2 for predicting the group's winner
  - Think Alike: +1 for every other player who gave the same answer as you
  - Rank It: closer to the group's final order = more points (3 / 2 / 1 / 0)
  - Who Knows Who / Lie Detector: see the two functions above
*/
function buildResult(room: Room): RoundResult {
  const round = room.round!;
  if (round.modeId === 'WHO_KNOWS_WHO') return buildWhoKnowsWho(room, round);
  if (round.modeId === 'LIE_DETECTOR') return buildLieDetector(room, round);
  if (round.modeId === 'WHO_SAID_IT') return buildWhoSaidIt(room, round);
  if (round.modeId === 'TWO_TRUTHS') return buildTwoTruths(room, round);

  const step = round.steps[round.stepIndex];
  if (!step) return baseResult(room, round);
  const subs = Object.entries(round.submissions); // [playerId, Submission][]
  const result = baseResult(room, round);

  if (step.input === 'PICK_PLAYER') {
    for (const p of room.players.values()) if (!p.isSpectator) result.tally[p.id] = 0;
    for (const [, s] of subs)
      if (s.kind === 'PLAYER') result.tally[s.playerId] = (result.tally[s.playerId] ?? 0) + 1;
    result.winnerKeys = topKeys(result.tally);

    if (round.modeId === 'PREDICT_THE_GROUP') {
      const predictions = round.previous[0] ?? {};
      const hits: string[] = [];
      for (const [pid, s] of Object.entries(predictions)) {
        if (s.kind === 'PLAYER' && result.winnerKeys.includes(s.playerId)) {
          hits.push(pid);
          result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 2;
        }
      }
      result.predictionHits = hits;
    } else {
      for (const [pid, s] of subs)
        if (s.kind === 'PLAYER' && result.winnerKeys.includes(s.playerId))
          result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
    }
  }

  if (step.input === 'PICK_OPTION') {
    (step.options ?? []).forEach((_, i) => (result.tally[String(i)] = 0));
    for (const [, s] of subs)
      if (s.kind === 'OPTION')
        result.tally[String(s.index)] = (result.tally[String(s.index)] ?? 0) + 1;
    result.winnerKeys = topKeys(result.tally);
    for (const [pid, s] of subs)
      if (s.kind === 'OPTION' && result.winnerKeys.includes(String(s.index)))
        result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
  }

  if (step.input === 'SCALE') {
    const dist: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    let total = 0;
    let count = 0;
    for (const [, s] of subs)
      if (s.kind === 'SCALE') {
        dist[s.value - 1] = (dist[s.value - 1] ?? 0) + 1;
        total += s.value;
        count++;
      }
    const average = count ? total / count : 0;
    result.scale = { average: Math.round(average * 10) / 10, distribution: dist };
    if (count)
      for (const [pid, s] of subs)
        if (s.kind === 'SCALE' && Math.abs(s.value - average) <= 1)
          result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
  }

  if (step.input === 'TEXT') {
    const groups = new Map<string, { answer: string; playerIds: string[] }>();
    for (const [pid, s] of subs) {
      if (s.kind !== 'TEXT') continue;
      const key = normalizeAnswer(s.text) || s.text;
      const g = groups.get(key) ?? { answer: s.text, playerIds: [] };
      g.playerIds.push(pid);
      groups.set(key, g);
    }
    for (const [key, g] of groups) result.tally[key] = g.playerIds.length;
    result.groups = [...groups.values()].sort((a, b) => b.playerIds.length - a.playerIds.length);
    result.texts = subs.flatMap(([pid, s]) => (s.kind === 'TEXT' ? [{ text: s.text, authorId: pid }] : []));

    const biggest = Math.max(0, ...result.groups.map((g) => g.playerIds.length));
    result.winnerKeys = biggest >= 2 ? topKeys(result.tally) : [];
    for (const g of result.groups)
      if (g.playerIds.length >= 2)
        for (const pid of g.playerIds)
          result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + g.playerIds.length - 1;
  }

  if (step.input === 'RANK') {
    const n = step.options?.length ?? 0;
    const sums = new Array(n).fill(0);
    let count = 0;
    for (const [, s] of subs)
      if (s.kind === 'RANK') {
        s.order.forEach((optionIndex, position) => {
          sums[optionIndex] = (sums[optionIndex] ?? 0) + position + 1;
        });
        count++;
      }

    result.rankAverages = {};
    for (let i = 0; i < n; i++)
      result.rankAverages[String(i)] = count
        ? Math.round(((sums[i] ?? 0) / count) * 10) / 10
        : 0;

    // Group order: best (lowest average position) first
    const groupOrder = [...Array(n).keys()].sort(
      (a, b) => (sums[a] ?? 0) - (sums[b] ?? 0) || a - b
    );
    result.winnerKeys = count ? groupOrder.map(String) : [];

    if (count) {
      const groupPos: number[] = [];
      groupOrder.forEach((optionIndex, position) => (groupPos[optionIndex] = position));
      for (const [pid, s] of subs) {
        if (s.kind !== 'RANK') continue;
        const playerPos: number[] = [];
        s.order.forEach((optionIndex, position) => (playerPos[optionIndex] = position));
        let distance = 0;
        for (let i = 0; i < n; i++)
          distance += Math.abs((playerPos[i] ?? 0) - (groupPos[i] ?? 0));
        result.scoreDelta[pid] =
          (result.scoreDelta[pid] ?? 0) +
          (distance === 0 ? 3 : distance <= 2 ? 2 : distance <= 4 ? 1 : 0);
      }
    }
  }

  return result;
}

// ───────────────────────── Who Said It / Two Truths: results ─────────────────────────

// Everyone except the author guesses who wrote it.
// Correct guess: +1. The author gets +1 for every person they fooled.
function buildWhoSaidIt(room: Room, round: ServerRound): RoundResult {
  const result = baseResult(room, round);
  const authorId = round.targetId!;
  result.targetId = authorId;
  result.correctKey = authorId;
  result.texts = [{ text: round.prompt, authorId }];

  for (const p of room.players.values()) if (!p.isSpectator) result.tally[p.id] = 0;
  for (const [pid, s] of Object.entries(round.submissions)) {
    if (s.kind !== 'PLAYER') continue;
    result.tally[s.playerId] = (result.tally[s.playerId] ?? 0) + 1;
    if (s.playerId === authorId)
      result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
    else result.scoreDelta[authorId] = (result.scoreDelta[authorId] ?? 0) + 1;
  }
  result.winnerKeys = topKeys(result.tally);
  return result;
}

// Everyone except the author picks the lie.
// Finding it: +1. The author gets +1 for every person they fooled.
function buildTwoTruths(room: Room, round: ServerRound): RoundResult {
  const result = baseResult(room, round);
  const authorId = round.targetId!;
  const lie = round.question.meta?.lieIndex ?? 0;
  result.targetId = authorId;
  result.correctKey = String(lie);

  (round.steps[0]?.options ?? []).forEach((_, i) => (result.tally[String(i)] = 0));
  for (const [pid, s] of Object.entries(round.submissions)) {
    if (s.kind !== 'OPTION') continue;
    result.tally[String(s.index)] = (result.tally[String(s.index)] ?? 0) + 1;
    if (s.index === lie)
      result.scoreDelta[pid] = (result.scoreDelta[pid] ?? 0) + 1;
    else result.scoreDelta[authorId] = (result.scoreDelta[authorId] ?? 0) + 1;
  }
  result.winnerKeys = topKeys(result.tally);
  return result;
}

// ───────────────────────── collection stage ─────────────────────────

const COLLECT_MS = 90_000;
const MAX_CONFESSION = 160;
const MAX_STATEMENT = 100;

function startCollect(room: Room, emit: () => void, needs: ('WHO_SAID_IT' | 'TWO_TRUTHS')[]) {
  room.collectNeeds = needs;
  room.collected = { confessions: {}, twoTruths: {} };
  room.collectPrompts = Object.fromEntries(
    needs.map((m) => [m, pickPrompts(m, room.config)])
  ) as Room['collectPrompts'];

  room.phase = 'COLLECT';
  room.phaseEndsAt = Date.now() + COLLECT_MS;
  emit();
  schedule(room, COLLECT_MS, () => finishCollect(room, emit));
}

// Everyone connected and playing has handed in everything required.
function collectDone(room: Room): boolean {
  const need = activePlayers(room);
  return need.length > 0 && need.every((p) => collectDoneFor(room, p.id));
}

/** A player hands in their confession and/or their two-truths set. Returns an error or null. */
export function submitCollect(
  room: Room,
  player: PlayerRecord,
  input: any,
  emit: () => void
): string | null {
  if (room.phase !== 'COLLECT') return "We're not collecting right now.";
  if (player.isSpectator) return "Spectators can't submit.";
  if (!input || typeof input !== 'object') return 'Nothing to save.';

  let saved = false;

  if (input.confession !== undefined && room.collectNeeds.includes('WHO_SAID_IT')) {
    const text = String(input.confession).trim().replace(/\s+/g, ' ');
    if (text.length < 3 || text.length > MAX_CONFESSION)
      return `Keep your confession between 3 and ${MAX_CONFESSION} characters.`;
    room.collected.confessions[player.id] = text;
    saved = true;
  }

  if (input.twoTruths !== undefined && room.collectNeeds.includes('TWO_TRUTHS')) {
    const t = input.twoTruths;
    const statements: string[] = Array.isArray(t?.statements)
      ? t.statements.map((x: unknown) => String(x).trim().replace(/\s+/g, ' '))
      : [];
    if (statements.length !== 3 || statements.some((x) => x.length < 2 || x.length > MAX_STATEMENT))
      return `Write three statements (2 to ${MAX_STATEMENT} characters each).`;
    if (!Number.isInteger(t.lieIndex) || t.lieIndex < 0 || t.lieIndex > 2)
      return 'Pick which statement is the lie.';
    room.collected.twoTruths[player.id] = { statements, lieIndex: t.lieIndex };
    saved = true;
  }

  if (!saved) return 'Nothing to save.';
  if (collectDone(room)) finishCollect(room, emit);
  else emit(); // everyone sees who's done
  return null;
}

// Turns what the players handed in into cards, builds the deck, and starts round 1.
function finishCollect(room: Room, emit: () => void) {
  if (room.phase !== 'COLLECT') return;
  const extra: Partial<Record<ModeId, DeckItem[]>> = {};

  if (room.collectNeeds.includes('WHO_SAID_IT')) {
    extra.WHO_SAID_IT = Object.entries(room.collected.confessions)
      .filter(([pid]) => room.players.has(pid))
      .map(([pid, text]) => ({
        id: `conf-${pid}`,
        mode: 'WHO_SAID_IT' as ModeId,
        text,
        options: [],
        rating: 'GENERAL' as const,
        tags: [],
        meta: { authorId: pid },
      }));
  }

  if (room.collectNeeds.includes('TWO_TRUTHS')) {
    extra.TWO_TRUTHS = Object.entries(room.collected.twoTruths)
      .filter(([pid]) => room.players.has(pid))
      .map(([pid, set]) => {
        // Shuffle the order so the lie isn't always in the spot the author put it.
        const order = shuffle([0, 1, 2]);
        const options = order
          .map((i) => set.statements[i])
          .filter((statement): statement is string => statement !== undefined);
        const lieIndex = order.indexOf(set.lieIndex);
        const player = room.players.get(pid);
        if (!player) throw new Error(`Collected player ${pid} no longer exists`);
        return {
          id: `tt-${pid}`,
          mode: 'TWO_TRUTHS' as ModeId,
          text: `${player.name}'s three statements`,
          options,
          rating: 'GENERAL' as const,
          tags: [],
          meta: { authorId: pid, lieIndex },
        };
      });
  }

  const deck = buildDeck(room.config, extra);
  if (deck.length === 0) {
    // Nothing to play (nobody handed anything in and no bank modes): back to the lobby.
    if (room.phaseTimer) clearTimeout(room.phaseTimer);
    delete room.phaseTimer;
    room.phase = 'LOBBY';
    delete room.phaseEndsAt;
    emit();
    return;
  }

  room.deck = deck;
  room.deckIndex = 0;
  room.totalRounds = Math.min(room.config.rounds, deck.length);
  startRound(room, emit, 0);
}