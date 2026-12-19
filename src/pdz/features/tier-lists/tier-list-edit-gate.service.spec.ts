import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '@pdz/core/services/api-error';
import { TournamentTierListService } from '@pdz/features/league-zone/tournament-settings/tournament-tier-list.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListEditGate } from './tier-list-edit-gate.service';
import { TierListMeta } from './tier-list.model';

type Tournament = NonNullable<TierListMeta['tournament']>;

function listMeta(tournament: Partial<Tournament> | null = {}): TierListMeta {
  return {
    slug: 'spring-list',
    version: 3,
    access: 'edit',
    visibility: 'public',
    locked: false,
    tournament: tournament && {
      name: 'Spring Cup',
      leagueSlug: 'league',
      tournamentSlug: 'spring-cup',
      completed: false,
      latestVersion: 3,
      behind: false,
      shared: null,
      ...tournament,
    },
  } as TierListMeta;
}

function refusal(code: string, details: Record<string, unknown>) {
  return throwError(
    () =>
      new ApiError(
        new HttpErrorResponse({
          status: 409,
          error: { error: { code, message: 'No', details } },
        }),
      ),
  );
}

describe('TierListEditGate', () => {
  const options = { changesContent: true, unlocked: false };
  let choose: jest.Mock;
  let open: jest.Mock;
  let copy: jest.Mock;
  let send: jest.Mock;
  let gate: TierListEditGate;

  beforeEach(() => {
    choose = jest.fn();
    open = jest.fn().mockReturnValue({ closed: Promise.resolve(true) });
    copy = jest
      .fn()
      .mockReturnValue(of({ slug: 'copy', name: 'Spring Cup Tier List', version: 1 }));
    send = jest.fn().mockReturnValue(of('saved'));
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogService, useValue: { choose, open, confirm: jest.fn() } },
        { provide: ToastService, useValue: { error: jest.fn() } },
        { provide: TournamentTierListService, useValue: { copy } },
      ],
    });
    gate = TestBed.inject(TierListEditGate);
  });

  it('saves without asking outside a tournament or when nobody else is affected', async () => {
    await expect(gate.save(signal(listMeta(null)), send, options)).resolves.toBe('saved');
    await expect(gate.save(signal(listMeta()), send, options)).resolves.toBe('saved');
    expect(choose).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(false);
  });

  it('asks once before editing a shared list', async () => {
    const meta = signal<TierListMeta | null>(listMeta({ shared: 'public' }));
    choose.mockResolvedValue('edit');

    await gate.save(meta, send, options);
    await gate.save(meta, send, options);

    expect(choose).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenNthCalledWith(2, true);
  });

  it('saves nothing when the question is cancelled', async () => {
    choose.mockResolvedValue(null);
    await expect(
      gate.save(signal(listMeta({ shared: 'public' })), send, options),
    ).resolves.toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('saves onto the copy when one is made', async () => {
    const meta = signal<TierListMeta | null>(listMeta({ shared: 'tournaments' }));
    const onCopied = jest.fn();
    choose.mockResolvedValue('copy');
    send.mockImplementation(() => of(meta()!.version));

    await expect(gate.save(meta, send, { ...options, onCopied })).resolves.toBe(1);

    expect(copy).toHaveBeenCalledWith(3);
    expect(send).toHaveBeenCalledWith(false);
    expect(onCopied).toHaveBeenCalledWith(expect.objectContaining({ slug: 'copy' }));
    expect(meta()).toMatchObject({
      slug: 'copy',
      version: 1,
      tournament: { shared: null, behind: false },
    });
  });

  it('keeps the editor on its starting version after an update, so edits merge', async () => {
    const meta = signal<TierListMeta | null>(listMeta({ behind: true, latestVersion: 5 }));
    choose.mockResolvedValue('update');

    await gate.save(meta, send, options);

    expect(open.mock.calls[0][1].data).toMatchObject({ slug: 'spring-list', version: 5 });
    expect(meta()).toMatchObject({ version: 3, tournament: { behind: false } });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('stops after an update when the caller has to start again', async () => {
    choose.mockResolvedValue('update');
    const result = await gate.save(
      signal(listMeta({ behind: true, latestVersion: 5 })),
      send,
      { ...options, stopAfterUpdate: true },
    );
    expect(result).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('only asks about a newer version when the Pokémon or rules change', async () => {
    await gate.save(signal(listMeta({ behind: true, latestVersion: 5 })), send, {
      ...options,
      changesContent: false,
    });
    expect(choose).not.toHaveBeenCalled();
  });

  it('asks when the server says the list became shared, then saves', async () => {
    send
      .mockReturnValueOnce(refusal('LR-TIER-013', { shared: 'public' }))
      .mockReturnValueOnce(of('saved'));
    choose.mockResolvedValue('edit');

    await expect(gate.save(signal(listMeta()), send, options)).resolves.toBe('saved');
    expect(send).toHaveBeenLastCalledWith(true);
  });

  it('asks when the server says the list moved on', async () => {
    const meta = signal<TierListMeta | null>(listMeta());
    send.mockReturnValueOnce(refusal('LR-TIER-012', { version: 3, latestVersion: 4 }));
    choose.mockResolvedValue(null);

    await expect(gate.save(meta, send, options)).resolves.toBeNull();
    expect(meta()?.tournament).toMatchObject({ behind: true, latestVersion: 4 });
  });

  it('passes other failures on', async () => {
    send.mockReturnValue(refusal('LR-TIER-005', {}));
    await expect(gate.save(signal(listMeta()), send, options)).rejects.toMatchObject({
      code: 'LR-TIER-005',
    });
  });
});
