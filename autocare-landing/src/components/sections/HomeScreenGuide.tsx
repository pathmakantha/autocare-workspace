import { InstallStep } from './InstallStep';
import styles from './InstallStep.module.css';
import Image from 'next/image';
import type { Dict, Locale } from '@/i18n';
import { appLinks } from '@/lib/links';

export function HomeScreenGuide({ t, lang }: { t: Dict; lang: Locale }) {
  const guide = t.install;
  return (
    <section className="install-guide" id="install" aria-labelledby="install-title">
      <div className="install-intro">
        <Image src="/brand/riyalog-icon.png" alt="" width={64} height={64} />
        <h2 id="install-title" className="display-2">{guide.title}</h2>
        <p className="lead">{guide.intro}</p>
        <a className="btn btn-solid" href={appLinks.open(lang)}>{guide.open}</a>
      </div>
      <div className="install-devices">
        {[
          { device: 'iPhone', browser: 'Safari', steps: guide.iphone },
          { device: 'Android', browser: 'Chrome', steps: guide.android },
        ].map(({ device, browser, steps }) => (
          <details key={device} open={device === 'iPhone'}>
            <summary><strong>{device}</strong><span>{browser}</span></summary>
            <ol className={styles.list} role="list">
              {[...steps, guide.launch].map((step, index) => (
                <li key={step}>
                  <InstallStep index={index} safari={browser === 'Safari'} />
                  <span><b aria-hidden="true" className={styles.number}>{index + 1}.</b>{step}</span>
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>
    </section>
  );
}
