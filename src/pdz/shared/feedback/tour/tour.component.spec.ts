import { ComponentFixture, TestBed } from '@angular/core/testing';
import { centerCard, dockCard, intersect, placeBeside } from './tour-placement';
import { TourComponent } from './tour.component';

const screen = { left: 0, top: 0, width: 1200, height: 800 };
const card = { width: 300, height: 150 };

describe('tour placement', () => {
  it('goes beside the target, wherever there is room', () => {
    const box = { width: 200, height: 100 };
    expect(placeBeside({ left: 100, top: 300, ...box }, card, screen)).toEqual({
      left: 312,
      top: 275,
    });
    expect(placeBeside({ left: 900, top: 300, ...box }, card, screen)).toEqual({
      left: 588,
      top: 275,
    });
  });

  it('goes under or over a full-width target', () => {
    const wide = { left: 20, width: 1160, height: 60 };
    expect(placeBeside({ ...wide, top: 100 }, card, screen).top).toBe(172);
    expect(placeBeside({ ...wide, top: 700 }, card, screen).top).toBe(538);
  });

  it('takes the corner when the target fills the page', () => {
    expect(placeBeside(screen, card, screen)).toEqual({ left: 888, top: 638 });
  });

  it('docks to the bottom unless that hides the target', () => {
    const phone = { left: 0, top: 50, width: 375, height: 750 };
    const target = { left: 0, width: 375, height: 80 };
    expect(dockCard({ ...target, top: 200 }, card, phone).top).toBe(638);
    expect(dockCard({ ...target, top: 700 }, card, phone).top).toBe(62);
    expect(dockCard(null, card, phone).top).toBe(638);
  });

  it('centers without a target and clips to what shows', () => {
    expect(centerCard(card, screen)).toEqual({ left: 450, top: 325 });
    expect(
      intersect(screen, { left: 1100, top: -20, width: 200, height: 100 }),
    ).toEqual({ left: 1100, top: 0, width: 100, height: 80 });
    expect(
      intersect(screen, { left: 1300, top: 0, width: 10, height: 10 }),
    ).toBeNull();
  });
});

describe('TourComponent', () => {
  const steps = ['One', 'Two', 'Three'].map((title) => ({
    target: 'nothing',
    title,
    text: `${title}.`,
  }));
  let fixture: ComponentFixture<TourComponent>;
  let moves: number[];
  let ends: number;

  beforeEach(() => {
    moves = [];
    ends = 0;
    fixture = TestBed.createComponent(TourComponent);
    fixture.componentInstance.stepChange.subscribe((to) => moves.push(to));
    fixture.componentInstance.ended.subscribe(() => ends++);
    show(0);
  });

  function show(index: number): void {
    fixture.componentRef.setInput('steps', steps);
    fixture.componentRef.setInput('index', index);
    fixture.detectChanges();
  }

  const buttons = () =>
    Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('button'),
    );
  const button = (label: string) =>
    buttons().find((element) => element.textContent?.trim() === label);

  it('steps forward and back', () => {
    expect(button('Back')!.disabled).toBe(true);
    button('Next')!.click();
    show(1);
    button('Back')!.click();
    expect(moves).toEqual([1, 0]);
  });

  it('has no Next on the last step', () => {
    show(2);
    expect(button('Next')).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('3 of 3');
  });

  it('ends from the button or Escape', () => {
    button('End Tour')!.click();
    fixture.nativeElement
      .querySelector('[role=dialog]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(ends).toBe(2);
  });
});
