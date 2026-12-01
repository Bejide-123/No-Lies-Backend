import { randomUUID } from 'crypto';
import type { Server, Socket } from 'socket.io';
import {
  checkProgress,
  nextRound,
  skipQuestion,
  startGame,
  submitAnswer,
  submitCollect,
} from './engine';
import {
  EMPTY_ROOM_TTL_MS,
  GRACE_MS,
  MIN_PLAYERS_TO_START,
  activePlayers,
  addPlayer,
  connectedPlayers,
  createRoom,
  deleteRoom,
  findByToken,
  getRoom,
  removePlayer,
  sanitizeConfig,
  sanitizeName,
  toView,
  transferHost,
  type PlayerRecord,
  type Room,
} from './rooms';
import type { RoomConfig, Submission } from './shared';

type Ack = (res: any) => void;
const noop: Ack = () => {};
const channel = (code: string) => `room:${code}`;
const ALLOWED_REACTIONS = new Set(['😍', '😂', '😳', '🤮', '😭']);

// ---------- helpers ----------

export function broadcast(io: Server, room: Room) {
  // One redacted snapshot PER player, never a shared one.
  for (const p of room.players.values()) {
    if (p.socketId) io.to(p.socketId).emit('room:state', toView(room, p.id));
  }
}

function scheduleCleanupIfEmpty(room: Room) {
  if (connectedPlayers(room).length > 0) {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    delete room.cleanupTimer;
    return;
  }
  if (room.cleanupTimer) return;
  room.cleanupTimer = setTimeout(() => deleteRoom(room), EMPTY_ROOM_TTL_MS);
}

function attach(socket: Socket, room: Room, player: PlayerRecord) {
  if (player.graceTimer) clearTimeout(player.graceTimer);
  delete player.graceTimer;
  if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
  delete room.cleanupTimer;

  player.socketId = socket.id;
  player.connected = true;
  player.lastSeen = Date.now();
  socket.join(channel(room.code));
  socket.data.roomCode = room.code;
  socket.data.playerId = player.id;
}

function detach(socket: Socket) {
  const code = socket.data.roomCode as string | undefined;
  if (code) socket.leave(channel(code));
  socket.data.roomCode = undefined;
  socket.data.playerId = undefined;
}

function ctx(socket: Socket): { room: Room; player: PlayerRecord } | null {
  const room = getRoom(socket.data.roomCode);
  const player = room?.players.get(socket.data.playerId);
  if (!room || !player) return null;
  // Guard against a stale socket (the player rejoined from another tab).
  if (player.socketId !== socket.id) return null;
  return { room, player };
}

function leaveCurrentRoom(io: Server, socket: Socket) {
  const c = ctx(socket);
  detach(socket);
  if (!c) return;
  const { room, player } = c;

  if (room.phase === 'LOBBY') {
    const wasHost = player.isHost;
    removePlayer(room, player.id);
    if (wasHost) transferHost(room);
  } else {
    // Mid-game: keep their record (scores) but they're gone for good.
    player.connected = false;
    player.socketId = null;
    if (player.isHost) transferHost(room);
  }
  scheduleCleanupIfEmpty(room);
  checkProgress(room, () => broadcast(io, room));
  broadcast(io, room);
}

function onGraceExpired(io: Server, code: string, playerId: string) {
  const room = getRoom(code);
  const player = room?.players.get(playerId);
  if (!room || !player || player.connected) return;

  const wasHost = player.isHost;
  if (room.phase === 'LOBBY') removePlayer(room, playerId);
  if (wasHost) transferHost(room);
  scheduleCleanupIfEmpty(room);
  broadcast(io, room);
}

// ---------- registration ----------

export function registerHandlers(io: Server, socket: Socket) {
  // Create a room
  socket.on('room:create', (payload: { name?: string; config?: Partial<RoomConfig> }, ack: Ack = noop) => {
    const name = sanitizeName(payload?.name);
    if (!name) return ack({ ok: false, error: 'Enter a nickname first.' });

    leaveCurrentRoom(io, socket);
    const { room, player } = createRoom(name, payload?.config);
    attach(socket, room, player);
    ack({ ok: true, code: room.code, playerId: player.id, playerToken: player.token });
    broadcast(io, room);
  });

  // Join a room by code
  socket.on('room:join', (payload: { code?: string; name?: string }, ack: Ack = noop) => {
    const name = sanitizeName(payload?.name);
    if (!name) return ack({ ok: false, error: 'Enter a nickname first.' });

    const room = getRoom(payload?.code);
    if (!room) return ack({ ok: false, error: "That room doesn't exist. Check the code." });

    leaveCurrentRoom(io, socket);
    const player = addPlayer(room, name);
    if (!player) return ack({ ok: false, error: 'This room is full.' });

    attach(socket, room, player);
    ack({
      ok: true,
      code: room.code,
      playerId: player.id,
      playerToken: player.token,
      spectator: player.isSpectator,
    });
    broadcast(io, room);
  });

  // Come back after a refresh / dropped connection
  socket.on('room:rejoin', (payload: { code?: string; playerToken?: string }, ack: Ack = noop) => {
    const room = getRoom(payload?.code);
    const player = room && findByToken(room, payload?.playerToken);
    if (!room || !player) return ack({ ok: false, error: 'Session expired. Join again.' });

    attach(socket, room, player);
    ack({ ok: true, code: room.code, playerId: player.id });
    broadcast(io, room);
  });

  // Host: change settings (lobby only)
  socket.on('host:configure', (patch: Partial<RoomConfig>, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (!c.player.isHost) return ack({ ok: false, error: 'Only the host can do that.' });
    if (c.room.phase !== 'LOBBY') return ack({ ok: false, error: 'Game already started.' });

    c.room.config = sanitizeConfig(patch, c.room.config);
    ack({ ok: true });
    broadcast(io, c.room);
  });

  // Host: remove a player
  socket.on('host:kick', (payload: { playerId?: string }, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (!c.player.isHost) return ack({ ok: false, error: 'Only the host can do that.' });

    const target = c.room.players.get(String(payload?.playerId));
    if (!target || target.id === c.player.id)
      return ack({ ok: false, error: 'Player not found.' });

    if (target.socketId) {
      io.to(target.socketId).emit('room:kicked');
      io.sockets.sockets.get(target.socketId)?.leave(channel(c.room.code));
      const s = io.sockets.sockets.get(target.socketId);
      if (s) {
        s.data.roomCode = undefined;
        s.data.playerId = undefined;
      }
    }
    removePlayer(c.room, target.id);
    checkProgress(c.room, () => broadcast(io, c.room));
    ack({ ok: true });
    broadcast(io, c.room);
  });

  // Host: start the game
  socket.on('host:start', (_payload: unknown, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (!c.player.isHost) return ack({ ok: false, error: 'Only the host can do that.' });
    if (c.room.phase !== 'LOBBY') return ack({ ok: false, error: 'Game already started.' });
    if (activePlayers(c.room).length < MIN_PLAYERS_TO_START)
      return ack({ ok: false, error: `Need at least ${MIN_PLAYERS_TO_START} players.` });

    const error = startGame(c.room, () => broadcast(io, c.room));
    if (error) return ack({ ok: false, error });
    ack({ ok: true });
  });

  // A player locks in their answer
  socket.on('step:submit', (value: Submission, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    const error = submitAnswer(c.room, c.player, value, () => broadcast(io, c.room));
    ack(error ? { ok: false, error } : { ok: true });
  });

  // Collection stage: a player hands in their confession / three statements
  socket.on('collect:submit', (input: unknown, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    const error = submitCollect(c.room, c.player, input, () => broadcast(io, c.room));
    ack(error ? { ok: false, error } : { ok: true });
  });

  // Host: next question
  socket.on('host:next', (_payload: unknown, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (!c.player.isHost) return ack({ ok: false, error: 'Only the host can do that.' });
    const error = nextRound(c.room, () => broadcast(io, c.room));
    ack(error ? { ok: false, error } : { ok: true });
  });

  // Host: swap the current question for a fresh one
  socket.on('host:skip', (_payload: unknown, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (!c.player.isHost) return ack({ ok: false, error: 'Only the host can do that.' });
    const error = skipQuestion(c.room, () => broadcast(io, c.room));
    ack(error ? { ok: false, error } : { ok: true });
  });

  // Emoji reactions (ephemeral, not stored)
  socket.on('reaction:send', (payload: { emoji?: string }) => {
    const c = ctx(socket);
    if (!c || !ALLOWED_REACTIONS.has(String(payload?.emoji))) return;
    const now = Date.now();
    if (now - (socket.data.lastReaction ?? 0) < 250) return; // simple rate limit
    socket.data.lastReaction = now;
    io.to(channel(c.room.code)).emit('reaction:broadcast', {
      id: randomUUID(),
      emoji: payload.emoji,
      playerId: c.player.id,
    });
  });

  // Any room member can return a finished game to its lobby.
  socket.on('room:return-to-lobby', (_payload: unknown, ack: Ack = noop) => {
    const c = ctx(socket);
    if (!c) return ack({ ok: false, error: 'Not in a room.' });
    if (c.room.phase === 'LOBBY') {
      ack({ ok: true });
      broadcast(io, c.room);
      return;
    }
    if (c.room.phase !== 'SUMMARY')
      return ack({ ok: false, error: 'The game is not finished yet.' });

    if (c.room.phaseTimer) clearTimeout(c.room.phaseTimer);
    delete c.room.phaseTimer;
    delete c.room.phaseEndsAt;
    delete c.room.lastResult;
    delete c.room.round;
    c.room.phase = 'LOBBY';
    c.room.history = [];
    c.room.scores = Object.fromEntries(
      [...c.room.players.keys()].map((playerId) => [playerId, 0])
    );
    c.room.targetCounts = {};
    c.room.deck = [];
    c.room.deckIndex = 0;
    c.room.totalRounds = 0;
    for (const player of c.room.players.values()) player.isSpectator = false;

    ack({ ok: true });
    broadcast(io, c.room);
  });

  socket.on('room:leave', (_payload: unknown, ack: Ack = noop) => {
    leaveCurrentRoom(io, socket);
    ack({ ok: true });
  });

  // Connection dropped: keep their seat for a grace period
  socket.on('disconnect', () => {
    const room = getRoom(socket.data.roomCode);
    const player = room?.players.get(socket.data.playerId);
    if (!room || !player || player.socketId !== socket.id) return; // already rejoined elsewhere

    player.connected = false;
    player.socketId = null;
    player.lastSeen = Date.now();
    player.graceTimer = setTimeout(() => onGraceExpired(io, room.code, player.id), GRACE_MS);

    scheduleCleanupIfEmpty(room);
    checkProgress(room, () => broadcast(io, room));
    broadcast(io, room);
  });
}
