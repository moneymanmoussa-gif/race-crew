import type { RaceType } from './types';

export const GEAR: Record<RaceType, string[]> = {
  "hyrox": ["Shoes with grip for the sled","Shorts or tights you can lunge in","Grip chalk (check venue rules)","Knee sleeves","Carb drink for the start area"],
  "marathon": ["Race shoes, worn in for 30+ miles","Long-run shoes","Gels, one for every 30 minutes","Anti-chafe balm","Belt or shorts that hold gels","Throwaway layer for the start"],
  "half": ["Race shoes, worn in","Two or three gels","Anti-chafe balm","Running watch"],
  "full": ["Wetsuit (check water temperature rules)","Goggles and a spare pair","Road or tri bike, serviced","Helmet","Spare tubes, levers, pump","Race belt","Run shoes with quick laces"],
  "mid": ["Wetsuit (check water temperature rules)","Goggles","Road or tri bike, serviced","Helmet","Spare tube, levers, pump","Run shoes with quick laces"],
  "obstacle": ["Trail shoes that drain","Long socks for the rope climb","Quick-dry top, no cotton","Hydration vest for the 21K","Dry change of clothes"],
  "ultra": ["Trail shoes, half a size up","Hydration vest","Headlamp and spare battery","Rain jacket","Foot care kit","Drop bags, labelled"],
};
