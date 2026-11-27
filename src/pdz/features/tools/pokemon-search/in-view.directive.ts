import { DestroyRef, Directive, ElementRef, inject, output } from '@angular/core';

@Directive({ selector: '[pdzInView]' })
export class InViewDirective {
  readonly inView = output<void>();

  constructor() {
    if (typeof IntersectionObserver === 'undefined') return;
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.inView.emit();
        observer.unobserve(element);
        frame = requestAnimationFrame(() => observer.observe(element));
      },
      { rootMargin: '0px 0px 600px 0px' },
    );
    observer.observe(element);
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    });
  }
}
