'use client';

import { preload } from 'react-dom';

// Keep these breakpoints aligned with .scenery. React deduplicates the hints
// across server rendering and hydration, and the browser selects one image.
export default function Scenery() {
  preload('/records/valley-mobile.webp', { as: 'image', media: '(width <= 740px)', fetchPriority: 'high' });
  preload('/records/valley-1200.webp', {
    as: 'image',
    media: '(740px < width <= 1110px)',
    fetchPriority: 'high',
  });
  preload('/records/valley-2172.webp', { as: 'image', media: '(width > 1110px)', fetchPriority: 'high' });
  return <div className="scenery" aria-hidden="true" />;
}
