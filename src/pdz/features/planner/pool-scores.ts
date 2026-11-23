import { Summary } from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { StatScores } from '@pdz/shared/data';

type ScoredEntry = { scores?: StatScores };

export function withPoolScores(
  summary: Summary | undefined,
  pool: ReadonlyMap<string, ScoredEntry> | undefined,
): Summary | undefined {
  if (!summary || !pool?.size) return summary;
  return {
    ...summary,
    team: summary.team.map((pokemon) => {
      const scores = pool.get(pokemon.id)?.scores;
      const draftFormes = pokemon.draftFormes?.map((forme) => {
        const formeScores = pool.get(forme.id)?.scores;
        return formeScores ? { ...forme, scores: formeScores } : forme;
      });
      return {
        ...pokemon,
        ...(scores && { scores }),
        ...(draftFormes && { draftFormes }),
      };
    }),
  };
}
