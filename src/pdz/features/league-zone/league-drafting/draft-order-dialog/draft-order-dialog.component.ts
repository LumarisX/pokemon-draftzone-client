import { ChangeDetectionStrategy, Component, Signal, inject } from '@angular/core';
import { League } from '@pdz/features/league-zone/league.interface';
import { DIALOG_DATA } from '@pdz/shared/dialogs/dialog/dialog.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';

export type DraftOrderSlot = {
  number: number;
  team: { id: string; name: string; isCoach?: boolean };
  state: 'drafted' | 'hidden' | 'picking' | 'skipped' | 'upcoming';
  pokemon?: League.LeaguePokemon;
};

export type DraftOrderDialogData = {
  rounds: Signal<DraftOrderSlot[][]>;
  viewedTeamId: Signal<string | undefined>;
};

@Component({
  selector: 'pdz-draft-order-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, SpriteComponent],
  template: `
    <div class="order">
      @for (round of data.rounds(); track $index; let roundIndex = $index) {
        <section class="order__round" [attr.aria-label]="'Round ' + (roundIndex + 1)">
          <h3 class="order__label">Round {{ roundIndex + 1 }}</h3>
          <ol class="order__picks">
            @for (slot of round; track slot.number) {
              <li
                class="pick"
                [attr.data-state]="slot.state"
                [class.pick--mine]="slot.team.isCoach"
                [class.pick--viewed]="slot.team.id === data.viewedTeamId()"
              >
                <span class="pick__number">{{ slot.number }}</span>
                <span class="pick__team">{{ slot.team.name }}</span>
                <span class="pick__body">
                  @switch (slot.state) {
                    @case ('drafted') {
                      @if (slot.pokemon; as pokemon) {
                        <pdz-sprite size="md" [pokemon]="pokemon" />
                        <span class="pick__name">{{ pokemon.name }}</span>
                      }
                    }
                    @case ('hidden') {
                      <pdz-icon name="lock" [size]="24" aria-hidden="true" />
                      <span class="pick__name">Hidden</span>
                    }
                    @case ('picking') {
                      <span class="pick__name">Picking</span>
                    }
                    @case ('skipped') {
                      <span class="pick__name">Skipped</span>
                    }
                  }
                </span>
              </li>
            }
          </ol>
        </section>
      }
    </div>
  `,
  styleUrl: './draft-order-dialog.component.scss',
})
export class DraftOrderDialogComponent {
  protected readonly data = inject<DraftOrderDialogData>(DIALOG_DATA);
}
