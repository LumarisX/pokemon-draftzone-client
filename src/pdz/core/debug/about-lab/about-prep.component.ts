import {
  ChangeDetectionStrategy,
  Component,
  computed,
  model,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PLANNER_PATH, TOOLS_PATH } from '@pdz/core/route-paths';
import { CoveragechartComponent } from '@pdz/features/drafts/matchup-overview/matchup/coveragechart/coveragechart.component';
import { SpeedchartComponent } from '@pdz/features/drafts/matchup-overview/matchup/speedchart/speedchart.component';
import { OverviewComponent } from '@pdz/features/drafts/matchup-overview/widgets/overview/overview.component';
import { TypechartComponent } from '@pdz/features/drafts/matchup-overview/widgets/typechart/typechart.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { KoRecapComponent } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { SummaryCoreComponent } from '@pdz/shared/widgets/summary-core/summary-core.component';
import {
  PLAN_BUDGET,
  SAMPLE_GAME,
  SAMPLE_PLAN,
  TEAM_NAMES,
} from './about-lab.fixtures';
import { ABOUT_MATCHUP } from './about-matchup.data';

export type Moment = 'draft' | 'match' | 'after';
type Chart = 'speed' | 'types' | 'coverage';

type Pitch = { title: string; text: string };

const SPEED_TIERS = ABOUT_MATCHUP.speedchart.teams
  .flat()
  .reduce((total, pokemon) => total + pokemon.tiers.length, 0);

const CHART_PITCH: Record<Chart, Pitch> = {
  speed: {
    title: `${SPEED_TIERS} Speed Tiers, Already Worked Out`,
    text: 'Choice Scarf, Tailwind, paralysis, stat boosts and more, for every Pokémon on both teams.',
  },
  types: {
    title: 'Every Weakness on Both Teams',
    text: 'Abilities count too. Turn them off, or swap teams, and it updates on the spot.',
  },
  coverage: {
    title: "See What Your Moves Can't Hit",
    text: 'Pick move types for each Pokémon and see how much of the other team they cover.',
  },
};

const MOMENT_PITCH: Record<Exclude<Moment, 'match'>, Pitch> = {
  draft: {
    title: "Know Your Team Before You're on the Clock",
    text: 'Build it against a tier list and budget, and see the whole team laid out as you go.',
  },
  after: {
    title: 'Paste a Replay, Skip the Data Entry',
    text: 'Every KO, and who got it, comes straight from the Showdown replay.',
  },
};

const ACTIONS: Record<Moment, { label: string; link: readonly string[] }> = {
  draft: { label: 'Open the Planner', link: ['/', PLANNER_PATH] },
  match: {
    label: 'Compare Two Teams',
    link: ['/', TOOLS_PATH, 'quick-matchup'],
  },
  after: {
    label: 'Analyze a Replay',
    link: ['/', TOOLS_PATH, 'replay-analyzer'],
  },
};

@Component({
  selector: 'pdz-about-prep',
  imports: [
    ButtonComponent,
    CardComponent,
    CoveragechartComponent,
    KoRecapComponent,
    MeterComponent,
    OverviewComponent,
    PokemonComponent,
    RouterLink,
    SegmentedComponent,
    SegmentedOptionComponent,
    SpeedchartComponent,
    SummaryCoreComponent,
    TypechartComponent,
  ],
  templateUrl: './about-prep.component.html',
  styleUrl: './about-prep.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPrepComponent {
  readonly moment = model<Moment>('match');
  protected readonly chart = signal<Chart>('speed');

  protected readonly pitch = computed(() => {
    const moment = this.moment();
    return moment === 'match'
      ? CHART_PITCH[this.chart()]
      : MOMENT_PITCH[moment];
  });
  protected readonly action = computed(() => ACTIONS[this.moment()]);

  protected readonly matchup = ABOUT_MATCHUP;
  protected readonly plan = SAMPLE_PLAN;
  protected readonly budget = PLAN_BUDGET;
  protected readonly spent = SAMPLE_PLAN.reduce(
    (total, entry) => total + entry.cost,
    0,
  );
  protected readonly game = SAMPLE_GAME;
  protected readonly sideNames = {
    side1: TEAM_NAMES.team1,
    side2: TEAM_NAMES.team2,
  };
}
