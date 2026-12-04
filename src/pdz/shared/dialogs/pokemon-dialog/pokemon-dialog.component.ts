import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  Type,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  PokemonDetails,
  PokemonDetailsComponent,
} from '@pdz/shared/data/pokemon-details/pokemon-details.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';

export interface PokemonDialogButton {
  label: string;
  result: unknown;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}

export type PokemonDialogPokemon = PokemonDetails;

export interface PokemonDialogPanel {
  label: string;
  component: Type<unknown>;
  inputs: Record<string, unknown>;
  injector?: Injector;
}

export interface PokemonDialogData {
  pokemon: PokemonDialogPokemon;
  tier?: { name: string; cost?: number };
  isDrafted?: boolean;
  buttons?: PokemonDialogButton[];
  panel?: PokemonDialogPanel;
  rulesetId?: string;
  prev?: PokemonDialogData;
  next?: PokemonDialogData;
}

export type PokemonDialogResult = unknown;

@Component({
  selector: 'pdz-pokemon-dialog',
  imports: [
    ButtonComponent,
    IconComponent,
    NgComponentOutlet,
    PokemonDetailsComponent,
  ],
  templateUrl: './pokemon-dialog.component.html',
  styleUrl: './pokemon-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<PokemonDialogResult>;
  private readonly injector = inject(Injector);

  readonly data = signal(inject<PokemonDialogData>(DIALOG_DATA));
  readonly pokemon = computed(() => this.data().pokemon);
  readonly panel = computed(() => this.data().panel ?? null);
  readonly panelInjector = computed(() =>
    Injector.create({
      providers: [{ provide: DialogRef, useValue: this.ref }],
      parent: this.panel()?.injector ?? this.injector,
    }),
  );

  constructor() {
    this.syncHeading();
  }

  clickButton(result: unknown): void {
    this.ref.close(result);
  }

  navigate(direction: 'prev' | 'next'): void {
    const target = this.data()[direction];
    if (!target) return;
    this.data.set(target);
    this.syncHeading();
  }

  private syncHeading(): void {
    this.ref.update({ heading: this.pokemon().name });
  }
}
