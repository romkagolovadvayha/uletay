import React from 'react';
import type { MapFilterId } from '../../types/map';
import { FilterTabs } from '../FilterTabs';

type Props = {
  items: { id: MapFilterId; label: string }[];
  value: MapFilterId;
  onChange: (value: MapFilterId) => void;
};

export function MapFilterChips({ items, value, onChange }: Props) {
  if (items.length <= 1) return null;
  return <FilterTabs label="Категории карты" role="radiogroup" items={items} value={value} onChange={onChange} />;
}
