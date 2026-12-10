'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion';
import { MQ, MQ_CONDITIONS } from '@/lib/media';
import { catalogBrands, catalogModels, type BodyStyle, type VehicleCategory } from '@/lib/catalog';
import { groupKm, servicePlan } from '@/lib/service';
import { appLinks } from '@/lib/links';
import { fmt, type Dict } from '@/i18n';
import { VehicleArt } from '../art/VehicleArt';
import { Magnetic } from '../Magnetic';
import { RevealText } from '../RevealText';
import { scrollToY } from '../SmoothScroll';

const CATS: VehicleCategory[] = ['CAR', 'VAN', 'MOTORCYCLE', 'THREE_WHEELER'];
const CAT_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'sedan', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };
const PREFERRED: Record<VehicleCategory, string> = { CAR: 'Toyota', VAN: 'Toyota', MOTORCYCLE: 'Honda', THREE_WHEELER: 'Bajaj' };
const STEPS = 5;

function firstBrand(cat: VehicleCategory) {
  const list = catalogBrands(cat);
  return list.includes(PREFERRED[cat]) ? PREFERRED[cat] : list[0];
}

/**
 * The signature interaction. On desktop the section pins and scroll walks through five
 * steps: type → make → model → mileage → plan. Every choice comes from the app's own
 * catalogue and the plan from its service rule, and the final button opens the real app's
 * add-vehicle form with the choices filled in. On touch the steps are a plain list.
 */
export function Demo({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);
  const stRef = useRef<ScrollTrigger | null>(null);
  const [pinned, setPinned] = useState(false);
  const [step, setStep] = useState(0);
  const [cat, setCat] = useState<VehicleCategory>('CAR');
  const [brand, setBrand] = useState('Toyota');
  const [model, setModel] = useState('Aqua');
  const [km, setKm] = useState(84150);
  const [lastKm, setLastKm] = useState<number | null>(80150);

  const brands = useMemo(() => catalogBrands(cat), [cat]);
  const models = useMemo(() => catalogModels(cat, brand), [cat, brand]);
  const style: BodyStyle = models.find((m) => m.name === model)?.style ?? CAT_STYLE[cat];
  const last = lastKm ?? km;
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
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full } = ctx.conditions as Record<string, boolean>;
        if (!full) return;
        setPinned(true);
        stRef.current = ScrollTrigger.create({
          trigger: ref.current!.querySelector('.demo-stage'),
          start: 'top top',
          end: `+=${STEPS * 70}%`,
          pin: true,
          anticipatePin: 1,
          onUpdate(self) {
            setStep(Math.min(STEPS - 1, Math.floor(self.progress * STEPS)));
            gsap.set(ref.current!.querySelector('.demo-rail-fill'), { scaleY: self.progress });
          },
        });
        return () => {
          stRef.current = null;
          setPinned(false);
          setStep(0);
        };
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  // Each new step's panel rises in; each new body style drives in.
  useEffect(() => {
    const panels = gsap.utils.toArray<HTMLElement>('[data-panel]', ref.current);
    if (!pinned) {
      gsap.set(panels, { clearProps: 'opacity,transform,clipPath' });
      return;
    }
    const panel = panels[step];
    gsap.set(panels.filter((p) => p !== panel), { opacity: 0, overwrite: true });
    if (matchMedia(MQ.reduce).matches) {
      gsap.set(panel, { opacity: 1 });
      return;
    }
    if (panel) gsap.fromTo(panel, { y: 28, opacity: 0, clipPath: 'inset(0 0 30% 0)' }, { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: 0.6, ease: 'expo.out' });
  }, [step, pinned]);
  useEffect(() => {
    if (matchMedia(MQ.reduce).matches) return;
    const car = ref.current?.querySelector('.demo-car');
    if (car) gsap.fromTo(car, { xPercent: -18, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out' });
  }, [style]);

  /** Step buttons (and keyboard focus) scroll the pinned section to that step. */
  const goTo = (i: number) => {
    const st = stRef.current;
    if (!st) return;
    scrollToY(st.start + ((i + 0.5) / STEPS) * (st.end - st.start));
  };

  const panelProps = (i: number) => ({
    'data-panel': i,
    className: `demo-panel${pinned && i !== step ? ' is-off' : ''}`,
    inert: pinned && i !== step ? true : undefined,
    'aria-labelledby': `demo-step-${i}`,
  });

  return (
    <section ref={ref} id="demo" className={`demo${pinned ? ' is-pinned' : ''}`} data-tone="mist" aria-labelledby="demo-title">
      <div className="demo-stage">
        <div className="demo-side">
          <p className="eyebrow">{t.demo.eyebrow}</p>
          <RevealText as="h2" id="demo-title" className="display-3" text={t.demo.title} />
          <p className="muted">{t.demo.body}</p>
          <ol className="demo-steps">
            <span className="demo-rail" aria-hidden>
              <span className="demo-rail-fill" />
            </span>
            {t.demo.steps.map((s, i) => (
              <li key={s}>
                <button
                  type="button"
                  id={`demo-step-${i}`}
                  className={i === step && pinned ? 'is-on' : undefined}
                  aria-current={pinned && i === step ? 'step' : undefined}
                  onClick={() => goTo(i)}
                  onFocus={() => pinned && i !== step && goTo(i)}
                  tabIndex={pinned ? 0 : -1}
                >
                  <span className="num">{i + 1}</span>
                  {s}
                </button>
              </li>
            ))}
          </ol>
          <p className="sr-only" aria-live="polite">
            {pinned ? `${fmt(t.demo.stepOf, { n: step + 1, total: STEPS })}: ${t.demo.steps[step]}` : ''}
          </p>
        </div>

        <div className="demo-main">
          <div className="demo-visual" aria-hidden>
            <div className="demo-car">
              <VehicleArt bodyStyle={style} className="demo-svg" />
            </div>
            <div className="demo-readout">
              <span className="demo-name">
                {brand} {model}
              </span>
              <span className="demo-km">
                {groupKm(km)} <small>{t.demo.km}</small>
              </span>
              <span className="demo-gauge">
                <span style={{ transform: `scaleX(${plan.pct / 100})` }} className={plan.remainingKm < 0 ? 'over' : undefined} />
              </span>
            </div>
          </div>

          <div className="demo-panels">
            <fieldset {...panelProps(0)}>
              <legend className="panel-title">{t.demo.steps[0]}</legend>
              <div className="choice-grid cats" role="radiogroup">
                {CATS.map((c) => (
                  <label key={c} className={`choice${cat === c ? ' is-on' : ''}`}>
                    <input type="radio" name="demo-cat" checked={cat === c} onChange={() => chooseCat(c)} />
                    <VehicleArt bodyStyle={CAT_STYLE[c]} className="choice-svg" />
                    <span>{t.demo.categories[c]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset {...panelProps(1)}>
              <legend className="panel-title">{t.demo.pickMake}</legend>
              <div className="choice-grid chips">
                {brands.map((b) => (
                  <label key={b} className={`chip${brand === b ? ' is-on' : ''}`}>
                    <input type="radio" name="demo-brand" checked={brand === b} onChange={() => chooseBrand(b)} />
                    {b}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset {...panelProps(2)}>
              <legend className="panel-title">{t.demo.pickModel}</legend>
              <div className="choice-grid chips">
                {models.map((m) => (
                  <label key={m.name} className={`chip${model === m.name ? ' is-on' : ''}`}>
                    <input type="radio" name="demo-model" checked={model === m.name} onChange={() => setModel(m.name)} />
                    {m.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset {...panelProps(3)}>
              <legend className="panel-title">{t.demo.steps[3]}</legend>
              <div className="fields">
                <label className="field">
                  <span>{t.demo.mileage}</span>
                  <span className="input-wrap">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={2000000}
                      step={50}
                      value={km}
                      onChange={(e) => setKm(Math.max(0, Math.min(2000000, Number(e.target.value) || 0)))}
                    />
                    <span>{t.demo.km}</span>
                  </span>
                </label>
                <label className="field">
                  <span>{t.demo.lastService}</span>
                  <span className="input-wrap">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={2000000}
                      step={50}
                      value={last}
                      onChange={(e) => setLastKm(Math.max(0, Math.min(2000000, Number(e.target.value) || 0)))}
                    />
                    <span>{t.demo.km}</span>
                  </span>
                  <small className="muted">{t.demo.lastServiceHint}</small>
                </label>
              </div>
            </fieldset>

            <div {...panelProps(4)} role="group">
              <p className="panel-title" id="demo-result-title">
                {t.demo.steps[4]}
              </p>
              <p className="result-big">{fmt(t.demo.dueAt, { km: groupKm(plan.dueKm) })}</p>
              <p className={`result-sub${plan.remainingKm < 0 ? ' over' : ''}`}>
                {plan.remainingKm < 0 ? fmt(t.demo.overdue, { km: groupKm(-plan.remainingKm) }) : fmt(t.demo.toGo, { km: groupKm(plan.remainingKm) })}
              </p>
              <p className="muted small">{t.demo.rule}</p>
              <p className="muted small">{t.demo.renewals}</p>
              <Magnetic>
                <a className="btn btn-solid btn-lg" href={appLinks.addVehicle({ type: cat, brand, model, mileage: km })}>
                  {t.demo.cta}
                </a>
              </Magnetic>
              <p className="muted small">{t.demo.ctaNote}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
