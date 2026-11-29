import { bandFor, fmtHour } from '../aqi';
import type { AirPayload } from '../types';
import { cleanest } from './plan';

export interface AssistantAnswer { answer: string; why: string; basis: string[] }

export const SUGGESTIONS = [
  'Is it a good time to go for a morning walk?', 'How can I protect my home from pollution?', 'What precautions should my child take today?',
  'Should I use my scooter or public transport today?', 'Why is the air worse at some hours?', 'How can I improve indoor air quality on a limited budget?',
];

/** Used when no Gemini key is configured, or if the model fails. Same data, simple rules, never invents numbers. */
export function ruleAnswer(q: string, air: AirPayload): AssistantAnswer {
  const t = q.toLowerCase(), v = air.now.us_aqi, b = bandFor(v), has = (...k: string[]) => k.some((x) => t.includes(x));
  const basis = [`Current US AQI ${v} (${b.name}), a model estimate from ${air.source}`, 'Hours after now are forecasts'];
  if (has('child', 'kid', 'school')) return { answer: v <= 100 ? 'Normal outdoor play is fine. Watch sensitive children for coughing or wheeze.' : v <= 150 ? 'Limit long, strenuous outdoor play. Short, easy play is fine, ideally in a cleaner hour.' : 'Keep strenuous play indoors today. If they must go out, keep it short and away from busy roads.', why: 'Children breathe faster for their body size, so they take in more pollution than adults in the same air.', basis };
  if (has('walk', 'jog', 'run', 'exercise', 'gym')) {
    const m = cleanest(air.hourly, Math.max(5, air.nowHour), 9) ?? cleanest(air.hourly, Math.max(16, air.nowHour), 20);
    return { answer: `${v > 150 ? 'Move exercise indoors.' : v > 100 ? 'Keep it light and avoid busy roads.' : 'Normal outdoor exercise looks reasonable.'} ${m ? `The relatively cleaner forecast hour is around ${fmtHour(m.h)} (US AQI ≈ ${m.v}).` : ''}`.trim(), why: 'Exercise makes you breathe faster and deeper, so you inhale more fine particles.', basis };
  }
  if (has('scooter', 'bike', 'metro', 'bus', 'commute', 'car')) return { answer: v > 150 ? 'Prefer the metro or a bus today. If you ride, wear a well-fitted N95/FFP2 and avoid peak hours.' : v > 100 ? 'Public transport or a shared ride is the better choice today.' : 'Either is fine for air quality. Combine errands into one trip.', why: 'Riding in open traffic puts you close to exhaust.', basis };
  if (has('home', 'indoor', 'purifier', 'budget', 'dust', 'cook')) return { answer: `${v > 100 ? 'Keep windows closed in the worst hours and air the home briefly in a cleaner hour.' : 'Ventilate for 10–15 minutes while outdoor air is relatively better.'} Use the kitchen exhaust, damp-mop instead of sweeping, and add a HEPA purifier or a fan-and-filter box if you can.`, why: 'Cooking smoke, dust and outdoor air coming in are the main indoor sources. Houseplants do not meaningfully clean the air.', basis };
  if (has('why', 'worse', 'increase', 'higher')) {
    const vals = air.hourly.filter((x): x is number => x != null), mx = Math.max(...vals), mn = Math.min(...vals);
    return { answer: `Today the modelled US AQI ranges from ${mn} to ${mx}. Right now it is ${v}.`, why: 'Calm, cool air and rush-hour traffic commonly let pollution build near the ground. I cannot name the sources behind today’s level without station and source data.', basis };
  }
  return { answer: `US AQI is ${v}: ${b.name}. ${b.advice}`, why: 'This uses the US AQI scale.', basis };
}
