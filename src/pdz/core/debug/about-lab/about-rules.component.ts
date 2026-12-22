import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PickOrderDiagramComponent } from '@pdz/features/league-zone/tournament-settings/pick-order-diagram.component';
import { OrderProgression } from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';

type SampleLeague = {
  name: string;
  order: OrderProgression | null;
  rules: readonly { label: string; text: string }[];
};

@Component({
  selector: 'pdz-about-rules',
  imports: [CardComponent, IconComponent, PickOrderDiagramComponent],
  templateUrl: './about-rules.component.html',
  styleUrl: './about-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutRulesComponent {
  protected readonly leagues: readonly SampleLeague[] = [
    {
      name: 'Classic Draft',
      order: 'snake',
      rules: [
        { label: 'Picks', text: 'Snake order, one team per Pokémon' },
        {
          label: 'Clock',
          text: '4 hours per pick, paused at night',
        },
        { label: 'Roster', text: '8 to 10 Pokémon on a 120-point budget' },
      ],
    },
    {
      name: 'Fast Draft',
      order: 'linear',
      rules: [
        {
          label: 'Picks',
          text: 'Same order every round, one team per Pokémon',
        },
        {
          label: 'Clock',
          text: '10 minutes per coach, plus 30 seconds for every pick',
        },
        { label: 'Roster', text: '6 Pokémon, with a limit on each tier' },
      ],
    },
    {
      name: 'Bring Your Own Team',
      order: null,
      rules: [
        {
          label: 'Picks',
          text: 'Each coach builds a team on their own. Two teams can have the same Pokémon.',
        },
        { label: 'Clock', text: 'No turns, just a deadline' },
        { label: 'Roster', text: '10 Pokémon on a 100-point budget' },
      ],
    },
  ];
}
