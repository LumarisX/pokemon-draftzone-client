import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  ChatReportsListComponent,
  ChatReportsSource,
} from '@pdz/features/league-zone/chat-reports/chat-reports-list.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { AdminNavComponent } from '../admin-nav.component';
import { AdminService } from '../admin.service';

@Component({
  selector: 'pdz-admin-reports',
  imports: [
    AdminNavComponent,
    ChatReportsListComponent,
    PageComponent,
    PageHeaderComponent,
    SectionComponent,
  ],
  template: `
    <pdz-page type="detail">
      <pdz-page-header
        title="Reports"
        eyebrow="Admin"
        subtitle="Open reports waiting on a site admin."
      >
        <pdz-admin-nav />
      </pdz-page-header>
      <pdz-section heading="Chat Messages">
        <span pdz-section-subtitle>
          Written by a tournament's organizers, who can't see these reports.
        </span>
        <pdz-chat-reports-list [source]="chat" />
      </pdz-section>
    </pdz-page>
  `,
  styles: [':host { display: block; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminReportsComponent {
  private readonly admin = inject(AdminService);

  protected readonly chat: ChatReportsSource = {
    load: () => this.admin.getChatReports(),
    resolve: (reportId, action) => this.admin.resolveChatReport(reportId, action),
  };
}
