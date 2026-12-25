import type { ReactNode } from 'react';

export type ScreenHeaderProps = {
  /** Pass an empty title for an image toolbar when the hero already has the page heading. */
  title: string;
  titleId?: string;
  back?: boolean;
  onBack?: () => void;
  /** The parent already supplies the horizontal page gutters. */
  inset?: boolean;
  overlay?: boolean;
  compact?: boolean;
  children?: ReactNode;
};

export type ScreenHeaderButtonProps = {
  name: 'back' | 'share' | 'more' | 'check';
  label: string;
  onPress: () => void;
  busy?: boolean;
};
