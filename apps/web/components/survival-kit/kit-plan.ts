/**
 * What one (made-up) survival kit produces and what people use, per day.
 * The page's text and its "how long would it last" calculator both read these numbers.
 */
export const KIT = {
  grainKg: 1.6,
  greensKg: 1.5,
  meatKg: 0.5,
  /** Dry grain packed with the kit, for bad weeks. */
  reserveKg: 120,
  tankL: 1000,
  /** Water from air and rain, litres a day. */
  waterL: { humid: 95, mild: 60, dry: 24 },
} as const;

export type Climate = keyof typeof KIT.waterL;
export const CLIMATES: readonly Climate[] = ["humid", "mild", "dry"];

const KCAL = { grain: 3400, greens: 250, meat: 1600 }; // per kg
const PERSON_KCAL = 2100;
/** A person uses about 50 L a day; the kit cleans and reuses 80%, so 10 L is lost. */
const PERSON_WATER_L = 10;
const CROP_WATER_L = 12;

export type Supply = {
  made: number;
  used: number;
  /** Days until it runs out, or Infinity when the kit makes as much as is used. */
  days: number;
};

function supply(made: number, used: number, stock: number): Supply {
  return { made, used, days: made >= used ? Infinity : Math.floor(stock / (used - made)) };
}

/** `kits` linked kits share everything between `people`. */
export function household(people: number, climate: Climate, kits: number) {
  const kcal = KIT.grainKg * KCAL.grain + KIT.greensKg * KCAL.greens + KIT.meatKg * KCAL.meat;
  const food = supply(kcal * kits, people * PERSON_KCAL, KIT.reserveKg * KCAL.grain * kits);
  const water = supply(KIT.waterL[climate] * kits, people * PERSON_WATER_L + CROP_WATER_L * kits, KIT.tankL * kits);
  return { food, water, days: Math.min(food.days, water.days) };
}
