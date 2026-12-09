import type { Vehicle } from '@/types/vehicle';
import { vehicleCategory } from '@/utils/vehicle';
import { catalogStyle } from './vehicleCatalog';

/** The silhouette drawn for a vehicle, picked from its make and model. */
export type BodyStyle = 'sedan' | 'hatchback' | 'kei' | 'suv' | 'pickup' | 'van' | 'motorcycle' | 'scooter' | 'threeWheeler';

/**
 * Models common on Sri Lankan roads, grouped by body. Matching is by whole word in
 * "brand model", so "Toyota Aqua" → hatchback and "Honda Vezel" → SUV. Anything not
 * listed falls back to the most likely body for its category. Order matters: the first
 * group with a match wins, so "Yaris Cross" is an SUV and "Every Wagon" a kei car.
 */
const MODEL_STYLES: [BodyStyle, string[]][] = [
  ['suv', ['vezel', 'prado', 'land cruiser', 'landcruiser', 'montero', 'pajero', 'cr v', 'cr-v', 'crv', 'x trail', 'x-trail', 'xtrail', 'rav4', 'rush', 'raize', 'harrier', 'outlander', 'tucson', 'sportage', 'creta', 'kicks', 'juke', 'c hr', 'c-hr', 'chr', 'fortuner', 'vitara', 'grand vitara', 'jimny', 'ecosport', 'seltos', 'venue', 'kona', 'hr v', 'hr-v', 'wr v', 'wr-v', 'hustler', 'xl7', 's cross', 's-cross', 'tiguan', 'qashqai', 'forester', 'xv', 'cx 3', 'cx-3', 'cx 5', 'cx-5', 'yaris cross', 'corolla cross', 'kluger', 'santa fe', 'sorento', 'everest', 'mu x', 'mu-x', 'terios', 'defender', 'discovery', 'range rover', 'x1', 'x3', 'q3', 'q5', 'glc', 'nexon', 'punch', 'brezza', 'scorpio', 'xuv', 'thar', 'bolero', 'safari', 'hector', 'zs']],
  ['kei', ['wagon r', 'wagonr', 'spacia', 'n box', 'n-box', 'nbox', 'n wgn', 'tanto', 'move', 'dayz', 'ek wagon', 'stingray', 'cast', 'lapin', 'mira', 'every wagon']],
  ['hatchback', ['aqua', 'vitz', 'yaris', 'swift', 'alto', 'celerio', 'fit', 'jazz', 'march', 'note', 'micra', 'i10', 'i20', 'grand i10', 'picanto', 'axia', 'viva', 'kwid', 'polo', 'leaf', 'passo', 'ignis', 'baleno', 'starlet', 'cultus', 'demio', 'mazda2', 'k10', 'nano', 'tiago', 'brio', 'mirage', 'aygo', 'glanza', 'sirion', 'boon', 'cuore', 'spark', 'beat', 'elantra gt', 'golf', 'kuv100', 'redi go', 'redigo']],
  ['pickup', ['hilux', 'navara', 'd max', 'd-max', 'dmax', 'ranger', 'triton', 'l200', 'bt 50', 'bt-50', 'batta', 'dimo batta', 'ace', 'frontier', 'carry', 'super carry', 'hijet truck', 'hilander', 'champ', 'kdh pickup']],
  ['van', ['kdh', 'hiace', 'caravan', 'noah', 'voxy', 'esquire', 'alphard', 'vellfire', 'serena', 'every', 'townace', 'liteace', 'nv200', 'nv350', 'stepwgn', 'step wgn', 'freed', 'sienta', 'odyssey', 'elgrand', 'delica', 'bongo', 'vanette', 'hijet', 'nv100', 'eeco', 'regiusace', 'coaster', 'rosa', 'h1', 'starex']],
  ['scooter', ['dio', 'ray', 'ray zr', 'fascino', 'nmax', 'ntorq', 'jupiter', 'wego', 'scooty', 'pleasure', 'activa', 'burgman', 'access', 'grazia', 'maestro', 'destini', 'aerox', 'pcx', 'click', 'vespa', 'avenis', 'let', 'zest']],
];

function normalise(s: string) {
  return ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

export function vehicleBodyStyle(v: Pick<Vehicle, 'vehicleType' | 'brand' | 'model'>): BodyStyle {
  const category = vehicleCategory(v);
  if (category === 'THREE_WHEELER') return 'threeWheeler';
  const exact = catalogStyle(v.brand ?? '', v.model ?? '');
  if (exact && (category === 'MOTORCYCLE') === (exact === 'motorcycle' || exact === 'scooter')) return exact;
  const text = normalise(`${v.brand ?? ''} ${v.model ?? ''}`);
  const match = MODEL_STYLES.find(([, models]) => models.some((m) => text.includes(normalise(m))))?.[0];
  if (category === 'MOTORCYCLE') return match === 'scooter' ? 'scooter' : 'motorcycle';
  if (match && match !== 'scooter') return match;
  return category === 'VAN' ? 'van' : 'sedan';
}
