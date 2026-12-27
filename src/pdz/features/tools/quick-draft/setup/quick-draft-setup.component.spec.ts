import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { QuickDraftSettings, QuickDraftSetup } from '../quick-draft.model';
import { QuickDraftService } from '../quick-draft.service';
import { QuickDraftSetupComponent } from './quick-draft-setup.component';

const SETUPS: Record<string, QuickDraftSetup> = {
  Full: {
    hasMegas: true,
    tiers: ['OU', 'UU', 'RU'].map((name) => ({
      name,
      count: 50,
      examples: [],
    })),
    templates: [
      { size: 6, rerolls: 0, tiers: [{ tier: 'OU', count: 6 }] },
      { size: 8, rerolls: 1, tiers: [{ tier: 'UU', count: 8 }] },
    ],
  },
  Small: {
    hasMegas: false,
    tiers: [{ name: 'OU', count: 9, examples: [] }],
    templates: [
      { size: 6, rerolls: 0, tiers: [{ tier: 'OU', count: 6 }] },
      { size: 8, rerolls: 1, tiers: [{ tier: 'OU', count: 8 }] },
    ],
  },
  None: { hasMegas: false, tiers: [], templates: [] },
};

const base: QuickDraftSettings = {
  ruleset: 'Full',
  format: 'Singles',
  rerolls: 4,
  megas: 'any',
  tiers: [],
};

@Component({
  imports: [QuickDraftSetupComponent],
  template: `<pdz-quick-draft-setup
    [initial]="initial()"
    (settingsChange)="settings = $event"
  />`,
})
class HostComponent {
  initial = signal(base);
  settings: QuickDraftSettings | null = null;
}

describe('QuickDraftSetupComponent', () => {
  let setup: jest.Mock;

  function render(initial: Partial<QuickDraftSettings> = {}) {
    TestBed.overrideComponent(QuickDraftSetupComponent, {
      set: { imports: [], template: '' },
    });
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [{ provide: QuickDraftService, useValue: { setup } }],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.initial.set({ ...base, ...initial });
    const refresh = () => {
      fixture.detectChanges();
      TestBed.tick();
      fixture.detectChanges();
    };
    refresh();
    return {
      host: fixture.componentInstance,
      form: fixture.debugElement.children[0].componentInstance,
      refresh,
    };
  }

  beforeEach(() => {
    setup = jest.fn((ruleset: string) => of(SETUPS[ruleset]));
  });

  it('starts on the team of 8 and keeps the saved rerolls and Mega rule', () => {
    const { host } = render();
    expect(host.settings).toEqual({
      ...base,
      tiers: [{ tier: 'UU', count: 8 }],
    });
  });

  it('opens on the template the saved tiers match', () => {
    const { form } = render({ tiers: [{ tier: 'OU', count: 6 }] });
    expect(form.choice()).toBe(6);
  });

  it('opens saved tiers that match no template as Custom', () => {
    const { host, form } = render({ tiers: [{ tier: 'RU', count: 3 }] });
    expect(form.choice()).toBe('custom');
    expect(host.settings?.tiers).toEqual([{ tier: 'RU', count: 3 }]);
  });

  it('refits the template and drops missing tiers when the ruleset changes', () => {
    const { host, form, refresh } = render();
    form.setRuleset('Small');
    refresh();
    expect(host.settings?.tiers).toEqual([{ tier: 'OU', count: 8 }]);

    form.setRuleset('Full');
    refresh();
    form.setCount('UU', 0);
    form.setCount('OU', 2);
    form.setRuleset('Small');
    refresh();
    expect(host.settings?.tiers).toEqual([{ tier: 'OU', count: 2 }]);
  });

  it('has no settings while the team is empty', () => {
    const { host, form, refresh } = render();
    form.setCount('UU', 0);
    refresh();
    expect(host.settings).toBeNull();
  });

  it('starts from the chosen size when a tier count changes', () => {
    const { host, form, refresh } = render();
    form.setCount('OU', 1);
    refresh();
    expect(form.choice()).toBe('custom');
    expect(host.settings?.tiers).toEqual([
      { tier: 'OU', count: 1 },
      { tier: 'UU', count: 8 },
    ]);

    form.setCount('OU', 0);
    expect(form.choice()).toBe(8);
  });

  it('has no settings while another ruleset loads', () => {
    const { host, form, refresh } = render();
    setup.mockReturnValueOnce(NEVER);
    form.setRuleset('Small');
    refresh();
    expect(form.state().data).toBe(SETUPS['Full']);
    expect(host.settings).toBeNull();
  });

  it('has no settings when the format has no Pokémon', () => {
    expect(render({ ruleset: 'None' }).host.settings).toBeNull();
  });

  it('shows a failed load and loads again on retry', () => {
    setup.mockReturnValueOnce(throwError(() => new Error('offline')));
    const { host, form, refresh } = render();
    expect(form.state().error).toBe('Could not load the tiers.');
    form.retry();
    refresh();
    expect(host.settings).not.toBeNull();
  });
});
