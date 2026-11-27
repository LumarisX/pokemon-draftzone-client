import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatStripComponent } from './stat-strip.component';
import { StatTableStats } from './stat-table';

const GARCHOMP: StatTableStats = {
  baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
  bst: 600,
  scores: { power: 7.2, bulk: 6.1, speed: 7, overall: 7.4 },
};

function texts(
  fixture: ComponentFixture<StatStripComponent>,
  selector: string,
): string[] {
  return Array.from(
    fixture.nativeElement.querySelectorAll(selector),
    (el: Element) => el.textContent!.trim(),
  );
}

describe('StatStripComponent', () => {
  let fixture: ComponentFixture<StatStripComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(StatStripComponent);
    fixture.componentRef.setInput('stats', GARCHOMP);
  });

  it('shows the six base stats and BST under their labels', () => {
    fixture.detectChanges();
    expect(texts(fixture, 'dt')).toEqual([
      'HP',
      'ATK',
      'DEF',
      'SPA',
      'SPD',
      'SPE',
      'BST',
    ]);
    expect(texts(fixture, 'dd')).toEqual([
      '108',
      '130',
      '95',
      '80',
      '85',
      '102',
      '600',
    ]);
    expect(texts(fixture, '.stat-strip__group')).toEqual(['Stats']);
  });

  it('shows scores to one decimal with their names for screen readers', () => {
    fixture.componentRef.setInput('group', 'scores');
    fixture.detectChanges();
    expect(texts(fixture, 'dd')).toEqual(['7.2', '6.1', '7.0', '7.4']);
    expect(texts(fixture, 'dt pdz-icon[aria-hidden="true"]')).toHaveLength(4);
    expect(texts(fixture, 'dt .stat-strip__hidden')).toEqual([
      'Power Score',
      'Bulk Score',
      'Speed Score',
      'Overall Score',
    ]);
  });

  it('colors each cell and rounds only the ends of the strip', () => {
    fixture.detectChanges();
    const cells: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('dd'),
    );
    expect(cells.every((cell) => cell.style.backgroundColor !== '')).toBe(true);
    expect(cells[0].classList).toContain('stat-strip__cell--start');
    expect(cells[6].classList).toContain('stat-strip__cell--end');
    expect(
      cells
        .slice(1, 6)
        .some(
          (cell) =>
            cell.classList.contains('stat-strip__cell--start') ||
            cell.classList.contains('stat-strip__cell--end'),
        ),
    ).toBe(false);
  });
});
