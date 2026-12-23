import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import {
  DEMO_STAGES,
  DEMO_VIEWS,
  DemoViewKey,
  demoPageLink,
  parseDemoUrl,
  stageHasPage,
} from '@pdz/core/demo/demo-league';
import { DemoTourService } from '@pdz/core/demo/demo-tour.service';
import { FIND_PATH, LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { filter, map } from 'rxjs';

@Component({
  selector: 'pdz-demo-bar',
  imports: [
    RouterLink,
    ButtonComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './demo-bar.component.html',
  styleUrl: './demo-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoBarComponent {
  private readonly router = inject(Router);

  protected readonly stages = DEMO_STAGES;
  protected readonly views = DEMO_VIEWS;
  protected readonly tour = inject(DemoTourService);
  protected readonly leave = ['/', LEAGUE_ZONE_PATH, FIND_PATH];

  private readonly location = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => parseDemoUrl(this.router.url)),
    ),
    { initialValue: parseDemoUrl(this.router.url) },
  );

  protected readonly stage = computed(
    () => this.location()?.stage?.key ?? null,
  );

  protected readonly atStart = computed(() => {
    const at = this.location();
    return !!at && !at.stage && !at.page;
  });

  protected readonly view = computed(() => this.location()?.view ?? 'coach');
  protected readonly start = computed(() =>
    demoPageLink(this.view(), null, ''),
  );
  protected readonly place = computed(() => {
    const stage = this.stage();
    return stage ? `${this.view()}/${stage}` : null;
  });

  protected openView(key: unknown): void {
    const view = DEMO_VIEWS.find((option) => option.key === key);
    if (view) this.open(view.key, this.stage());
  }

  protected openStage(key: unknown): void {
    this.open(this.view(), key);
  }

  protected openPlace(place: unknown): void {
    const [view, stage] = String(place).split('/');
    this.open(view === 'organizer' ? 'organizer' : 'coach', stage);
  }

  private open(view: DemoViewKey, key: unknown): void {
    const from = this.location();
    const stage = DEMO_STAGES.find((option) => option.key === key);
    if (from?.view === view && from.stage === (stage ?? null)) return;
    if (!stage) {
      void this.router.navigate(demoPageLink(view, null, ''));
      return;
    }
    const page =
      from?.view === view &&
      from.stage &&
      from.page &&
      stageHasPage(stage.key, from.page, view)
        ? from.page
        : stage.home[view];
    void this.router.navigate(demoPageLink(view, stage.key, page));
  }
}
