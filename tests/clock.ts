// Import this first. These tests are written for the last days of December 2026, so the clock starts there whenever they run.
// The demo builds itself around today, which is checked on other days in fresh.test.ts.
const Real = Date, by = +new Real(2026, 11, 29, 12) - Real.now();
globalThis.Date = class extends Real {
  constructor(...a: [] | [string | number | Date]) { if (a.length) super(...a); else super(Real.now() + by); }
  static now() { return Real.now() + by; }
} as DateConstructor;
export {};
