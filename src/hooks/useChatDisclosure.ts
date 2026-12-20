import { useCallback, useState } from 'react';

export const CHAT_PREVIEW_LINES = 3;

export function useChatDisclosure() {
  const [overflow, setOverflow] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const measure = useCallback((lines: number) => {
    const long = lines > CHAT_PREVIEW_LINES;
    setOverflow(long);
    if (!long) setExpanded(false);
  }, []);
  return {
    overflow, expanded, measure,
    label: expanded ? 'Свернуть' : 'Показать полностью',
    toggle: () => setExpanded(value => !value),
  };
}
