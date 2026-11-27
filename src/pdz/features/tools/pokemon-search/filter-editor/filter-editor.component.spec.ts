import { ComponentFixture, TestBed } from '@angular/core/testing';
import { filterLabel } from '../filter-label';
import { FIELD_DEFINITIONS, SearchField, SearchFilter } from '../pokemon-search.types';
import { FilterEditorComponent } from './filter-editor.component';

function field(key: SearchField) {
  return FIELD_DEFINITIONS.find((entry) => entry.key === key)!;
}

function setup(key: SearchField, filter: SearchFilter | null = null) {
  const fixture = TestBed.createComponent(FilterEditorComponent);
  fixture.componentRef.setInput('field', field(key));
  fixture.componentRef.setInput('filter', filter);
  const applied: SearchFilter[] = [];
  fixture.componentInstance.applied.subscribe((value) => applied.push(value));
  fixture.detectChanges();
  return { fixture, applied };
}

function button(fixture: ComponentFixture<unknown>, text: string) {
  return Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
  ).find((el) => el.textContent?.trim() === text);
}

describe('FilterEditorComponent', () => {
  it('adds a number filter with the chosen condition', () => {
    const { fixture, applied } = setup('spe');
    fixture.componentInstance.operator.set('gte');
    fixture.componentInstance.value.set('100');
    button(fixture, 'Add')!.click();
    expect(applied).toEqual([{ field: 'spe', operator: 'gte', value: 100 }]);
  });

  it('ignores an empty value', () => {
    const { fixture, applied } = setup('spe');
    button(fixture, 'Add')!.click();
    expect(applied).toEqual([]);
  });

  it('adds a type filter as soon as a type is picked', () => {
    const { fixture, applied } = setup('types');
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-label="Dragon"]')!
      .click();
    expect(applied).toEqual([{ field: 'types', operator: 'contains', value: 'Dragon' }]);
  });

  it('adds a yes/no filter as soon as an answer is picked', () => {
    const { fixture, applied } = setup('isMega');
    fixture.componentInstance.choose(true);
    expect(applied).toEqual([{ field: 'isMega', operator: 'eq', value: true }]);
  });

  it('prefills an existing filter and offers Update', () => {
    const { fixture } = setup('spe', { field: 'spe', operator: 'lt', value: 50 });
    expect(fixture.componentInstance.operator()).toBe('lt');
    expect(fixture.componentInstance.value()).toBe(50);
    expect(button(fixture, 'Update')).toBeTruthy();
  });

  it('offers known values as a dropdown and adds on pick', () => {
    const fixture = TestBed.createComponent(FilterEditorComponent);
    fixture.componentRef.setInput('field', field('abilities'));
    fixture.componentRef.setInput('options', ['Levitate', 'Magic Guard']);
    const applied: SearchFilter[] = [];
    fixture.componentInstance.applied.subscribe((value) => applied.push(value));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('pdz-select[searchable]')).not.toBeNull();
    expect(el.querySelector('input.pdz-input')).toBeNull();
    fixture.componentInstance.choose('Levitate');
    expect(applied).toEqual([{ field: 'abilities', operator: 'contains', value: 'Levitate' }]);
    expect(fixture.componentInstance.value()).toBeNull();
  });

  it('leaves values already picked out of the dropdown', () => {
    const fixture = TestBed.createComponent(FilterEditorComponent);
    fixture.componentRef.setInput('field', field('abilities'));
    fixture.componentRef.setInput('options', ['Levitate', 'Magic Guard']);
    fixture.componentRef.setInput('existing', [
      { field: 'abilities', operator: 'contains', value: 'Levitate' },
    ]);
    fixture.detectChanges();
    expect(fixture.componentInstance.available()).toEqual(['Magic Guard']);
  });

  it('shows picked types and removes one when clicked again', () => {
    const dragon: SearchFilter = { field: 'types', operator: 'contains', value: 'Dragon' };
    const fixture = TestBed.createComponent(FilterEditorComponent);
    fixture.componentRef.setInput('field', field('types'));
    fixture.componentRef.setInput('existing', [dragon]);
    const removed: SearchFilter[] = [];
    fixture.componentInstance.removed.subscribe((value) => removed.push(value));
    fixture.detectChanges();
    const tile = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Dragon"]',
    )!;
    expect(tile.getAttribute('aria-pressed')).toBe('true');
    tile.click();
    expect(removed).toEqual([dragon]);
  });

  it('has no separate header or apply and close icons', () => {
    const { fixture } = setup('spe');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-label="Apply filter"]')).toBeNull();
    expect(el.textContent).not.toContain('Speed');
  });
});

describe('filterLabel', () => {
  it('reads like the setting it describes', () => {
    expect(filterLabel({ field: 'spe', operator: 'gte', value: 100 })).toBe('Speed ≥ 100');
    expect(filterLabel({ field: 'types', operator: 'contains', value: 'Dragon' })).toBe('Types: Dragon');
    expect(filterLabel({ field: 'types', operator: 'notContains', value: 'Fire' })).toBe('Types: not Fire');
    expect(filterLabel({ field: 'isMega', operator: 'eq', value: false })).toBe('Mega: No');
  });
});
