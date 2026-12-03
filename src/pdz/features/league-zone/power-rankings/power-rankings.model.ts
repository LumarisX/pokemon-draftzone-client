import { Pokemon } from '@pdz/core/utils/pokemon';
import {
  Coverage,
  MoveChart,
  Summary,
  TypeChart,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import {
  GRADE_LETTERS,
  gradeColor,
  GradeLetter,
  gradeFrom,
  gradeLetter,
  gradeModifier,
} from '@pdz/shared/data/grade/grade';

export const RANKING_FACTORS = [
  { key: 'speed', label: 'Speed Control' },
  { key: 'hazards', label: 'Hazards & Removal' },
  { key: 'defense', label: 'Defensive Typing' },
  { key: 'coverage', label: 'Coverage' },
  { key: 'wincons', label: 'Win Conditions' },
] as const;

export type RankingFactor = (typeof RANKING_FACTORS)[number]['key'];

export type FactorScores = Partial<Record<RankingFactor, number>>;

export const NOTE_MAX_LENGTH = 500;
export const MIN_BALLOTS = 5;

export type RankingPool = {
  id: string;
  slug: string;
  name: string;
  open: boolean;
};

export type RankingTeam = {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
  coach: string | null;
  pool: string;
  own: boolean;
  roster: Pokemon[];
};

export type TeamCrowd = {
  team: string;
  ballots: number;
  mean: number | null;
  median: number | null;
  distribution: number[];
  factors: FactorScores;
  rank: number | null;
};

export type BallotGrade = {
  team: string;
  grade: number | null;
  order: number;
  factors?: FactorScores;
  note?: string;
};

export type PowerRankings = {
  pools: RankingPool[];
  teams: RankingTeam[];
  crowd: TeamCrowd[];
  cutoff: string | null;
  preseason: {
    cutoff: string;
    takenAt: string;
    teams: (TeamCrowd & { pool: string; roster: string[] })[];
  } | null;
  ballot: { grades: BallotGrade[]; updatedAt: string | null } | null;
};

export type SharedBallot = {
  profileId: string;
  displayName: string;
  isYou: boolean;
  private: boolean;
  pools: RankingPool[];
  teams: RankingTeam[];
  ballot: { grades: BallotGrade[]; updatedAt: string | null } | null;
};

export type TeamAnalysis = {
  team: string;
  summary: Summary;
  typechart: TypeChart;
  movechart: MoveChart;
  coverage: Coverage;
};

export type BoardRow = {
  letter: GradeLetter;
  teams: RankingTeam[];
};

export function boardRows(
  teams: readonly RankingTeam[],
  grades: readonly BallotGrade[],
): { rows: BoardRow[]; ungraded: RankingTeam[] } {
  const byTeam = new Map(grades.map((grade) => [grade.team, grade]));
  const rows = GRADE_LETTERS.map(
    (letter): BoardRow => ({ letter, teams: [] }),
  );
  const ungraded: RankingTeam[] = [];
  for (const team of teams) {
    const grade = byTeam.get(team.id)?.grade ?? null;
    if (grade === null) ungraded.push(team);
    else
      rows.find((row) => row.letter === gradeLetter(grade))!.teams.push(team);
  }
  for (const row of rows)
    row.teams.sort(
      (a, b) => byTeam.get(a.id)!.order - byTeam.get(b.id)!.order,
    );
  return { rows, ungraded };
}

export function placeTeam(
  grades: readonly BallotGrade[],
  teamId: string,
  letter: GradeLetter | null,
  before: string | null,
): BallotGrade[] {
  const current = grades.find((grade) => grade.team === teamId);
  const ordered = grades
    .filter((grade) => grade.team !== teamId)
    .sort(byPlace);

  if (letter) {
    const moved: BallotGrade = {
      ...current,
      team: teamId,
      order: 0,
      grade: gradeFrom(
        letter,
        current?.grade != null ? gradeModifier(current.grade) : 0,
      ),
    };
    const target = before
      ? ordered.findIndex((grade) => grade.team === before)
      : -1;
    ordered.splice(target >= 0 ? target : endOfLetter(ordered, letter), 0, moved);
  } else if (current && hasNotes(current)) {
    ordered.push({ ...current, grade: null });
  }

  return ordered.map((grade, order) => ({ ...grade, order }));
}

function letterRank(grade: number | null): number {
  return grade === null
    ? GRADE_LETTERS.length
    : GRADE_LETTERS.indexOf(gradeLetter(grade));
}

function hasNotes(grade: BallotGrade): boolean {
  return (
    Object.keys(grade.factors ?? {}).length > 0 || !!grade.note?.trim()
  );
}

function endOfLetter(ordered: readonly BallotGrade[], letter: GradeLetter) {
  const rank = GRADE_LETTERS.indexOf(letter);
  const after = ordered.findIndex((grade) => letterRank(grade.grade) > rank);
  return after >= 0 ? after : ordered.length;
}

function byPlace(a: BallotGrade, b: BallotGrade): number {
  return letterRank(a.grade) - letterRank(b.grade) || a.order - b.order;
}

export function setGrade(
  grades: readonly BallotGrade[],
  teamId: string,
  grade: number | null,
): BallotGrade[] {
  if (grade === null) return placeTeam(grades, teamId, null, null);
  const current = grades.find((entry) => entry.team === teamId);
  if (current?.grade != null && gradeLetter(current.grade) === gradeLetter(grade))
    return grades.map((entry) =>
      entry.team === teamId ? { ...entry, grade } : entry,
    );
  return placeTeam(grades, teamId, gradeLetter(grade), null).map((entry) =>
    entry.team === teamId ? { ...entry, grade } : entry,
  );
}

export function updateGrade(
  grades: readonly BallotGrade[],
  teamId: string,
  change: Partial<Pick<BallotGrade, 'factors' | 'note'>>,
): BallotGrade[] {
  if (!grades.some((entry) => entry.team === teamId))
    return [
      ...grades,
      { team: teamId, grade: null, order: grades.length, ...change },
    ];
  return grades.map((entry) =>
    entry.team === teamId ? { ...entry, ...change } : entry,
  );
}

export function crowdOrder(
  teams: readonly RankingTeam[],
  crowd: readonly TeamCrowd[],
): { team: RankingTeam; crowd: TeamCrowd | null }[] {
  const byTeam = new Map(crowd.map((row) => [row.team, row]));
  return teams
    .map((team) => ({ team, crowd: byTeam.get(team.id) ?? null }))
    .sort((a, b) => {
      const left = a.crowd;
      const right = b.crowd;
      if (left?.rank != null && right?.rank != null)
        return left.rank - right.rank;
      if (left?.rank != null) return -1;
      if (right?.rank != null) return 1;
      return (right?.mean ?? -1) - (left?.mean ?? -1);
    });
}

export function letterCounts(distribution: readonly number[]): {
  letter: GradeLetter;
  count: number;
}[] {
  return GRADE_LETTERS.map((letter) => ({
    letter,
    count: distribution.reduce(
      (sum, count, grade) =>
        gradeLetter(grade) === letter ? sum + count : sum,
      0,
    ),
  }));
}

export type SpreadSegment = {
  letter: GradeLetter;
  count: number;
  share: number;
  fill: string | null;
};

export function gradeSpread(distribution: readonly number[]): SpreadSegment[] {
  const counts = letterCounts(distribution).filter((entry) => entry.count);
  const total = counts.reduce((sum, entry) => sum + entry.count, 0);
  return counts.map((entry) => ({
    ...entry,
    share: entry.count / total,
    fill: gradeColor(gradeFrom(entry.letter)),
  }));
}
