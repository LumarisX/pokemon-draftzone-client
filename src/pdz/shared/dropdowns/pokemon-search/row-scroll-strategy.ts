import {
  CdkVirtualScrollViewport,
  VirtualScrollStrategy,
} from '@angular/cdk/scrolling';
import { Subject } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';

const BUFFER_PX = 330;

export class RowScrollStrategy implements VirtualScrollStrategy {
  private readonly index$ = new Subject<number>();
  readonly scrolledIndexChange = this.index$.pipe(distinctUntilChanged());

  private viewport: CdkVirtualScrollViewport | null = null;
  private offsets = [0];

  get totalHeight(): number {
    return this.offsets[this.offsets.length - 1];
  }

  setHeights(heights: readonly number[]): void {
    this.offsets = [0];
    for (const height of heights) this.offsets.push(this.totalHeight + height);
    this.refresh();
  }

  offsetOf(index: number): number {
    return this.offsets[index] ?? this.totalHeight;
  }

  indexAt(offset: number): number {
    let low = 0;
    let high = Math.max(0, this.offsets.length - 2);
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (this.offsets[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  attach(viewport: CdkVirtualScrollViewport): void {
    this.viewport = viewport;
    this.refresh();
  }

  detach(): void {
    this.viewport = null;
  }

  onContentScrolled(): void {
    this.render();
  }

  onDataLengthChanged(): void {
    this.refresh();
  }

  onContentRendered(): void {}

  onRenderedOffsetChanged(): void {}

  scrollToIndex(index: number, behavior: ScrollBehavior): void {
    this.viewport?.scrollToOffset(this.offsetOf(index), behavior);
  }

  reveal(index: number): void {
    if (!this.viewport) return;
    const top = this.viewport.measureScrollOffset();
    const size = this.viewport.getViewportSize();
    const start = this.offsetOf(index);
    const end = this.offsetOf(index + 1);
    if (start < top) this.viewport.scrollToOffset(start, 'instant');
    else if (end > top + size)
      this.viewport.scrollToOffset(end - size, 'instant');
  }

  private refresh(): void {
    this.viewport?.setTotalContentSize(this.totalHeight);
    this.render();
  }

  private render(): void {
    if (!this.viewport) return;
    const length = this.viewport.getDataLength();
    const top = this.viewport.measureScrollOffset();
    const bottom = top + this.viewport.getViewportSize();
    const start = Math.min(this.indexAt(top - BUFFER_PX), length);
    const end = Math.min(this.indexAt(bottom + BUFFER_PX) + 1, length);
    this.viewport.setRenderedRange({ start, end });
    this.viewport.setRenderedContentOffset(this.offsetOf(start));
    this.index$.next(this.indexAt(top));
  }
}
