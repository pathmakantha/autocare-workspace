import Image from 'next/image';
import brandIcon from '../../public/brand/riyalog-icon.png';

export function Logo({ size = 32 }: { size?: number }) {
  return <Image src={brandIcon} width={size} height={size} alt="" unoptimized />;
}
