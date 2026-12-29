import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { catchError, of } from 'rxjs';
import {
  CalculatorService,
  type RulesetGroup,
} from '../data/calculator.service';
import { CalcStore } from '../state/calc-store';
import { CalcConditionsComponent } from './calc-conditions.component';
import { CalcPokemonComponent } from './calc-pokemon.component';
import { CalcResultsComponent } from './calc-results.component';

@Component({
  selector: 'pdz-calculator',
  imports: [
    ButtonComponent,
    CalcConditionsComponent,
    CalcPokemonComponent,
    CalcResultsComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
  ],
  template: `
    <pdz-page type="tool">
      <pdz-page-header
        title="Damage Calculator"
        help="How much a move does, and how many hits it takes."
      >
        <div pdz-page-header-actions>
          <pdz-select
            class="calc__ruleset"
            size="sm"
            aria-label="Ruleset"
            [value]="store.ruleset()"
            (valueChange)="store.setRuleset($any($event))"
          >
            @for (group of rulesets(); track group[0]) {
              @for (ruleset of group[1]; track ruleset.id) {
                <pdz-option [value]="ruleset.id" [label]="ruleset.label" />
              }
            }
          </pdz-select>
          <button
            pdz-button
            size="sm"
            variant="outlined"
            color="neutral"
            icon="login"
            [disabledReason]="blocked()"
            (click)="enter()"
          >
            Apply Entry Abilities
          </button>
          <button
            pdz-button
            size="sm"
            variant="outlined"
            color="neutral"
            icon="swap_horiz"
            (click)="store.swap()"
          >
            Swap Sides
          </button>
        </div>
      </pdz-page-header>

      @if (store.engine()) {
        <pdz-calc-results />
        <pdz-calc-conditions />
        <div class="calc__sides">
          <pdz-calc-pokemon [side]="0" />
          <pdz-calc-pokemon [side]="1" />
        </div>
      } @else if (store.error(); as error) {
        <pdz-empty-state
          kind="error"
          heading="Ruleset Did Not Load"
          [message]="error"
          retry="event"
          (retried)="store.retry()"
        />
      } @else {
        <pdz-skeleton-layout layout="form" count="6" />
      }
    </pdz-page>
  `,
  styleUrl: './calculator.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CalcStore],
})
export class CalculatorComponent {
  protected readonly store = inject(CalcStore);
  private readonly toasts = inject(ToastService);

  protected readonly blocked = computed(() =>
    this.store.ready() ? null : 'Pick two Pokémon first',
  );

  private readonly offered = toSignal(
    inject(CalculatorService)
      .getRulesets()
      .pipe(catchError(() => of<RulesetGroup[]>([]))),
    { initialValue: [] },
  );

  protected readonly rulesets = computed<RulesetGroup[]>(() => {
    const offered = this.offered();
    if (offered.length > 0) return offered;
    const id = this.store.ruleset();
    return [['', [{ id, label: id }]]];
  });

  protected enter(): void {
    if (!this.store.applyEntry())
      this.toasts.error('Could not work out these entry abilities.');
  }
}
