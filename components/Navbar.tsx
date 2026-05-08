import Link from 'next/link';

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="h-3 w-3 rounded-full bg-glow shadow-lg shadow-glow/50" /> Convert
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
          <Link href="/pricing">Pricing</Link>
          <Link href="/presets/real-estate">Real Estate</Link>
          <Link href="/presets/contractors">Contractors</Link>
          <Link href="/presets/beauty">Beauty</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link className="btn-secondary px-4 py-2 text-sm" href="/login">Login</Link>
          <Link className="btn px-4 py-2 text-sm" href="/signup">Try free</Link>
        </div>
      </div>
    </header>
  );
}
