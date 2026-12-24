import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  LEAGUE_HALL_OF_FAME_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { SupportAskComponent } from '@pdz/features/pages/support/support-ask/support-ask.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { PodiumComponent } from '@pdz/shared/data/podium/podium.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { podiumPlaces } from '../hall-of-fame/final-placements';
import { LeagueManageService } from '../league-manage/league-manage.service';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';
import { getTeamLogoSrc } from '../league.util';
import { formatMilestoneTime } from '../tournament-milestones';
import { TournamentVisibility } from './settings-schema';
import { TournamentSettingsStore } from './tournament-settings.store';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; results: League.FinalResults };

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

@Component({
  selector: 'pdz-final-results-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    ChipComponent,
    EmptyStateComponent,
    FieldComponent,
    IconComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    PageComponent,
    PageHeaderComponent,
    PodiumComponent,
    PokemonComponent,
    RecordComponent,
    SkeletonLayoutComponent,
    SupportAskComponent,
    TeamComponent,
  ],
  templateUrl: './final-results-page.component.html',
  styleUrl: './final-results-page.component.scss',
})
export class FinalResultsPageComponent {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly manage = inject(LeagueManageService);
  private readonly league = inject(LeagueZoneService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<State>({ status: 'loading' });

  protected readonly results = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.results : null;
  });

  protected readonly errorMessage = computed(() => {
    const state = this.state();
    return state.status === 'error' ? state.message : '';
  });

  protected readonly completed = computed(
    () => !!this.results()?.completedAt || this.store.saved().completed,
  );

  protected readonly askAbout = computed(() =>
    isDemoLeague(this.league.leagueSlug())
      ? null
      : this.results()?.completedAt,
  );

  protected readonly completedOn = computed(() => {
    const at = this.results()?.completedAt;
    return at ? formatMilestoneTime(new Date(at)) : null;
  });

  private readonly tournamentBase = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.league.leagueSlug() ?? '',
    'tournaments',
    this.league.tournamentSlug() ?? '',
  ]);

  protected readonly hallOfFameLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.league.leagueSlug() ?? '',
    LEAGUE_HALL_OF_FAME_PATH,
  ]);

  protected readonly rows = computed(() =>
    (this.results()?.results ?? []).map((row) => ({
      ...row,
      logoSrc: getTeamLogoSrc(row.logo),
      link: [...this.tournamentBase(), 'teams', row.teamSlug],
    })),
  );

  protected readonly hasCrowd = computed(() => this.rows().some((row) => row.crowd));

  protected readonly places = computed(() =>
    podiumPlaces(this.results()?.results ?? [], (teamSlug) => [
      ...this.tournamentBase(),
      'teams',
      teamSlug,
    ]),
  );

  protected readonly unresolved = computed(() =>
    (this.results()?.unresolved ?? []).map((matchup) => ({
      ...matchup,
      link: [...this.tournamentBase(), 'matchups', matchup.slug],
    })),
  );

  protected readonly unresolvedHeading = computed(
    () =>
      `${plural(this.unresolved().length, 'match has', 'matches have')} no result yet.`,
  );

  protected readonly pendingNote = computed(() => {
    const pending = this.results()?.pendingReports ?? 0;
    return pending
      ? `${plural(pending, 'report is', 'reports are')} still waiting for your approval.`
      : null;
  });

  protected readonly stillDrafting = computed(() => {
    const phase = this.results()?.phase;
    return !!phase && phase !== 'matches' && phase !== 'completed';
  });

  protected readonly isPrivate = computed(
    () => this.store.saved().visibility === 'private',
  );

  protected readonly afterComplete = signal<TournamentVisibility>('public');

  protected readonly canComplete = computed(
    () => !this.stillDrafting() && this.unresolved().length === 0,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set({ status: 'loading' });
    this.manage
      .getFinalResults()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (results) => this.state.set({ status: 'ready', results }),
        error: (err) =>
          this.state.set({
            status: 'error',
            message: apiErrorMessage(err, 'The final results did not load.'),
          }),
      });
  }

  protected async complete(): Promise<void> {
    const confirmed = await this.dialog.confirm('Complete this tournament?', {
      message: 'Placements become final. A completed tournament cannot be reopened.',
      confirmLabel: 'Complete Tournament',
    });
    if (!confirmed) return;
    this.store
      .completeTournament(this.isPrivate() ? this.afterComplete() : undefined)
      .subscribe({
      next: () => this.load(),
      error: () => {
        this.toast.error(this.store.saveError() ?? 'Could not complete the tournament.');
        this.load();
      },
    });
  }
}
