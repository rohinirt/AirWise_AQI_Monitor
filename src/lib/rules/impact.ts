export const VEHICLES = { 'Petrol scooter': { kmpl: 45, ef: 2.31 }, 'Petrol car': { kmpl: 14, ef: 2.31 }, 'Diesel car': { kmpl: 16, ef: 2.68 } } as const;
export const ALTERNATIVES = { Metro: { co2: 0.03 }, Bus: { co2: 0.05 }, 'Carpool (3 people)': { share: 3 }, 'Cycle or walk': { co2: 0 }, 'Combine errands': { cut: 0.35 } } as const;
export type VehicleName = keyof typeof VEHICLES;
export type AltName = keyof typeof ALTERNATIVES;
export interface Saving { fuelL: number; co2Kg: number; km: number; cost: number }

/** Estimated savings for `km` of travel moved from `vehicle` to `alt`. Factors are documented in the app; these are estimates, not measurements. */
export function savings(km: number, vehicle: VehicleName, alt: AltName, pricePerLitre: number): Saving {
  const v = VEHICLES[vehicle], a: { co2?: number; share?: number; cut?: number } = ALTERNATIVES[alt];
  const fuel0 = km / v.kmpl, co2_0 = fuel0 * v.ef;
  let fuelA = 0, co2A = km * (a.co2 ?? 0), kmAvoided = km;
  if (a.share) { fuelA = fuel0 / a.share; co2A = co2_0 / a.share; kmAvoided = km * (1 - 1 / a.share); }
  else if (a.cut) { fuelA = fuel0 * (1 - a.cut); co2A = co2_0 * (1 - a.cut); kmAvoided = km * a.cut; }
  return { fuelL: fuel0 - fuelA, co2Kg: co2_0 - co2A, km: kmAvoided, cost: (fuel0 - fuelA) * pricePerLitre };
}
