import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { TYPICAL_RULES } from '@pdz/features/league-zone/league-rules-overview/rules.samples';
import { RulesPage } from '@pdz/features/league-zone/league-rules-overview/rules.types';
import { RulesTopicsComponent } from '@pdz/features/league-zone/league-rules-overview/rules-topics.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { of, throwError } from 'rxjs';
import { LeagueRulesFormComponent } from './league-rules-form.component';

const CONDUCT: League.RuleSection = { title: 'Conduct', body: 'Be nice' };
const PAGE: RulesPage = {
  facts: TYPICAL_RULES,
  shown: {},
  sections: [CONDUCT],
};

function setup(service: Partial<Record<keyof LeagueZoneService, jest.Mock>>) {
  const toast = { error: jest.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LeagueZoneService, useValue: service },
      { provide: ToastService, useValue: toast },
    ],
    imports: [LeagueRulesFormComponent],
  }).overrideComponent(RulesTopicsComponent, {
    set: { template: '', imports: [] },
  });
  const fixture = TestBed.createComponent(LeagueRulesFormComponent);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const button = (label: string) =>
    [...root.querySelectorAll('button')].find((option) =>
      option.textContent?.includes(label),
    )!;
  const click = (label: string) => {
    button(label).click();
    fixture.detectChanges();
  };
  return { fixture, root, button, click, toast };
}

describe('LeagueRulesFormComponent', () => {
  it('saves the new topic of a section and leaves blank ones out', () => {
    const saveRules = jest.fn(() => of({ message: '' }));
    const { fixture, button, click, root } = setup({
      getRulesPage: jest.fn(() => of(PAGE)),
      saveRules,
    });

    click('Add Section');
    expect(button('Save Rules').disabled).toBe(true);

    const body = root.querySelector('textarea')!;
    body.value = 'Best of 3';
    body.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    click('Add Section');
    click('Save Rules');

    expect(saveRules).toHaveBeenCalledWith({
      shown: {},
      sections: [CONDUCT, { title: '', body: 'Best of 3', topic: 'format' }],
    });
    expect(button('Save Rules').disabled).toBe(true);
  });

  it('keeps the edit and says why when a save fails', () => {
    const { button, click, toast } = setup({
      getRulesPage: jest.fn(() => of(PAGE)),
      saveRules: jest.fn(() => throwError(() => new Error('down'))),
    });

    click('Conduct');
    click('Delete');
    click('Save Rules');

    expect(toast.error).toHaveBeenCalled();
    expect(button('Save Rules').disabled).toBe(false);
  });

  it('offers no editor when the rules did not load, so nothing is overwritten', () => {
    const getRulesPage = jest
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('down')))
      .mockReturnValueOnce(of(PAGE));
    const { button, click, root } = setup({ getRulesPage });

    expect(root.querySelector('pdz-rules-editor')).toBeNull();
    expect(button('Save Rules').disabled).toBe(true);

    click('Try Again');
    expect(root.querySelector('pdz-rules-editor')).not.toBeNull();
  });
});
