import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { PlannerContext } from '../planner-context';
import { PlanListState, PlanTierList } from '../planner-pool';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { DraftFormGroup } from '../planner.component';

type PlanFact = { label: string; value: string; wide?: boolean };

@Component({
  selector: 'pdz-planner-settings',
  styleUrl: './settings.component.scss',
  templateUrl: './settings.component.html',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterModule,
    RulesetLabelPipe,
    RulesetSelectComponent,
    FormatSelectComponent,
    ButtonComponent,
    HelpComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
    SegmentedComponent,
    SegmentedOptionComponent,
    TooltipDirective,
  ],
})
export class PlannerSettingsComponent {
  private readonly rulesets = inject(RulesetLabels);

  readonly draftFormGroup = input<DraftFormGroup>();
  readonly context = input<PlannerContext | null>(null);
  readonly tierList = input<PlanTierList | null>(null);
  readonly listStatus = input<PlanListState['status'] | null>(null);

  readonly chooseList = output<void>();
  readonly removeList = output<void>();
  readonly retryList = output<void>();

  protected readonly tierListPath = TIER_LIST_PATH;

  protected readonly tournamentFacts = computed((): PlanFact[] => {
    const context = this.context();
    if (!context) return [];
    return [
      { label: 'Format', value: context.pool.format ?? '' },
      {
        label: 'Ruleset',
        value: this.rulesets.label(context.pool.ruleset),
        wide: true,
      },
      { label: 'Picks', value: rangeLabel(context.min, context.max) },
      ...(context.totalPoints
        ? [{ label: 'Points', value: `${context.totalPoints}` }]
        : []),
    ];
  });

  protected planFacts(): PlanFact[] {
    const controls = this.draftFormGroup()?.controls;
    if (!controls) return [];
    const list = this.tierList();
    return [
      ...(list
        ? [{ label: 'Tier List', value: list.name || 'Tier List', wide: true }]
        : [
            { label: 'Format', value: controls.format.value },
            {
              label: 'Ruleset',
              value: this.rulesets.label(controls.ruleset.value),
              wide: true,
            },
          ]),
      {
        label: 'Picks',
        value: rangeLabel(controls.min.value, controls.max.value),
      },
      controls.system.value === 'points'
        ? { label: 'Points', value: `${controls.totalPoints.value ?? 0}` }
        : { label: 'Values', value: 'Tiers' },
    ];
  }

  protected settingsLabel(): string {
    const facts = this.planFacts().map(({ label, value }) => `${label} ${value}`);
    return `Plan settings: ${facts.join(', ')}`;
  }
}

function rangeLabel(min: number | null, max: number | null): string {
  return min === max || min === null ? `${max ?? 0}` : `${min}–${max ?? 0}`;
}
