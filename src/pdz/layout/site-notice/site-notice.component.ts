import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { SiteStatusService } from '@pdz/core/services/site-status.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';

const RANGE = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

const UNTIL = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

const UNTIL_OTHER_DAY = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

@Component({
  selector: 'pdz-site-notice',
  imports: [IconComponent, ButtonComponent],
  templateUrl: './site-notice.component.html',
  styleUrl: './site-notice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-phase]': 'status.phase()',
    '[hidden]': '!status.visible()',
  },
})
export class SiteNoticeComponent {
  protected readonly status = inject(SiteStatusService);

  protected readonly when = computed(() => {
    const notice = this.status.notice();
    if (!notice) return '';
    if (this.status.phase() === 'active') {
      const format = sameDay(notice.end, new Date()) ? UNTIL : UNTIL_OTHER_DAY;
      return `Down for maintenance until ${format.format(notice.end)}.`;
    }
    return `Maintenance ${RANGE.formatRange(notice.start, notice.end)}.`;
  });

  protected readonly detail = computed(() => {
    const notice = this.status.notice();
    if (!notice) return '';
    if (notice.message) return notice.message;
    return this.status.phase() === 'active'
      ? 'Draft clocks are paused.'
      : 'Draft clocks pause during it.';
  });

  constructor() {
    this.status.start();
  }
}
