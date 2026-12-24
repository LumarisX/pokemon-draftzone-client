import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { QuickLink } from '../tournament-landing.model';

@Component({
  selector: 'pdz-quick-links',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    CardComponent,
    IconComponent,
    SectionComponent,
  ],
  template: `
    <pdz-section heading="Quick Links">
      <pdz-card padding="sm">
        <ul class="tiles">
          @for (link of links(); track link.id) {
            <li class="tiles__item">
              @if (link.route; as route) {
                <a class="tile" [routerLink]="route">
                  <ng-container
                    [ngTemplateOutlet]="tile"
                    [ngTemplateOutletContext]="{ $implicit: link }"
                  />
                </a>
              } @else {
                <a
                  class="tile"
                  target="_blank"
                  rel="noopener noreferrer"
                  [href]="link.href"
                >
                  <ng-container
                    [ngTemplateOutlet]="tile"
                    [ngTemplateOutletContext]="{ $implicit: link }"
                  />
                </a>
              }
            </li>
          }
        </ul>
      </pdz-card>
    </pdz-section>

    <ng-template #tile let-link>
      <pdz-icon
        class="tile__icon"
        [name]="link.icon"
        [size]="24"
        aria-hidden="true"
      />
      <span class="tile__label">{{ link.label }}</span>
    </ng-template>
  `,
  styleUrl: './quick-links.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickLinksComponent {
  readonly links = input.required<readonly QuickLink[]>();
}
