import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent, ChipTone } from '@pdz/shared/data/chip/chip.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { PokemonSearchComponent } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { FieldHintDirective } from '@pdz/shared/inputs/field/field-message.directive';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import {
  ImportPreview,
  LayoutId,
  LeagueTier,
  MatchOption,
  MatchStatus,
  TierListMeta,
  TierPokemon,
} from '../tier-list.model';
import { injectPlannerReturn } from '../planner-return';
import { TierListEditGate } from '../tier-list-edit-gate.service';
import { tierListBase } from '../tier-list-links';
import { confirmDraftRulesUnlock } from '../tier-list-lock';
import { TierListService } from '../tier-list.service';
import {
  allRows,
  ImportRow,
  initialResolutions,
  initialTiers,
  mergePayload,
  placements,
  rememberedChoices,
  replacePayload,
  reservedTierNames,
  Resolution,
  TierDraft,
} from './import-plan';

type Source = 'paste' | 'file' | 'link';
type Mode = 'replace' | 'merge';

type Target = {
  name: string;
  format: string;
  ruleset: string;
  tiers: LeagueTier[];
  banned: TierPokemon[];
};

const STATUS_LABEL: Record<MatchStatus, string> = {
  matched: 'Matched',
  suggested: 'Did You Mean',
  ambiguous: 'Which One',
  'not-in-ruleset': 'Not in Ruleset',
  unmatched: 'No Match',
};

const STATUS_TONE: Record<MatchStatus, ChipTone> = {
  matched: 'success',
  suggested: 'info',
  ambiguous: 'warning',
  'not-in-ruleset': 'danger',
  unmatched: 'danger',
};

@Component({
  selector: 'pdz-tier-list-import',
  imports: [
    FormsModule,
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChipComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ChoiceDirective,
    EmptyStateComponent,
    FieldComponent,
    FieldHintDirective,
    FormatSelectComponent,
    HelpComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    PokemonComponent,
    PokemonSearchComponent,
    RulesetLabelPipe,
    RulesetSelectComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './tier-list-import.component.html',
  styleUrl: './tier-list-import.component.scss',
})
export class TierListImportComponent implements OnInit {
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly league = inject(LeagueZoneService);
  private readonly dialogs = inject(DialogService);

  protected readonly planner = injectPlannerReturn();
  protected readonly path = TIER_LIST_PATH;
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly statusTone = STATUS_TONE;

  private readonly routedSlug = this.route.snapshot.paramMap.get('tierListSlug');
  protected readonly inTournament = !!this.league.tournamentSlug();
  protected readonly intoExisting = !!this.routedSlug || this.inTournament;

  private readonly gate = inject(TierListEditGate);
  private readonly meta = signal<TierListMeta | null>(null);
  protected readonly target = signal<Target | null>(null);
  protected readonly targetFailed = signal(false);

  protected readonly source = signal<Source>('paste');
  protected readonly text = signal('');
  protected readonly url = signal('');
  protected readonly fileName = signal('');
  protected readonly format = signal(this.planner?.format ?? '');
  protected readonly ruleset = signal(this.planner?.ruleset ?? '');

  protected readonly reading = signal(false);
  protected readonly readError = signal<string | null>(null);
  protected readonly preview = signal<ImportPreview | null>(null);
  protected readonly tiers = signal<TierDraft[]>([]);
  protected readonly resolutions = signal(new Map<string, Resolution>());
  protected readonly duplicateWinners = signal(new Map<string, number>());
  protected readonly remember = signal(true);
  protected readonly showMatched = signal(false);

  protected readonly listName = signal('');
  protected readonly mode = signal<Mode>('replace');
  protected readonly applying = signal(false);

  protected readonly backLink = computed(() => {
    if (this.intoExisting)
      return this.router.createUrlTree(
        [...tierListBase(this.league, this.meta()?.slug ?? this.routedSlug), 'edit'],
        { queryParams: this.planner?.params },
      );
    return this.planner?.back ?? ['/', TIER_LIST_PATH, 'new'];
  });

  protected readonly backLabel = this.intoExisting
    ? 'Editor'
    : this.planner
      ? 'Planner'
      : 'New Tier List';

  protected readonly canRead = computed(() => {
    const hasInput =
      this.source() === 'link' ? !!this.url().trim() : !!this.text().trim();
    const hasRules = this.intoExisting
      ? !!this.target()
      : !!this.format() && !!this.ruleset();
    return hasInput && hasRules && !this.reading();
  });

  protected readonly rows = computed(() => {
    const preview = this.preview();
    return preview ? allRows(preview) : [];
  });

  protected readonly needsAttention = computed(() => {
    const resolutions = this.resolutions();
    const tiers = this.tiers();
    return this.rows().filter(
      (row) =>
        row.entry.match.status !== 'matched' &&
        !tiers[row.tierIndex]?.skip &&
        resolutions.get(row.key) === null,
    );
  });

  protected readonly handled = computed(() => {
    const resolutions = this.resolutions();
    return this.rows().filter(
      (row) =>
        row.entry.match.status !== 'matched' && resolutions.get(row.key) !== null,
    );
  });

  protected readonly matchedRows = computed(() =>
    this.rows().filter((row) => row.entry.match.status === 'matched'),
  );

  protected readonly plan = computed(() => {
    const preview = this.preview();
    if (!preview) return { placed: [], skipped: [] };
    return placements(preview, this.tiers(), this.resolutions(), this.duplicateWinners());
  });

  protected readonly planSummary = computed(() => {
    const { placed, skipped } = this.plan();
    const base = `${placed.length} Pokémon will be placed`;
    return skipped.length ? `${base}, ${skipped.length} skipped` : base;
  });

  protected readonly tierCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const pokemon of this.plan().placed)
      counts.set(pokemon.tierIndex, (counts.get(pokemon.tierIndex) ?? 0) + 1);
    return counts;
  });

  protected readonly reservedNames = computed(() => reservedTierNames(this.tiers()));

  protected readonly canApply = computed(
    () =>
      !this.applying() &&
      this.plan().placed.length > 0 &&
      !this.reservedNames().length &&
      (this.intoExisting || !!this.listName().trim()),
  );

  ngOnInit(): void {
    if (!this.intoExisting) return;
    this.loadTarget();
  }

  protected loadTarget(): void {
    this.targetFailed.set(false);
    this.tierLists.getTierListEdit().subscribe({
      next: (view) => {
        this.meta.set(view.meta ?? null);
        this.target.set({
          name: view.name ?? 'Tier List',
          format: view.format ?? '',
          ruleset: view.ruleset ?? '',
          tiers: view.tierList,
          banned: view.banned ?? [],
        });
      },
      error: () => this.targetFailed.set(true),
    });
  }

  protected onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.fileName.set(file.name);
    const reader = new FileReader();
    reader.onload = () => this.text.set(String(reader.result ?? ''));
    reader.readAsText(file);
  }

  protected read(layout?: LayoutId): void {
    if (!this.canRead() && !layout) return;
    const target = this.target();
    this.reading.set(true);
    this.readError.set(null);
    this.tierLists
      .previewImport({
        ...(this.source() === 'link' ? { url: this.url().trim() } : { text: this.text() }),
        format: target?.format ?? this.format(),
        ruleset: target?.ruleset ?? this.ruleset(),
        ...(layout && { layout }),
      })
      .subscribe({
        next: (preview) => {
          this.reading.set(false);
          this.preview.set(preview);
          this.tiers.set(initialTiers(preview));
          this.resolutions.set(initialResolutions(preview));
          this.duplicateWinners.set(
            new Map(preview.duplicates.map((duplicate) => [duplicate.pokemonId, duplicate.tiers[0]])),
          );
          if (!this.listName()) this.listName.set(this.suggestedName());
        },
        error: (err) => {
          this.reading.set(false);
          this.readError.set(apiErrorMessage(err, "Couldn't read that sheet."));
        },
      });
  }

  private suggestedName(): string {
    const file = this.fileName().replace(/\.[^.]+$/, '');
    return file || 'Imported Tier List';
  }

  protected resolve(row: ImportRow, resolution: Resolution): void {
    this.resolutions.update((current) => new Map(current).set(row.key, resolution));
  }

  protected pick(row: ImportRow, pokemon: DraftPokemon): void {
    this.resolve(row, [{ id: pokemon.id, name: pokemon.name }]);
  }

  protected resolutionOf(row: ImportRow): Resolution {
    return this.resolutions().get(row.key) ?? null;
  }

  protected chosenNames(row: ImportRow): string {
    const resolution = this.resolutionOf(row);
    if (!resolution) return '';
    if (resolution === 'skip') return 'Skipped';
    return resolution.map((option) => option.name).join(', ');
  }

  protected updateTier(index: number, patch: Partial<TierDraft>): void {
    this.tiers.update((tiers) =>
      tiers.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)),
    );
  }

  protected setWinner(pokemonId: string, tierIndex: number): void {
    this.duplicateWinners.update((current) => new Map(current).set(pokemonId, tierIndex));
  }

  protected optionsFor(row: ImportRow): MatchOption[] {
    const match = row.entry.match;
    return match.options?.length ? match.options : match.pokemon;
  }

  protected startOver(): void {
    this.preview.set(null);
    this.readError.set(null);
  }

  protected async apply(): Promise<void> {
    const preview = this.preview();
    if (!preview || !this.canApply()) return;
    const { placed, skipped } = this.plan();
    const target = this.target();
    const unlocked = !!this.meta()?.locked;
    if (unlocked && !(await confirmDraftRulesUnlock(this.dialogs))) return;
    this.applying.set(true);

    const remembered = this.remember() ? rememberedChoices(preview, this.resolutions()) : [];
    if (remembered.length)
      this.tierLists.rememberNames(remembered).subscribe({ error: () => undefined });

    const done = (slug: string | null) => {
      this.applying.set(false);
      this.toasts.show({
        title: 'Import Complete',
        message: skipped.length
          ? `${placed.length} Pokémon placed. Skipped: ${skipped.slice(0, 8).join(', ')}${skipped.length > 8 ? ` and ${skipped.length - 8} more` : ''}.`
          : `${placed.length} Pokémon placed.`,
        tone: skipped.length ? 'warning' : 'success',
      });
      if (!slug) return;
      if (this.planner && !target) {
        this.planner.finish(slug);
        return;
      }
      this.router.navigate([...tierListBase(this.league, slug), 'edit'], {
        queryParams: this.planner?.params,
      });
    };
    const failed = (err: unknown) => {
      this.applying.set(false);
      this.toasts.error(apiErrorMessage(err, 'Could not save the import.'));
    };

    if (!target) {
      this.tierLists
        .create({
          name: this.listName().trim(),
          format: this.format(),
          ruleset: this.ruleset(),
          ...replacePayload(this.tiers(), placed),
        })
        .subscribe({ next: (created) => done(created.slug), error: failed });
      return;
    }

    const payload =
      this.mode() === 'merge'
        ? mergePayload(this.tiers(), placed, target.tiers, target.banned)
        : replacePayload(this.tiers(), placed, target.tiers);
    try {
      const saved = await this.gate.save(
        this.meta,
        (shared) =>
          this.tierLists.saveTierListEdit(payload, {
            version: this.meta()?.version,
            kind: 'import',
            ...(unlocked && { unlocked }),
            ...(shared && { shared }),
          }),
        { changesContent: true, unlocked, stopAfterUpdate: true },
      );
      if (saved) {
        done(this.meta()?.slug ?? null);
        return;
      }
      this.applying.set(false);
      const meta = this.meta();
      const tournament = meta?.tournament;
      if (tournament && !tournament.behind && (tournament.latestVersion ?? 0) > meta.version)
        this.loadTarget();
    } catch (err) {
      failed(err);
    }
  }
}
