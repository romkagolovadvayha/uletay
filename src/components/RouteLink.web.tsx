import React from 'react';
import { encodeSeoRouteId } from '../seo/seoRouteUtils';

export function artistHref(id: string) {
  return '/headliners/' + encodeURIComponent(encodeSeoRouteId(id));
}

/** Preserve the native browser gestures for copying links and opening new tabs. */
export function RouteLink({ navigate, ...props }: Omit<React.ComponentProps<'a'>, 'onClick'> & {
  href: string;
  navigate: () => void;
}) {
  return <a {...props} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigate();
  }}/>;
}
