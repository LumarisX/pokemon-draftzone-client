const TYPE_SOLID: Readonly<Record<string, string>> = {
  Stellar: 'hsl(180 75% 45%)',
};

export function scoreColor(score?: number | null) {
  if (score === undefined || score === null) return undefined;
  const diff = score - 5;
  if (Math.abs(diff) <= 0.5) return 'var(--pdz-color-scale-neutral)';
  const sign = diff > 0 ? 'positive' : 'negative';
  const level = Math.min(Math.ceil((Math.abs(diff) - 0.5) / 0.65), 7);
  return `var(--pdz-color-scale-${sign}-${level})`;
}

export function statColor(value: number | undefined | null, neutral: number) {
  if (value === undefined || value === null) return undefined;
  const diff = value - neutral;
  if (Math.abs(diff) <= 7) return 'var(--pdz-color-scale-neutral)';
  const sign = diff > 0 ? 'positive' : 'negative';
  const level = Math.min(Math.floor((Math.abs(diff) - 8) / 15) + 1, 5);
  return `var(--pdz-color-scale-${sign}-${level})`;
}

export function bstColor(value: number | undefined | null, neutral: number) {
  if (value === undefined || value === null) return undefined;
  const diff = value - neutral * 6;
  if (diff > -25 && diff <= 0) return 'var(--pdz-color-scale-neutral)';
  const sign = diff > 0 ? 'positive' : 'negative';
  const level =
    diff > 0
      ? Math.floor(diff / 25) + 1
      : Math.floor((Math.abs(diff) - 1) / 25) + 1;
  return `var(--pdz-color-scale-${sign}-${Math.min(level, 7)})`;
}

export function typeInk(type?: string | null) {
  if (!type) return undefined;
  return TYPE_SOLID[type] ?? typeColor(type);
}

export function typeColor(type?: string | null) {
  if (!type) return undefined;
  switch (type) {
    case 'Bug':
      return '#91A119';
    case 'Dark':
      return '#50413F';
    case 'Dragon':
      return '#5060E1';
    case 'Electric':
      return '#FAC000';
    case 'Fairy':
      return '#EF70EF';
    case 'Fighting':
      return '#FF8000';
    case 'Fire':
      return '#E62829';
    case 'Flying':
      return '#81B9EF';
    case 'Ghost':
      return '#704170';
    case 'Grass':
      return '#3FA129';
    case 'Ground':
      return '#915121';
    case 'Ice':
      return '#3FD8FF';
    case 'Normal':
      return '#9FA19F';
    case 'Poison':
      return '#9141CB';
    case 'Psychic':
      return '#EF4179';
    case 'Rock':
      return '#AFA981';
    case 'Steel':
      return '#60A1B8';
    case 'Stellar':
      return 'linear-gradient(120deg in hsl longer hue, hsl(0 75% 45%) 0%, hsl(360 75% 45%) 100%)';
    case 'Water':
      return '#2980EF';
  }
  return null;
}
