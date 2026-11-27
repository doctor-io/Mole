// Small stroke icons drawn for this app (24×24 grid, currentColor).
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const Icon = {
  gauge: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 15a8 8 0 1 1 16 0" /><path d="M12 15l4-5" /><circle cx="12" cy="15" r="1.2" /></svg>
  ),
  sparkle: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>
  ),
  disk: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5V12l6 6" /></svg>
  ),
  apps: () => (
    <svg viewBox="0 0 24 24" {...P}><rect x="4" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" /></svg>
  ),
  bolt: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /></svg>
  ),
  box: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z" /><path d="M4 7.5 12 11l8-3.5M12 11v9" /></svg>
  ),
  clock: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
  ),
  gear: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></svg>
  ),
  folder: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></svg>
  ),
  file: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M7 3.5h6.5L18 8v12.5H7z" /><path d="M13.5 3.5V8H18" /></svg>
  ),
  chevron: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="m9 6 6 6-6 6" /></svg>
  ),
  up: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M12 19V5M6 11l6-6 6 6" /></svg>
  ),
  refresh: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></svg>
  ),
  terminal: () => (
    <svg viewBox="0 0 24 24" {...P}><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m7.5 10 2.5 2-2.5 2M12.5 14.5h4" /></svg>
  ),
  eye: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></svg>
  ),
  trash: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></svg>
  ),
  search: () => (
    <svg viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.3-4.3" /></svg>
  ),
  shield: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M12 3.5 5 6v5.5c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6z" /><path d="m9 12 2 2 4-4" /></svg>
  ),
  lock: () => (
    <svg viewBox="0 0 24 24" {...P}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>
  ),
  burrow: () => (
    <svg viewBox="0 0 24 24" {...P}><path d="M2.5 17.5h19" /><path d="M5.5 17.5a6.5 6.5 0 0 1 13 0" /><path d="M9 17.5a3 3 0 0 1 6 0" /></svg>
  ),
};

export type IconName = keyof typeof Icon;
