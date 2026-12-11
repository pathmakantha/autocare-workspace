'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ, MQ_CONDITIONS } from '@/lib/media';
import { catalogBrands, catalogModels, type BodyStyle, type VehicleCategory } from '@/lib/catalog';
import { groupKm, servicePlan } from '@/lib/service';
import { appLinks } from '@/lib/links';
import { fmt, type Dict } from '@/i18n';
import { VehiclePhoto } from '../art/VehiclePhoto';
import { Magnetic } from '../Magnetic';
import { RevealText } from '../RevealText';

const CATS: VehicleCategory[] = ['CAR', 'VAN', 'MOTORCYCLE', 'THREE_WHEELER'];
const CAT_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'hatchback', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };
const PREFERRED: Record<VehicleCategory, string> = { CAR: 'Toyota', VAN: 'Toyota', MOTORCYCLE: 'Honda', THREE_WHEELER: 'Bajaj' };
const clampKm = (v: string) => Math.max(0, Math.min(2000000, Number(v) || 0));

function firstBrand(cat: VehicleCategory) {
  const list = catalogBrands(cat);
  return list.includes(PREFERRED[cat]) ? PREFERRED[cat] : list[0];
}

/**
 * The signature interaction: five fields in one card (type, make, model, mileage, last
 * service). The makes and models come from the app's own catalogue and the result from
 * its 5,000 km service rule. The button opens the real app's add-vehicle form with these
 * choices filled in. Motion: the rows rise in order, the drawing drives in when the body
 * style changes, and the result counts to its new value.
 */
export function Demo({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);
  const kmRef = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);
  const [cat, setCat] = useState<VehicleCategory>('CAR');
  const [brand, setBrand] = useState('Toyota');
  const [model, setModel] = useState('Aqua');
  const [km, setKm] = useState(84150);
  const [last, setLast] = useState(80150);

  const brands = useMemo(() => catalogBrands(cat), [cat]);
  const models = useMemo(() => catalogModels(cat, brand), [cat, brand]);
  const style: BodyStyle = models.find((m) => m.name === model)?.style ?? CAT_STYLE[cat];
  const plan = servicePlan(km, last);

  const chooseCat = (c: VehicleCategory) => {
    setCat(c);
    const b = firstBrand(c);
    setBrand(b);
    setModel(catalogModels(c, b)[0]?.name ?? '');
  };
  const chooseBrand = (b: string) => {
    setBrand(b);
    setModel(catalogModels(cat, b)[0]?.name ?? '');
  };

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { reduce } = ctx.conditions as Record<string, boolean>;
        if (reduce) return;
        const st = { trigger: q('.demo-card')[0], start: 'top 80%', once: true };
        gsap.from(q('.demo-card'), { y: 60, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: st });
        gsap.from(q('.demo-row'), { x: -24, opacity: 0, duration: 0.8, stagger: 0.08, delay: 0.2, scrollTrigger: st });
        gsap.from(q('.demo-result'), { y: 40, opacity: 0, duration: 0.9, delay: 0.45, ease: 'expo.out', scrollTrigger: st });
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  // A new body style drives in (the images face left, so it arrives from the right).
  useEffect(() => {
    if (matchMedia(MQ.reduce).matches) return;
    const car = ref.current?.querySelector('.demo-car');
    if (car) gsap.fromTo(car, { xPercent: 24, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.9, ease: 'expo.out' });
  }, [style]);

  // The result counts from its last value to the new one.
  useEffect(() => {
    const el = kmRef.current;
    if (!el) return;
    const from = shown.current ?? plan.dueKm;
    shown.current = plan.dueKm;
    if (from === plan.dueKm || matchMedia(MQ.reduce).matches) {
      el.textContent = groupKm(plan.dueKm);
      return;
    }
    const o = { v: from };
    const tween = gsap.to(o, { v: plan.dueKm, duration: 0.7, ease: 'power3.out', onUpdate: () => (el.textContent = groupKm(Math.round(o.v))) });
    return () => {
      tween.kill();
    };
  }, [plan.dueKm]);

  const rows = [
    {
      id: 'demo-type',
      label: t.demo.steps[0],
      control: (
        <select id="demo-type" value={cat} onChange={(e) => chooseCat(e.target.value as VehicleCategory)}>
          {CATS.map((c) => (
            <option key={c} value={c}>
              {t.demo.categories[c]}
            </option>
          ))}
        </select>
      ),
    },
    {
      id: 'demo-make',
      label: t.demo.steps[1],
      control: (
        <select id="demo-make" value={brand} onChange={(e) => chooseBrand(e.target.value)}>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      ),
    },
    {
      id: 'demo-model',
      label: t.demo.steps[2],
      control: (
        <select id="demo-model" value={model} onChange={(e) => setModel(e.target.value)}>
          {models.map((m) => (
            <option key={m.name}>{m.name}</option>
          ))}
        </select>
      ),
    },
    {
      id: 'demo-km',
      label: t.demo.mileage,
      control: (
        <span className="input-wrap">
          <input id="demo-km" type="number" inputMode="numeric" min={0} max={2000000} step={50} value={km} onChange={(e) => setKm(clampKm(e.target.value))} />
          <span>{t.demo.km}</span>
        </span>
      ),
    },
    {
      id: 'demo-last',
      label: t.demo.lastService,
      control: (
        <span className="input-wrap">
          <input id="demo-last" type="number" inputMode="numeric" min={0} max={2000000} step={50} value={last} onChange={(e) => setLast(clampKm(e.target.value))} />
          <span>{t.demo.km}</span>
        </span>
      ),
    },
  ];

  return (
    <section ref={ref} id="demo" className="demo" aria-labelledby="demo-title">
      <div className="demo-head">
        <RevealText as="h2" id="demo-title" className="display-1" text={t.demo.title} />
        <p className="lead">{t.demo.body}</p>
      </div>
      <div className="demo-card">
        <form className="demo-form" onSubmit={(e) => e.preventDefault()}>
          <ol>
            {rows.map((r, i) => (
              <li key={r.id} className="demo-row">
                <span className="demo-num" aria-hidden>
                  {i + 1}
                </span>
                <label htmlFor={r.id}>{r.label}</label>
                {r.control}
              </li>
            ))}
          </ol>
          <p className="muted small demo-hint">{t.demo.lastServiceHint}</p>
        </form>

        <div className="demo-out">
          <div className="demo-visual" aria-hidden>
            <span className="demo-orb" />
            <div className="demo-car">
              <VehiclePhoto bodyStyle={style} className="demo-img" sizes="(max-width: 1023px) 80vw, 380px" />
            </div>
          </div>
          <div className="demo-result" aria-live="polite">
            <span className="demo-result-label">{t.demo.nextAt}</span>
            <span className="demo-result-km">
              <span ref={kmRef}>{groupKm(plan.dueKm)}</span> {t.demo.km}
            </span>
            <span className={`demo-result-sub${plan.remainingKm < 0 ? ' over' : ''}`}>
              {plan.remainingKm < 0 ? fmt(t.demo.overdue, { km: groupKm(-plan.remainingKm) }) : fmt(t.demo.toGo, { km: groupKm(plan.remainingKm) })}
            </span>
          </div>
          <p className="muted small">{t.demo.rule}</p>
          <Magnetic>
            <a className="btn btn-solid btn-lg" href={appLinks.addVehicle({ type: cat, brand, model, mileage: km })}>
              {t.demo.cta}
            </a>
          </Magnetic>
          <p className="muted small">{t.demo.ctaNote}</p>
        </div>
      </div>
    </section>
  );
}
