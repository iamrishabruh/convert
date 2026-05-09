import Image from 'next/image';
import Link from 'next/link';

export function Logo({ size = 'nav' }: { size?: 'nav' | 'hero' }) {
  const dimensions = size === 'hero'
    ? { width: 600, height: 600, className: 'h-36 w-36 md:h-52 md:w-52' }
    : { width: 240, height: 96,  className: 'h-16 w-auto' };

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
