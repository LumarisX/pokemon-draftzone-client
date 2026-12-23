import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  TOUR_GAP,
  TOUR_RING_GAP,
  TourBox,
  TourPlacement,
  centerCard,
  dockCard,
  intersect,
  placeBeside,
} from './tour-placement';

export interface TourStep {
  target: string;
  fallback?: string;
  title: string;
  text: string;
}

const PHONE_WIDTH = 768;
const FIND_FOR_MS = 4000;
const KEEP_IN_VIEW_MS = 1500;
const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

@Component({
  selector: 'pdz-tour',
  imports: [ButtonComponent],
  templateUrl: './tour.component.html',
  styleUrl: './tour.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { popover: 'manual' },
})
export class TourComponent {
  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);

  readonly steps = input.required<readonly TourStep[]>();
  readonly index = input.required<number>();
  readonly stepChange = output<number>();
  readonly ended = output<void>();

  protected readonly step = computed(() => this.steps()[this.index()] ?? null);
  protected readonly last = computed(
    () => this.index() === this.steps().length - 1,
  );

  private readonly ring = viewChild.required<ElementRef<HTMLElement>>('ring');
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');

  private frame = 0;
  private startedAt = 0;
  private foundAt = 0;
  private target: HTMLElement | null = null;
  private clippers: HTMLElement[] = [];
  private lastTop = 0;
  private userMoved = false;
  private focused = false;

  constructor() {
    const noteUser = () => (this.userMoved = true);
    this.zone.runOutsideAngular(() => {
      for (const event of USER_SCROLL_EVENTS)
        document.addEventListener(event, noteUser, {
          capture: true,
          passive: true,
        });
    });
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      for (const event of USER_SCROLL_EVENTS)
        document.removeEventListener(event, noteUser, { capture: true });
    });
    afterRenderEffect(() => {
      const step = this.step();
      if (step) untracked(() => this.begin(step));
    });
  }

  private begin(step: TourStep): void {
    cancelAnimationFrame(this.frame);
    this.startedAt = performance.now();
    this.target = null;
    this.focused = false;
    this.ring().nativeElement.style.visibility = 'hidden';
    if (
      typeof this.host.showPopover === 'function' &&
      !this.host.matches(':popover-open')
    )
      this.host.showPopover();
    this.zone.runOutsideAngular(() => this.follow(step));
  }

  private follow(step: TourStep): void {
    this.update(step);
    this.frame = requestAnimationFrame(() => this.follow(step));
  }

  private update(step: TourStep): void {
    const card = this.card()?.nativeElement;
    if (!card) return;
    const now = performance.now();

    if (!this.target?.isConnected || !this.target.offsetWidth) {
      this.target =
        this.find(step.target) ??
        (step.fallback ? this.find(step.fallback) : null);
      if (this.target) {
        this.clippers = clippingAncestors(this.target);
        this.foundAt = now;
        this.userMoved = false;
        this.scrollTo(this.target, card);
      } else if (now - this.startedAt < FIND_FOR_MS) return;
    }

    const size = { width: card.offsetWidth, height: card.offsetHeight };
    const screen = {
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    };
    if (!this.target) {
      this.ring().nativeElement.style.visibility = 'hidden';
      this.show(card, centerCard(size, screen));
      return;
    }

    if (
      !this.userMoved &&
      now - this.foundAt < KEEP_IN_VIEW_MS &&
      Math.abs(this.target.getBoundingClientRect().top - this.lastTop) > 1
    )
      this.scrollTo(this.target, card);

    const box = this.target.getBoundingClientRect();
    let visible: TourBox | null = {
      left: box.left - TOUR_RING_GAP,
      top: box.top - TOUR_RING_GAP,
      width: box.width + TOUR_RING_GAP * 2,
      height: box.height + TOUR_RING_GAP * 2,
    };
    for (const clipper of this.clippers)
      visible = visible && intersect(visible, clipper.getBoundingClientRect());
    visible = visible && intersect(visible, screen);
    const page = this.clippers.at(-1)?.getBoundingClientRect();
    const bounds = (page && intersect(page, screen)) ?? screen;

    this.drawRing(visible);
    this.show(
      card,
      window.innerWidth < PHONE_WIDTH
        ? dockCard(visible, size, bounds)
        : placeBeside(visible ?? box, size, bounds),
    );
  }

  private find(name: string): HTMLElement | null {
    const found = document.querySelectorAll<HTMLElement>(
      `[data-tour="${name}"]`,
    );
    return Array.from(found).find((element) => element.offsetWidth > 0) ?? null;
  }

  private scrollTo(target: HTMLElement, card: HTMLElement): void {
    const phone = window.innerWidth < PHONE_WIDTH;
    const room = phone ? card.offsetHeight + TOUR_GAP * 2 : TOUR_GAP;
    const page = this.clippers.at(-1)?.clientHeight ?? window.innerHeight;
    const before = target.style.scrollMargin;
    target.style.scrollMargin = `${TOUR_GAP}px 0 ${room}px`;
    target.scrollIntoView({
      behavior: 'instant',
      inline: 'nearest',
      block:
        target.offsetHeight + room + TOUR_GAP > page
          ? 'start'
          : phone
            ? 'center'
            : 'nearest',
    });
    target.style.scrollMargin = before;
    this.lastTop = target.getBoundingClientRect().top;
  }

  private drawRing(box: TourBox | null): void {
    const { style } = this.ring().nativeElement;
    style.visibility = box ? 'visible' : 'hidden';
    if (!box) return;
    style.transform = `translate(${box.left}px, ${box.top}px)`;
    style.width = `${box.width}px`;
    style.height = `${box.height}px`;
  }

  private show(card: HTMLElement, at: TourPlacement): void {
    card.style.transform = `translate(${Math.round(at.left)}px, ${Math.round(at.top)}px)`;
    card.style.visibility = 'visible';
    if (this.focused) return;
    this.focused = true;
    card.focus({ preventScroll: true });
  }
}

function clippingAncestors(element: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (
    let parent = element.parentElement;
    parent && parent !== document.body;
    parent = parent.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowX !== 'visible' || overflowY !== 'visible') found.push(parent);
  }
  return found;
}
