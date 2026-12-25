'use client';

import Link from 'next/link';
import { CupSoda, Dessert, Soup } from 'lucide-react';
import { deleteFoodcourtAction, reorderFoodcourtAction } from '../actions';
import type { FoodCourtVendor } from '@/types';
import { CatalogTable, type CatalogProps } from './HeadlinersSortableTable';

const categoryLabels = {
  hot: ['Горячее', Soup, 'is-warning'],
  drinks: ['Напитки', CupSoda, 'is-green'],
  desserts: ['Десерты', Dessert, 'is-purple'],
} as const;

type Vendor = Pick<FoodCourtVendor, 'id' | 'name' | 'category' | 'hours' | 'location' | 'priceFrom'> & {
  imageSrc?: string;
  dishes: number;
  photos: number;
};

export function FoodcourtSortableTable(props: CatalogProps<Vendor>) {
  return (
    <CatalogTable
      {...props}
      reorder={reorderFoodcourtAction}
      remove={deleteFoodcourtAction}
      titles={['Заведение', 'Категория', 'Часы работы', 'Меню']}
      detail={(item) => <small>{item.location}</small>}
      cells={(item, href) => {
        const [label, Icon, tone] = categoryLabels[item.category] || categoryLabels.hot;
        return (
          <>
            <td data-label="Категория">
              <span className={'program-pill ' + tone}>
                <Icon size={13} /> {label}
              </span>
            </td>
            <td data-label="Часы работы">
              <span className="program-time">{item.hours}</span>
            </td>
            <td data-label="Меню">
              <Link className="program-menu-link" prefetch={false} href={href + '#menu'}>
                {item.dishes
                  ? 'Блюд · ' + item.dishes
                  : item.photos
                    ? 'Фото меню · ' + item.photos
                    : 'Добавить меню'}
                <small>{item.priceFrom}</small>
              </Link>
            </td>
          </>
        );
      }}
    />
  );
}
