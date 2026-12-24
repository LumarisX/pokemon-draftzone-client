import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import {
  isWritten,
  rulesTopics,
} from '@pdz/features/league-zone/league-rules-overview/rules-page.model';
import { RulesTopicsComponent } from '@pdz/features/league-zone/league-rules-overview/rules-topics.component';
import { ruleItems } from '@pdz/features/league-zone/league-rules-overview/rules.model';
import {
  RulesContent,
  RulesFacts,
} from '@pdz/features/league-zone/league-rules-overview/rules.types';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { RulesEditorComponent } from './rules-editor.component';

@Component({
  selector: 'pdz-league-rules-form',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    RulesEditorComponent,
    RulesTopicsComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './league-rules-form.component.html',
  styleUrl: './league-rules-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class LeagueRulesFormComponent implements GuardsUnsavedChanges {
  private readonly leagueZoneService = inject(LeagueZoneService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly facts = signal<RulesFacts | null>(null);
  private readonly saved = signal<RulesContent | null>(null);
  protected readonly content = signal<RulesContent | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly isSaving = signal(false);

  protected readonly items = computed(() => {
    const facts = this.facts();
    const content = this.content();
    return facts && content ? ruleItems(facts, content.shown) : [];
  });
  protected readonly topics = computed(() => {
    const facts = this.facts();
    const content = this.content();
    return facts && content ? rulesTopics({ facts, ...content }) : [];
  });

  protected readonly hasUnsavedChanges = computed(
    () => comparable(this.content()) !== comparable(this.saved()),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.leagueZoneService
      .getRulesPage()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ facts, shown, sections }) => {
          this.facts.set(facts);
          this.saved.set({ shown, sections });
          this.content.set({ shown, sections });
        },
        error: (err) =>
          this.loadError.set(apiErrorMessage(err, 'Could not load the rules.')),
      });
  }

  protected setContent(content: RulesContent): void {
    this.content.set(content);
  }

  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  protected saveRules(): void {
    const content = this.content();
    if (!content || this.isSaving()) return;
    this.isSaving.set(true);
    this.leagueZoneService
      .saveRules(written(content))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saved.set(content);
          this.isSaving.set(false);
        },
        error: (err) => {
          this.isSaving.set(false);
          this.toast.error(apiErrorMessage(err, 'Could not save the rules.'));
        },
      });
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return this.dialogs.confirm('Leave without saving?', {
      message: 'Your rule changes have not been saved.',
      confirmLabel: 'Leave',
      confirmColor: 'danger',
    });
  }
}

function written({ shown, sections }: RulesContent): RulesContent {
  return { shown, sections: sections.filter(isWritten) };
}

function comparable(content: RulesContent | null): string {
  if (!content) return '';
  const { shown, sections } = written(content);
  return JSON.stringify([
    Object.entries(shown).sort(([a], [b]) => a.localeCompare(b)),
    sections.map(({ title, body, topic }) => [title, body, topic]),
  ]);
}
