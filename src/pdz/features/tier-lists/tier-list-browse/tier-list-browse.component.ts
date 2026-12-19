import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  scan,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { AuthService } from '@pdz/core/services/auth0.service';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { PokemonSearchComponent } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TierListCardComponent } from '../tier-list-card/tier-list-card.component';
import {
  TierListBrowseResult,
  TierListService,
  TierListSort,
  TierListSummary,
} from '../tier-list.service';

const PAGE_SIZE = 24;

const SORT_OPTIONS: { value: TierListSort; label: string }[] = [
  { value: 'updated', label: 'Recently Updated' },
  { value: 'uses', label: 'Most Used' },
  { value: 'forks', label: 'Most Copied' },
  { value: 'name', label: 'Name' },
];

type Criteria = {
  query: string;
  format: string;
  ruleset: string;
  pokemon: string;
  official: boolean;
  sort: TierListSort;
};

type Results = {
  lists: TierListSummary[];
  total: number;
  loading: boolean;
  failed: boolean;
};

function pokemonFrom(id: string | null): { id: string; name: string } | null {
  return id ? { id, name: getNameByPid(id) } : null;
}

function sortFrom(value: string | null): TierListSort {
  return SORT_OPTIONS.find((option) => option.value === value)?.value ?? 'updated';
}

@Component({
  selector: 'pdz-tier-list-browse',
  imports: [
    FormsModule,
    RouterLink,
    ButtonComponent,
    CheckComponent,
    ChipComponent,
    ChoiceDirective,
    EmptyStateComponent,
    FieldComponent,
    FormatSelectComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    PokemonSearchComponent,
    RulesetSelectComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
    TierListCardComponent,
  ],
  templateUrl: './tier-list-browse.component.html',
  styleUrl: './tier-list-browse.component.scss',
})
export class TierListBrowseComponent {
  private readonly tierListService = inject(TierListService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly tierListPath = TIER_LIST_PATH;

  private readonly params = this.route.snapshot.queryParamMap;
  protected readonly query = signal(this.params.get('q') ?? '');
  protected readonly format = signal(this.params.get('format') ?? '');
  protected readonly ruleset = signal(this.params.get('ruleset') ?? '');
  protected readonly pokemon = signal(pokemonFrom(this.params.get('pokemon')));
  protected readonly official = signal(this.params.get('official') === 'true');
  protected readonly sort = signal(sortFrom(this.params.get('sort')));
  protected readonly page = signal(0);
  private readonly retry = signal(0);
  private readonly page$ = toObservable(this.page);

  protected readonly sortOptions = SORT_OPTIONS;

  protected readonly isAuthenticated = toSignal(
    this.authService.isAuthenticated$,
    { initialValue: false },
  );

  private readonly criteria = computed<Criteria & { retry: number }>(() => ({
    query: this.query().trim(),
    format: this.format(),
    ruleset: this.ruleset(),
    pokemon: this.pokemon()?.id ?? '',
    official: this.official(),
    sort: this.sort(),
    retry: this.retry(),
  }));

  protected readonly hasFilters = computed(() => {
    const criteria = this.criteria();
    return (
      !!criteria.query ||
      !!criteria.format ||
      !!criteria.ruleset ||
      !!criteria.pokemon ||
      criteria.official
    );
  });

  protected readonly results = toSignal(
    toObservable(this.criteria).pipe(
      debounceTime(250),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      tap((criteria) => this.remember(criteria)),
      switchMap((criteria) =>
        this.page$.pipe(
          startWith(0),
          distinctUntilChanged(),
          switchMap((page) =>
            this.tierListService
              .browse({
                scope: 'public',
                q: criteria.query || undefined,
                format: criteria.format || undefined,
                ruleset: criteria.ruleset || undefined,
                pokemon: criteria.pokemon || undefined,
                official: criteria.official ? 'true' : undefined,
                featuredFirst: 'true',
                sort: criteria.sort,
                limit: PAGE_SIZE,
                skip: page * PAGE_SIZE,
              })
              .pipe(
                map((result) => ({ page, result, failed: false })),
                catchError(() =>
                  of({
                    page,
                    result: null as TierListBrowseResult | null,
                    failed: true,
                  }),
                ),
                startWith({ page, result: null, failed: false, loading: true }),
              ),
          ),
          scan(
            (acc: Results, step) => {
              if ('loading' in step)
                return { ...acc, loading: true, failed: false };
              if (step.failed || !step.result)
                return { ...acc, loading: false, failed: true };
              const lists =
                step.page === 0
                  ? step.result.tierLists
                  : [...acc.lists, ...step.result.tierLists];
              return {
                lists,
                total: step.result.total,
                loading: false,
                failed: false,
              };
            },
            { lists: [], total: 0, loading: true, failed: false } as Results,
          ),
        ),
      ),
    ),
    { initialValue: { lists: [], total: 0, loading: true, failed: false } as Results },
  );

  protected readonly canLoadMore = computed(() => {
    const results = this.results();
    return !results.loading && results.lists.length < results.total;
  });

  private remember(criteria: Criteria): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: criteria.query || null,
        format: criteria.format || null,
        ruleset: criteria.ruleset || null,
        pokemon: criteria.pokemon || null,
        official: criteria.official ? 'true' : null,
        sort: criteria.sort === 'updated' ? null : criteria.sort,
      },
      replaceUrl: true,
    });
  }

  protected setFilter(apply: () => void): void {
    this.page.set(0);
    apply();
  }

  protected setPokemon(pokemon: DraftPokemon): void {
    this.setFilter(() => this.pokemon.set({ id: pokemon.id, name: pokemon.name }));
  }

  protected clearFilters(): void {
    this.setFilter(() => {
      this.query.set('');
      this.format.set('');
      this.ruleset.set('');
      this.pokemon.set(null);
      this.official.set(false);
    });
  }

  protected loadMore(): void {
    this.page.update((page) => page + 1);
  }

  protected reload(): void {
    this.page.set(0);
    this.retry.update((value) => value + 1);
  }
}
