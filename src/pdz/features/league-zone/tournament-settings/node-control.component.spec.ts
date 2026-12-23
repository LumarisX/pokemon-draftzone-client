import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NodeControlComponent } from './node-control.component';
import { AnyControlSpec, SETTINGS_NODES } from './settings-schema';
import { TournamentSettingsStore } from './tournament-settings.store';

describe('NodeControlComponent multi-select', () => {
  const platforms = signal<string[]>(['scarlet-violet']);
  let fixture: ComponentFixture<NodeControlComponent>;

  const boxes = () =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]',
      ),
    );

  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    platforms.set(['scarlet-violet']);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: TournamentSettingsStore,
          useValue: {
            read: () => platforms(),
            write: (_key: string, value: string[]) => platforms.set(value),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(NodeControlComponent);
    fixture.componentRef.setInput(
      'spec',
      SETTINGS_NODES.find((node) => node.id === 'general.platforms')!
        .controls[0] as AnyControlSpec,
    );
    await settle();
  });

  it('checks the saved platforms', () => {
    expect(boxes().map((box) => box.checked)).toEqual([
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('adds and removes platforms, keeping them in list order', async () => {
    boxes()[0].click();
    await settle();
    expect(platforms()).toEqual(['showdown', 'scarlet-violet']);

    boxes()[2].click();
    await settle();
    expect(platforms()).toEqual(['showdown']);
  });
});
