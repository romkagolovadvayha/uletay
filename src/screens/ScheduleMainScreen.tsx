import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScheduleDayView } from '../components/ScheduleDayView';
import type { ScheduleStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<ScheduleStackParamList, 'ScheduleMain'>;

export function ScheduleMainScreen({ navigation, route }: Props) {
  return <ScheduleDayView
    navigation={navigation}
    view={route.params?.view}
    onChangeView={view => navigation.setParams({ view })}
  />;
}
