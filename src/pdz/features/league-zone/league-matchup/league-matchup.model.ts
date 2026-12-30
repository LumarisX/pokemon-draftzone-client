import { League } from '../league.interface';

export type MatchupSideKey = 'side1' | 'side2';

export type MatchupOutcome =
  | MatchupSideKey
  | 'draw'
  | 'side1ffw'
  | 'side2ffw'
  | 'dffl';

export type MatchupSideDetail = {
  id: string;
  slug: string;
  name: string;
  coach: string;
  logo?: string;
  score: number;
  draft: { id: string; capt?: { tera?: boolean } }[];
  coachId: string;
  timezone?: string;
  discordName?: string;
  paste?: string;
};

export type MatchupKoRef = { team: MatchupSideKey; pokemon: string };

export type MatchupKo = {
  victim: MatchupKoRef;
  attacker?: MatchupKoRef;
  indirect: boolean;
  note?: string;
};

export type MatchupGame = {
  link?: string;
  team1: { team: League.MatchTeamStats; score: number; winner: boolean };
  team2: { team: League.MatchTeamStats; score: number; winner: boolean };
  kos?: MatchupKo[];
};

export type MatchupViewer = {
  side: MatchupSideKey | null;
  isOrganizer: boolean;
  chatEnabled: boolean;
  coachReportingEnabled: boolean;
  canChat: boolean;
  canReport: boolean;
  canReview: boolean;
  canApprove?: boolean;
  canDispute?: boolean;
  opponentApproval?: boolean;
  requireReplays?: boolean;
  canSchedule: boolean;
};

export type MatchupReport = {
  submittedByName: string;
  submittedAt: string;
  teamId?: string;
  score: { team1: number; team2: number };
  winner?: MatchupSideKey | 'draw';
  forfeit?: boolean;
  notes?: string;
  side1Paste?: string;
  side2Paste?: string;
  reviewer?: League.ReportReviewer | null;
  dispute?: League.ReportDispute | null;
  matches: MatchupGame[];
};

export type MatchupDetail = {
  id: string;
  slug: string;
  team1: MatchupSideDetail;
  team2: MatchupSideDetail;
  matches: MatchupGame[];
  score: { team1: number; team2: number };
  winner?: MatchupOutcome;
  forfeit: boolean;
  forfeitReason?: string;
  status?: 'pending' | 'approved';
  label?: string;
  notes?: string;
  scheduledDate?: string;
  deadline?: string | null;
  late?: boolean;
  stage: { id: string; slug: string; name: string };
  round: { name: string; matchDeadline?: string } | null;
  viewer: MatchupViewer;
  report?: MatchupReport;
};

export type MatchupReportPayload = {
  score?: { team1: number; team2: number };
  winner?: MatchupSideKey | 'draw';
  forfeit?: boolean;
  notes?: string;
  reason?: string;
  side1Paste?: string;
  side2Paste?: string;
  matches: {
    link?: string;
    winner: MatchupSideKey | 'draw';
    team1: { score: number; pokemon: Record<string, League.MatchPokemonStats> };
    team2: { score: number; pokemon: Record<string, League.MatchPokemonStats> };
    kos?: MatchupKo[];
  }[];
};
