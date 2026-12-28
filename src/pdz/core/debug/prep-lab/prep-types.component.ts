import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { type Build, PrepLabStore } from './prep-lab.store';

@Component({
  selector: 'pdz-prep-types',
  imports: [PokemonTypeComponent],
  template: `
    @if (!tera() || tera() === 'Stellar') {
      @for (type of build().forme.types; track type) {
        <pdz-pokemon-type [size]="size()" [type]="type" />
      }
    }
    @if (tera(); as type) {
      <span class="types__tera">Tera</span>
      <pdz-pokemon-type [size]="size()" [type]="type" />
    }
  `,
  styleUrl: './prep-types.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepTypesComponent {
  private readonly store = inject(PrepLabStore);

  readonly build = input.required<Build>();
  readonly size = input<'sm' | 'md'>('md');

  protected readonly tera = computed(() => this.store.teraOf(this.build()));
}
