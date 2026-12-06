import { Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { DraftService } from '@pdz/features/drafts/draft-overview/draft.service';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import {
  DraftFormCoreComponent,
  DraftFormData,
} from '../draft-form-core/draft-form-core.component';
import { DRAFT_AREA, draftLinks } from '@pdz/features/drafts/draft-area';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { apiErrorMessage } from '@pdz/core/services/api.service';

@Component({
  selector: 'pdz-draft-form-new',
  imports: [DraftFormCoreComponent, PageComponent],
  templateUrl: './draft-form-new.component.html',
  styleUrl: '../draft-form.component.scss',
})
export class DraftFormNewComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private draftService = inject(DraftService);
  private location = inject(Location);
  private toast = inject(ToastService);
  private area = inject(DRAFT_AREA);

  protected readonly leaguesLink = ['/', LEAGUE_ZONE_PATH];

  params: { team?: DraftPokemon[]; format?: string; ruleset?: string } = {};

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      if ('team' in params)
        this.params.team = (params['team'] as string[]).map((id) => ({
          id: id,
          name: getNameByPid(id),
        }));
      if ('format' in params) this.params.format = params['format'] as string;
      if ('ruleset' in params)
        this.params.ruleset = params['ruleset'] as string;

      this.location.replaceState(this.location.path().split('?')[0]);
    });
  }

  newDraft(formData: DraftFormData) {
    this.draftService.newDraft(formData).subscribe({
      next: ({ slug }) => {
        this.router.navigate(
          slug ? draftLinks(slug, this.area).page : this.area.home,
        );
      },
      error: (error) =>
        this.toast.error(apiErrorMessage(error, 'Could not add the league.')),
    });
  }
}
