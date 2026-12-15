import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { POWER_RANKINGS_PATH } from '@pdz/core/route-paths';
import {
  ordinal,
  tournamentLink,
} from '@pdz/features/leagues-home/leagues-home.model';
import { HubSectionComponent } from '@pdz/features/leagues-home/section/hub-section.component';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { AchievementBadgeComponent } from '@pdz/shared/data/achievement/achievement-badge.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import {
  Profile,
  ProfileCurrentSeason,
  ProfileSeason,
  seasonLink,
} from '../profile.model';

type SeasonRow = ProfileSeason & {
  link: unknown[];
  logoSrc: string | undefined;
  league: string;
};

type CurrentRow = SeasonRow & { phaseLabel: string };

type YearGroup = { year: string; heading: string; seasons: SeasonRow[] };

const PHASE_LABELS: Record<ProfileCurrentSeason['phase'], string> = {
  upcoming: 'Upcoming',
  drafting: 'Drafting',
  season: 'In Season',
};

function seasonRow(season: ProfileSeason): SeasonRow {
  return {
    ...season,
    link: seasonLink(season),
    logoSrc: getTeamLogoSrc(season.logo),
    league: season.tournamentName
      ? `${season.leagueName} · ${season.tournamentName}`
      : season.leagueName,
  };
}

function yearOf(season: ProfileSeason): string {
  return season.completedAt
    ? `${new Date(season.completedAt).getFullYear()}`
    : 'Earlier';
}

function headingFor(year: string, seasons: ProfileSeason[]): string {
  const titles = seasons.filter((season) => season.outcome?.champion).length;
  const wins = seasons.reduce(
    (sum, season) => sum + (season.record?.wins ?? 0),
    0,
  );
  const losses = seasons.reduce(
    (sum, season) => sum + (season.record?.losses ?? 0),
    0,
  );
  return [
    year,
    `${seasons.length} ${seasons.length === 1 ? 'season' : 'seasons'}`,
    ...(titles ? [`${titles} ${titles === 1 ? 'title' : 'titles'}`] : []),
    `${wins}–${losses}`,
  ].join(' · ');
}

@Component({
  selector: 'pdz-profile-body',
  imports: [
    RouterLink,
    AchievementBadgeComponent,
    CardComponent,
    ChipComponent,
    HubSectionComponent,
    DisclosureComponent,
    EmptyStateComponent,
    IconComponent,
    RecordComponent,
    TeamComponent,
  ],
  templateUrl: './profile-body.component.html',
  styleUrl: './profile-body.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileBodyComponent {
  readonly profile = input.required<Profile>();
  readonly isYou = input(true);
  readonly profileId = input<string | null | undefined>(null);

  protected readonly ordinal = ordinal;

  protected readonly rankings = computed(() => {
    const profileId = this.profileId();
    if (!profileId) return [];
    return this.profile().rankings.map((ranking) => ({
      ...ranking,
      link: [
        ...tournamentLink(ranking.leagueSlug, ranking.tournamentSlug),
        POWER_RANKINGS_PATH,
        profileId,
      ],
    }));
  });

  protected readonly hasSeasons = computed(
    () => !!this.profile().career.seasons || this.profile().current.length > 0,
  );

  protected readonly current = computed<CurrentRow[]>(() =>
    this.profile().current.map((season) => ({
      ...seasonRow(season),
      phaseLabel: PHASE_LABELS[season.phase],
    })),
  );

  protected readonly years = computed<YearGroup[]>(() => {
    const groups = new Map<string, SeasonRow[]>();
    for (const season of this.profile().completed) {
      const year = yearOf(season);
      const row = seasonRow(season);
      groups.set(year, [...(groups.get(year) ?? []), row]);
    }
    return [...groups].map(([year, seasons]) => ({
      year,
      heading: headingFor(year, seasons),
      seasons,
    }));
  });
}
