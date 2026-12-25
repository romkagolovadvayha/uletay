import React from 'react';

export function MapCredits() {
  return (
    <div className="festival-map-credits" aria-label="Источники данных карты"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 13, lineHeight: '36px', color: 'var(--fest-muted)' }}>
      <a style={{ color: 'inherit' }} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      <span>Mapzen Terrain Tiles</span>
      <a style={{ color: 'inherit' }} href="https://threejs.org/" target="_blank" rel="noopener noreferrer">Three.js</a>
    </div>
  );
}
