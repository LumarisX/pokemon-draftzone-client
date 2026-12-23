import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  inject,
  output,
} from '@angular/core';

@Directive({ selector: '[pdzAboutSample]' })
export class AboutSampleDirective {
  readonly explore = output<string | null>();

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const intercept = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.button === 2) return;
        const link = (event.target as Element).closest('a');
        this.explore.emit(link?.getAttribute('href') ?? null);
      };
      const events = ['click', 'auxclick'] as const;
      for (const name of events)
        element.addEventListener(name, intercept, { capture: true });
      destroyRef.onDestroy(() => {
        for (const name of events)
          element.removeEventListener(name, intercept, { capture: true });
      });
    });
  }
}
