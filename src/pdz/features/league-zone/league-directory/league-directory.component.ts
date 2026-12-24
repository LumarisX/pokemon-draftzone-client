import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { AuthService } from '@pdz/core/services/auth0.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { injectAddLeague } from '@pdz/features/league-zone/dialogs/add-league-dialog/add-league-dialog.component';
import { LeagueCardComponent } from '@pdz/features/league-zone/league-card/league-card.component';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';

const STATUS_FILTERS = ['all', 'signups', 'drafting', 'season'] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number];

function statusFrom(value: string | null): StatusFilter {
  return STATUS_FILTERS.find((status) => status === value) ?? 'all';
}

@Component({
  selector: 'pdz-league-directory',
  imports: [
    FormsModule,
    ButtonComponent,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    LeagueCardComponent,
    PageComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './league-directory.component.html',
  styleUrl: './league-directory.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueDirectoryComponent {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly rulesets = inject(RulesetLabels);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = this.route.snapshot.queryParamMap;

  protected readonly leaguesPath = LEAGUE_ZONE_PATH;
  protected readonly isAuthenticated = toSignal(
    inject(AuthService).isAuthenticated$,
    { initialValue: false },
  );

  protected readonly addLeague = injectAddLeague();

  private loading: Subscription | null = null;

  protected readonly all = signal<League.DirectoryLeague[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly query = signal(this.params.get('q') ?? '');
  protected readonly filter = signal(statusFrom(this.params.get('status')));

  protected readonly leagues = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const filter = this.filter();
    return (this.all() ?? [])
      .filter(
        (league) =>
          filter === 'all' ||
          league.tournaments.some((tournament) => tournament.status === filter),
      )
      .filter(
        (league) =>
          !needle ||
          [
            league.name,
            ...league.tournaments.flatMap((tournament) => [
              tournament.name,
              tournament.format ?? '',
              tournament.ruleset ?? '',
              this.rulesets.label(tournament.ruleset),
              ...(tournament.platforms ?? []),
            ]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(needle),
      );
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.all.set(null);
    this.loading?.unsubscribe();
    this.loading = this.leagueService
      .getDirectory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ leagues }) => this.all.set(leagues),
        error: () => this.failed.set(true),
      });
  }

  protected setFilter(value: StatusFilter | undefined): void {
    this.filter.set(value ?? 'all');
    this.remember();
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.remember();
  }

  protected clearFilters(): void {
    this.query.set('');
    this.filter.set('all');
    this.remember();
  }

  private remember(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: this.query().trim() || null,
        status: this.filter() === 'all' ? null : this.filter(),
      },
      replaceUrl: true,
    });
  }
}
