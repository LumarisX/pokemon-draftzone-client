import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type AboutPerk = { title: string; text: string };

@Component({
  selector: 'pdz-about-perks',
  template: `
    <ul class="perks">
      @for (perk of perks(); track perk.title) {
        <li>
          <h3 class="perk__title">{{ perk.title }}</h3>
          <p class="perk__text">{{ perk.text }}</p>
        </li>
      }
    </ul>
  `,
  styleUrl: './about-perks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPerksComponent {
  readonly perks = input.required<readonly AboutPerk[]>();
}
