// Supabase 配置和客户端初始化
// 使用新版 API 密钥格式（publishable key）

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

import Constants from 'expo-constants';

// Supabase 配置
// 生产环境必须通过 Expo/EAS 注入 EXPO_PUBLIC_* 环境变量（会打包进 JS 产物，属于可公开信息）。
// 不要在仓库中写死真实生产配置，避免不可控。
const SUPABASE_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY as string;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('[supabase] 缺少 EXPO_PUBLIC_SUPABASE_URL 或 EXPO_PUBLIC_SUPABASE_ANON_KEY，请在 app.json extra 或 EAS env 中配置。');
}

// 创建 Supabase 客户端
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// 导出类型定义（用于 TypeScript）
export type UserRole = 'super_admin' | 'manager' | 'staff';

export interface Profile {
  id: string;
  phone: string | null;
  role: UserRole;
  store_id: string | null;
  created_at: string;
}

export interface Shift {
  id: string;
  store_id: string;
  date: string; // YYYY-MM-DD
  position: string;
  person_name: string;
  start_time: string; // HH:mm:ss
  end_time: string; // HH:mm:ss
  note: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  store_id: string;
  title: string;
  content: string;
  published_at: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Request {
  id: string;
  store_id: string;
  user_id: string;
  type: string;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
}
