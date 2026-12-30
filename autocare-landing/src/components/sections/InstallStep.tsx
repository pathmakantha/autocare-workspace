import Image from 'next/image';
import styles from './InstallStep.module.css';

/** Simplified browser controls; the adjacent instructions carry the accessible text. */
export function InstallStep({ index, safari }: { index: number; safari: boolean }) {
  return (
    <div className={styles.tile} aria-hidden="true">
      <div className={styles.phone}>
        {index < 2 && <><span className={styles.address}>riyalog.com</span><i className={styles.lines} /></>}
        {index === 1 && (safari
          ? <span className={styles.share}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 9H5v12h14V9h-3M12 15V2m-4 4 4-4 4 4" /></svg></span>
          : <b className={styles.more}>⋮</b>)}
        {index === 2 && <div className={styles.sheet}><i /><i /><b>＋</b></div>}
        {index === 3 && <div className={styles.grid}><i /><i /><i /><Image src="/brand/riyalog-icon.png" alt="" width={14} height={14} /><i /><i /></div>}
      </div>
    </div>
  );
}
