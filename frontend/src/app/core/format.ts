import { SessionMode } from './models';

export function modeLabel(mode: SessionMode, round: number | null, required: number): string {
  if (mode === 'EXAM') return 'Simulacro de evaluación';
  if (mode === 'MISTAKES') return 'Repaso de falladas';
  if (round !== null && round <= required) return `Ronda ${round} de ${required} · Afianzamiento`;
  return `Ronda ${round} · Práctica extra`;
}

export function duration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s} s`;
  return `${m} min ${s.toString().padStart(2, '0')} s`;
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
