import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextSectionId = 0;

@Component({
  selector: 'pdz-section',
  template: `
    <section class="pdz-section" [attr.aria-labelledby]="headingId">
      <div class="pdz-section__header">
        <div class="pdz-section__heading">
          <h2
            class="pdz-section__title"
            [class.pdz-section__title--slotted]="!heading()"
            [id]="headingId"
          >
            @if (heading(); as text) {
              {{ text }}
            } @else {
              <ng-content select="[pdz-section-title]" />
            }
          </h2>
          <ng-content select="[pdz-section-subtitle]" />
        </div>
        <div class="pdz-section__trailing">
          <ng-content select="[pdz-section-trailing]" />
        </div>
      </div>
      <ng-content />
    </section>
  `,
  styleUrl: './section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pdz-section' },
})
export class SectionComponent {
  readonly heading = input<string>();

  protected readonly headingId = `pdz-section-${nextSectionId++}`;
}
