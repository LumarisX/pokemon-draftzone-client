import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Summary } from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { SummaryCoreComponent } from '@pdz/shared/widgets/summary-core/summary-core.component';
import { StatTableEntry } from './stat-table';
import { StatTableRowComponent } from './stat-table-row.component';
import { StatTableComponent } from './stat-table.component';

function pokemon(
  index: number,
  name: string,
  spe: number,
  overall: number,
): Summary['team'][number] {
  return {
    id: name.toLowerCase(),
    name,
    index,
    types: ['Normal'],
    abilities: ['Pressure'],
    baseStats: { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe },
    bst: 400 + spe,
    scores: { power: 5, bulk: 5, speed: 5, overall },
  } as Summary['team'][number];
}

const SUMMARY: Summary = {
  teamName: 'Test',
  team: [
    pokemon(0, 'Slowbro', 30, 4),
    pokemon(1, 'Jolteon', 130, 6),
    pokemon(2, 'Snorlax', 30, 5),
  ],
  stats: { mean: {}, median: {}, max: {} },
};

function names(fixture: ComponentFixture<unknown>): string[] {
  return Array.from(
    fixture.nativeElement.querySelectorAll('.stat-table-row__name'),
    (el: Element) => el.textContent!.trim(),
  );
}

describe('SummaryCoreComponent on pdz-stat-table', () => {
  let fixture: ComponentFixture<SummaryCoreComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SummaryCoreComponent);
    fixture.componentRef.setInput('summary', SUMMARY);
    fixture.detectChanges();
  });

  it('sorts by speed, fastest first', () => {
    expect(names(fixture)[0]).toBe('Jolteon');
  });

  it('sorts by name when the Name header is clicked, then reverses', () => {
    const header: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.stat-table__header--name button',
    );
    header.click();
    fixture.detectChanges();
    expect(names(fixture)).toEqual(['Jolteon', 'Slowbro', 'Snorlax']);

    header.click();
    fixture.detectChanges();
    expect(names(fixture)).toEqual(['Snorlax', 'Slowbro', 'Jolteon']);
  });

  it('marks only the sorted header', () => {
    const sorted = fixture.nativeElement.querySelectorAll(
      '.stat-table__header--sorted',
    );
    expect(sorted.length).toBe(1);
    expect(sorted[0].textContent.trim()).toBe('SPE');
  });

  it('averages each column in the footer', () => {
    const columns = fixture.nativeElement.querySelectorAll(
      '.stat-table-foot__column',
    );
    const speed = columns[5].querySelectorAll('.stat-table-foot__value');
    expect(speed[0].textContent.trim()).toBe('63');
    expect(speed[1].textContent.trim()).toBe('30');
    expect(speed[2].textContent.trim()).toBe('130');
  });
});

@Component({
  imports: [StatTableComponent, StatTableRowComponent],
  template: `
    <pdz-stat-table lead trailLabel="Cost">
      <pdz-stat-table-row clickable [entry]="entry" (activated)="opened.set(opened() + 1)">
        <button pdz-stat-table-lead class="add" (click)="added.set(added() + 1)">+</button>
        <span pdz-stat-table-trail class="cost">12 pts</span>
      </pdz-stat-table-row>
    </pdz-stat-table>
  `,
})
class ClickableHost {
  readonly opened = signal(0);
  readonly added = signal(0);
  readonly entry: StatTableEntry = {
    name: 'Jolteon',
    types: ['Electric'],
    abilities: ['Volt Absorb'],
    baseStats: { hp: 65, atk: 65, def: 60, spa: 110, spd: 95, spe: 130 },
    bst: 525,
  };
}

describe('StatTableRowComponent', () => {
  let fixture: ComponentFixture<ClickableHost>;

  beforeEach(() => {
    fixture = TestBed.createComponent(ClickableHost);
    fixture.detectChanges();
  });

  it('projects the lead and trail cells', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.stat-table-row__cell--lead .add')).not.toBeNull();
    expect(el.querySelector('.stat-table-row__cell--trail .cost')).not.toBeNull();
  });

  it('opens from the name button without also opening from the lead button', () => {
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector<HTMLButtonElement>('.stat-table-row__name--button')!.click();
    el.querySelector<HTMLButtonElement>('.add')!.click();
    expect(fixture.componentInstance.opened()).toBe(1);
    expect(fixture.componentInstance.added()).toBe(1);
  });
});
