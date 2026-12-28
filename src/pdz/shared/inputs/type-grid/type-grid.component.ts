import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export type TypeGridArt = 'tera' | 'z';

const ART: Record<TypeGridArt, (type: string) => string> = {
  tera: (type) => `assets/icons/tera_types/Tera${type}.png`,
  z: (type) => `assets/icons/z_types/${type}_Z_Crystal.png`,
};

export function typeArtUrl(type: string, art: TypeGridArt): string {
  return ART[art](type);
}

@Component({
  selector: 'pdz-type-grid',
  template: `
    @for (type of types(); track type) {
      <button
        type="button"
        class="type-grid__cell"
        [class.type-grid__cell--on]="selected().includes(type)"
        [attr.aria-pressed]="selected().includes(type)"
        [attr.aria-label]="type"
        [attr.title]="labelled() ? null : type"
        (click)="picked.emit(type)"
      >
        <img class="type-grid__art" alt="" [src]="artOf(type)" />
        @if (labelled()) {
          <span>{{ type }}</span>
        }
      </button>
    }
  `,
  styleUrl: './type-grid.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[class.type-grid--labelled]': 'labelled()',
    '[class.type-grid--multiple]': 'multiple()',
  },
})
export class TypeGridComponent {
  readonly types = input.required<readonly string[]>();
  readonly selected = input<readonly string[]>([]);
  readonly art = input<TypeGridArt>('tera');
  readonly labelled = input(false, { transform: booleanAttribute });
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly picked = output<string>();

  protected artOf(type: string): string {
    return typeArtUrl(type, this.art());
  }
}
