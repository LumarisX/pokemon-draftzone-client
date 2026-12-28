import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { PrepEditorComponent } from './prep-editor.component';
import {
  type Build,
  type Member,
  PrepLabStore,
  type Side,
  type Weather,
} from './prep-lab.store';
import { PrepSpeedComponent } from './prep-speed.component';
import { PrepSummaryComponent } from './prep-summary.component';

const WEATHERS: readonly Weather[] = ['None', 'Sun', 'Rain', 'Sand', 'Snow'];

@Component({
  selector: 'pdz-prep-lab',
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceDirective,
    EmptyStateComponent,
    MenuComponent,
    MenuTriggerDirective,
    PageComponent,
    PageHeaderComponent,
    PrepEditorComponent,
    PrepSpeedComponent,
    PrepSummaryComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
  ],
  providers: [PrepLabStore],
  templateUrl: './prep-lab.component.html',
  styleUrl: './prep-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepLabComponent {
  protected readonly store = inject(PrepLabStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly sides: readonly Side[] = [0, 1];
  protected readonly weathers = WEATHERS;
  protected readonly field = computed(() => {
    const weather = this.store.weather();
    return [
      weather === 'None' ? '' : weather,
      this.store.tailwind().some(Boolean) ? 'Tailwind' : '',
      this.store.trickRoom() ? 'Trick Room' : '',
    ]
      .filter(Boolean)
      .join(', ');
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.store.open([params.get('left'), params.get('right')]);
    });
    void this.store.load();
  }

  protected pickBuild({ member, index }: Build): void {
    this.store.choose(member, index);
    this.pick(member.side, member);
  }

  protected pick(side: Side, member: Member | null): void {
    const last = this.store.picks()[side];
    if (last === member) return;
    const preventScroll = !!last && !!member;
    void this.router
      .navigate([], {
        relativeTo: this.route,
        queryParams: { [side === 0 ? 'left' : 'right']: member?.id ?? null },
        queryParamsHandling: 'merge',
      })
      .then(() => setTimeout(() => this.focusHalf(side, preventScroll)));
  }

  private focusHalf(side: Side, preventScroll: boolean): void {
    this.host.nativeElement
      .querySelector<HTMLElement>(
        `.prep__half[data-side="${side}"] :is(.editor__name, .summary__row--pick)`,
      )
      ?.focus({ preventScroll });
  }

  protected aim({ member, speed }: { member: Member; speed: number }): void {
    const pass = this.store.aim(member, speed);
    if (pass) this.store.update(member, () => pass.set);
  }

  protected setTailwind(side: Side, on: boolean): void {
    this.store.tailwind.update(([left, right]) =>
      side === 0 ? [on, right] : [left, on],
    );
  }
}
