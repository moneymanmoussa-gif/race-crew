import * as AgeRange from 'expo-age-range';

import { isGrown } from './terms';

/**
 * False when the iPhone says this person is under 18. Texas, California and other states make apps ask it.
 * Where there is no such law, or it cannot tell, the box they ticked counts.
 */
export async function isAdult(): Promise<boolean> {
  try {
    if ((await AgeRange.isEligibleForAgeFeaturesAsync().catch(() => null)) === false) return true;
    return isGrown(await AgeRange.requestAgeRangeAsync({ threshold1: 18 }));
  } catch {
    return true;
  }
}
