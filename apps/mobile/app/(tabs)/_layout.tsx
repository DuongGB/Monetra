import { Tabs } from 'expo-router';
import { Icon, useColors } from '../../src/ui';

export default function TabLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tổng quan',
          tabBarIcon: ({ color, focused }) => (
            <Icon name={focused ? 'house.fill' : 'house'} color={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Giao dịch',
          tabBarIcon: ({ color }) => <Icon name="list.bullet" color={color} size={22} />,
        }}
      />
    </Tabs>
  );
}
