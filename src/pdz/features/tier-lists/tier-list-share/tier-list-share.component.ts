import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, map, of } from 'rxjs';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { EditingLeague, TierListVisibility } from '../tier-list.model';
import { TierListService } from '../tier-list.service';

export type ShareDialogData = {
  slug: string;
  visibility: TierListVisibility;
  editableBy: EditingLeague | null;
  inTournament: boolean;
};

export type ShareDialogResult = {
  visibility: TierListVisibility;
  editableBy: EditingLeague | null;
};

export const ONLY_YOU: string = '~you';

@Component({
  selector: 'pdz-tier-list-share',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    FieldComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './tier-list-share.component.html',
  styleUrl: './tier-list-share.component.scss',
})
export class TierListShareComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<ShareDialogResult>;
  protected readonly data = inject<ShareDialogData>(DIALOG_DATA);
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);

  protected readonly onlyYou = ONLY_YOU;
  protected readonly visibility = signal<TierListVisibility>(this.data.visibility);
  protected readonly editors = signal<string>(this.data.editableBy?.slug ?? ONLY_YOU);
  protected readonly saving = signal(false);

  private readonly runLeagues = toSignal(
    inject(LeagueZoneService)
      .getOwnedLeagues()
      .pipe(
        map(({ leagues }) =>
          leagues
            .filter((league) => !!league.role)
            .map(({ name, leagueSlug }): EditingLeague => ({ slug: leagueSlug, name })),
        ),
        catchError(() => of<EditingLeague[]>([])),
      ),
    { initialValue: [] as EditingLeague[] },
  );

  protected readonly leagues = computed<EditingLeague[]>(() => {
    const current = this.data.editableBy;
    const leagues = this.runLeagues();
    return !current || leagues.some((league) => league.slug === current.slug)
      ? leagues
      : [current, ...leagues];
  });
  private readonly editableBy = computed(
    () => this.leagues().find((league) => league.slug === this.editors()) ?? null,
  );
  protected readonly privateHint = computed(() => {
    const league = this.editableBy();
    const people = league ? `Only you and ${league.name}'s organizers` : 'Only you';
    return this.data.inTournament
      ? `${people}. Tournaments using it still show it.`
      : `${people}.`;
  });

  protected readonly listLink = `${location.origin}/${TIER_LIST_PATH}/${this.data.slug}`;

  private readonly visibilityChanged = computed(
    () => this.visibility() !== this.data.visibility,
  );
  private readonly editorsChanged = computed(
    () => this.editors() !== (this.data.editableBy?.slug ?? ONLY_YOU),
  );
  protected readonly dirty = computed(
    () => this.visibilityChanged() || this.editorsChanged(),
  );

  protected save(): void {
    if (this.saving()) return;
    this.saving.set(true);
    const visibility = this.visibility();
    const editableBy = this.editableBy();
    this.tierLists
      .updateSettings(
        {
          ...(this.visibilityChanged() && { visibility }),
          ...(this.editorsChanged() && { editableBy: editableBy?.slug ?? null }),
        },
        this.data.slug,
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.ref.close({ visibility, editableBy });
        },
        error: (err) => {
          this.saving.set(false);
          this.toasts.error(apiErrorMessage(err, 'Could not save the sharing settings.'));
        },
      });
  }

  protected async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.listLink);
      this.toasts.success('Link copied.');
    } catch {
      this.toasts.error('Could not copy the link.');
    }
  }
}
