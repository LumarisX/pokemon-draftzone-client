import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEMO_STAGES,
  DEMO_VIEWS,
  DemoViewKey,
  stageHasPage,
} from './demo-league';
import {
  DEMO_TOURS,
  DEMO_TOUR_VIEW,
  DemoTourKey,
  isAtTourStep,
  tourPlaceFromUrl,
  tourStepLink,
} from './demo-tours';

const ROOT = join(process.cwd(), 'src/pdz/features');
const templates = (readdirSync(ROOT, { recursive: true }) as string[])
  .filter((file) => /\.(html|component\.ts)$/.test(file))
  .map((file) => readFileSync(join(ROOT, file), 'utf8'))
  .join('\n');
const steps = (Object.keys(DEMO_TOURS) as DemoTourKey[]).flatMap((tour) =>
  DEMO_TOURS[tour].map((step, index) => ({ tour, index, step })),
);

function recorded(view: DemoViewKey, stage: string): Record<string, unknown> {
  const { files } = DEMO_VIEWS.find(({ key }) => key === view)!;
  return JSON.parse(
    readFileSync(
      join(process.cwd(), 'src/assets/demo', files, `${stage}.json`),
      'utf8',
    ),
  ).responses;
}

describe('demo tours', () => {
  it.each(steps)('$tour.$index points at something real', ({ tour, step }) => {
    const match = /^match-(week-.+|final|semifinal-.+)$/.exec(step.target);
    if (match) {
      expect(templates).toContain("'match-' + match.slug");
      expect(recorded(DEMO_TOUR_VIEW[tour], step.stage!)).toHaveProperty([
        `matchups/${match[1]}`,
      ]);
      return;
    }
    for (const name of [step.target, step.fallback ?? step.target]) {
      const marked =
        templates.includes(`data-tour="${name}"`) ||
        new RegExp(`\\[attr\\.data-tour\\]="[^"]*'${name}'`).test(templates);
      expect([name, marked]).toEqual([name, true]);
    }
  });

  it.each(steps)('$tour.$index opens a recorded page', ({ tour, step }) => {
    if (step.stage)
      expect(stageHasPage(step.stage, step.page, DEMO_TOUR_VIEW[tour])).toBe(
        true,
      );
    const [area, slug] = step.page.split('/');
    if (step.stage && (area === 'teams' || area === 'matchups'))
      expect(recorded(DEMO_TOUR_VIEW[tour], step.stage)).toHaveProperty([
        `${area}/${slug}`,
      ]);
  });

  it.each(steps)('$tour.$index is short', ({ step }) => {
    expect(step.text.split(' ').length).toBeLessThanOrEqual(10);
    expect(step.text).not.toMatch(/[;·]/);
  });

  it('visits the stages in order', () => {
    const order = DEMO_STAGES.map(({ key }) => key);
    for (const tour of Object.values(DEMO_TOURS)) {
      const visited = tour.flatMap(({ stage }) =>
        stage ? [order.indexOf(stage)] : [],
      );
      expect(visited).toEqual([...visited].sort((a, b) => a - b));
    }
  });

  it('reads its place from the address', () => {
    expect(tourPlaceFromUrl('/demo/leagues/draft?tour=new.4')).toEqual({
      tour: 'new',
      index: 3,
    });
    for (const bad of ['new.0', 'new.99', 'new', 'other.1', ''])
      expect(tourPlaceFromUrl(`/demo/leagues/draft?tour=${bad}`)).toBeNull();
    expect(tourPlaceFromUrl('/leagues/pdbl?tour=new.1')).toBeNull();
  });

  it('runs only on the page of its step', () => {
    const place = { tour: 'new', index: 11 } as const;
    expect(isAtTourStep('/demo/leagues/hall-of-fame?tour=new.12', place)).toBe(
      true,
    );
    expect(
      isAtTourStep('/demo/organizer/hall-of-fame?tour=new.12', place),
    ).toBe(false);
    expect(isAtTourStep('/demo/leagues/finished?tour=new.12', place)).toBe(
      false,
    );
    expect(tourStepLink(place)).toEqual({
      path: ['/', 'leagues', 'demo-league', 'hall-of-fame'],
      queryParams: { tour: 'new.12' },
    });
  });
});
