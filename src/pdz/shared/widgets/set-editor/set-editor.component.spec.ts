import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { createSet, getStatSystem, type PokemonSet } from '@pdz/sets';
import { SetEditorComponent } from './set-editor.component';
import { SetPickerComponent } from './set-picker.component';

const base = { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 };
const options = (...ids: string[]) => [
  { label: null, options: ids.map((id) => ({ id, name: id })) },
];

function setup() {
  const fixture = TestBed.createComponent(SetEditorComponent);
  let set: PokemonSet = createSet({
    id: 'garchomp',
    moves: ['earthquake', 'outrage'],
  });
  const inputs = {
    set,
    rules: getStatSystem('evs'),
    base,
    items: options('leftovers'),
    abilities: options('roughskin'),
    moves: options('earthquake', 'outrage'),
  };
  for (const [name, value] of Object.entries(inputs))
    fixture.componentRef.setInput(name, value);
  fixture.componentInstance.changed.subscribe((change) => {
    set = change(set);
    fixture.componentRef.setInput('set', set);
    fixture.detectChanges();
  });
  fixture.detectChanges();
  return { fixture, current: () => set };
}

describe('SetEditorComponent', () => {
  it('caps the points typed for a stat', () => {
    const { fixture, current } = setup();
    const box: HTMLInputElement = fixture.nativeElement.querySelector(
      '[aria-label="Attack EVs"]',
    );
    box.value = '999';
    box.dispatchEvent(new Event('change'));
    expect(current().evs.atk).toBe(252);
    expect(box.value).toBe('252');
  });

  it('moves a move rather than having it twice', () => {
    const { fixture, current } = setup();
    const third = fixture.debugElement
      .queryAll(By.directive(SetPickerComponent))
      .map((item) => item.componentInstance as SetPickerComponent)
      .find((picker) => picker.label() === 'Move 3')!;
    third.picked.emit('earthquake');
    expect(current().moves).toEqual([null, 'outrage', 'earthquake', null]);
  });
});
