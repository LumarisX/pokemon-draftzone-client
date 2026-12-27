import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TOOLS_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { RoleService } from '@pdz/core/services/role.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { Subscription, take } from 'rxjs';
import { QuickDraftBoardComponent } from './board/quick-draft-board.component';
import { QuickDraftFinalComponent } from './final/quick-draft-final.component';
import {
  MAX_NAME_LENGTH,
  pickTiers,
  QuickDraftPokemon,
  QuickDraftSettings,
  ROOM_CODE_LENGTH,
} from './quick-draft.model';
import { QuickDraftService } from './quick-draft.service';
import { quickDraftStorage, SoloDraft } from './quick-draft.storage';
import { QuickDraftSetupComponent } from './setup/quick-draft-setup.component';

type Mode = 'solo' | 'friends';

@Component({
  selector: 'pdz-quick-draft',
  imports: [
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    FormsModule,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    QuickDraftBoardComponent,
    QuickDraftFinalComponent,
    QuickDraftSetupComponent,
    RulesetLabelPipe,
    SegmentedComponent,
    SegmentedOptionComponent,
  ],
  templateUrl: './quick-draft.component.html',
  styleUrl: './quick-draft.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickDraftComponent {
  private readonly service = inject(QuickDraftService);
  private readonly router = inject(Router);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly maxNameLength = MAX_NAME_LENGTH;
  protected readonly codeLength = ROOM_CODE_LENGTH;

  protected readonly mode = signal<Mode>('solo');
  protected readonly initial = signal(quickDraftStorage.settings());
  protected readonly settings = signal<QuickDraftSettings | null>(null);

  protected readonly draft = signal<SoloDraft | null>(quickDraftStorage.solo());
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);

  protected readonly name = signal(quickDraftStorage.name());
  protected readonly nameError = signal<string | null>(null);
  protected readonly code = signal('');
  protected readonly codeError = signal<string | null>(null);
  protected readonly creating = signal(false);

  protected readonly teamSize = computed(() => {
    const draft = this.draft();
    if (!draft) return 0;
    return draft.finished
      ? draft.team.length
      : pickTiers(draft.settings.tiers).length;
  });

  private drawing?: Subscription;

  constructor() {
    const draft = this.draft();
    if (draft && !draft.finished && !draft.options.length) this.draw(draft);
    if (!this.name())
      inject(RoleService)
        .me$.pipe(take(1), takeUntilDestroyed())
        .subscribe((me) => {
          if (me && !this.name())
            this.name.set(me.displayName.slice(0, MAX_NAME_LENGTH));
        });
  }

  protected startSolo(settings = this.settings()): void {
    if (!settings) return;
    quickDraftStorage.saveSettings(settings);
    this.initial.set(settings);
    this.draw({
      settings,
      team: [],
      options: [],
      seen: [],
      rerolls: settings.rerolls,
      finished: false,
    });
  }

  protected pick(pokemon: QuickDraftPokemon): void {
    const draft = this.draft();
    if (!draft || this.loading()) return;
    const team = [...draft.team, pokemon];
    const next = { ...draft, team, options: [], seen: [] };
    if (team.length >= this.teamSize()) this.save({ ...next, finished: true });
    else this.draw(next);
  }

  protected reroll(): void {
    const draft = this.draft();
    if (!draft || this.loading() || draft.rerolls <= 0) return;
    this.draw({ ...draft, options: [], rerolls: draft.rerolls - 1 });
  }

  protected retry(): void {
    const draft = this.draft();
    if (draft) this.draw(draft);
  }

  protected async changeSettings(): Promise<void> {
    const draft = this.draft();
    if (draft && !draft.finished && draft.team.length) {
      const confirmed = await this.dialog.confirm('Leave This Draft?', {
        message: 'Your picks so far will be lost.',
        confirmLabel: 'Leave Draft',
      });
      if (!confirmed) return;
    }
    this.drawing?.unsubscribe();
    this.loading.set(false);
    this.loadError.set(null);
    this.draft.set(null);
    quickDraftStorage.clearSolo();
  }

  protected createRoom(): void {
    const settings = this.settings();
    if (!settings || this.creating()) return;
    const name = this.name().trim();
    this.nameError.set(name ? null : 'Enter a name your friends will know.');
    if (!name) return;
    quickDraftStorage.saveSettings(settings);
    this.creating.set(true);
    this.service.createRoom(name, settings).subscribe({
      next: ({ room }) => this.openRoom(room.code),
      error: (error) => {
        this.creating.set(false);
        this.toast.error(apiErrorMessage(error, 'Could not create the room.'));
      },
    });
  }

  protected joinRoom(): void {
    const code = this.code().trim().toUpperCase();
    const complete = code.length === ROOM_CODE_LENGTH;
    this.codeError.set(
      complete ? null : `A room code has ${ROOM_CODE_LENGTH} characters.`,
    );
    if (complete) this.openRoom(code);
  }

  private openRoom(code: string): void {
    void this.router.navigate(['/', TOOLS_PATH, 'quick-draft', code]);
  }

  private save(draft: SoloDraft): void {
    this.draft.set(draft);
    quickDraftStorage.saveSolo(draft);
  }

  private draw(draft: SoloDraft): void {
    this.save(draft);
    this.loading.set(true);
    this.loadError.set(null);
    const tier = pickTiers(draft.settings.tiers)[draft.team.length];
    this.drawing?.unsubscribe();
    this.drawing = this.service
      .drawOptions(draft.settings, tier, draft.team, draft.seen)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (options) => {
          this.loading.set(false);
          this.save({
            ...draft,
            options,
            seen: [...draft.seen, ...options.map(({ id }) => id)],
            finished: !options.length,
          });
        },
        error: (error) => {
          this.loading.set(false);
          this.loadError.set(
            apiErrorMessage(error, 'Could not load Pokémon to pick from.'),
          );
        },
      });
  }
}
