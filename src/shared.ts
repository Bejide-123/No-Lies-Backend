// types.ts — No Lies! client types
// The UI only ever receives a REDACTED snapshot (RoomView). Other players'
// submissions are never present until the reveal. Screens are pure functions
// of (RoomView, RoomActions).

export type ModeId =
  | 'MOST_LIKELY_TO'
  | 'PREDICT_THE_GROUP'
  | 'WHO_KNOWS_WHO'
  | 'HOT_TAKES'
  | 'WOULD_YOU_RATHER'
  | 'NEVER_HAVE_I_EVER'
  | 'RED_GREEN_FLAG'
  | 'RANK_IT'
  | 'TWO_TRUTHS'
  | 'LIE_DETECTOR'
  | 'WHO_SAID_IT'
  | 'THINK_ALIKE';
// Post-launch: 'ODD_ONE_OUT' | 'COUPLES'

export type Phase =
  | 'LOBBY'
  | 'COLLECT'
  | 'ROUND_INTRO'
  | 'STEP_ACTIVE'
  | 'REVEAL'
  | 'SUMMARY';

export interface CollectInput {
  confession?: string;
  twoTruths?: { statements: string[]; lieIndex: number };
}

export interface CollectView {
  needs: ('WHO_SAID_IT' | 'TWO_TRUTHS')[];
  prompts: { WHO_SAID_IT?: string[]; TWO_TRUTHS?: string[] };
  doneIds: string[];
  mine: {
    confession?: string;
    twoTruths?: { statements: string[]; lieIndex: number };
  };
}

export type ContentLevel = 'GENERAL' | 'MIXED';

export type InputType =
  | 'PICK_PLAYER'
  | 'PICK_OPTION'
  | 'PICK_MANY'
  | 'SCALE'
  | 'TEXT'
  | 'RANK';

export type ScoringRule =
  | 'NONE'
  | 'PREDICT_MAJORITY'
  | 'MATCH_MAJORITY'
  | 'GUESS_AUTHOR'
  | 'CATCH_LIAR'
  | 'MATCH_ONE';

export interface Player {
  id: string;
  name: string;
  color: string; // solid hex used for the avatar circle
  connected: boolean;
  isHost: boolean;
  isSpectator: boolean;
}

export interface RoomConfig {
  modes: ModeId[];
  rounds: number; // 5 | 10 | 15
  stepSeconds: number; // 15 | 30 | 45
  packs: string[]; // e.g. 'campus', 'situationship', 'owambe', 'naija-parents'
  contentLevel: ContentLevel;
}

export interface Step {
  input: InputType;
  prompt: string;
  options?: string[]; // PICK_OPTION, PICK_MANY, RANK
  targetPlayerId?: string; // e.g. whose statements are being judged
  who?: 'ALL' | 'TARGET' | 'OTHERS';
  seconds: number;
}

// What a player can send for a step
export type Submission =
  | { kind: 'PLAYER'; playerId: string }
  | { kind: 'OPTION'; index: number }
  | { kind: 'MANY'; indexes: number[] }
  | { kind: 'SCALE'; value: 1 | 2 | 3 | 4 | 5 }
  | { kind: 'TEXT'; text: string }
  | { kind: 'RANK'; order: number[] }; // option indexes, best first

export interface RoundView {
  index: number; // 0-based
  modeId: ModeId;
  prompt: string;
  scoring: ScoringRule;
  steps: Step[];
  stepIndex: number;
  // Counts/ids only, never what was chosen:
  submittedPlayerIds: string[];
  // Only MY own submission for the current step (so the UI can show "locked in"):
  mySubmission?: Submission;
  targetId?: string;
}

export interface RoundResult {
  roundIndex: number;
  modeId: ModeId;
  prompt: string;
  // key = playerId (PICK_PLAYER) or option index as string (PICK_OPTION)
  tally: Record<string, number>;
  winnerKeys: string[];
  // Per-input extras (present only when relevant):
  votesForMe?: number; // PICK_PLAYER
  scale?: { average: number; distribution: [number, number, number, number, number] };
  rankAverages?: Record<string, number>; // option index -> average position
  texts?: { text: string; authorId?: string }[]; // authorId only when the mode reveals it
  correctKey?: string; // lie / author / answer, for CATCH_LIAR / GUESS_AUTHOR
  scoreDelta: Record<string, number>; // playerId -> points this round
  groups?: { answer: string; playerIds: string[] }[]; // Think Alike: biggest group first
  predictionHits?: string[]; // Predict the Group: players who predicted the winner
  voided?: boolean; // the hot-seat player never answered
  targetId?: string;
  targetAnswer?: string; // Who Knows Who: the real answer
  guesses?: { playerId: string; text: string; correct: boolean }[]; // Who Knows Who
  liar?: { claim: string; honest: boolean; correctIds: string[]; fooledIds: string[] }; // Lie Detector
}

export interface RoomView {
  code: string;
  meId: string; // the viewing player's id
  hostId: string;
  phase: Phase;
  config: RoomConfig;
  players: Player[];
  totalRounds: number;
  round?: RoundView;
  phaseEndsAt?: number; // ms epoch, UI renders the countdown
  scores: Record<string, number>;
  lastResult?: RoundResult; // present during REVEAL
  history: RoundResult[]; // used by SUMMARY and the share card
  reactions?: { id: string; emoji: string; playerId: string }[]; // ephemeral
  collect?: CollectView;
}

// Every callback the screens may call. Components never decide outcomes.
export interface RoomActions {
  onCreateRoom: (name: string, config: RoomConfig) => void;
  onJoinRoom: (code: string, name: string) => void;
  onConfigure: (patch: Partial<RoomConfig>) => void;
  onStart: () => void;
  onSubmit: (value: Submission) => void;
  onNext: () => void;
  onSkip: () => void;
  onKick: (playerId: string) => void;
  onReact: (emoji: string) => void;
  onCopyCode: () => void;
  onShareWhatsApp: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export interface ScreenProps {
  room: RoomView;
  actions: RoomActions;
}