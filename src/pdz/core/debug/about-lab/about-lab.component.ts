import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { AboutPreviewComponent } from './about-preview.component';

type Hosting = 'request' | 'open';

@Component({
  selector: 'pdz-about-lab',
  imports: [
    AboutPreviewComponent,
    PageComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
  ],
  templateUrl: './about-lab.component.html',
  styleUrl: './about-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutLabComponent {
  protected readonly hosting = signal<Hosting>('request');
}
