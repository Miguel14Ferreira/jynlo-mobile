import type {SessionDetail} from './types';

export declare function publicSessionResultMessage(
  game: Partial<SessionDetail> | null | undefined,
  result: {
    sessionId: number;
    roundId: number;
    scoreA: number | null;
    scoreB: number | null;
  } | null | undefined,
  sessionId: number
): string | null;

export declare function gameRecapMessage(
  game: {
    id: number; sport?: string | null; gameDate?: string | null; place?: string | null; status?: string | null;
    participantCount?: number | null; score?: {a: number; b: number} | null; outcome?: 'A' | 'B' | 'DRAW' | null; goals?: number | null;
  } | null | undefined,
  locale?: string,
  now?: number
): string | null;
