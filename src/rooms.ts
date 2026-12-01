import { randomBytes, randomUUID } from 'crypto';
import { generateCode } from './codes';
import type { DeckItem } from './questionBank';
import type {
  ModeId,
  Phase,
  Player,
  RoomConfig,
  RoomView,
  RoundResult,
  ScoringRule,
  Step,
  Submission,
} from './shared';

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS_TO_START = 3;
export const GRACE_MS = 60_000; // how long a dropped player keeps their seat
export const EMPTY_ROOM_TTL_MS = 5 * 60_000; // delete rooms nobody is connected to

export const ALL_MODES: ModeId[] = [
  'MOST_LIKELY_TO',
  'PREDICT_THE_GROUP',
  'WHO_KNOWS_WHO',
  'HOT_TAKES',
  'WOULD_YOU_RATHER',
  'NEVER_HAVE_I_EVER',
  'RED_GREEN_FLAG',
  'RANK_IT',
  'TWO_TRUTHS',
  'LIE_DETECTOR',
  'WHO_SAID_IT',
  'THINK_ALIKE',
];

const COLORS = [
  '#FF8A3D', '#FF8FC7', '#FFD43B', '#7DE0B0', '#FF5A4F', '#27B5A8',
  '#1FA3E0', '#8BC34A', '#F4A261', '#E76F9A', '#5BC0EB', '#FFB703',
];

export const DEFAULT_CONFIG: RoomConfig = {
  modes: ['MOST_LIKELY_TO'],
  rounds: 10,
  stepSeconds: 30,
  packs: [],
  contentLevel: 'GENERAL',
};

// ---------- Internal (server-only) types ----------

export interface PlayerRecord extends Player {
  token: string; // secret, used to rejoin. NEVER sent to other players.
  socketId: string | null;
  lastSeen: number;
  joinedAt: number;
  graceTimer?: NodeJS.Timeout;
}

export interface ServerRound {
  index: number;
  question: DeckItem;
  modeId: ModeId;
  prompt: string;
  scoring: ScoringRule;
  steps: Step[];
  stepIndex: number;
  submissions: Record<string, Submission>;
  previous: Record<string, Submission>[]; // answers from earlier steps of this round
  targetId?: string;
  owners?: string[]; // judge-step option index -> who wrote that guess (server only)
}

export interface Room {
  code: string;
  hostId: string;
  phase: Phase;
  config: RoomConfig;
  players: Map<string, PlayerRecord>;
  targetCounts: Record<string, number>;
  phaseEndsAt?: number;
  scores: Record<string, number>;
  history: RoundResult[];
  lastResult?: RoundResult;
  deck: DeckItem[];
  collectNeeds: ('WHO_SAID_IT' | 'TWO_TRUTHS')[];
  collected: {
    confessions: Record<string, string>;
    twoTruths: Record<string, { statements: string[]; lieIndex: number }>;
  };
  collectPrompts: { WHO_SAID_IT?: string[]; TWO_TRUTHS?: string[] };
  deckIndex: number;
  totalRounds: number;
  round?: ServerRound;
  createdAt: number;
  cleanupTimer?: NodeJS.Timeout;
  phaseTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, Room>();

export const getRoom = (code: unknown): Room | undefined =>
  typeof code === 'string' ? rooms.get(code.trim().toUpperCase()) : undefined;

export const deleteRoom = (room: Room) => {
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  if (room.phaseTimer) clearTimeout(room.phaseTimer);
  for (const p of room.players.values()) if (p.graceTimer) clearTimeout(p.graceTimer);
  rooms.delete(room.code);
};

// ---------- Validation ----------

export function sanitizeName(raw: unknown): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

export function sanitizeConfig(
  input: Partial<RoomConfig> | undefined,
  base: RoomConfig = DEFAULT_CONFIG
): RoomConfig {
  const next: RoomConfig = { ...base };
  if (!input || typeof input !== 'object') return next;

  if (Array.isArray(input.modes)) {
    const modes = [...new Set(input.modes)].filter((m): m is ModeId =>
      ALL_MODES.includes(m as ModeId)
    );
    if (modes.length > 0) next.modes = modes;
  }
  if ([5, 10, 15].includes(input.rounds as number)) next.rounds = input.rounds as number;
  if ([15, 30, 45].includes(input.stepSeconds as number))
    next.stepSeconds = input.stepSeconds as number;
  if (Array.isArray(input.packs)) {
    next.packs = input.packs
      .filter((p): p is string => typeof p === 'string')
      .map((p) => p.slice(0, 24))
      .slice(0, 8);
  }
  if (input.contentLevel === 'GENERAL' || input.contentLevel === 'MIXED')
    next.contentLevel = input.contentLevel;
  return next;
}

// ---------- Players ----------

function uniqueName(room: Room, name: string): string {
  const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`.toLowerCase())) n++;
  return `${name} ${n}`;
}

function makePlayer(room: Room, name: string, isHost: boolean): PlayerRecord {
  const usedColors = new Set([...room.players.values()].map((p) => p.color));
  const color =
    COLORS.find((c) => !usedColors.has(c)) ??
    COLORS[room.players.size % COLORS.length] ??
    '#FF8A3D';
  const now = Date.now();
  return {
    id: randomUUID(),
    token: randomBytes(24).toString('hex'),
    name: uniqueName(room, name),
    color,
    connected: true,
    isHost,
    // Anyone joining after the game has started watches until the next game.
    isSpectator: room.phase !== 'LOBBY',
    socketId: null,
    lastSeen: now,
    joinedAt: now,
  };
}

export function createRoom(hostName: string, config?: Partial<RoomConfig>) {
  const code = generateCode((c) => rooms.has(c));
  const room: Room = {
    code,
    hostId: '',
    phase: 'LOBBY',
    config: sanitizeConfig(config),
    players: new Map(),
    targetCounts: {},
    scores: {},
    history: [],
    deck: [],
    collectNeeds: [],
    collected: { confessions: {}, twoTruths: {} },
    collectPrompts: {},
    deckIndex: 0,
    totalRounds: 0,
    createdAt: Date.now(),
  };
  const host = makePlayer(room, hostName, true);
  room.hostId = host.id;
  room.players.set(host.id, host);
  room.scores[host.id] = 0;
  rooms.set(code, room);
  return { room, player: host };
}

export function addPlayer(room: Room, name: string): PlayerRecord | null {
  if (room.players.size >= MAX_PLAYERS) return null;
  const player = makePlayer(room, name, false);
  room.players.set(player.id, player);
  room.scores[player.id] = 0;
  return player;
}

export function removePlayer(room: Room, playerId: string) {
  const p = room.players.get(playerId);
  if (p?.graceTimer) clearTimeout(p.graceTimer);
  room.players.delete(playerId);
  delete room.scores[playerId];
}

export const findByToken = (room: Room, token: unknown) =>
  typeof token === 'string'
    ? [...room.players.values()].find((p) => p.token === token)
    : undefined;

export const connectedPlayers = (room: Room) =>
  [...room.players.values()].filter((p) => p.connected);

export const activePlayers = (room: Room) =>
  connectedPlayers(room).filter((p) => !p.isSpectator);

export function collectDoneFor(room: Room, playerId: string): boolean {
  return room.collectNeeds.every((m) =>
    m === 'WHO_SAID_IT'
      ? !!room.collected.confessions[playerId]
      : !!room.collected.twoTruths[playerId]
  );
}

// Longest-connected active player becomes the new host.
export function transferHost(room: Room) {
  const next = activePlayers(room)
    .filter((p) => p.id !== room.hostId)
    .sort((a, b) => a.joinedAt - b.joinedAt)[0];
  const old = room.players.get(room.hostId);
  if (old) old.isHost = false;
  if (next) {
    next.isHost = true;
    room.hostId = next.id;
  }
  return next;
}

// ---------- Redacted view ----------
// This is the ONLY thing that ever leaves the server. Tokens, socket ids and
// (later) other players' submissions are stripped here.

const publicPlayer = (p: PlayerRecord): Player => ({
  id: p.id,
  name: p.name,
  color: p.color,
  connected: p.connected,
  isHost: p.isHost,
  isSpectator: p.isSpectator,
});

export function toView(room: Room, meId: string): RoomView {
  const r = room.round;
  // Who Said It stays anonymous until reveal; only its author sees their identity.
  const hideAuthor =
    !!r &&
    r.modeId === 'WHO_SAID_IT' &&
    r.targetId !== meId &&
    (room.phase === 'ROUND_INTRO' || room.phase === 'STEP_ACTIVE');

  return {
    code: room.code,
    meId,
    hostId: room.hostId,
    phase: room.phase,
    config: room.config,
    players: [...room.players.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map(publicPlayer),
    totalRounds: room.totalRounds || room.config.rounds,
    ...(r && {
      round: {
        index: r.index,
        modeId: r.modeId,
        prompt: r.prompt,
        scoring: r.scoring,
        steps: hideAuthor
          ? r.steps.map((step) => {
              const visibleStep = { ...step };
              delete visibleStep.targetPlayerId;
              return { ...visibleStep, who: 'ALL' as const };
            })
          : r.steps,
        stepIndex: r.stepIndex,
        submittedPlayerIds: hideAuthor
          ? [...Object.keys(r.submissions), ...(r.targetId ? [r.targetId] : [])]
          : Object.keys(r.submissions),
        ...(!hideAuthor && r.targetId !== undefined && { targetId: r.targetId }),
        ...(r.submissions[meId] !== undefined
          ? { mySubmission: r.submissions[meId] }
          : {}),
      },
    }),
    ...(room.phaseEndsAt !== undefined && { phaseEndsAt: room.phaseEndsAt }),
    scores: room.scores,
    ...(room.lastResult !== undefined && {
      lastResult:
        room.lastResult.modeId === 'MOST_LIKELY_TO'
          ? { ...room.lastResult, votesForMe: room.lastResult.tally[meId] ?? 0 }
          : room.lastResult,
    }),
    history: room.history,
    ...(room.phase === 'COLLECT' && {
      collect: {
        needs: room.collectNeeds,
        prompts: room.collectPrompts,
        doneIds: [...room.players.values()]
          .filter((p) => collectDoneFor(room, p.id))
          .map((p) => p.id),
        mine: {
          ...(room.collected.confessions[meId] !== undefined && {
            confession: room.collected.confessions[meId],
          }),
          ...(room.collected.twoTruths[meId] !== undefined && {
            twoTruths: room.collected.twoTruths[meId],
          }),
        },
      },
    }),
  };
}