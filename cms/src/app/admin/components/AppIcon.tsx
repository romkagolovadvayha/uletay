import Image from 'next/image';
import icon from '../app-icon.png';

export function AppIcon() {
  return (
    <Image className="suite-mark" src={icon} alt="" width={40} height={40} unoptimized loading="eager" />
  );
}
