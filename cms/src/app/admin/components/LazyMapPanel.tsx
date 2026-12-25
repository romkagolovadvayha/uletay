'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, Image as ImageIcon } from 'lucide-react';

/** Mount the reference map on demand; preserve edits when its panel is collapsed. */
export function LazyMapPanel({ children, hasOverlay }: { children: ReactNode; hasOverlay: boolean }) {
  const [mounted, setMounted] = useState(false);
  return (
    <details
      id="map-overlay"
      className="advanced-panel map-editor-section"
      onToggle={(event) => {
        if (event.currentTarget.open) setMounted(true);
      }}
    >
      <summary>
        <ImageIcon size={18} aria-hidden />
        Схема территории
        <span>{hasOverlay ? 'Загружена' : 'Нет изображения'}</span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      {mounted && children}
    </details>
  );
}
