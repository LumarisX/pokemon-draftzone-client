import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectOptionComponent } from './select-option.component';
import { SelectComponent } from './select.component';

@Component({
  imports: [SelectComponent, SelectOptionComponent],
  template: `
    <pdz-select
      searchable
      collapsibleGroups
      descriptions="help"
      aria-label="Ruleset"
      [value]="value()"
    >
      <pdz-option group="Champions" value="md" label="Reg M-D" description="Newest regulation" />
      <pdz-option group="Champions" value="mc" label="Reg M-C" description="Older regulation" />
      <pdz-option group="Gen 9" value="natdex" label="National Dex" fullLabel="Gen 9 National Dex" description="Gen 9 and before" />
      <pdz-option group="Gen 9" value="paldea" label="Paldea Dex" />
      <pdz-option group="Gen 8" value="galar" label="Galar Dex" />
    </pdz-select>
  `,
})
class HostComponent {
  value = signal<string | undefined>('md');
}

describe('SelectComponent groups and help descriptions', () => {
  let fixture: ComponentFixture<HostComponent>;
  let element: HTMLElement;

  const panel = () => element.querySelector('.pdz-select__panel') as HTMLElement;
  const labels = () =>
    Array.from(element.querySelectorAll('.pdz-select__option-label')).map(
      (node) => node.textContent?.trim(),
    );
  const headers = () =>
    Array.from(
      element.querySelectorAll<HTMLElement>('.pdz-select__group--toggle'),
    );

  function open() {
    (element.querySelector('.pdz-select__trigger') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  function search(text: string) {
    const input = element.querySelector(
      '.pdz-select__search-input',
    ) as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    HTMLElement.prototype.showPopover ??= function () {};
    HTMLElement.prototype.hidePopover ??= function () {};
    fixture = TestBed.createComponent(HostComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('opens with only the first group expanded', () => {
    open();
    expect(labels()).toEqual(['Reg M-D', 'Reg M-C']);
    expect(headers().map((h) => h.getAttribute('aria-expanded'))).toEqual([
      'true',
      'false',
      'false',
    ]);
  });

  it('also expands the group holding the selection', () => {
    fixture.componentInstance.value.set('galar');
    fixture.detectChanges();
    open();
    expect(labels()).toEqual(['Reg M-D', 'Reg M-C', 'Galar Dex']);
  });

  it('opens every group when openGroups is all', () => {
    TestBed.resetTestingModule();
    TestBed.overrideTemplate(
      HostComponent,
      `<pdz-select collapsibleGroups openGroups="all" aria-label="Format" value="s">
        <pdz-option group="Singles" value="s" label="Singles" />
        <pdz-option group="Doubles" value="d" label="VGC" />
      </pdz-select>`,
    );
    fixture = TestBed.createComponent(HostComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
    open();
    expect(labels()).toEqual(['Singles', 'VGC']);
  });

  it('gathers options from one group under a single header', () => {
    TestBed.resetTestingModule();
    TestBed.overrideTemplate(
      HostComponent,
      `<pdz-select aria-label="Team" value="a">
        <pdz-option group="Speed" value="a" label="Alpha" />
        <pdz-option group="Defense" value="b" label="Bravo" />
        <pdz-option group="Speed" value="c" label="Charlie" />
        <pdz-option group="Defense" value="d" label="Delta" />
      </pdz-select>`,
    );
    fixture = TestBed.createComponent(HostComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
    open();
    const groups = Array.from(element.querySelectorAll('.pdz-select__group')).map(
      (node) => node.textContent?.trim(),
    );
    expect(groups).toEqual(['Speed', 'Defense']);
    expect(labels()).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta']);
  });

  it('toggles a group from its header', () => {
    open();
    headers()[1].click();
    fixture.detectChanges();
    expect(labels()).toContain('Paldea Dex');
    headers()[0].click();
    fixture.detectChanges();
    expect(labels()).toEqual(['National Dex', 'Paldea Dex']);
  });

  it('shows the full label once picked and the short one in the list', () => {
    const trigger = () =>
      element.querySelector('.pdz-select__value')?.textContent?.trim();
    expect(trigger()).toBe('Champions · Reg M-D');
    fixture.componentInstance.value.set('natdex');
    fixture.detectChanges();
    expect(trigger()).toBe('Gen 9 National Dex');
    open();
    expect(labels()).toContain('National Dex');
  });

  it('finds an option by its full label', () => {
    open();
    search('gen 9 national');
    expect(labels()).toEqual(['National Dex']);
  });

  it('shows every match while searching', () => {
    open();
    search('dex');
    expect(labels()).toEqual(['National Dex', 'Paldea Dex', 'Galar Dex']);
    expect(headers()).toHaveLength(0);
  });

  it('expands a collapsed group from the keyboard', () => {
    open();
    const input = element.querySelector(
      '.pdz-select__search-input',
    ) as HTMLInputElement;
    const press = (key: string) => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key }));
      fixture.detectChanges();
    };
    press('ArrowDown');
    press('ArrowDown');
    press('Enter');
    expect(labels()).toContain('National Dex');
    expect(panel()).toBeTruthy();
  });

  it('keeps descriptions off the row and on the help mark', () => {
    open();
    expect(element.querySelector('.pdz-select__option-description')).toBeNull();
    const marks = element.querySelectorAll('.pdz-select__option-help');
    expect(marks).toHaveLength(2);
    const options = element.querySelectorAll('[role="option"]');
    expect(options[1].getAttribute('aria-description')).toBe(
      'Newest regulation',
    );
  });

  it('does not pick the option when the help mark is clicked', () => {
    open();
    const marks = element.querySelectorAll<HTMLElement>(
      '.pdz-select__option-help',
    );
    marks[1].click();
    fixture.detectChanges();
    expect(element.querySelector('.pdz-select__trigger')?.textContent).toContain(
      'Reg M-D',
    );
  });
});
