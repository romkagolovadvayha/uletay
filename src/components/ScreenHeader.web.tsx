import React from 'react';
import { goBackFromScreen } from '../navigation/screenBack';
import { FestivalIcon } from './FestivalIcon.web';
import type { ScreenHeaderButtonProps, ScreenHeaderProps } from './ScreenHeader.types';

export function ScreenHeaderButton({ name, label, onPress, busy }: ScreenHeaderButtonProps) {
  return (
    <button type="button" className="fest-icon" aria-label={label}
      aria-busy={busy} disabled={busy} onClick={onPress}>
      <FestivalIcon name={name} />
    </button>
  );
}

export function ScreenHeader({
  title, titleId, back, onBack, inset, overlay, compact, children,
}: ScreenHeaderProps) {
  return (
    <header
      className="screen-header"
      data-inset={inset}
      data-overlay={overlay}
      data-compact={compact}
    >
      {back || onBack ? (
        <ScreenHeaderButton name="back" label="Назад" onPress={onBack ?? goBackFromScreen} />
      ) : null}
      {title ? <h1 id={titleId}>{title}</h1> : null}
      {children ? <div className="screen-header__tools">{children}</div> : null}
    </header>
  );
}
