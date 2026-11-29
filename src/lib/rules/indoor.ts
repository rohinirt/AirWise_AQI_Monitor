import { fmtHour } from '../aqi';
import { cleanest, type Hourly, type Priority } from './plan';

export interface HomeSettings {
  size: 'Small' | 'Medium' | 'Large'; people: '1–2' | '3–4' | '5+'; fuel: 'LPG' | 'Induction' | 'Wood';
  ventilation: 'Limited' | 'Good'; exhaust: boolean; purifier: boolean; road: boolean; incense: boolean; budget: keyof typeof BUDGET;
}
export const DEFAULT_HOME: HomeSettings = { size: 'Medium', people: '3–4', fuel: 'LPG', ventilation: 'Limited', exhaust: false, purifier: false, road: false, incense: false, budget: '₹1,000' };
export const BUDGET = {
  '₹0': 'Time your ventilation, keep doors closed in peak traffic, damp-mop daily, use lids and the exhaust fan, and stop indoor burning.',
  '₹1,000': 'Add a damp mop and microfibre cloths, a stove lid set, door draught strips and a few well-fitted N95/FFP2 masks.',
  '₹3,000': 'Build a Corsi–Rosenthal box (a box fan with four MERV 13 filters). It works well for one room.',
  '₹10,000+': 'Buy a HEPA purifier sized to your main room, with replacement filters, and an exhaust fan for the kitchen if you lack one.',
} as const;
export const ROOMS: Record<string, string[]> = {
  Bedroom: ['Keep windows shut during rush hours (8–10 am, 5–8 pm)', 'Damp-wipe surfaces and wash bedding weekly', 'Keep the purifier or fan-and-filter running with the door closed at night', 'No incense, coils or sprays before sleep'],
  Kitchen: ['Switch on the exhaust fan or open a window before you light the stove', 'Use lids and a pressure cooker to cut cooking time and smoke', 'Keep the kitchen door closed so smoke stays out of living areas', 'Clean the exhaust filter every month'],
  'Living room': ['Damp-mop instead of dry sweeping', 'Vacuum with a HEPA filter if you can, or wipe with a damp cloth', 'Keep doors to the road side closed in peak traffic', 'Shake out doormats and carpets outside'],
  Workspace: ['Place the desk away from windows facing the road', 'Take short breaks to ventilate when outdoor AQI is lower', 'Keep the purifier close to where you sit', 'Avoid printing or burning candles in a closed room'],
};
export interface Rec { id: string; title: string; why: string; impact: string; priority: Priority }

export function buildIndoor(h: HomeSettings, aqi: number, hourly: Hourly): { recs: Rec[]; score: number } {
  const hi = aqi > 100, cl = cleanest(hourly, 10, 17);
  const pts = ({ Wood: 30, LPG: 10, Induction: 0 }[h.fuel]) + (!h.exhaust && h.fuel !== 'Induction' ? 15 : 0) + (!h.purifier && hi ? 10 : 0) + (h.road ? 10 : 0) + (h.ventilation === 'Limited' ? 10 : 0) + (h.incense ? 8 : 0) + (h.people === '5+' ? 5 : 0);
  const recs: Rec[] = [];
  const add = (id: string, priority: Priority, title: string, why: string, impact: string) => recs.push({ id, priority, title, why, impact });
  if (h.fuel === 'Wood') add('fuel', 'high', 'Use the cleanest cooking option you can reach, and cook with a door and window open', 'Burning wood, dung or coal indoors is one of the largest sources of fine particles in homes.', 'Large cut in kitchen smoke exposure, mainly for the person cooking.');
  else if (h.fuel === 'LPG' && !h.exhaust) add('fuel', 'med', 'Open a window or use a fan while cooking and for 15 minutes after', 'Gas cooking releases NO₂ and fine particles, and without an exhaust they build up.', 'Lower kitchen pollutant levels at no cost.');
  else if (h.exhaust) add('fuel', 'low', 'Run the exhaust fan before you start cooking, and keep it clean', 'Fans capture fumes best when they run during the whole cook.', 'Keeps smoke and fumes out of living areas.');
  else add('fuel', 'low', 'Induction cooking keeps combustion smoke out of your home', 'No flame means far less indoor smoke and NO₂.', 'Lower baseline indoor pollution.');
  if (hi) add('vent', 'high', `Keep windows closed today and ventilate briefly near ${cl ? fmtHour(cl.h) : 'the cleanest hour'}`, `Outdoor US AQI is ${aqi} now, so opening up lets fine particles in.`, 'Helps keep indoor air cleaner than outside.');
  else add('vent', 'low', 'Ventilate for 10–15 minutes while outdoor air is relatively better', 'Fresh air dilutes cooking fumes, moisture and indoor chemicals.', 'Lower indoor build-up.');
  if (h.road) add('road', 'med', 'Keep road-facing windows shut at rush hours and sleep on the far side if possible', 'Pollutants are highest close to heavy traffic.', 'Lower traffic-related exposure at night.');
  if (!h.purifier) add('pur', hi ? 'med' : 'low', 'Consider a HEPA purifier sized to the room, or a low-cost fan-and-filter box', 'A rough rule is a clean air delivery rate (CADR) of about two-thirds of the floor area in sq ft. HEPA filters remove fine particles.', 'Can lower indoor fine-particle levels with doors and windows closed.');
  else add('pur', 'low', 'Run your purifier in the room you use most, doors closed, and replace filters on schedule', 'Filters clog and then stop cleaning well. Follow the maker’s guidance, often every 6–12 months.', 'Keeps the purifier effective.');
  if (h.size === 'Small' && h.people === '5+') add('crowd', 'med', 'Ventilate in short bursts. Many people in a small room raise CO₂ and humidity fast', 'Crowded small rooms need more fresh air per person.', 'Better comfort and lower moisture.');
  if (h.incense) add('inc', 'med', 'Cut back on incense, mosquito coils and aerosol sprays, and ventilate when you use them', 'Burning and spraying release fine particles and chemicals indoors.', 'Fewer indoor particles.');
  add('dust', 'low', 'Damp-mop and wipe instead of dry sweeping', 'Dry sweeping lifts settled dust back into the air.', 'Less airborne dust, free to do.');
  const rank = { high: 0, med: 1, low: 2 } as const;
  return { recs: recs.sort((a, b) => rank[a.priority] - rank[b.priority]), score: 100 - Math.min(pts, 90) };
}
