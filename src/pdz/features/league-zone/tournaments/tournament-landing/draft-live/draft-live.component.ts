import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { poolClock } from '@pdz/features/league-zone/tournaments/tournament-pools/pool-clock';

@Component({
  selector: 'pdz-draft-live',
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    MeterComponent,
    PokemonComponent,
    SectionComponent,
    TeamComponent,
  ],
  template: `
    @for (view of views(); track view.pool.poolSlug) {
      <pdz-section
        [heading]="views().length > 1 ? view.pool.name : 'The Draft'"
      >
        <a
          pdz-section-trailing
          pdz-button
          variant="link"
          size="sm"
          [routerLink]="[...base(), 'pools', view.pool.poolSlug, 'draft']"
          >Draft Board</a
        >
        <pdz-card>
          <div class="draft">
            <div class="draft__now">
              @if (view.clock; as clock) {
                <span class="draft__label">{{
                  clock.yours ? "You're on the Clock" : "On the Clock"
                }}</span>
                <pdz-team size="card" [name]="clock.name" [logo]="clock.logo">
                  @if (clock.timer) {
                    <span pdz-team-meta class="draft__meta">{{
                      clock.timer
                    }}</span>
                  }
                </pdz-team>
              } @else {
                <span class="draft__status">{{ view.status }}</span>
              }
              @if (view.pool.progress; as progress) {
                <div class="draft__progress">
                  <pdz-meter
                    tone="neutral"
                    label="Draft progress"
                    [value]="progress.done"
                    [max]="progress.total"
                    [segments]="view.pool.rounds"
                  />
                  <span class="draft__meta"
                    >{{ progress.done }} of {{ progress.total }} picks</span
                  >
                </div>
              }
            </div>
            @if (view.pool.recentPicks.length) {
              <div>
                <span class="draft__label">Latest Picks</span>
                <ol class="picks">
                  @for (
                    pick of view.pool.recentPicks;
                    track pick.pokemon.id + pick.team.id
                  ) {
                    <li>
                      <pdz-pokemon size="row" [pokemon]="pick.pokemon">
                        <span pdz-pokemon-meta class="draft__meta">{{
                          pick.team.name
                        }}</span>
                      </pdz-pokemon>
                    </li>
                  }
                </ol>
              </div>
            } @else if (view.pool.picksHidden) {
              <p class="draft__meta">Picks stay hidden until the draft ends.</p>
            }
          </div>
        </pdz-card>
      </pdz-section>
    }
  `,
  styleUrl: './draft-live.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftLiveComponent {
  readonly pools = input.required<readonly League.PoolOverview[]>();
  readonly base = input.required<readonly unknown[]>();
  readonly now = input.required<number>();

  protected readonly views = computed(() =>
    this.pools().map((pool) => ({
      pool,
      clock:
        pool.status === 'IN_PROGRESS' || pool.status === 'PAUSED'
          ? poolClock(pool, this.now())
          : null,
      status: this.status(pool),
    })),
  );

  private status(pool: League.PoolOverview): string {
    if (pool.status === 'COMPLETED') return 'Draft complete';
    if (pool.status === 'PRE_DRAFT') return 'Not started yet';
    return pool.status === 'PAUSED' ? 'Paused' : 'Drafting';
  }
}
