import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DEMO_STAGES,
  DemoViewKey,
  demoPageLink,
} from '@pdz/core/demo/demo-league';
import { tourStepLink } from '@pdz/core/demo/demo-tours';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';

const LOOK_AROUND = DEMO_STAGES.find(({ key }) => key === 'mid-season')!;

@Component({
  selector: 'pdz-demo-start',
  imports: [RouterLink, CardComponent, SectionComponent],
  template: `
    <pdz-section heading="Where Do You Want to Start?">
      <div class="choices">
        @for (choice of choices(); track choice.title) {
          <a
            pdz-card
            [routerLink]="choice.path"
            [queryParams]="choice.queryParams"
          >
            <span class="choice">
              <span class="choice__title">{{ choice.title }}</span>
              <span class="choice__text">{{ choice.text }}</span>
            </span>
          </a>
        }
      </div>
    </pdz-section>
  `,
  styleUrl: './demo-start.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoStartComponent {
  readonly view = input.required<DemoViewKey>();

  protected readonly choices = computed(() => [
    {
      title: "I'm New to Draft",
      text: 'Follow a season from sign-ups to the title.',
      ...tourStepLink({ tour: 'new', index: 0 }),
    },
    {
      title: 'I Play in a League',
      text: 'See what the site does for your season.',
      ...tourStepLink({ tour: 'league', index: 0 }),
    },
    {
      title: 'I Run a League',
      text: "See a season from the organizer's side.",
      ...tourStepLink({ tour: 'organizer', index: 0 }),
    },
    {
      title: 'Just Let Me Look Around',
      text: 'Open the league in the middle of its season.',
      path: demoPageLink(
        this.view(),
        LOOK_AROUND.key,
        LOOK_AROUND.home[this.view()],
      ),
      queryParams: null,
    },
  ]);
}
