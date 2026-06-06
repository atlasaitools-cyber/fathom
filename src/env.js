// Shared environment flags + a tiny DOM helper. No state, no logic.
export const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lowPower = matchMedia('(pointer:coarse)').matches || innerWidth < 820;
export const $ = (id) => document.getElementById(id);
