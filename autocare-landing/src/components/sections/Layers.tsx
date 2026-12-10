import type { Dict } from '@/i18n';
import { Parallax } from '../Parallax';
import { RevealText } from '../RevealText';
import { VehicleArt } from '../art/VehicleArt';

/** Three-depth parallax: the road grid, the vehicle, and the reminders in front of it. */
export function Layers({ t }: { t: Dict }) {
  const [a, b, c] = t.layers.notices;
  return (
    <section className="layers" data-tone="paper" aria-labelledby="layers-title">
      <div className="layers-copy">
        <RevealText as="h2" id="layers-title" className="display-2" text={t.layers.title} />
        <RevealText className="lead muted" text={t.layers.body} delay={0.1} />
      </div>
      <div className="layers-stage">
        <Parallax depth={0.25} className="layer layer-back">
          <div className="road" aria-hidden>
            <span />
            <span />
            <span />
          </div>
        </Parallax>
        <Parallax depth={0.6} className="layer layer-mid">
          <VehicleArt bodyStyle="suv" className="layers-car" />
        </Parallax>
        <Parallax depth={1.1} className="layer layer-front">
          <ul className="notices">
            <li className="notice n1">
              <span className="dot warn" aria-hidden />
              {a}
            </li>
            <li className="notice n2">
              <span className="dot ok" aria-hidden />
              {b}
            </li>
            <li className="notice n3">
              <span className="dot info" aria-hidden />
              {c}
            </li>
          </ul>
        </Parallax>
      </div>
    </section>
  );
}
