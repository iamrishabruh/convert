export function currentMonthKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function slugify(input: string) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'convert';
}

export function safeFileBase(filename: string) {
  const name = filename.replace(/\.[^.]+$/, '');
  return slugify(name).slice(0, 80);
}
