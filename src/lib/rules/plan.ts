import { fmtHour } from '../aqi';
import type { Profile } from '../profile';

export type Priority = 'high' | 'med' | 'low';
export interface PlanItem { id: string; hour: number; cat: string; title: string; why: string; impact: string; priority: Priority; who?: string }
export const PERIODS = [
  { name: 'Morning', range: '5 am – 11 am', icon: 'sunrise' },
  { name: 'Afternoon', range: '11 am – 4 pm', icon: 'sun' },
  { name: 'Evening', range: '4 pm – 8 pm', icon: 'sunset' },
  { name: 'Night', range: '8 pm – 5 am', icon: 'moon' },
] as const;
export const periodOf = (h: number) => (h >= 5 && h < 11 ? 0 : h >= 11 && h < 16 ? 1 : h >= 16 && h < 20 ? 2 : 3);

export type Hourly = (number | null)[];
/** Hour with the lowest AQI between `from` and `to` (inclusive), or null. */
export function cleanest(hourly: Hourly, from: number, to: number): { h: number; v: number } | null {
  let best: { h: number; v: number } | null = null;
  for (let h = Math.max(0, from); h <= Math.min(23, to); h++) {
    const v = hourly[h];
    if (v != null && (!best || v < best.v)) best = { h, v };
  }
  return best;
}

/**
 * Daily plan from today's AQI, the hourly forecast and (optionally) the saved profile.
 * Pure and deterministic: Gemini only rewords the result, it never changes the numbers.
 */
export function buildPlan(aqi: number, hourly: Hourly, profile: Profile | null): PlanItem[] {
  const pe = profile !== null;
  const hi = aqi > 150, mid = aqi > 100;
  const mode = profile?.mode ?? 'Two-wheeler';
  const at = (h: number) => hourly[h] ?? aqi;
  const P = (hour: number, cat: string, title: string, why: string, impact: string, priority: Priority, id = '', who?: string): PlanItem => ({ id: `${cat}${hour}${id}`, hour, cat, title, why, impact, priority, who });
  const L: PlanItem[] = [];
  const ex = cleanest(hourly, 5, 9) ?? { h: 7, v: aqi };
  const ev = cleanest(hourly, 16, 20) ?? { h: 18, v: aqi };
  const types = profile?.exerciseTypes?.length ? profile.exerciseTypes : ['Walking'];
  const outdoor = types.filter((x) => x !== 'Yoga or gym');
  const exLabel = outdoor.length ? outdoor.join(' or ') : 'Yoga or gym';

  if (!pe) L.push(P(6, 'Morning', hi ? 'Skip the outdoor walk. Stretch or do yoga indoors' : `Walk around ${fmtHour(ex.h)}, the cleanest morning hour (US AQI ≈ ${ex.v})`, hi ? 'AQI is high and morning haze often traps pollutants near the ground.' : 'The forecast shows this hour is relatively better than the rest of the morning.', hi ? 'Avoids deep breathing of fine particles.' : 'Keeps your routine with lower exposure.', hi ? 'high' : mid ? 'med' : 'low'));
  else if (!profile.exercise) L.push(P(6, 'Morning', mid ? 'Keep windows closed while you get ready' : 'Open the windows briefly while you get ready', 'Indoor air gets the most use at the start and the end of the day.', 'Cleaner air at home to start the day.', mid ? 'med' : 'low'));

  const commute = (h: number, ret: boolean): PlanItem | null => {
    const a = at(h), f = ` Forecast US AQI around ${fmtHour(h)}: ${a}.`, pr: Priority = a > 150 ? 'high' : a > 100 ? 'med' : 'low', id = ret ? 'r' : '', pre = ret ? 'Heading home: ' : '';
    if (mode === 'Work from home') return ret ? null : P(h, 'Commute', a > 100 ? 'No commute today. Keep windows shut during rush hour' : 'No commute today. A short ventilation break is fine', 'Roadside pollution peaks at rush hour, and indoor air follows outdoor air when windows are open.' + f, 'No time spent in traffic.', a > 100 ? 'med' : 'low', id);
    if (mode === 'Walk or cycle') return P(h, 'Commute', pre + (a > 100 ? 'Use quieter back streets, and consider public transport if AQI stays high' : 'Walk or cycle on quieter streets, away from heavy traffic'), 'Effort near traffic raises how much exhaust you breathe in.' + f, 'No fuel emissions, and lower roadside exposure on quiet routes.', pr, id);
    if (mode === 'Metro / bus') return P(h, 'Commute', pre + 'Take the metro or bus. A well-fitted N95/FFP2 helps on busy roads and platforms', 'Public transport keeps you out of solo open traffic.' + f, 'Fewer vehicles on the road and less time in open traffic.', a > 100 ? 'med' : 'low', id);
    if (mode === 'Car') return P(h, 'Commute', pre + 'Run the AC on recirculate and consider carpooling', 'Closed windows and recirculation cut what you breathe from traffic.' + f, 'Lower in-car exposure, and carpooling shares fuel and emissions.', a > 100 ? 'med' : 'low', id);
    return P(h, 'Commute', pre + (hi ? 'Switch to metro or bus today if you can, or wear a well-fitted N95/FFP2' : 'Combine errands to cut the time you spend in traffic'), 'Two-wheeler riders breathe exhaust directly in peak traffic.' + f, 'Lower exposure, and about 0.05 kg CO₂ saved per km vs a petrol scooter.', hi ? 'high' : mid ? 'med' : 'low', id);
  };
  const c1 = commute(profile?.leave ?? 8, false);
  if (c1) L.push(c1);
  if (pe && mode !== 'Work from home') { const c2 = commute(profile.back, true); if (c2) L.push(c2); }

  const wk = profile?.work ?? 'Mixed', cl = cleanest(hourly, 9, 17);
  L.push(P(11, 'Workday', !pe || wk === 'Indoors' || wk === 'Home' ? (mid ? 'Keep windows closed and run the purifier if you have one' : 'Open a window for 10 minutes to refresh the air') : wk === 'Outdoors' ? (hi ? 'Wear a well-fitted N95/FFP2 outdoors, and take breaks indoors' : mid ? 'Carry a mask and take regular breaks away from traffic' : 'Normal outdoor work. Stay hydrated and take breaks') : cl ? `Do outdoor tasks near ${fmtHour(cl.h)} (US AQI ≈ ${cl.v}) and stay in for the rest` : 'Do outdoor tasks at the cleaner hours', wk === 'Outdoors' ? 'Hard physical work outdoors raises the amount of fine particles you inhale.' : 'Indoor particles rise when outdoor air is poor and doors or windows stay open.', 'Lower exposure through the working day.', wk === 'Outdoors' && mid ? 'high' : mid ? 'med' : 'low'));
  L.push(P(13, 'Lunch', mid ? 'Eat indoors and avoid long walks outside' : 'A short walk after lunch is fine', 'Midday AQI is usually lower than morning and night, but not safe by default.', 'Small exposure saving.', 'low'));

  if (!pe) L.push(P(ev.h, 'Exercise', hi ? 'Exercise indoors today' : `Exercise outdoors around ${fmtHour(ev.h)} if you feel well`, hi ? 'Outdoor effort at this AQI increases the dose of particles you inhale.' : `The evening forecast is relatively cleaner at ${fmtHour(ev.h)}.`, hi ? 'Avoids heavy outdoor exposure.' : 'Lower exposure than other evening hours.', hi ? 'high' : mid ? 'med' : 'low'));
  else if (profile.exercise) {
    const t = profile.exerciseHour, a = at(t), hard = /Running|Cycling/.test(exLabel), ty = exLabel.toLowerCase();
    if (!outdoor.length) L.push(P(t, 'Exercise', `Keep your ${ty} session. It keeps you away from outdoor air`, 'Indoor sessions avoid traffic and haze. Keep windows closed if AQI is high.', 'Lower exposure while you are breathing hardest.', 'low'));
    else {
      let alt: { h: number; v: number } | null = null;
      for (let h = Math.max(5, t - 2); h <= Math.min(21, t + 3); h++) if (!alt || at(h) < alt.v) alt = { h, v: at(h) };
      if (a > 150 || (hard && a > 100)) L.push(P(t, 'Exercise', `${exLabel} at ${fmtHour(t)} meets US AQI ≈ ${a}. ${alt && alt.v < a - 10 ? `Try ${fmtHour(alt.h)} (≈ ${alt.v}) or move it indoors${types.includes('Yoga or gym') ? ', for example your yoga or gym session' : ''}` : 'Move it indoors today'}`, hard ? 'Harder effort means deeper, faster breathing, so more fine particles reach your lungs.' : 'Even brisk walking draws in more particles when AQI is high.', 'Avoids heavy outdoor exposure.', 'high'));
      else if (a > 100) L.push(P(t, 'Exercise', `Keep your ${ty} at ${fmtHour(t)} gentle and away from busy roads (US AQI ≈ ${a})`, 'Moderate AQI is fine for most people at an easy pace.', 'Keeps your habit with lower exposure.', 'med'));
      else L.push(P(t, 'Exercise', `Go ahead with your ${ty} at ${fmtHour(t)} (US AQI ≈ ${a})`, 'The forecast for your usual time is in the lower range.', 'Keeps your habit with no extra precautions.', 'low'));
    }
  }

  if (pe) profile.family.forEach((f, i) => {
    const nm = f.name || f.role, id = `f${i}`, c = f.conditions ?? [];
    const asthma = c.includes('Asthma') || c.includes('Other breathing issue'), heart = c.includes('Heart condition');
    const F = (h: number, title: string, why: string, impact: string, pri: Priority, k: string) => P(h, 'Family', title, why, impact, pri, id + k, nm);
    if (f.role === 'Child') {
      L.push(F(7, mid ? `Pick the quietest route to school for ${nm}, and avoid waiting at busy junctions` : `${nm}: a walk or ride to school is fine today`, 'Children breathe faster for their body size, and roadside air is worst at the school rush.', 'Lower exposure on the school run.', mid ? 'med' : 'low', 's'));
      L.push(F(13, mid ? `Ask the school to keep ${nm}’s sports and outdoor play indoors today` : `${nm}: normal outdoor play at school is fine`, 'Hard play outdoors raises how much polluted air children breathe in.', 'Less exposure during active play.', hi ? 'high' : mid ? 'med' : 'low', 'p'));
      L.push(F(17, mid ? `${nm}: keep after-school play short and light, or move it indoors` : `${nm}: outdoor play is fine today`, 'Children are more sensitive to fine particles.', 'Lower exposure for a child.', mid ? 'high' : 'low', 'a'));
    }
    if (f.role === 'Older adult') {
      const w1 = cleanest(hourly, 5, 10) ?? { h: 7, v: aqi }, w2 = cleanest(hourly, 16, 19) ?? { h: 17, v: aqi }, best = w1.v <= w2.v ? w1 : w2;
      L.push(F(9, mid ? `${nm}: keep outings short, and avoid busy roads` : `${nm}: a gentle walk around ${fmtHour(best.h)} is a good choice (US AQI ≈ ${best.v})`, 'Older adults are more sensitive to fine particles, and the cleaner hours are kinder on the heart and lungs.', 'Lower strain on heart and lungs.', mid ? 'high' : 'low', 'b'));
      L.push(F(14, `${nm}: keep water handy and regular medicines on schedule, and rest indoors in the afternoon`, 'Poor air plus heat is harder on older adults.', 'A steadier day with less strain.', 'low', 'e'));
    }
    if (f.role === 'Adult' && !asthma && !heart) L.push(F(18, `${nm}: plan errands for the cleaner hour around ${fmtHour((cleanest(hourly, 16, 20) ?? { h: 18 }).h)}`, 'Shifting errands to a cleaner hour cuts exposure at no cost.', 'Lower exposure for the day.', mid ? 'med' : 'low', 'g'));
    if (asthma) {
      L.push(F(8, `${nm}: keep prescribed medicines and any reliever handy, and follow their doctor’s plan${mid ? '. Avoid outdoor exertion today' : ''}`, 'Fine particles can trigger breathing symptoms in sensitive people.', 'Faster response if symptoms start.', mid ? 'high' : 'med', 'c'));
      L.push(F(21, mid ? `${nm}: keep their room’s windows closed and run the purifier on low` : `${nm}: ventilate their room briefly before bed`, 'Overnight air in the bedroom matters most for people with breathing conditions.', 'Easier breathing overnight.', mid ? 'med' : 'low', 'n'));
    }
    if (heart) {
      L.push(F(11, `${nm}: ${mid ? 'avoid strenuous outdoor effort, and ask their doctor what is safe on high-AQI days' : 'normal routine, and keep their usual medicines on schedule'}`, 'Air pollution can add strain for people with heart conditions.', 'Lower strain on the heart.', mid ? 'high' : 'low', 'd'));
      L.push(F(16, `${nm}: keep evening activity light, and rest if they feel unwell`, 'Effort in polluted air adds load on the heart.', 'A safer evening routine.', mid ? 'med' : 'low', 'h'));
    }
  });

  L.push(P(19, 'Cooking', mid ? 'Use the exhaust fan and keep the kitchen door shut while cooking' : 'Use the exhaust fan while cooking', 'Cooking smoke is a major indoor source of fine particles.', 'Keeps smoke out of living areas.', 'med'));
  L.push(P(21, 'Evening', mid ? 'Close bedroom windows and run the purifier on low' : 'Ventilate the bedroom briefly before bed', 'You spend about a third of the day in the bedroom, so its air matters.', 'Cleaner air during sleep.', mid ? 'med' : 'low'));
  return L.sort((a, b) => a.hour - b.hour);
}
