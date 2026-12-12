// Copied from autocare-fe/src/domain/vehicleCatalog.ts so the demo offers exactly the
// makes and models the app's add-vehicle pickers offer. Keep the two in step.
export type VehicleCategory = 'CAR' | 'MOTORCYCLE' | 'THREE_WHEELER' | 'VAN';
export type BodyStyle = 'sedan' | 'hatchback' | 'kei' | 'suv' | 'pickup' | 'van' | 'motorcycle' | 'scooter' | 'threeWheeler';

/**
 * Makes and models offered in the add-vehicle pickers, weighted to what is on Sri Lankan
 * roads. Each model carries the body style used for its picture. The pickers always let
 * people type a make or model that is not listed, so this does not need to be complete.
 *
 * Codes: s sedan, h hatchback, k kei car, u SUV, p pickup, v van, m motorcycle,
 * c scooter, t three-wheeler.
 */
const CODE: Record<string, BodyStyle> = { s: 'sedan', h: 'hatchback', k: 'kei', u: 'suv', p: 'pickup', v: 'van', m: 'motorcycle', c: 'scooter', t: 'threeWheeler' };

const RAW: Record<VehicleCategory, Record<string, string>> = {
  CAR: {
    Toyota: 'Aqua:h,Vitz:h,Yaris:h,Passo:h,Roomy:h,Prius:h,Axio:s,Allion:s,Premio:s,Corolla:s,Camry:s,Belta:s,C-HR:u,Raize:u,Rush:u,RAV4:u,Corolla Cross:u,Yaris Cross:u,Harrier:u,Fortuner:u,Land Cruiser Prado:u,Land Cruiser:u,Hilux:p',
    Suzuki: 'Alto:h,Celerio:h,Swift:h,Baleno:h,Ignis:h,S-Presso:h,Wagon R:k,Spacia:k,Hustler:u,Vitara:u,Jimny:u,XL7:u,Dzire:s,Ciaz:s',
    Honda: 'Fit:h,Jazz:h,N-Box:k,N-WGN:k,Grace:s,Civic:s,Insight:s,City:s,Vezel:u,HR-V:u,WR-V:u,CR-V:u',
    Nissan: 'March:h,Note:h,Leaf:h,Dayz:k,Sunny:s,Sylphy:s,Kicks:u,Juke:u,X-Trail:u,Navara:p',
    Mitsubishi: 'Mirage:h,eK Wagon:k,Attrage:s,Lancer:s,Xpander:u,Outlander:u,Montero:u,Pajero:u,Triton:p',
    Mazda: 'Mazda2:h,Demio:h,Mazda3:s,Axela:s,CX-3:u,CX-5:u,BT-50:p',
    Hyundai: 'Grand i10:h,i20:h,Elantra:s,Venue:u,Creta:u,Tucson:u,Santa Fe:u',
    Kia: 'Picanto:h,Rio:h,Seltos:u,Sportage:u,Sorento:u',
    Daihatsu: 'Mira:k,Move:k,Tanto:k,Boon:h,Terios:u,Rocky:u',
    Perodua: 'Axia:h,Myvi:h,Bezza:s,Aruz:u',
    Micro: 'Panda:h,Trend:h,MX7:u',
    Tata: 'Nano:h,Indica:h,Tiago:h,Punch:u,Nexon:u',
    Mahindra: 'KUV100:h,XUV300:u,Scorpio:u,Bolero:u,Thar:u',
    BYD: 'Dolphin:h,Seal:s,Atto 3:u',
    MG: 'MG3:h,MG5:s,ZS:u,HS:u',
    Volkswagen: 'Polo:h,Golf:h,Tiguan:u',
    Peugeot: '208:h,3008:u',
    Renault: 'Kwid:h',
    Ford: 'EcoSport:u,Everest:u,Ranger:p',
    Isuzu: 'MU-X:u,D-Max:p',
    Subaru: 'Impreza:h,Legacy:s,XV:u,Forester:u',
    Lexus: 'IS:s,ES:s,UX:u,NX:u,RX:u',
    BMW: 'i3:h,3 Series:s,5 Series:s,X1:u,X3:u,X5:u',
    'Mercedes-Benz': 'A-Class:h,C-Class:s,E-Class:s,GLA:u,GLC:u',
    Audi: 'A3:s,A4:s,A6:s,Q2:u,Q3:u,Q5:u',
    'Land Rover': 'Defender:u,Discovery:u,Range Rover:u',
  },
  VAN: {
    Toyota: 'HiAce:v,KDH:v,Noah:v,Voxy:v,Esquire:v,Sienta:v,Alphard:v,Vellfire:v,TownAce:v,LiteAce:v,Coaster:v',
    Nissan: 'Caravan:v,Serena:v,NV200:v,NV350:v,Vanette:v',
    Suzuki: 'Every:v,APV:v',
    Honda: 'Freed:v,Stepwgn:v,Odyssey:v',
    Mitsubishi: 'Delica:v',
    Mazda: 'Bongo:v',
    Daihatsu: 'Hijet:v',
    Hyundai: 'H-1:v,Starex:v',
    Tata: 'Ace:p',
    DFSK: 'Glory:v',
  },
  MOTORCYCLE: {
    Honda: 'Dio:c,Grazia:c,Activa:c,Click:c,PCX:c,CD 110 Dream:m,Livo:m,CB Shine:m,Hornet:m,XR 150:m,CBR 150:m',
    Bajaj: 'CT100:m,Platina:m,Discover:m,Pulsar 150:m,Pulsar NS200:m,Avenger:m,Dominar:m',
    TVS: 'Wego:c,Jupiter:c,Ntorq:c,Scooty Pep+:c,Metro:m,Star City:m,Raider:m,Apache RTR:m',
    Yamaha: 'Ray ZR:c,Fascino:c,NMAX:c,FZ:m,YBR:m,MT-15:m,R15:m',
    Hero: 'Pleasure:c,Maestro:c,Destini:c,Splendor:m,Passion:m,HF Deluxe:m,Xpulse:m',
    Suzuki: 'Access:c,Burgman:c,Avenis:c,GN 125:m,Gixxer:m',
    'Royal Enfield': 'Classic 350:m,Hunter 350:m,Meteor 350:m,Himalayan:m',
    KTM: 'Duke 200:m,Duke 390:m,RC 200:m',
    Kawasaki: 'Ninja 300:m,KLX:m',
    Vespa: 'VXL:c,SXL:c',
  },
  THREE_WHEELER: {
    Bajaj: 'RE 4 Stroke:t,RE Compact:t,Maxima:t',
    TVS: 'King:t',
    Piaggio: 'Ape City:t',
    Mahindra: 'Alfa:t',
  },
};

export interface CatalogModel {
  name: string;
  style: BodyStyle;
}

const CATALOG: Record<VehicleCategory, Record<string, CatalogModel[]>> = Object.fromEntries(
  Object.entries(RAW).map(([cat, brands]) => [
    cat,
    Object.fromEntries(
      Object.entries(brands)
        .filter(([, list]) => list)
        .map(([brand, list]) => [
          brand,
          list.split(',').map((entry) => {
            const i = entry.lastIndexOf(':');
            return { name: entry.slice(0, i), style: CODE[entry.slice(i + 1)] };
          }),
        ])
    ),
  ])
) as Record<VehicleCategory, Record<string, CatalogModel[]>>;

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export function catalogBrands(category: VehicleCategory): string[] {
  return Object.keys(CATALOG[category]).sort((a, b) => a.localeCompare(b));
}

export function catalogModels(category: VehicleCategory, brand: string): CatalogModel[] {
  const found = Object.entries(CATALOG[category]).find(([b]) => key(b) === key(brand));
  return found ? found[1] : [];
}

/** The catalogued body style for this exact make and model, in any category. */
export function catalogStyle(brand: string, model: string): BodyStyle | undefined {
  if (!brand || !model) return undefined;
  for (const brands of Object.values(CATALOG)) {
    for (const [b, models] of Object.entries(brands)) {
      if (key(b) !== key(brand)) continue;
      const m = models.find((x) => key(x.name) === key(model));
      if (m) return m.style;
    }
  }
  return undefined;
}
