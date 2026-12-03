import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ApiError } from '@pdz/core/services/api-error';
import { Observable, of, throwError } from 'rxjs';
import { RankingTeam, SharedBallot } from '../power-rankings.model';
import { PowerRankingsService } from '../power-rankings.service';
import { SharedBallotComponent } from './shared-ballot.component';

function team(id: string, name: string, own = false): RankingTeam {
  return {
    id,
    slug: `${id}-slug`,
    name,
    logo: null,
    coach: null,
    pool: 'p1',
    own,
    roster: [{ id: 'pikachu', name: 'Pikachu' }],
  };
}

function shared(overrides: Partial<SharedBallot> = {}): SharedBallot {
  return {
    profileId: 'abc',
    displayName: 'Misty',
    isYou: false,
    private: false,
    pools: [{ id: 'p1', slug: 'a', name: 'Pool A', open: true }],
    teams: [team('t1', 'Lowly Larvitars'), team('t2', 'Mighty Mews'), team('t3', 'Idle Eevees')],
    ballot: {
      updatedAt: null,
      grades: [
        { team: 't2', grade: 12, order: 0, note: 'Scary speed', factors: { speed: 5 } },
        { team: 't1', grade: 4, order: 1 },
      ],
    },
    ...overrides,
  };
}

describe('SharedBallotComponent', () => {
  async function render(response: Observable<SharedBallot>) {
    const ballot = jest.fn(() => response);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rankings/:profileId', component: SharedBallotComponent }]),
        { provide: PowerRankingsService, useValue: { ballot } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rankings/abc');
    harness.detectChanges();
    const element = harness.routeNativeElement as HTMLElement;
    return { ballot, text: () => element.textContent!.replace(/\s+/g, ' '), element, harness };
  }

  it('lays the graded teams out on a read-only board, with no ungraded tray', async () => {
    const { ballot, text, element } = await render(of(shared()));
    expect(ballot).toHaveBeenCalledWith('abc');
    expect(text()).toContain("Misty's Grades");
    expect(text()).toContain('2 of 3 teams graded');
    const row = (label: string) =>
      element.querySelector(`.board__row[aria-label="${label}"]`)!.textContent;
    expect(row('A Tier')).toContain('Mighty Mews');
    expect(row('C Tier')).toContain('Lowly Larvitars');
    expect(text()).not.toContain('Idle Eevees');
    expect(text()).not.toContain('Ungraded');
    expect(element.querySelectorAll('.board__note')).toHaveLength(1);
  });

  it('opens a team to show its roster, blurb and factors', async () => {
    const { element, harness, text } = await render(of(shared()));
    expect(text()).not.toContain('Scary speed');
    const tile = [...element.querySelectorAll<HTMLButtonElement>('.board__team')].find(
      (button) => button.textContent!.includes('Mighty Mews'),
    )!;
    tile.click();
    harness.detectChanges();
    expect(text()).toContain('Scary speed');
    expect(text()).toContain('Speed Control 5/5');
  });

  it('says the grades are private to a visitor', async () => {
    const { text } = await render(
      of(shared({ private: true, teams: [], ballot: null })),
    );
    expect(text()).toContain('These grades are private');
  });

  it('speaks to the owner when nothing is graded', async () => {
    const { text } = await render(of(shared({ isYou: true, ballot: null })));
    expect(text()).toContain('Your Grades');
    expect(text()).toContain("You haven't graded any teams here yet.");
    expect(text()).toContain('Edit Grades');
  });

  it('treats an unknown profile as a dead link', async () => {
    const missing = new ApiError(
      new HttpErrorResponse({ status: 404, statusText: 'Not Found' }),
    );
    const { text } = await render(throwError(() => missing));
    expect(text()).toContain("This link doesn't match anyone's grades.");
  });
});
