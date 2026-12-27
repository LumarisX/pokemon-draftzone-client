import { Clipboard } from '@angular/cdk/clipboard';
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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TOOLS_PATH } from '@pdz/core/route-paths';
import { toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { RoleService } from '@pdz/core/services/role.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { Observable, take } from 'rxjs';
import { QuickDraftBoardComponent } from '../board/quick-draft-board.component';
import { QuickDraftFinalComponent } from '../final/quick-draft-final.component';
import {
  describeTiers,
  MAX_NAME_LENGTH,
  MEGA_LABELS,
  QuickDraftPlayer,
  QuickDraftPokemon,
  QuickDraftRoom,
  QuickDraftSettings,
} from '../quick-draft.model';
import { QuickDraftService } from '../quick-draft.service';
import { quickDraftStorage } from '../quick-draft.storage';
import { QuickDraftSetupComponent } from '../setup/quick-draft-setup.component';

const MIN_PLAYERS = 2;

@Component({
  selector: 'pdz-quick-draft-room',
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
    RosterSpritesComponent,
    RouterLink,
    RulesetLabelPipe,
    SectionComponent,
    SkeletonLayoutComponent,
  ],
  providers: [EventStreamService],
  templateUrl: './quick-draft-room.component.html',
  styleUrl: './quick-draft-room.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickDraftRoomComponent {
  private readonly service = inject(QuickDraftService);
  private readonly events = inject(EventStreamService);
  private readonly router = inject(Router);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(Clipboard);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly toolLink = ['/', TOOLS_PATH, 'quick-draft'];
  protected readonly matchupLink = ['/', TOOLS_PATH, 'quick-matchup'];
  protected readonly maxNameLength = MAX_NAME_LENGTH;
  protected readonly describeTiers = describeTiers;
  protected readonly megaLabels = MEGA_LABELS;

  protected readonly code = signal('');
  protected readonly room = signal<QuickDraftRoom | null>(null);
  protected readonly missing = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly name = signal(quickDraftStorage.name());
  protected readonly nameError = signal<string | null>(null);

  protected readonly editing = signal(false);
  protected readonly edited = signal<QuickDraftSettings | null>(null);

  protected readonly you = computed(() => {
    const room = this.room();
    return room?.players.find(({ id }) => id === room.youId) ?? null;
  });
  protected readonly others = computed(() => {
    const room = this.room();
    return room?.players.filter(({ id }) => id !== room.youId) ?? [];
  });
  protected readonly isHost = computed(() => {
    const room = this.room();
    return !!room && room.youId === room.hostId;
  });
  protected readonly hostName = computed(() => {
    const room = this.room();
    return room?.players.find(({ id }) => id === room.hostId)?.name ?? '';
  });
  protected readonly startBlocked = computed(() =>
    (this.room()?.players.length ?? 0) < MIN_PLAYERS
      ? 'Waiting for another player to join.'
      : null,
  );

  constructor() {
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => this.open(params.get('code') ?? ''));
    this.events
      .on<{ version: number }>('quick-draft.changed')
      .pipe(takeUntilDestroyed())
      .subscribe(({ version }) => {
        if (version > (this.room()?.version ?? -1)) this.load(version);
      });
    this.destroyRef.onDestroy(() => this.events.close());
    if (!this.name())
      inject(RoleService)
        .me$.pipe(take(1), takeUntilDestroyed())
        .subscribe((me) => {
          if (me && !this.name())
            this.name.set(me.displayName.slice(0, MAX_NAME_LENGTH));
        });
  }

  protected retry(): void {
    this.loadError.set(null);
    this.load(0);
  }

  protected join(): void {
    const name = this.name().trim();
    this.nameError.set(name ? null : 'Enter a name your friends will know.');
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.service
      .joinRoom(this.code(), name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ room }) => {
          this.busy.set(false);
          this.apply(room);
        },
        error: (error) => {
          this.busy.set(false);
          this.nameError.set(
            apiErrorMessage(error, 'Could not join the room.'),
          );
        },
      });
  }

  protected copyLink(): void {
    const link = new URL(
      this.router.serializeUrl(
        this.router.createUrlTree([...this.toolLink, this.code()]),
      ),
      window.location.origin,
    ).href;
    if (this.clipboard.copy(link)) this.toast.success('Room link copied.');
    else this.toast.error('Could not copy the link.');
  }

  protected start(): void {
    this.send(this.service.start(this.code()), 'Could not start the draft.');
  }

  protected edit(): void {
    this.edited.set(null);
    this.editing.set(true);
  }

  protected saveSettings(): void {
    const settings = this.edited();
    if (!settings) return;
    this.send(
      this.service.updateSettings(this.code(), settings),
      'Could not save the settings.',
      () => {
        quickDraftStorage.saveSettings(settings);
        this.editing.set(false);
      },
    );
  }

  protected pick(pokemon: QuickDraftPokemon): void {
    const you = this.you();
    if (!you) return;
    this.send(
      this.service.pick(this.code(), you.picks.length, pokemon.id),
      'Could not make that pick.',
    );
  }

  protected reroll(): void {
    const you = this.you();
    if (!you) return;
    this.send(
      this.service.reroll(this.code(), you.picks.length),
      'Could not reroll.',
    );
  }

  protected async draftAgain(): Promise<void> {
    if (this.room()?.status !== 'done') {
      const confirmed = await this.dialog.confirm('Restart the Draft?', {
        message: "Someone is still drafting. Everyone's teams will be cleared.",
        confirmLabel: 'Restart',
      });
      if (!confirmed) return;
    }
    this.send(this.service.reset(this.code()), 'Could not restart the draft.');
  }

  protected async remove(player: QuickDraftPlayer): Promise<void> {
    const confirmed = await this.dialog.confirm(`Remove ${player.name}?`, {
      message: 'They can join again with the room code.',
      confirmLabel: 'Remove',
    });
    if (!confirmed) return;
    this.service.removePlayer(this.code(), player.id).subscribe({
      error: (error) =>
        this.toast.error(
          apiErrorMessage(error, `Could not remove ${player.name}.`),
        ),
    });
  }

  protected async leave(): Promise<void> {
    const you = this.you();
    if (!you || this.busy()) return;
    if (this.room()?.status !== 'lobby') {
      const confirmed = await this.dialog.confirm('Leave the Room?', {
        message: 'Your team will be removed from the draft.',
        confirmLabel: 'Leave Room',
      });
      if (!confirmed) return;
    }
    this.busy.set(true);
    this.events.close();
    this.service.removePlayer(this.code(), you.id).subscribe({
      next: () => {
        quickDraftStorage.clearToken(this.code());
        void this.router.navigate(this.toolLink);
      },
      error: (error) => {
        this.busy.set(false);
        this.events.open(this.service.eventsPath(this.code()));
        this.toast.error(apiErrorMessage(error, 'Could not leave the room.'));
      },
    });
  }

  protected matchupParams(player: QuickDraftPlayer) {
    const { format, ruleset } = this.room()!.settings;
    const ids = (picks: QuickDraftPokemon[]) => picks.map(({ id }) => id);
    return {
      team1: ids(this.you()?.picks ?? []),
      team2: ids(player.picks),
      format,
      ruleset,
    };
  }

  private open(code: string): void {
    this.code.set(code.toUpperCase());
    this.room.set(null);
    this.missing.set(false);
    this.loadError.set(null);
    this.load(0);
    this.events.open(this.service.eventsPath(this.code()));
  }

  private load(version: number): void {
    const token = quickDraftStorage.token(this.code());
    this.service
      .getRoom(this.code(), version)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (room) => {
          if (token === quickDraftStorage.token(room.code)) this.apply(room);
          else this.load(room.version);
        },
        error: (error) => {
          if (toApiError(error)?.status === 404) {
            this.missing.set(true);
            this.events.close();
          } else if (!this.room())
            this.loadError.set(
              apiErrorMessage(error, 'Could not load the room.'),
            );
        },
      });
  }

  private send(
    request: Observable<QuickDraftRoom>,
    failure: string,
    done?: () => void,
  ): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (room) => {
        this.busy.set(false);
        this.apply(room);
        done?.();
      },
      error: (error) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(error, failure));
        this.load(this.room()?.version ?? 0);
      },
    });
  }

  private apply(room: QuickDraftRoom): void {
    const current = this.room();
    if (current?.code === room.code && current.version > room.version) return;
    if (current?.youId && !room.youId) {
      quickDraftStorage.clearToken(room.code);
      this.toast.warning('The host removed you from the room.');
    }
    if (room.status !== 'lobby') this.editing.set(false);
    this.loadError.set(null);
    this.room.set(room);
  }
}
