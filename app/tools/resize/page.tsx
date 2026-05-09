import type { Metadata } from 'next';
import { ResizeClient } from '@/components/ResizeClient';

export const metadata: Metadata = {
  title: 'Free Image Resizer — Con-vrt',
  description: 'Resize any image to exact pixel dimensions. Pick from 12 platform presets including Instagram, Facebook, MLS, and more. Free, no account needed.',
};

export default function ResizePage() {
  return <ResizeClient />;
}
