import React, { useEffect, useRef, useState } from 'react';
import { FestivalIcon } from './FestivalIcon.web';
import { FavoriteParticles } from './FavoriteBurst.web';

export function RatingStars({ value, onChange, small = false, disabled = false }: { value: number; onChange?: (stars: number) => void; small?: boolean; disabled?: boolean }) {
  const [hovered, setHovered] = useState(0), [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null);
  const sequence = useRef(0);
  useEffect(() => { if (!burst) return; const timer = setTimeout(() => setBurst(null), 900); return () => clearTimeout(timer); }, [burst]);
  return <span className={`fest-rating-stars${small ? ' fest-rating-stars--small' : ''}`} role={onChange ? 'group' : 'img'} aria-label={onChange ? 'Ваша оценка' : `${value} из 5 звёзд`} onMouseLeave={() => setHovered(0)}>
    {[1, 2, 3, 4, 5].map(star => onChange ? <button key={star} type="button" aria-label={`Оценить на ${star} из 5`} aria-pressed={value === star} disabled={disabled} data-filled={star <= (hovered || value)} onMouseEnter={() => { if (matchMedia('(hover: hover) and (pointer: fine)').matches) setHovered(star); }} onClick={event => {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { const rect = event.currentTarget.getBoundingClientRect(); setBurst({ id: ++sequence.current, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }); }
      onChange(star);
    }}><FestivalIcon name="star" filled={star <= (hovered || value)} size={small ? 15 : 32} /></button> : <span key={star} data-filled={star <= value}><FestivalIcon name="star" filled={star <= value} size={small ? 14 : 32} /></span>)}
    {burst ? <FavoriteParticles key={burst.id} origin={burst} icon="star" /> : null}
  </span>;
}
