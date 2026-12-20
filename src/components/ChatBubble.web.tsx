import React, { useLayoutEffect, useRef } from 'react';
import { CHAT_PREVIEW_LINES, useChatDisclosure } from '../hooks/useChatDisclosure';

type Props = {
  id: number;
  name: string;
  text: string;
  menuOpen: boolean;
  onOpen: () => void;
  children: React.ReactNode;
};

export function ChatBubble({ id, name, text, menuOpen, onOpen, children }: Props) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const { measure, overflow, expanded, toggle, label } = useChatDisclosure();
  const textId = 'chat-message-text-' + id;
  useLayoutEffect(() => {
    const node = paragraph.current;
    if (!node) return;
    const update = () => {
      if (!node.clientWidth) return;
      const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
      measure(Math.round(node.scrollHeight / lineHeight));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    document.fonts?.addEventListener('loadingdone', update);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', update);
    };
  }, [text, measure]);

  return <div className="fest-message-main" data-menu-open={menuOpen}>
    <div role="button" tabIndex={0} style={{cursor:'pointer'}}
      aria-label={`Действия с сообщением от ${name}`} aria-describedby={textId}
      aria-haspopup="dialog" aria-expanded={menuOpen}
      onClick={event => {
        const selection = window.getSelection();
        if (!selection?.toString() || !event.currentTarget.contains(selection.anchorNode)) onOpen();
      }}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(); }
      }}>
      {children}
      <p ref={paragraph} id={textId} style={{
        lineHeight: 1.5, display: '-webkit-box', WebkitBoxOrient: 'vertical',
        WebkitLineClamp: expanded ? undefined : CHAT_PREVIEW_LINES, overflow: 'hidden',
      }}>{text}</p>
    </div>
    {overflow && <button type="button" className="fest-text-button" style={{color:'#ffdf60'}}
      aria-controls={textId} aria-expanded={expanded} onClick={toggle}>{label}</button>}
  </div>;
}
