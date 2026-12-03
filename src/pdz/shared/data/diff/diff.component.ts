import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ResultBoxComponent,
  ResultBoxResult,
  ResultBoxSize,
} from '@pdz/shared/data/result-box/result-box.component';

export function signedNumber(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}

@Component({
  selector: 'pdz-diff',
  imports: [ResultBoxComponent],
  template: `<pdz-result-box [result]="result()" [size]="size()">{{
    text()
  }}</pdz-result-box>`,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pdz-diff' },
})
export class DiffComponent {
  readonly value = input.required<number>();
  readonly size = input<ResultBoxSize>('md');

  protected readonly text = computed(() => signedNumber(this.value()));

  protected readonly result = computed((): ResultBoxResult => {
    const value = this.value();
    if (value > 0) return 'win';
    if (value < 0) return 'loss';
    return 'draw';
  });
}
