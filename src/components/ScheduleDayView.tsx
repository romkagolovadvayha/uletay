import { pillStyles } from '../theme/pillStyles';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FestivalCheckmark } from './FestivalCheckmark';
import {
  useFestivalProgram,
  type FestivalProgram,
  type ProgramProps,
} from '../hooks/useFestivalProgram';
import { useIsTablet } from '../hooks/useIsTablet';
import type { ScheduleStackParamList } from '../navigation/types';
import { colors } from '../theme/colors';
import { festivalNative as f, NATIVE_NAV_HEIGHT } from '../theme/native-festival';
import { appFont } from '../theme/typography';
import { FestivalEventCard } from './FestivalEventCard';
import { DateTabBar } from './DateTabBar';
import { LiquidDialog } from './LiquidDialog';
import { MotionPressable } from './MotionPressable';
import { ScreenHeader } from './ScreenHeader';
import { PlanToolbar } from './PlanToolbar';
import { ScheduleNowLine } from './ScheduleNowLine';
import { ScheduleStageGrid } from './ScheduleStageGrid';
import {
  NativeButton,
  NativeIconButton,
  NativeSearch,
} from './festival-native/native-controls';
import { SectionTabs } from './festival-native/SectionTabs';
import { defaultFilters, programTabs } from './programEvents';

function headingSize(fontSize: number) {
  return { fontSize, lineHeight: fontSize * 1.02, letterSpacing: -fontSize * 0.025 };
}

function ProgramEmpty({ program }: { program: FestivalProgram }) {
  const { preview, empty, active, newsLabel, openNews } = program;
  const { width } = useWindowDimensions();
  const titleSize = preview ? Math.max(26, Math.min(44, width * 0.08)) : 36;
  return (
    <View style={styles.empty}>
      <Text accessibilityRole="header" style={[f.sectionTitle, headingSize(titleSize), styles.title]}>
        {empty.title}
      </Text>
      {empty.description ? (
        <Text style={[f.body, styles.description, preview && width <= 800 && styles.mobileDescription]}>
          {empty.description}
        </Text>
      ) : null}
      {preview ? (
        <NativeButton
          icon={active ? 'checkmark-circle-outline' : 'notifications-outline'}
          label={newsLabel}
          labelStyle={styles.previewButton}
          onPress={openNews}
          primary={!active}
        />
      ) : null}
      {empty.action ? (
        <NativeButton
          primary={!preview || active}
          label={empty.action.label}
          labelStyle={preview ? styles.previewButton : styles.emptyButton}
          onPress={empty.action.run}
          icon={preview ? 'musical-notes-outline' : 'calendar-outline'}
        />
      ) : null}
    </View>
  );
}

function ProgramEvents({ program }: { program: FestivalProgram }) {
  const { width } = useWindowDimensions();
  const titleStyle = headingSize(Math.max(28, Math.min(36, width * 0.03)));
  return program.sections.map((section) => (
    <View key={section.title} style={styles.section}>
      <View style={styles.dayHeading}>
        <Text accessibilityRole="header" style={[f.sectionTitle, titleStyle]}>
          {section.title}
        </Text>
        {section.past && (
          <MotionPressable
            accessibilityRole="checkbox"
            accessibilityLabel={section.past.label}
            accessibilityState={{ checked: section.past.checked }}
            onPress={section.past.toggle}
            style={styles.pastToggle}
          >
            <FestivalCheckmark checked={section.past.checked} />
            <Text style={[styles.pastLabel, section.past.checked && styles.checkedLabel]}>Прошедшие</Text>
          </MotionPressable>
        )}
      </View>
      {section.items.map((event) => {
        if (event.kind === 'now') return <ScheduleNowLine key={event.key} clock={program.clock} />;
        const { key, ...card } = event;
        return (
          <FestivalEventCard
            key={key}
            {...card}
            onPress={() => program.open(event)}
            onToggleFavorite={() => program.toggle(event)}
          />
        );
      })}
    </View>
  ));
}

function ProgramFilters({ program }: { program: FestivalProgram }) {
  const { draft, setDraft, view, stages } = program;
  return (
    <LiquidDialog variant="sheet" {...program.filterDialog}>
      <Text style={styles.filterTitle}>Сцена</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Сцена" style={[pillStyles.row, styles.choices]}>
        {[{ id: defaultFilters.stage, shortName: 'Все сцены' }, ...stages].map((stage) => (
          <MotionPressable
            key={stage.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: draft.stage === stage.id }}
            style={[pillStyles.tab, draft.stage === stage.id && pillStyles.selected]}
            onPress={() => setDraft({ ...draft, stage: stage.id })}
          >
            <Text style={[pillStyles.label, draft.stage === stage.id && pillStyles.selectedLabel]}>
              {stage.shortName}
            </Text>
          </MotionPressable>
        ))}
      </View>
      {view !== 'plan' ? (
        <MotionPressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: draft.saved }}
          style={styles.option}
          onPress={() => setDraft({ ...draft, saved: !draft.saved })}
        >
          <Text style={[f.body, styles.optionLabel, draft.saved && styles.checkedLabel]}>Только мой план</Text>
          <FestivalCheckmark checked={draft.saved} />
        </MotionPressable>
      ) : null}
    </LiquidDialog>
  );
}

export function ScheduleDayView(props: ProgramProps) {
  const route = useRoute<
    RouteProp<ScheduleStackParamList, 'ScheduleMain'> | RouteProp<ScheduleStackParamList, 'FullSchedule'>
  >();
  const program = useFestivalProgram({
    ...props,
    initialStage: route.name === 'FullSchedule' ? route.params?.stageId : props.initialStage,
  });
  const { view, changeView, showTools, showDates, search, closeSearch, count, grid } = program;
  const { bottom } = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const tablet = useIsTablet();
  const inset = Platform.OS === 'web' ? 0 : (tablet ? 0 : NATIVE_NAV_HEIGHT) + bottom;
  const compact = height < 490 && width / fontScale > 600;
  return (
    <SafeAreaView style={f.screen} edges={['top']}>
      <View style={compact ? styles.compact : undefined}>
        <View style={compact ? styles.compactHeader : undefined}>
          <ScreenHeader title="Программа" back={route.name === 'FullSchedule'} compact={compact}>
            {showTools ? (
              <>
                <NativeIconButton
                  name="options-outline"
                  label="Фильтры расписания"
                  active={program.filtered}
                  onPress={program.openFilters}
                />
                <NativeIconButton
                  name={search ? 'close' : 'search-outline'}
                  label={search ? 'Закрыть поиск' : 'Поиск в расписании'}
                  active={search}
                  onPress={() => (search ? closeSearch() : program.setSearch(true))}
                />
              </>
            ) : null}
          </ScreenHeader>
        </View>
        <SectionTabs label="Разделы программы" items={programTabs} value={view} onChange={changeView} />
      </View>
      <NativeSearch
        open={showTools && search}
        value={program.query}
        onChange={program.setQuery}
        onClose={closeSearch}
        placeholder={program.searchLabel}
      />
      {showDates ? (
        <View style={styles.dates}>
          <DateTabBar dates={program.dates} selectedDate={program.date} onSelect={program.setDate} />
        </View>
      ) : null}
      {showTools && program.hasFilters ? (
        <View style={styles.summary}>
          <Text style={[f.muted, styles.artist]}>{program.summary}</Text>
          <MotionPressable accessibilityRole="button" hitSlop={6} onPress={program.reset}>
            <Text style={styles.reset}>Сбросить фильтры</Text>
          </MotionPressable>
        </View>
      ) : null}
      {count > 0 && view === 'schedule' ? (
        <ScheduleStageGrid {...grid} bottomInset={inset} />
      ) : (
        <ScrollView
          key={view + program.date}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            f.content,
            program.preview && styles.previewContent,
            { paddingBottom: inset + 24 },
          ]}
        >
          {view === 'plan' && <PlanToolbar visibleCount={program.hasFilters ? undefined : count} />}
          {!count && <ProgramEmpty program={program} />}
          {count > 0 && view === 'now' && <Text style={[f.eyebrow, styles.clock]}>{program.clock} · Время Удмуртии</Text>}
          {program.sections.length > 0 && <ProgramEvents program={program} />}
        </ScrollView>
      )}
      <ProgramFilters program={program} />
      <LiquidDialog variant="sheet" {...program.newsDialog} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  compact: { flexDirection: 'row', alignItems: 'center' },
  compactHeader: { width: '46%', maxWidth: 370 },
  dates: { paddingHorizontal: 14 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 15,
    paddingBottom: 8,
    minHeight: 36,
  },
  reset: { ...appFont('regular'), color: colors.primary, fontSize: 13 },
  clock: { fontSize: 13, letterSpacing: 1.56, lineHeight: 20 },
  filterTitle: { ...appFont('semiBold'), fontSize: 16, lineHeight: 24, color: colors.text },
  optionLabel: { fontSize: 16, lineHeight: 24, flexShrink: 1 },
  choices: { flexWrap: 'wrap' },
  option: {
    minHeight: 48,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewContent: { flexGrow: 1, justifyContent: 'center' },
  empty: { paddingVertical: 16, gap: 12, maxWidth: 380, alignSelf: 'center', width: '100%' },
  title: { textAlign: 'center' },
  description: { textAlign: 'center', color: colors.textSecondary, marginBottom: 10, fontSize: 16, lineHeight: 25 },
  mobileDescription: { fontSize: 14, lineHeight: 22 },
  previewButton: { ...appFont('semiBold'), fontSize: 14, lineHeight: 20 },
  emptyButton: { ...appFont('semiBold'), fontSize: 16, lineHeight: 24 },
  section: { marginTop: 14, gap: 8 },
  dayHeading: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap',
  },
  pastToggle: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8 },
  pastLabel: { ...appFont('semiBold'), fontSize: 13, color: colors.text },
  checkedLabel: { color: colors.primary },
  artist: { flex: 1 },
});
