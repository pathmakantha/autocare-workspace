import { VehicleArt } from './art/VehicleArt';
import type { BodyStyle } from '@/lib/catalog';
import { PHOTOS, type PhotoSlot } from '@/lib/photos';

/**
 * A photo slot. Until a real photograph is supplied in lib/photos.ts, it shows the app's
 * own vehicle drawing on a studio floor: an honest stand-in, not a fake photo.
 */
export function Studio({ slot, style = 'hatchback', label, className = '' }: { slot: PhotoSlot; style?: BodyStyle; label: string; className?: string }) {
  const photo = PHOTOS[slot];
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={`studio-photo ${className}`} src={photo.src} alt={photo.alt || label} loading={slot === 'hero' ? 'eager' : 'lazy'} />;
  }
  return (
    <div className={`studio ${className}`} role="img" aria-label={label}>
      <div className="studio-floor" aria-hidden />
      <div className="studio-car" data-studio-car>
        <VehicleArt bodyStyle={style} className="studio-svg" />
      </div>
    </div>
  );
}
