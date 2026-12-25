import type { Choice } from './ask';

// Browser preview only: takes the first choice when confirmed.
export const tell = (title: string, message?: string) => window.alert([title, message].filter(Boolean).join('\n'));
export const ask = (title: string, message: string | undefined, choices: Choice[]) => {
  if (window.confirm([title, message].filter(Boolean).join('\n'))) choices[0].onPress();
};
