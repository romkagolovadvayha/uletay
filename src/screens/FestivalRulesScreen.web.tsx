import React, { useState } from 'react';
import { ScreenHeader } from '../components/ScreenHeader';
import { FestivalCarousel, FestivalSearch } from '../components/FestivalControls.web';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { isExternalLinkVisible } from '../components/ExternalLink';
import { useAppData } from '../context/DataContext';
import { rulesSections } from '../utils/festivalRulesSearch';
import type { FestivalRulesBlock } from '../types';

function RulesBlock({ block }: { block: FestivalRulesBlock }) {
  const title = block.title?.trim();
  const paragraphs = block.paragraphs?.filter(item => item.trim()) ?? [];
  const items = block.items?.filter(item => item.trim()) ?? [];
  const link = block.link?.label.trim() && block.link.url.trim() && isExternalLinkVisible(block.link.url)
    ? block.link : undefined;
  if (!title && !paragraphs.length && !items.length && !link) return null;
  return <article className="fest-rule-card" data-important={block.important || undefined}>
    {title ? <h2>{title}</h2> : null}
    {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    {items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : null}
    {link ? <a className="fest-button" href={link.url} target="_blank" rel="noopener noreferrer">{link.label}<FestivalIcon name="external" size={18}/></a> : null}
  </article>;
}

export function FestivalRulesScreen() {
  const { data } = useAppData();
  const [selected, setSelected] = useState(data.rules[0]?.id ?? '');
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const sections = rulesSections(data.rules, selected, query, isExternalLinkVisible);
  const searching = Boolean(query.trim());
  const searchButton = React.useRef<HTMLButtonElement>(null);
  const closeSearch = () => { setQuery(''); setSearch(false); searchButton.current?.focus(); };
  return <section className="fest-screen fest-rules-screen" aria-labelledby="festival-rules-title">
    <div className="fest-inner" style={{ paddingTop: 0 }}>
      <ScreenHeader back inset title="Правила и быт" titleId="festival-rules-title">
        <button ref={searchButton} type="button" className="fest-icon" aria-expanded={search}
          aria-label={search ? 'Закрыть поиск' : 'Поиск по всем правилам'}
          onClick={() => search ? closeSearch() : setSearch(true)}>
          <FestivalIcon name={search ? 'close' : 'search'}/>
        </button>
      </ScreenHeader>
      <FestivalSearch open={search} value={query} onChange={setQuery} onClose={closeSearch} placeholder="Поиск по всем правилам"/>
      {!searching && sections.length ? <FestivalCarousel label="Категории правил" items={data.rules}
        value={sections[0].id} onChange={setSelected}/> : null}
      {sections.map(tab => <section className="fest-rules-content" key={tab.id} aria-label={tab.label}>
        {searching ? <h2 style={{ margin: '18px 0 0', fontSize: 22 }}>{tab.label}</h2> : null}
        {tab.blocks.length ? tab.blocks.map((block, index) => <RulesBlock key={index} block={block}/>) :
          <p className="fest-muted">Раздел пока не заполнен</p>}
      </section>)}
      {!sections.length ? <p className="fest-muted" role="status">
        {searching ? 'В правилах ничего не найдено. Попробуйте другое слово.' : 'Раздел пока не заполнен'}
      </p> : null}
    </div>
  </section>;
}
