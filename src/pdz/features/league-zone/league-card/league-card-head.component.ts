import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';

export type LeagueCardTitlePart = {
  label: string;
  link: readonly unknown[] | null;
};

@Component({
  selector: 'pdz-league-card-head',
  imports: [RouterLink, TeamLogoComponent],
  template: `
    <pdz-team-logo
      class="head__logo"
      decorative
      size="md"
      [src]="logo()"
      [name]="parts()[0]?.label ?? ''"
    />
    <div class="head__text">
      <div class="head__title" role="heading" [attr.aria-level]="headingLevel()">
        @for (part of parts(); track $index; let first = $first) {
          @if (!first) {
            <span class="head__dot" aria-hidden="true">·</span>
          }
          @if (part.link; as link) {
            <a class="head__link" [routerLink]="link">{{ part.label }}</a>
          } @else {
            <span>{{ part.label }}</span>
          }
        }
        <ng-content select="[pdz-league-card-head-badge]" />
      </div>
      @if (meta()) {
        <p class="head__meta">{{ meta() }}</p>
      }
    </div>
    <div class="head__end">
      <ng-content select="[pdz-league-card-head-end]" />
    </div>
  `,
  styleUrl: './league-card-head.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueCardHeadComponent {
  readonly logo = input<string | null>(null);
  readonly parts = input.required<readonly LeagueCardTitlePart[]>();
  readonly meta = input<string | null>(null);
  readonly headingLevel = input(2);
}
