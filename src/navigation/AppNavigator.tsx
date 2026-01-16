// 应用导航配置

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fontSize } from '../theme/colors';

// 导入屏幕
import { LoginScreen } from '../screens/LoginScreen';
import { CreateOrganizationScreen } from '../screens/CreateOrganizationScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { PersonStatusScreen } from '../screens/PersonStatusScreen';
import { PersonDetailScreen } from '../screens/PersonDetailScreen';
import { ImportPersonsScreen } from '../screens/ImportPersonsScreen';
import { ScheduleDetailScreen } from '../screens/ScheduleDetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { AutoScheduleScreen } from '../screens/AutoScheduleScreen';
import { PersonManagementScreen } from '../screens/PersonManagementScreen';
import { AdminPanelScreen } from '../screens/AdminPanelScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// 主界面底部导航
const MainTabs = ({ route }: any) => {
  // 从父路由获取orgId参数，并传递给所有子Screen
  const orgId = route?.params?.orgId;
  
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: fontSize.xs,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        initialParams={{ orgId }}
        options={{
          tabBarLabel: '首页',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="PersonStatus"
        component={PersonStatusScreen}
        initialParams={{ orgId }}
        options={{
          tabBarLabel: '人员',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-group" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

// 应用导航
export const AppNavigator = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="CreateOrganization" component={CreateOrganizationScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="PersonDetail" component={PersonDetailScreen} />
        <Stack.Screen name="ImportPersons" component={ImportPersonsScreen} />
        <Stack.Screen name="ScheduleDetail" component={ScheduleDetailScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="AutoSchedule" component={AutoScheduleScreen} />
        <Stack.Screen name="PersonManagement" component={PersonManagementScreen} />
        <Stack.Screen name="AdminPanel" component={AdminPanelScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

