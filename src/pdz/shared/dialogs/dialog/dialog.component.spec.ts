import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DialogComponent } from './dialog.component';

@Component({
  imports: [DialogComponent],
  template: `
    <button type="button" class="outside">Elsewhere</button>
    <pdz-dialog placement="end" [modal]="modal()" [(open)]="open">
      <button type="button" class="inside">Inside</button>
    </pdz-dialog>
  `,
})
class HostComponent {
  readonly open = signal(true);
  readonly modal = signal(false);
}

describe('DialogComponent', () => {
  function render(modal = false) {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.modal.set(modal);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element);
    const press = (selector: string) => {
      const target = element.querySelector<HTMLElement>(selector)!;
      target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      target.click();
      fixture.detectChanges();
    };
    return { host: fixture.componentInstance, press };
  }

  it('closes a non-modal sheet on a click outside it', () => {
    const { host, press } = render();
    press('.inside');
    expect(host.open()).toBe(true);
    press('.outside');
    expect(host.open()).toBe(false);
  });

  it('leaves a modal dialog to its backdrop', () => {
    const { host, press } = render(true);
    press('.outside');
    expect(host.open()).toBe(true);
  });
});
