import type { AvatarInfo } from './avatars.ts';
import type { EmoteEvent } from './emotes.ts';

export type Phase = 'waiting' | 'preflop' | 'flop' | 'turn' | 'river' | 'settled';
export type Action = 'fold' | 'check' | 'call' | 'raise';
export type Point = { x: number; y: number };
export type Hand = { score: number; cards: number[]; rank: number; coreCount: number };
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type BotStyle = 'tight' | 'balanced' | 'aggressive' | 'wild';
export type BotProfile = { style: BotStyle; difficulty: BotDifficulty };
export type BlindMode = 'fixed' | 'hands' | 'time';
export type BlindSchedule = {
  mode: 'hands' | 'time';
  every: number;
  baseBb: number;
  level: number;
  nextAt?: number | null;
};
export type Player = {
  id: string;
  userId?: string;
  sessionToken?: string;
  lastSeenAt?: number;
  actionReceipts?: string[];
  ready?: boolean;
  name: string;
  stack: number;
  cards: number[];
  bet: number;
  total: number;
  avatar?: AvatarInfo;
  bot?: BotProfile;
  fold?: boolean;
  kicked?: boolean;
  left?: boolean;
  sittingOut?: boolean;
  shown?: number[];
  acted?: boolean;
  actedAt?: number | null;
};
export type BanVote = {
  targetId: string;
  targetName: string;
  startedBy: string;
  yes: string[];
  no: string[];
  startedAt: number;
  expiresAt: number;
};
export type PublicBanVote = {
  targetUid: string;
  targetName: string;
  yesCount: number;
  noCount: number;
  required: number;
  eligible: number;
  expiresAt: number;
  myVote: 'yes' | 'no' | null;
  canVote: boolean;
};
export type VoteNotice = {
  seq: number;
  kind: 'banned' | 'rejected' | 'expired';
  targetName: string;
  at: number;
};
export type ActiveStreet = Exclude<Phase, 'waiting' | 'settled'>;
export type HandLogEntry = {
  seq: number;
  street: ActiveStreet;
  kind: 'sb' | 'bb' | 'fold' | 'check' | 'call' | 'raise' | 'allin' | 'street';
  actor?: string;
  amount?: number;
  paid?: number;
  cards?: number[];
  auto?: boolean;
};
export type SeatRef = { name: string; uid?: string; seat?: number };
export type Payment = SeatRef & { amount: number };
export type PotAward = { amount: number; eligible: SeatRef[]; awards: Payment[] };
export type HandWinnerSummary = Payment & {
  handName?: string;
};
export type HandShowdownEntry = SeatRef & {
  cards: number[];
  handName: string;
  won: boolean;
};
export type RoomNotice = {
  seq: number;
  text: string;
  at: number;
};
export type HandRecord = {
  hand: number;
  at: number;
  pot: number;
  board: number[];
  reveal: boolean;
  winners: HandWinnerSummary[];
  pots?: PotAward[];
  refunds?: Payment[];
  log?: HandLogEntry[];
  showdown?: HandShowdownEntry[];
  shown?: { name: string; cards: number[] };
};
export type Spectator = {
  id: string;
  name: string;
  avatar?: AvatarInfo;
  wantsToPlay?: boolean;
  userId?: string;
};
export type GameState = {
  league?: { id: string; encounterId: string; participants?: string[] };
  host: string;
  initial: number;
  phase: Phase;
  players: Player[];
  board: number[];
  deck?: number[];
  result: Payment[];
  pots?: PotAward[];
  refunds?: Payment[];
  guided?: boolean;
  turnSeq?: number;
  hand: number;
  dealer: number;
  sbSeat?: number;
  bbSeat?: number;
  turn: number;
  sb: number;
  bb: number;
  blinds?: BlindSchedule | null;
  seconds: number;
  deadline?: number | null;
  botActAt?: number | null;
  botDifficulty?: BotDifficulty;
  nextHandAt?: number | null;
  pausedFor?: number;
  current?: number;
  minRaise?: number;
  reveal?: boolean;
  last?: { seat: number; type: Action; seq: number; auto?: boolean };
  spectators?: Spectator[];
  removed?: string[];
  banned?: string[];
  banVote?: BanVote | null;
  voteCooldowns?: Record<string, number>;
  voteNotice?: VoteNotice | null;
  roomNotice?: RoomNotice | null;
  handLog?: HandLogEntry[];
  history?: HandRecord[];
  statsRecordedHand?: number;
  statsRecordedMatch?: boolean;
  touched?: number;
  emotes?: EmoteEvent[];
};
export type PublicPlayer = Omit<
  Player,
  'id' | 'userId' | 'sessionToken' | 'lastSeenAt' | 'actionReceipts'
> & {
  uid: string;
  self: boolean;
  isHost?: boolean;
  verified?: boolean;
  connected?: boolean;
  hand: Hand | null;
};
export type PublicSpectator = {
  name: string;
  avatar?: AvatarInfo;
  self: boolean;
  wantsToPlay?: boolean;
};
export type PublicState = Omit<
  GameState,
  | 'league'
  | 'host'
  | 'deck'
  | 'players'
  | 'spectators'
  | 'removed'
  | 'banned'
  | 'banVote'
  | 'voteCooldowns'
  | 'statsRecordedHand'
  | 'statsRecordedMatch'
> & {
  leagueId?: string;
  host: boolean;
  role: 'player' | 'spectator';
  players: PublicPlayer[];
  spectators: PublicSpectator[];
  banVote?: PublicBanVote | null;
};
// now = relógio do servidor (ms) para corrigir diferenças de relógio; channel = canal de tempo real da sala.
export type Room = {
  code: string;
  state: PublicState;
  version: number;
  now?: number;
  turnKey?: string;
  myActionReceipts?: string[];
  channel?: string;
};
export type Winners = Payment[];
export type GameOperation =
  | 'create'
  | 'join'
  | 'state'
  | 'start'
  | 'interval'
  | 'remove'
  | 'avatar'
  | 'action'
  | 'emote'
  | 'add_bot'
  | 'vote_kick'
  | 'show_cards'
  | 'rematch'
  | 'sit_out'
  | 'blinds'
  | 'leave'
  | 'sit'
  | 'recover'
  | 'ready'
  | 'want_to_play';
