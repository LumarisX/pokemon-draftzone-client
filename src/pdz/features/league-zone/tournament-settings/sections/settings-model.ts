import {
  PrizeShare,
  SettingsValue,
  SignUpQuestionValue,
  TIEBREAKER_OPTIONS,
  Tiebreaker,
  defaultTiebreakers,
  withEveryTiebreaker,
} from '../settings-schema';

const DAY = 24 * 60;
const MIN_TURN_SECONDS = 60;
const MOST_SPOTS = 30;

const PENALTY_FACTOR: Record<SettingsValue['skipPenalty'], number> = {
  none: 1,
  'three-quarters': 0.75,
  half: 0.5,
};

export type RangeEdge = 'min' | 'max';

export function moveRange(
  range: { min: number; max: number | null },
  edge: RangeEdge,
  value: number,
): { min: number; max: number | null } {
  if (edge === 'max') return { min: Math.min(range.min, value), max: value };
  return {
    min: value,
    max: range.max === null ? null : Math.max(range.max, value),
  };
}

export type MatchPoints = Pick<
  SettingsValue,
  'pointsWin' | 'pointsDraw' | 'pointsLoss'
>;

const MOST_POINTS = 10;

export function movePoints(
  points: MatchPoints,
  key: keyof MatchPoints,
  value: number,
): MatchPoints {
  const next = Math.min(MOST_POINTS, value);
  const above = (current: number) => Math.max(current, next);
  const below = (current: number) => Math.min(current, next);
  const { pointsWin, pointsDraw, pointsLoss } = points;
  switch (key) {
    case 'pointsWin':
      return {
        pointsWin: next,
        pointsDraw: below(pointsDraw),
        pointsLoss: below(pointsLoss),
      };
    case 'pointsDraw':
      return {
        pointsWin: above(pointsWin),
        pointsDraw: next,
        pointsLoss: below(pointsLoss),
      };
    case 'pointsLoss':
      return {
        pointsWin: above(pointsWin),
        pointsDraw: above(pointsDraw),
        pointsLoss: next,
      };
  }
}

export function usualTiebreakers(mode: SettingsValue['diffMode']) {
  return withEveryTiebreaker(defaultTiebreakers(mode));
}

export function customTiebreakers(value: SettingsValue): boolean {
  return value.tiebreakers.join() !== usualTiebreakers(value.diffMode).join();
}

export function tiebreakerOption(tiebreaker: Tiebreaker) {
  return TIEBREAKER_OPTIONS.find(({ value }) => value === tiebreaker)!;
}

export function endsBeforeStart(start: string, end: string): boolean {
  return !!start && !!end && end < start;
}

export type SpotKind = 'required' | 'open' | 'optional';

export function rosterSpots(value: SettingsValue): SpotKind[] {
  const required = requiredPicks(value);
  const count = Math.min(MOST_SPOTS, Math.max(0, value.draftCountMax ?? 0));
  return Array.from({ length: count }, (_, index) => {
    if (index < required) return 'required';
    return index < value.draftCountMin ? 'open' : 'optional';
  });
}

export function requiredPicks(value: SettingsValue): number {
  return value.tierRequirements.reduce(
    (sum, { required }) => sum + required,
    0,
  );
}

export function shortDuration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes}m`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function skipLengths(
  turnMinutes: number,
  penalty: SettingsValue['skipPenalty'],
): string {
  return [0, 1, 2]
    .map((skips) =>
      Math.max(
        MIN_TURN_SECONDS,
        turnMinutes * 60 * PENALTY_FACTOR[penalty] ** skips,
      ),
    )
    .map(shortDuration)
    .join(', then ');
}

function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function pausedSpans(
  start: string,
  end: string,
): { left: number; width: number }[] {
  if (!start || !end || start === end) return [];
  const from = minuteOfDay(start);
  const until = minuteOfDay(end);
  const spans =
    from < until
      ? [[from, until]]
      : [
          [0, until],
          [from, DAY],
        ];
  return spans
    .filter(([a, b]) => b > a)
    .map(([a, b]) => ({ left: (a / DAY) * 100, width: ((b - a) / DAY) * 100 }));
}

export function hasTierLimits(value: SettingsValue): boolean {
  return value.tierRequirements.some(
    ({ required, max }) => required > 0 || max !== null,
  );
}

export function changedKeys<T extends object>(
  before: T,
  after: T,
): (keyof T)[] {
  return (Object.keys(after) as (keyof T)[]).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
}

export function ordinal(place: number): string {
  const teen = place % 100 > 10 && place % 100 < 14;
  const ending = teen ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th');
  return `${place}${ending}`;
}

function prizeTotal(shares: readonly PrizeShare[]): number {
  return shares.reduce((sum, { percent }) => sum + percent, 0);
}

export function addPrize(shares: readonly PrizeShare[]): PrizeShare[] {
  return [
    ...shares,
    {
      place: shares.length + 1,
      percent: Math.max(0, 100 - prizeTotal(shares)),
    },
  ];
}

export function removePrize(
  shares: readonly PrizeShare[],
  place: number,
): PrizeShare[] {
  return shares
    .filter((share) => share.place !== place)
    .map((share, index) => ({ ...share, place: index + 1 }));
}

export function blankQuestion(id: string): SignUpQuestionValue {
  return {
    id,
    label: '',
    help: '',
    type: 'short',
    options: [],
    required: false,
    maxLength: null,
    dependsOnQuestionId: null,
    dependsOnEquals: '',
    archived: false,
  };
}

function withoutCondition(
  question: SignUpQuestionValue,
  id: string,
): SignUpQuestionValue {
  return question.dependsOnQuestionId === id
    ? { ...question, dependsOnQuestionId: null, dependsOnEquals: '' }
    : question;
}

export function dropQuestion(
  questions: readonly SignUpQuestionValue[],
  id: string,
): SignUpQuestionValue[] {
  return questions
    .filter((question) => question.id !== id)
    .map((question) => withoutCondition(question, id));
}

export function retireQuestion(
  questions: readonly SignUpQuestionValue[],
  id: string,
): SignUpQuestionValue[] {
  return questions.map((question) =>
    question.id === id
      ? {
          ...question,
          archived: true,
          dependsOnQuestionId: null,
          dependsOnEquals: '',
        }
      : withoutCondition(question, id),
  );
}
