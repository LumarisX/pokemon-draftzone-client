import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { StepperComponent } from '@pdz/shared/inputs/stepper/stepper.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import {
  MAX_PICKS,
  MAX_REROLLS,
  MEGA_LABELS,
  MegaRule,
  pickTiers,
  QuickDraftSettings,
  QuickDraftSetup,
  QuickDraftTemplate,
  sameTiers,
  TierCount,
} from '../quick-draft.model';
import { QuickDraftService } from '../quick-draft.service';

const CUSTOM = 'custom';
const DEFAULT_SIZE = 8;

type Choice = number | typeof CUSTOM;
type SetupState = {
  data?: QuickDraftSetup;
  error?: string;
  loading?: boolean;
};

@Component({
  selector: 'pdz-quick-draft-setup',
  imports: [
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    FormatSelectComponent,
    FormsModule,
    RulesetSelectComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
    StepperComponent,
  ],
  templateUrl: './quick-draft-setup.component.html',
  styleUrl: './quick-draft-setup.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickDraftSetupComponent {
  readonly initial = input.required<QuickDraftSettings>();
  readonly heading = input('Settings');
  readonly settingsChange = output<QuickDraftSettings | null>();

  private readonly service = inject(QuickDraftService);

  protected readonly maxPicks = MAX_PICKS;
  protected readonly maxRerolls = MAX_REROLLS;
  protected readonly megaOptions = Object.entries(MEGA_LABELS).map(
    ([value, label]) => ({ value, label }),
  );

  protected readonly ruleset = linkedSignal(() => this.initial().ruleset);
  protected readonly format = linkedSignal(() => this.initial().format);
  protected readonly rerolls = linkedSignal(() => this.initial().rerolls);
  protected readonly megas = linkedSignal(() => this.initial().megas);
  protected readonly choice = signal<Choice>(DEFAULT_SIZE);
  protected readonly counts = signal<Record<string, number>>({});
  protected readonly state = signal<SetupState>({});

  private readonly attempt = signal(0);
  private readonly request = computed(() => ({
    ruleset: this.ruleset(),
    format: this.format(),
    attempt: this.attempt(),
  }));
  private opened = false;

  private readonly customTiers = computed<TierCount[]>(() =>
    (this.state().data?.tiers ?? []).map(({ name }) => ({
      tier: name,
      count: this.counts()[name] ?? 0,
    })),
  );

  private readonly tiers = computed<TierCount[]>(() => {
    const choice = this.choice();
    if (choice === CUSTOM)
      return this.customTiers().filter(({ count }) => count > 0);
    return this.template(choice)?.tiers ?? [];
  });

  protected readonly total = computed(() => pickTiers(this.tiers()).length);

  protected readonly rows = computed(() => {
    const picks = new Map(this.tiers().map((t) => [t.tier, t.count]));
    return (this.state().data?.tiers ?? []).map(({ name, examples }) => ({
      name,
      examples,
      picks: picks.get(name) ?? 0,
    }));
  });

  private readonly settings = computed<QuickDraftSettings | null>(() => {
    const { data, loading } = this.state();
    const total = this.total();
    if (!data || loading || total < 1 || total > MAX_PICKS) return null;
    return {
      ruleset: this.ruleset(),
      format: this.format(),
      rerolls: this.rerolls(),
      megas: this.megas(),
      tiers: this.tiers(),
    };
  });

  constructor() {
    toObservable(this.request)
      .pipe(
        switchMap(({ ruleset, format }) =>
          this.service.setup(ruleset, format).pipe(
            map((data): SetupState => ({ data })),
            catchError((error) =>
              of<SetupState>({
                error: apiErrorMessage(error, 'Could not load the tiers.'),
              }),
            ),
            startWith<SetupState>({ loading: true }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.state.update(({ data }) =>
          state.loading ? { data, loading: true } : state,
        );
        if (state.data) this.fitChoice();
      });
    effect(() => this.settingsChange.emit(this.settings()));
  }

  protected setRuleset(ruleset: string | undefined): void {
    if (ruleset) this.ruleset.set(ruleset);
  }

  protected setFormat(format: string | undefined): void {
    if (format) this.format.set(format);
  }

  protected retry(): void {
    this.attempt.update((attempt) => attempt + 1);
  }

  protected choose(choice: Choice | undefined): void {
    if (typeof choice !== 'number') return;
    this.rerolls.set(this.template(choice)?.rerolls ?? this.rerolls());
    this.choice.set(choice);
  }

  protected setMegas(rule: string | undefined): void {
    if (rule) this.megas.set(rule as MegaRule);
  }

  protected setCount(tier: string, count: number): void {
    this.copyTiers(this.tiers());
    this.counts.update((counts) => ({ ...counts, [tier]: count }));
    this.choice.set(this.matching(this.customTiers()) ?? CUSTOM);
  }

  private template(size: number): QuickDraftTemplate | undefined {
    return this.state().data?.templates.find((t) => t.size === size);
  }

  private matching(tiers: readonly TierCount[]): number | undefined {
    return this.state().data?.templates.find((template) =>
      sameTiers(template.tiers, tiers),
    )?.size;
  }

  private copyTiers(tiers: readonly TierCount[]): void {
    this.counts.set(
      Object.fromEntries(tiers.map(({ tier, count }) => [tier, count])),
    );
  }

  private fitChoice(): void {
    if (this.opened) return;
    this.opened = true;
    const saved = this.initial().tiers;
    if (!saved.length) return;
    const match = this.matching(saved);
    if (!match) this.copyTiers(saved);
    this.choice.set(match ?? CUSTOM);
  }
}
