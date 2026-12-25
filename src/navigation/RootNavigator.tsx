import { AppUpdateProvider } from '../components/AppUpdateProvider';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute, useIsFocused, useNavigationState } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { Suspense } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { AdaptiveTabBar } from '../components/AdaptiveTabBar';
import { preloadVenueDocument } from '../components/map/VenueFrame';
import { AmbientBackground } from '../components/AmbientBackground';
import { FavoriteBurstProvider } from '../components/FavoriteBurst';
import { DeferredIonicons } from '../components/DeferredIonicons';
import { useIsTablet } from '../hooks/useIsTablet';
import { FestivalHomeScreen } from '../screens/FestivalHomeScreen';
import { FavoriteAddedToast } from '../components/FavoriteAddedToast';
import { FestivalWebStyles } from '../components/FestivalWebStyles';
import { MoreMenuProvider, useMoreMenu } from '../context/MoreMenuContext';
import {NativeGlassProvider,NativeGlassScene} from '../context/NativeGlassContext';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import {
  AutographStackParamList,
  HeadlinersStackParamList,
  MoreStackParamList,
  RootTabParamList,
  ScheduleStackParamList,
} from './types';
import {
  createFlatTabListeners,
  createNestedTabListeners,
} from './scheduleNavigation';
import { FestivalNavigationGuard } from './FestivalNavigationGuard';
import { openChatAction } from './ChatReturn';
import { lazyScreen } from './lazyScreen';

const LazyFavoriteNotificationHost = React.lazy(() =>
  import('../components/FavoriteNotificationHost').then((m) => ({
    default: m.FavoriteNotificationHost,
  })),
);

const LazyMoreMenuSheet = React.lazy(() =>
  import('../components/MoreMenuSheet').then((m) => ({
    default: m.MoreMenuSheet,
  })),
);

// Non-home screens load as separate web chunks (Metro async import splitting).
const FestivalMapScreen = lazyScreen(() => {
  // First visit only, including deep links. Start the model alongside the screen.
  preloadVenueDocument();
  return import('../screens/FestivalMapScreen').then((m) => m.FestivalMapScreen);
});
const HelpScreen = lazyScreen(() =>
  import('../screens/HelpScreen').then((m) => m.HelpScreen),
);
const ScheduleMainScreen = lazyScreen(() =>
  import('../screens/ScheduleMainScreen').then((m) => m.ScheduleMainScreen),
);
const LiveDetailScreen = lazyScreen(() =>
  import('../screens/LiveDetailScreen').then((m) => m.LiveDetailScreen),
);
const FullScheduleScreen = lazyScreen(() =>
  import('../screens/FullScheduleScreen').then((m) => m.FullScheduleScreen),
);
const AutographsScreen = lazyScreen(() =>
  import('../screens/AutographsScreen').then((m) => m.AutographsScreen),
);
const AutographDetailScreen = lazyScreen(() =>
  import('../screens/AutographDetailScreen').then((m) => m.AutographDetailScreen),
);
const MyScheduleScreen = lazyScreen(() =>
  import('../screens/MyScheduleScreen').then((m) => m.MyScheduleScreen),
);
const HeadlinersScreen = lazyScreen(() =>
  import('../screens/HeadlinersScreen').then((m) => m.HeadlinersScreen),
);
const HeadlinerDetailScreen = lazyScreen(() =>
  import('../screens/HeadlinerDetailScreen').then((m) => m.HeadlinerDetailScreen),
);
const PlaylistScreen = lazyScreen(() =>
  import('../screens/PlaylistScreen').then((m) => m.PlaylistScreen),
);
const MorePlaceholderScreen = lazyScreen(() =>
  import('../screens/MorePlaceholderScreen').then((m) => m.MorePlaceholderScreen),
);
const FoodCourtScreen = lazyScreen(() =>
  import('../screens/FoodCourtScreen').then((m) => m.FoodCourtScreen),
);
const FoodCourtDetailScreen = lazyScreen(() =>
  import('../screens/FoodCourtDetailScreen').then((m) => m.FoodCourtDetailScreen),
);
const FestivalAboutScreen = lazyScreen(() =>
  import('../screens/FestivalAboutScreen').then((m) => m.FestivalAboutScreen),
);
const FestivalRulesScreen = lazyScreen(() =>
  import('../screens/FestivalRulesScreen').then((m) => m.FestivalRulesScreen),
);
const SettingsScreen = lazyScreen(() =>
  import('../screens/SettingsScreen').then((m) => m.SettingsScreen),
);
const LegalScreen = lazyScreen(() =>
  import('../screens/LegalScreen').then((m) => m.LegalScreen),
);
const ChatScreen = lazyScreen(() => import('../screens/ChatScreen').then((m) => m.ChatScreen));
const ArtistWishesScreen = lazyScreen(() => import('../screens/ArtistWishesScreen').then((m) => m.ArtistWishesScreen));
const UletayQuizScreen = lazyScreen(() => import('../screens/UletayQuizScreen').then((m) => m.UletayQuizScreen));
const PackingListScreen = lazyScreen(() => import('../screens/PackingListScreen').then((m) => m.PackingListScreen));

const Tab = createBottomTabNavigator<RootTabParamList>();
const ScheduleStack = createNativeStackNavigator<ScheduleStackParamList>();
const MoreStack = createNativeStackNavigator<MoreStackParamList>();
const AutographStack = createNativeStackNavigator<AutographStackParamList>();
const HeadlinersStack = createNativeStackNavigator<HeadlinersStackParamList>();

const TAB_ICON_SIZE = 22;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hiddenScene: { display: 'none' },
  tabLabel: {
    ...typography.tabLabel,
    marginTop: 4,
    fontSize: 12,
  },
  tabletTabBar: {
    backgroundColor: colors.background,
    borderRightColor: colors.borderStrong,
    borderTopWidth: 0,
    boxShadow: 'none',
  },
});

function TabIcon({ name, color }: { name: string; color: string }) {
  return (
    <DeferredIonicons
      name={name as React.ComponentProps<typeof DeferredIonicons>['name']}
      size={TAB_ICON_SIZE}
      color={color}
    />
  );
}

function TabLabel({ color, children }: { color: string; children: string }) {
  return (
    <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
      {children}
    </Text>
  );
}

function ScheduleNavigator() {
  const reduceMotion = useReducedMotion();

  return (
    <ScheduleStack.Navigator
      initialRouteName="ScheduleMain"
      screenOptions={{
        animation: reduceMotion ? 'fade' : 'default',
        headerShown: false,
        contentStyle: { backgroundColor: colors.pageBackground },
      }}
    >
      <ScheduleStack.Screen name="ScheduleMain" component={ScheduleMainScreen} />
      <ScheduleStack.Screen name="LiveDetail" component={LiveDetailScreen} />
      <ScheduleStack.Screen name="AutographDetail" component={AutographDetailScreen} />
      <ScheduleStack.Screen name="FullSchedule" component={FullScheduleScreen} />
    </ScheduleStack.Navigator>
  );
}

function AutographNavigator() {
  const reduceMotion = useReducedMotion();

  return (
    <AutographStack.Navigator
      screenOptions={{
        animation: reduceMotion ? 'fade' : 'default',
        headerShown: false,
        contentStyle: { backgroundColor: colors.pageBackground },
      }}
    >
      <AutographStack.Screen name="AutographsMain" component={AutographsScreen} />
      <AutographStack.Screen name="AutographDetail" component={AutographDetailScreen} />
    </AutographStack.Navigator>
  );
}

function HeadlinersNavigator() {
  const reduceMotion = useReducedMotion();

  return (
    <HeadlinersStack.Navigator
      screenOptions={{
        animation: reduceMotion ? 'fade' : 'default',
        headerShown: false,
        contentStyle: { backgroundColor: colors.pageBackground },
      }}
    >
      <HeadlinersStack.Screen name="HeadlinersMain" component={HeadlinersScreen} />
      <HeadlinersStack.Screen name="HeadlinerDetail" component={HeadlinerDetailScreen} />
    </HeadlinersStack.Navigator>
  );
}

function MoreNavigator() {
  const reduceMotion = useReducedMotion();

  return (
    <MoreStack.Navigator
      initialRouteName="MoreHome"
      screenOptions={{
        animation: reduceMotion ? 'fade' : 'default',
        headerShown: false,
        contentStyle: { backgroundColor: colors.pageBackground },
      }}
    >
      <MoreStack.Screen name="MoreHome" component={MorePlaceholderScreen} />
      <MoreStack.Screen name="FoodCourtMain" component={FoodCourtScreen} />
      <MoreStack.Screen name="FoodCourtDetail" component={FoodCourtDetailScreen} />
      <MoreStack.Screen name="FestivalAbout" component={FestivalAboutScreen} />
      <MoreStack.Screen name="FestivalRules" component={FestivalRulesScreen} />
      <MoreStack.Screen name="Settings" component={SettingsScreen} />
      <MoreStack.Screen name="Chat" component={ChatScreen} />
      <MoreStack.Screen name="ArtistWishes" component={ArtistWishesScreen} />
      <MoreStack.Screen name="UletayQuiz" component={UletayQuizScreen} />
      <MoreStack.Screen name="PackingList" component={PackingListScreen} />
      <MoreStack.Screen name="Legal" component={LegalScreen} />
      <MoreStack.Screen name="HeadlinersMain" component={HeadlinersScreen} />
      <MoreStack.Screen name="HeadlinerDetail" component={HeadlinerDetailScreen} />
    </MoreStack.Navigator>
  );
}

const WEB_FULL_BLEED_SCREENS=new Set(['HomeTab','ChatTab','MapTab','ScheduleTab','ScheduleMain','HeadlinersTab','HeadlinersMain','HeadlinerDetail','FavoritesTab','Settings','Chat','ArtistWishes','FestivalRules','UletayQuiz','PackingList','FoodCourtMain','HelpTab']);
function WebTabScene({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  const page=useNavigationState(state=>{const route=state.routes[state.index];return getFocusedRouteNameFromRoute(route)??route.name;});
  // Web tabs otherwise remain painted below the active tab's transparent canvas.
  // Legacy screens reserve controls above the floating menu; photo pages scroll underneath it.
  return <View nativeID={focused?(WEB_FULL_BLEED_SCREENS.has(page)?'festival-active-scene':'festival-inset-scene'):undefined} style={[styles.root, !focused && styles.hiddenScene]}>{children}</View>;
}

function RootTabs() {
  const { open } = useMoreMenu();
  const isTablet = useIsTablet();

  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      backBehavior="history"
      tabBar={(props) => <AdaptiveTabBar {...props} />}
      screenLayout={({children})=>Platform.OS==='web'?<WebTabScene>{children}</WebTabScene>:<NativeGlassScene>{children}</NativeGlassScene>}
      screenOptions={{
        animation: 'none',
        headerShown: false,
        tabBarPosition: isTablet ? 'left' : 'bottom',
        tabBarLabelPosition: isTablet ? 'beside-icon' : 'below-icon',
        tabBarStyle: isTablet ? styles.tabletTabBar : undefined,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarLabel: ({ color, children }) => (
          <TabLabel color={color}>{children}</TabLabel>
        ),
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={FestivalHomeScreen}
        listeners={({ navigation }) => createFlatTabListeners(navigation)}
        options={{
          title: 'Главная',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'home-outline' : 'home'} color={color} />,
        }}
      />
      <Tab.Screen
        name="ScheduleTab"
        component={ScheduleNavigator}
        listeners={({ navigation }) => createNestedTabListeners(navigation, 'ScheduleTab')}
        options={{
          title: 'Программа',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'calendar-outline' : 'calendar'} color={color} />,
        }}
      />
      <Tab.Screen
        name="ChatTab"
        component={ChatScreen}
        listeners={({ navigation }) => ({
          tabPress: event => {
            const action = openChatAction(navigation.getState());
            if (action) {
              event.preventDefault();
              navigation.dispatch(action);
            }
          },
        })}
        options={{
          title: 'Общий чат',
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'chatbubbles' : 'chatbubbles-outline'} color={color} />,
        }}
      />
      <Tab.Screen
        name="MapTab"
        component={FestivalMapScreen}
        listeners={({ navigation }) => createFlatTabListeners(navigation)}
        options={{
          title: 'Карта',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'map-outline' : 'map'} color={color} />,
        }}
      />
      <Tab.Screen
        name="HelpTab"
        component={HelpScreen}
        listeners={({ navigation }) => createFlatTabListeners(navigation)}
        options={{
          title: 'Помощь',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'medical-outline' : 'medical'} color={color} />,
        }}
      />
      <Tab.Screen
        name="Autographs"
        component={AutographNavigator}
        listeners={({ navigation }) => createNestedTabListeners(navigation, 'Autographs')}
        options={{
          title: 'Автографы',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'ticket-outline' : 'ticket'} color={color} />,
        }}
      />
      <Tab.Screen
        name="FavoritesTab"
        component={MyScheduleScreen}
        listeners={({ navigation }) => createFlatTabListeners(navigation)}
        options={{
          title: 'Избранное',
          tabBarIcon: ({ color, focused }) => <TabIcon name={!focused ? 'star-outline' : 'star'} color={color} />,
        }}
      />
      <Tab.Screen
        name="HeadlinersTab"
        component={HeadlinersNavigator}
        listeners={({ navigation }) => createNestedTabListeners(navigation, 'HeadlinersTab')}
        options={{
          title: 'Артисты',
          tabBarIcon: ({ color, focused }) => <TabIcon name={focused ? 'people' : 'people-outline'} color={color} />,
        }}
      />
      <Tab.Screen
        name="PlaylistTab"
        component={PlaylistScreen}
        listeners={({ navigation }) => createFlatTabListeners(navigation)}
        options={{
          title: 'Радио',
          tabBarIcon: ({ color }) => <TabIcon name="radio-outline" color={color} />,
        }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreNavigator}
        listeners={({ navigation }) =>
          isTablet
            ? createNestedTabListeners(navigation, 'MoreTab')
            : createNestedTabListeners(navigation, 'MoreTab', (event) => {
                event.preventDefault();
                open();
              })
        }
        options={{
          title: 'Ещё',
          tabBarIcon: ({ color }) => <TabIcon name="grid-outline" color={color} />,
          tabBarButton: isTablet ? () => null : undefined,
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  return (
    <MoreMenuProvider><AppUpdateProvider><NativeGlassProvider><FavoriteBurstProvider>
      <View style={styles.root}>
        <FestivalWebStyles />
        <AmbientBackground />
        <RootTabs />
        <FestivalNavigationGuard />
        <Suspense fallback={null}>
          <LazyMoreMenuSheet />
        </Suspense>
        <Suspense fallback={null}>
          <LazyFavoriteNotificationHost />
        </Suspense>
        <FavoriteAddedToast />
      </View>
    </FavoriteBurstProvider></NativeGlassProvider></AppUpdateProvider></MoreMenuProvider>
  );
}
