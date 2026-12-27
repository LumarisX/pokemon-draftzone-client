import { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RoleService } from '@pdz/core/services/role.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { NEVER, of, throwError } from 'rxjs';
import { QuickDraftComponent } from './quick-draft.component';
import { QuickDraftPokemon, QuickDraftSettings } from './quick-draft.model';
import { QuickDraftService } from './quick-draft.service';
import { quickDraftStorage, SoloDraft } from './quick-draft.storage';

const settings: QuickDraftSettings = {
  ruleset: 'Champions MC',
  format: 'Singles',
  rerolls: 1,
  megas: 'one',
  tiers: [
    { tier: 'OU', count: 1 },
    { tier: 'UU', count: 1 },
  ],
};

type QuickDraftInternals = {
  draft: () => SoloDraft;
  initial: () => QuickDraftSettings;
  loadError: () => string | null;
  code: WritableSignal<string>;
  codeError: () => string | null;
  startSolo(settings: QuickDraftSettings): void;
  pick(pokemon: QuickDraftPokemon): void;
  reroll(): void;
  retry(): void;
  joinRoom(): void;
  changeSettings(): Promise<void>;
};

describe('QuickDraftComponent', () => {
  let drawn: number;
  let drawOptions: jest.Mock;
  let confirm: jest.Mock;
  let navigate: jest.Mock;

  function render() {
    TestBed.overrideComponent(QuickDraftComponent, {
      set: { imports: [], template: '' },
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: QuickDraftService, useValue: { drawOptions } },
        { provide: DialogService, useValue: { confirm } },
        { provide: ToastService, useValue: { error: jest.fn() } },
        { provide: RoleService, useValue: { me$: of(null) } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    return TestBed.createComponent(QuickDraftComponent)
      .componentInstance as unknown as QuickDraftInternals;
  }

  beforeEach(() => {
    localStorage.clear();
    drawn = 0;
    drawOptions = jest.fn((_settings, tier) =>
      of([{ id: `mon${drawn++}`, name: 'Mon', tier } as QuickDraftPokemon]),
    );
    confirm = jest.fn(async () => true);
    navigate = jest.fn();
  });

  it('drafts one Pokémon per tier and finishes', () => {
    const page = render();
    page.startSolo(settings);
    page.pick(page.draft().options[0]);
    expect(page.draft().finished).toBe(false);
    page.pick(page.draft().options[0]);
    expect(page.draft().finished).toBe(true);
    expect(drawOptions.mock.calls.map(([, tier]) => tier)).toEqual([
      'OU',
      'UU',
    ]);
  });

  it('rerolls without the Pokémon already shown, once per reroll', () => {
    const page = render();
    page.startSolo(settings);
    page.reroll();
    page.reroll();
    expect(drawOptions).toHaveBeenCalledTimes(2);
    expect(drawOptions.mock.calls[1][3]).toEqual(['mon0']);
    expect(page.draft().rerolls).toBe(0);
  });

  it('ignores picks and rerolls while options load', () => {
    const page = render();
    page.startSolo(settings);
    const [option] = page.draft().options;
    drawOptions.mockReturnValue(NEVER);
    page.pick(option);
    page.pick(option);
    page.reroll();
    expect(page.draft().team).toHaveLength(1);
    expect(page.draft().rerolls).toBe(1);
  });

  it('picks up a saved draft after a reload', () => {
    const page = render();
    page.startSolo(settings);
    page.pick(page.draft().options[0]);
    const saved = page.draft();

    TestBed.resetTestingModule();
    expect(render().draft()).toEqual(saved);
    expect(drawOptions).toHaveBeenCalledTimes(2);
  });

  it('keeps the draft on a failed load and tries again', () => {
    drawOptions.mockReturnValueOnce(throwError(() => new Error('offline')));
    const page = render();
    page.startSolo(settings);
    expect(page.loadError()).toBe('Could not load Pokémon to pick from.');
    page.retry();
    expect(page.loadError()).toBeNull();
    expect(page.draft().options).toHaveLength(1);
  });

  it('asks before throwing picks away and keeps the settings', async () => {
    const page = render();
    page.startSolo(settings);
    page.pick(page.draft().options[0]);
    confirm.mockResolvedValueOnce(false);
    await page.changeSettings();
    expect(page.draft()).not.toBeNull();
    await page.changeSettings();
    expect(page.draft()).toBeNull();
    expect(page.initial()).toEqual(settings);
    expect(quickDraftStorage.solo()).toBeNull();
  });

  it('opens a room only with a full code', () => {
    const page = render();
    page.code.set('ab2');
    page.joinRoom();
    expect(navigate).not.toHaveBeenCalled();
    expect(page.codeError()).toContain('5 characters');
    page.code.set(' ab2cd ');
    page.joinRoom();
    expect(navigate).toHaveBeenCalledWith(['/', 'tools', 'quick-draft', 'AB2CD']);
  });
});
