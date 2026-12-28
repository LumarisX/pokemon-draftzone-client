import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { TeamStore } from '../state/team-store';

@Component({
  selector: 'pdz-mega-toggle',
  imports: [SlideToggleComponent],
  template: `
    @if (state(); as mega) {
      @if (mega.ready) {
        <pdz-slide-toggle
          size="sm"
          label="Mega Evolved"
          labelBefore
          [checked]="store.evolved()"
          (checkedChange)="store.evolved.set($event)"
        />
      } @else {
        <span class="mega-toggle__need">
          Needs {{ stone() }} to Mega Evolve
        </span>
      }
    }
  `,
  styleUrl: './mega-toggle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MegaToggleComponent {
  protected readonly store = inject(TeamStore);

  protected readonly state = computed(() => {
    const set = this.store.activeSet();
    return set && this.store.megaOf(set);
  });
  protected readonly stone = computed(() =>
    this.store.names().item(this.state()?.stone ?? ''),
  );
}
