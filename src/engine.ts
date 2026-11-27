import { PLAYABLE_MODES, buildDeck, type BankQuestion } from './questionBank';
import type { PlayerRecord, Room } from './rooms';
import type { RoundResult, Step, Submission } from './shared';

const INTRO_MS = 2500;
const REVEAL_MS = 60_000;
const SPARES = 5;

function clearPhaseTimer(room: Room) {
  if (room.phaseTimer) clearTimeout(room.phaseTimer);
  delete room.phaseTimer;
}

function schedule(room: Room, ms: number, fn: () => void) {
  clearPhaseTimer(room);
  room.phaseTimer = setTimeout(() => {
    delete room.phaseTimer;
    fn();
  }, ms);
}

function stepsFor(q: BankQuestion, seconds: number): Step[] {
  switch (q.mode) {
    case 'MOST_LIKELY_TO':
      return [{ input: 'PICK_PLAYER', prompt: q.text, seconds }];
    case 'HOT_TAKES':
      return [{ input: 'SCALE', prompt: q.text, seconds }];
    case 'WOULD_YOU_RATHER':
      return [{ input: 'PICK_OPTION', prompt: q.text, options: q.options, seconds }];
    case 'NEVER_HAVE_I_EVER':
      return [{ input: 'PICK_OPTION', prompt: q.text, options: ['I have', 'Never'], seconds }];
    case 'RED_GREEN_FLAG':
      return [{ input: 'PICK_OPTION', prompt: q.text, options: ['Red flag 🚩', 'Green flag 💚'], seconds }];
    default:
      throw new Error(`Question mode ${q.mode} has no implemented step flow.`);
  }
}

export function startGame(room: Room, emit: () => void): string | null {
  if (room.phase !== 'LOBBY') return 'Game already started.';
  if (!room.config.modes.some((mode) => PLAYABLE_MODES.includes(mode)))
    return 'None of the selected modes are ready to play yet. Pick another mode.';

  const deck = buildDeck(room.config);
  if (deck.length === 0)
    return 'No questions match these settings. Try more categories, or turn on 18+.';

  room.deck = deck;
  room.deckIndex = 0;
  room.totalRounds = Math.min(room.config.rounds, deck.length);
  room.scores = Object.fromEntries(Object.keys(room.scores).map((id) => [id, 0]));
  room.history = [];
  delete room.lastResult;
  delete room.round;

  startRound(room, emit, 0);
  return null;
}

function startRound(room: Room, emit: () => void, index: number) {
  const deckIndex = room.deckIndex;
  const question = room.deck[deckIndex];
  if (!question) throw new Error(`Room ${room.code} has no question at deck index ${deckIndex}.`);
  room.deckIndex++;

  room.round = {
    index,
    question,
    modeId: question.mode,
    prompt: question.text,
    scoring: 'MATCH_MAJORITY',
    steps: stepsFor(question, room.config.stepSeconds),
    stepIndex: 0,
    submissions: {},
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
  if (!step) throw new Error(`Room ${room.code} has no step at index ${round.stepIndex}.`);

  room.phase = 'STEP_ACTIVE';
  room.phaseEndsAt = Date.now() + step.seconds * 1000;
  emit();
  schedule(room, step.seconds * 1000, () => revealRound(room, emit));
}

function eligiblePlayers(room: Room): PlayerRecord[] {
  return [...room.players.values()].filter((player) => player.connected && !player.isSpectator);
}

function hasSubmitted(room: Room, playerId: string): boolean {
  return room.round !== undefined &&
    Object.prototype.hasOwnProperty.call(room.round.submissions, playerId);
}

function validSubmission(room: Room, step: Step, value: Submission): boolean {
  if (typeof value !== 'object' || value === null || !('kind' in value)) return false;

  switch (step.input) {
    case 'PICK_PLAYER': {
      if (value.kind !== 'PLAYER' || typeof value.playerId !== 'string') return false;
      const target = room.players.get(value.playerId);
      return target !== undefined && target.connected && !target.isSpectator;
    }
    case 'PICK_OPTION':
      return value.kind === 'OPTION' &&
        Number.isInteger(value.index) &&
        value.index >= 0 &&
        value.index < (step.options?.length ?? 0);
    case 'SCALE':
      return value.kind === 'SCALE' &&
        Number.isInteger(value.value) &&
        value.value >= 1 &&
        value.value <= 5;
    case 'TEXT':
      return value.kind === 'TEXT' &&
        typeof value.text === 'string' &&
        value.text.trim().length > 0 &&
        value.text.length <= 500;
    case 'RANK': {
      if (value.kind !== 'RANK' || !Array.isArray(value.order)) return false;
      const optionCount = step.options?.length ?? 0;
      return value.order.length === optionCount &&
        value.order.every((index) => Number.isInteger(index) && index >= 0 && index < optionCount) &&
        new Set(value.order).size === optionCount;
    }
  }
}

export function submitAnswer(
  room: Room,
  player: PlayerRecord,
  value: Submission,
  emit: () => void
): string | null {
  if (room.phase !== 'STEP_ACTIVE' || !room.round)
    return 'There is no active question right now.';
  if (!player.connected || player.isSpectator || room.players.get(player.id) !== player)
    return 'You cannot answer this question.';
  if (hasSubmitted(room, player.id))
    return 'Already locked in. No take-backs.';

  const step = room.round.steps[room.round.stepIndex];
  if (!step || !validSubmission(room, step, value))
    return 'That answer is not valid for this question.';

  room.round.submissions[player.id] = value;
  checkProgress(room, emit);
  if (room.phase === 'STEP_ACTIVE') emit();
  return null;
}

export function checkProgress(room: Room, emit: () => void) {
  if (room.phase !== 'STEP_ACTIVE' || !room.round) return;
  const players = eligiblePlayers(room);
  if (players.length > 0 && players.every((player) => hasSubmitted(room, player.id)))
    revealRound(room, emit);
}

function answerKey(value: Submission): string {
  switch (value.kind) {
    case 'PLAYER':
      return value.playerId;
    case 'OPTION':
      return String(value.index);
    case 'SCALE':
      return String(value.value);
    case 'TEXT':
      return value.text;
    case 'RANK':
      return value.order.join(',');
  }
}

function revealRound(room: Room, emit: () => void) {
  if (room.phase !== 'STEP_ACTIVE' || !room.round) return;
  clearPhaseTimer(room);

  const round = room.round;
  const tally: Record<string, number> = {};
  for (const submission of Object.values(round.submissions)) {
    const key = answerKey(submission);
    tally[key] = (tally[key] ?? 0) + 1;
  }

  const maxVotes = Math.max(0, ...Object.values(tally));
  const winnerKeys = maxVotes > 0
    ? Object.keys(tally).filter((key) => tally[key] === maxVotes)
    : [];
  const scales = Object.entries(round.submissions)
    .filter((entry): entry is [string, Extract<Submission, { kind: 'SCALE' }>] => entry[1].kind === 'SCALE');

  let scale: RoundResult['scale'];
  if (round.modeId === 'HOT_TAKES' && scales.length > 0) {
    const total = scales.reduce((sum, [, submission]) => sum + submission.value, 0);
    const average = total / scales.length;
    const distribution: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    for (const [, submission] of scales) {
      const index = submission.value - 1;
      distribution[index] = (distribution[index] ?? 0) + 1;
    }
    scale = { average, distribution };
  }

  const scoreDelta: Record<string, number> = Object.fromEntries(
    [...room.players.keys()].map((playerId) => [playerId, 0])
  );
  for (const [playerId, submission] of Object.entries(round.submissions)) {
    const earnsPoint = round.modeId === 'HOT_TAKES' && scale && submission.kind === 'SCALE'
      ? Math.abs(submission.value - scale.average) <= 1
      : winnerKeys.includes(answerKey(submission));
    if (earnsPoint) {
      scoreDelta[playerId] = 1;
      room.scores[playerId] = (room.scores[playerId] ?? 0) + 1;
    }
  }

  const result: RoundResult = {
    roundIndex: round.index,
    modeId: round.modeId,
    prompt: round.prompt,
    tally,
    winnerKeys,
    scoreDelta,
    ...(scale !== undefined && { scale }),
  };
  room.lastResult = result;
  room.history.push(result);
  room.phase = 'REVEAL';
  room.phaseEndsAt = Date.now() + REVEAL_MS;
  emit();
  schedule(room, REVEAL_MS, () => {
    nextRound(room, emit);
  });
}

export function nextRound(room: Room, emit: () => void): string | null {
  if (room.phase !== 'REVEAL' || !room.round)
    return 'There is no revealed question to advance from.';
  clearPhaseTimer(room);

  const nextIndex = room.round.index + 1;
  if (nextIndex >= room.totalRounds) {
    room.phase = 'SUMMARY';
    delete room.phaseEndsAt;
    delete room.round;
    emit();
    return null;
  }

  startRound(room, emit, nextIndex);
  return null;
}

export function skipQuestion(room: Room, emit: () => void): string | null {
  if ((room.phase !== 'ROUND_INTRO' && room.phase !== 'STEP_ACTIVE') || !room.round)
    return 'There is no active question to skip.';

  const remainingRounds = room.totalRounds - room.round.index - 1;
  if (room.deck.length - room.deckIndex <= remainingRounds)
    return 'No spare questions left for this game.';

  startRound(room, emit, room.round.index);
  return null;
}
