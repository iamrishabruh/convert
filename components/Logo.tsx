import Image from 'next/image';
import Link from 'next/link';

export function Logo({ size = 'nav' }: { size?: 'nav' | 'hero' }) {
  const dimensions = size === 'hero'
    ? { width: 164, height: 164, className: 'h-28 w-28 md:h-40 md:w-40' }
    : { width: 56, height: 56, className: 'h-12 w-12' };

  return (
    <Link href="/" className="group inline-flex items-center justify-center" aria-label="Convert home">
      <Image
        src="/convert-logo.svg"
        alt="Convert"
        width={dimensions.width}
        height={dimensions.height}
        priority={size === 'hero'}
        className={`${dimensions.className} rounded-sm transition duration-300 group-hover:opacity-90`}
      />
    </Link>
  );
}
