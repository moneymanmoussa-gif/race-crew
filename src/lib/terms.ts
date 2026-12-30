/** The date of the terms in site/terms.html. Change both together, and everyone is asked to agree again. */
export const TERMS = '2026-12-30';

export const ADULT = 18;
/** The age someone typed, or null when that is not an age. It is only compared with 18, and never saved or sent. */
export const readAge = (text: string) => {
  const n = /^\d{1,3}$/.test(text.trim()) ? Number(text) : 0;
  return n >= 1 && n <= 120 ? n : null;
};

/** What an iPhone says about someone's age, when asked about 18. Nothing at all means it does not know, so the box they ticked counts. */
export const isGrown = (range: { lowerBound: number | null; upperBound: number | null }) =>
  range.lowerBound === null && range.upperBound === null ? true : (range.lowerBound ?? 0) >= 18;
