import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppData } from '../context/DataContext';
import { NativePills, NativeEmpty, NativeButton, NativeSearch, NativeIconButton } from '../components/festival-native/native-controls';
import { isExternalLinkVisible } from '../components/ExternalLink';
import { openExternalUrl } from '../utils/openExternalUrl';
import { rulesSections } from '../utils/festivalRulesSearch';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import type { FestivalRulesBlock } from '../types';

function RulesBlock({ block }: { block: FestivalRulesBlock }) {
  const titleSize = useWindowDimensions().width < 768 ? 26 : 28;
  const link = block.link?.label.trim() && block.link.url.trim() && isExternalLinkVisible(block.link.url)
    ? block.link : undefined;
  return <View style={[f.glass, { padding: 18, gap: 13, backgroundColor: block.important ? 'rgba(255,218,0,.07)' : 'rgba(255,255,255,.045)' }]}>
    {block.title ? <Text accessibilityRole="header" style={[f.sectionTitle, { fontSize: titleSize, lineHeight: Math.ceil(titleSize * 1.02), letterSpacing: -.025 * titleSize }]}>{block.title}</Text> : null}
    {block.paragraphs?.filter(text => text.trim()).map((text, index) => <Text key={index} style={styles.paragraph}>{text}</Text>)}
    {block.items?.filter(text => text.trim()).map((text, index) =>
      <View key={index} style={{ flexDirection: 'row', gap: 10 }}>
        <Text style={[styles.paragraph, { color: '#ffda00' }]}>•</Text>
        <Text style={[styles.paragraph, { flex: 1 }]}>{text}</Text>
      </View>)}
    {link ? <NativeButton label={link.label} labelStyle={styles.link} icon="open-outline" onPress={() => void openExternalUrl(link.url)}/> : null}
  </View>;
}

const styles = StyleSheet.create({
  paragraph: { ...f.body, fontSize: 15, lineHeight: 25 },
  link: { fontSize: 14, lineHeight: 21 },
  searchTitle: { ...f.sectionTitle, fontSize: 22, lineHeight: 23, letterSpacing: -.55 },
});

export function FestivalRulesScreen() {
  const { data } = useAppData();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState('');
  const sections = rulesSections(data.rules, selected, query, isExternalLinkVisible);
  const searching = Boolean(query.trim());
  const closeSearch = () => { setSearch(false); setQuery(''); };
  return <SafeAreaView edges={['top']} style={f.screen}>
    <ScreenHeader back title="Правила и быт">
      <NativeIconButton name={search ? 'close' : 'search-outline'} label={search ? 'Закрыть поиск' : 'Поиск по всем правилам'}
        onPress={() => search ? closeSearch() : setSearch(true)}/>
    </ScreenHeader>
    <NativeSearch open={search} value={query} onChange={setQuery} onClose={closeSearch} placeholder="Поиск по всем правилам"/>
    {!searching && sections.length ? <View style={{ marginBottom: 10 }}>
      <NativePills items={data.rules.map(tab => ({ id: tab.id, label: tab.label }))}
        selected={sections[0].id} onSelect={setSelected} label="Категории правил"/>
    </View> : null}
    <ScrollView key={searching ? query : selected} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false} contentContainerStyle={[f.content, { gap: 12, paddingBottom: NATIVE_NAV_HEIGHT + 28 + insets.bottom }]}>
      {sections.map(tab => <View key={tab.id} style={{ gap: 12 }}>
        {searching ? <Text accessibilityRole="header" style={styles.searchTitle}>{tab.label}</Text> : null}
        {tab.blocks.length ? tab.blocks.map((block, index) => <RulesBlock key={index} block={block}/>) :
          <NativeEmpty title="Раздел пока не заполнен"/>}
      </View>)}
      {!sections.length ? <NativeEmpty title={searching ? 'В правилах ничего не найдено' : 'Раздел пока не заполнен'}
        description={searching ? 'Попробуйте другое слово.' : undefined}/> : null}
    </ScrollView>
  </SafeAreaView>;
}
