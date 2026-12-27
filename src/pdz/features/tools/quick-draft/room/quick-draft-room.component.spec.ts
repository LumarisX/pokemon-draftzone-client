import { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { RoleService } from '@pdz/core/services/role.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { defer, NEVER, of, Subject } from 'rxjs';
import { DEFAULT_SETTINGS, QuickDraftRoom } from '../quick-draft.model';
import { QuickDraftService } from '../quick-draft.service';
import { quickDraftStorage } from '../quick-draft.storage';
import { QuickDraftRoomComponent } from './quick-draft-room.component';

function roomAt(
  version: number,
  youId: string | null,
  extra: Partial<QuickDraftRoom> = {},
): QuickDraftRoom {
  return {
    code: 'AB2CD',
    version,
    status: 'lobby',
    settings: DEFAULT_SETTINGS,
    totalPicks: 8,
    hostId: 'host',
    youId,
    players: ['host', 'guest'].map((id) => ({
      id,
      name: id,
      finished: false,
      picks: [],
    })),
    options: [],
    rerolls: 0,
    ...extra,
  };
}

type RoomInternals = {
  room: () => QuickDraftRoom;
  you: () => { id: string } | null;
  name: WritableSignal<string>;
  join(): void;
  pick(pokemon: { id: string }): void;
};

describe('QuickDraftRoomComponent', () => {
  let changes: Subject<{ version: number }>;
  let gets: Subject<QuickDraftRoom>[];
  let service: Record<string, jest.Mock>;
  let toast: Record<string, jest.Mock>;

  function render() {
    TestBed.overrideComponent(QuickDraftRoomComponent, {
      set: {
        imports: [],
        template: '',
        providers: [
          {
            provide: EventStreamService,
            useValue: { on: () => changes, open: jest.fn(), close: jest.fn() },
          },
        ],
      },
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: QuickDraftService, useValue: service },
        { provide: DialogService, useValue: { confirm: async () => true } },
        { provide: ToastService, useValue: toast },
        { provide: RoleService, useValue: { me$: of(null) } },
        { provide: Router, useValue: { navigate: jest.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ code: 'ab2cd' })) },
        },
      ],
    });
    return TestBed.createComponent(QuickDraftRoomComponent)
      .componentInstance as unknown as RoomInternals;
  }

  beforeEach(() => {
    localStorage.clear();
    changes = new Subject();
    gets = [];
    toast = { error: jest.fn(), warning: jest.fn() };
    service = {
      eventsPath: jest.fn(() => 'events'),
      getRoom: jest.fn(() => {
        const get = new Subject<QuickDraftRoom>();
        gets.push(get);
        return get;
      }),
      joinRoom: jest.fn(() => {
        quickDraftStorage.saveToken('AB2CD', 'token');
        return of({ token: 'token', room: roomAt(1, 'guest') });
      }),
      pick: jest.fn(),
    };
  });

  it('loads the room again only for newer versions', () => {
    const page = render();
    gets[0].next(roomAt(3, null));
    changes.next({ version: 3 });
    expect(gets).toHaveLength(1);
    changes.next({ version: 4 });
    expect(gets).toHaveLength(2);
    gets[1].next(roomAt(4, null, { status: 'drafting' }));
    expect(page.room().status).toBe('drafting');
  });

  it('keeps your seat when a request from before you joined answers late', () => {
    const page = render();
    gets[0].next(roomAt(0, null));
    changes.next({ version: 1 });
    page.name.set('Guest');
    page.join();
    expect(page.you()?.id).toBe('guest');

    gets[1].next(roomAt(2, null));
    expect(page.you()?.id).toBe('guest');
    expect(quickDraftStorage.token('AB2CD')).toBe('token');
    expect(toast['warning']).not.toHaveBeenCalled();

    gets[2].next(roomAt(2, 'guest'));
    expect(page.room().version).toBe(2);
  });

  it('says so and forgets the seat when the host removes you', () => {
    quickDraftStorage.saveToken('AB2CD', 'token');
    const page = render();
    gets[0].next(roomAt(1, 'guest'));
    changes.next({ version: 2 });
    gets[1].next(roomAt(2, null));
    expect(page.you()).toBeNull();
    expect(quickDraftStorage.token('AB2CD')).toBeUndefined();
    expect(toast['warning']).toHaveBeenCalled();
  });

  it('sends one pick on a double click', () => {
    quickDraftStorage.saveToken('AB2CD', 'token');
    let sent = 0;
    service['pick'].mockReturnValue(
      defer(() => {
        sent++;
        return NEVER;
      }),
    );
    const page = render();
    gets[0].next(roomAt(1, 'guest', { status: 'drafting' }));
    page.pick({ id: 'ditto' });
    page.pick({ id: 'ditto' });
    expect(sent).toBe(1);
    expect(service['pick']).toHaveBeenCalledWith('AB2CD', 0, 'ditto');
  });
});
