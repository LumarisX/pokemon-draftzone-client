import { inject, Pipe, PipeTransform } from '@angular/core';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';

@Pipe({
  name: 'rulesetLabel',
  pure: false,
})
export class RulesetLabelPipe implements PipeTransform {
  private readonly rulesets = inject(RulesetLabels);

  transform(id: string | null | undefined): string {
    return this.rulesets.label(id);
  }
}
