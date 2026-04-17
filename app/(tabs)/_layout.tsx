import { useContext } from 'react';
import { View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton } from 'react-native-paper';
import { useAppTheme } from '../../src/theme';
import { TabVisibilityContext } from '../../src/contexts/TabVisibilityContext';

function PlanHeaderRight() {
  const router = useRouter();
  const { darkGlass } = useAppTheme();

  return (
    <IconButton
      icon="cog"
      iconColor={darkGlass.screenAccentLight}
      onPress={() => router.push('/settings')}
      accessibilityLabel="Settings"
    />
  );
}

function ScheduleHeaderRight() {
  const router = useRouter();
  const { darkGlass } = useAppTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton
        icon="history"
        iconColor={darkGlass.screenAccentLight}
        onPress={() => router.push('/activity-history')}
        accessibilityLabel="Activity history"
      />
      <IconButton
        icon="cog"
        iconColor={darkGlass.screenAccentLight}
        onPress={() => router.push('/settings')}
        accessibilityLabel="Settings"
      />
    </View>
  );
}

function TabsLayoutInner() {
  const { darkGlass } = useAppTheme();
  const { hideTabBar } = useContext(TabVisibilityContext);

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: darkGlass.tabBarSurface,
        },
        headerShadowVisible: false,
        headerTintColor: darkGlass.textPrimary,
        tabBarStyle: {
          display: hideTabBar ? 'none' : 'flex',
          backgroundColor: darkGlass.tabBarSurface,
          borderTopColor: darkGlass.border,
          borderTopWidth: 1,
          height: 82,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarActiveTintColor: darkGlass.screenAccent,
        tabBarInactiveTintColor: darkGlass.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="daily-start"
        options={{
          href: null,
          title: 'Start',
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: 'Schedule',
          tabBarLabel: 'Schedule',
          headerRight: () => <ScheduleHeaderRight />,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="calendar-month-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="runs"
        options={{
          title: 'Run',
          headerRight: () => <PlanHeaderRight />,
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="run-fast" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="audio"
        options={{
          title: 'Audio',
          headerRight: () => <PlanHeaderRight />,
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="headphones" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="screen-time"
        options={{
          title: 'Focus',
          headerRight: () => <PlanHeaderRight />,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="timer-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          href: null,
          title: 'Community',
          headerRight: () => <PlanHeaderRight />,
          tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="account-group" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

export default function TabsLayout() {
  return <TabsLayoutInner />;
}
