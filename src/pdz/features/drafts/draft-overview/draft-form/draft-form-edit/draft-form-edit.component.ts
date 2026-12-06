import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DraftService } from '@pdz/features/drafts/draft-overview/draft.service';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { Draft } from '@pdz/features/drafts/draft.model';
import {
  DraftFormCoreComponent,
  DraftFormData,
} from '../draft-form-core/draft-form-core.component';
import { DRAFT_AREA, draftLinks } from '@pdz/features/drafts/draft-area';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { apiErrorMessage } from '@pdz/core/services/api.service';

@Component({
  selector: 'pdz-draft-form-edit',
  imports: [
    DraftFormCoreComponent,
    EmptyStateComponent,
    SkeletonLayoutComponent,
    PageComponent,
  ],
  styleUrl: '../draft-form.component.scss',
  templateUrl: './draft-form-edit.component.html',
})
export class DraftFormEditComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private draftService = inject(DraftService);
  private toast = inject(ToastService);
  private area = inject(DRAFT_AREA);

  teamId: string = '';
  draftParams!: Draft;
  failed = false;

  get draftLink(): unknown[] {
    return draftLinks(this.teamId, this.area).page;
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      if (!('draft' in params)) return;
      this.teamId = JSON.parse(params['draft']);
      this.load();
    });
  }

  load(): void {
    this.failed = false;
    this.draftService.getDraft(this.teamId).subscribe({
      next: (draft) => (this.draftParams = draft),
      error: () => (this.failed = true),
    });
  }

  editDraft(formData: DraftFormData) {
    this.draftService.editDraft(this.teamId, formData).subscribe({
      next: () => {
        this.router.navigate(this.draftLink);
      },
      error: (error) =>
        this.toast.error(apiErrorMessage(error, 'Could not save the league.')),
    });
  }
}
