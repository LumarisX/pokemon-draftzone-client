import { TestBed } from '@angular/core/testing';
import { DataService } from '@pdz/core/services/data.service';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { Observable, Subject, throwError } from 'rxjs';

type Groups = [string, { name: string; label: string; id: string }[]][];

function labelsFrom(rulesets: Observable<Groups>): RulesetLabels {
  TestBed.configureTestingModule({
    providers: [
      { provide: DataService, useValue: { getRulesets: () => rulesets } },
    ],
  });
  return TestBed.inject(RulesetLabels);
}

describe('RulesetLabels', () => {
  it('shows nothing until the labels arrive, then the label', () => {
    const response = new Subject<Groups>();
    const labels = labelsFrom(response);
    expect(labels.label('Champions MD')).toBe('');

    response.next([
      [
        'Champions',
        [{ name: 'Reg M-D', label: 'Champions Reg M-D', id: 'Champions MD' }],
      ],
    ]);
    expect(labels.label('Champions MD')).toBe('Champions Reg M-D');
    expect(labels.label('Unknown')).toBe('Unknown');
    expect(labels.label(null)).toBe('');
  });

  it('shows the id when the labels cannot be loaded', () => {
    const labels = labelsFrom(throwError(() => new Error('offline')));
    expect(labels.label('Champions MD')).toBe('Champions MD');
  });
});
