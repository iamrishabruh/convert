import Image from 'next/image';
import Link from 'next/link';

export function Logo({ size = 'nav' }: { size?: 'nav' | 'hero' }) {
  const dimensions = size === 'hero'
    ? { width: 500, height: 500, className: 'h-28 w-28 md:h-40 md:w-40' }
    : { width: 200, height: 80,  className: 'h-14 w-auto' };

  return (
    <Link href="/" className="group inline-flex items-center justify-center" aria-label="Con-vrt home">
      <Image
        src="/convert-logo.png"
        alt="Con-vrt"
        width={dimensions.width}
        height={dimensions.height}
        priority={size === 'hero'}
        className={`${dimensions.className} transition duration-300 group-hover:opacity-80`}
      />
    </Link>
  );
}
