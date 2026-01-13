// Supabase 配置和客户端初始化
// 使用新版 API 密钥格式（publishable key）

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Supabase 配置
// 优先使用环境变量，如果没有则使用默认值（仅用于开发测试）
// ⚠️ 生产环境请务必使用环境变量，不要将密钥提交到 Git
const ENV = (typeof process !== 'undefined' && (process as any).env) || ({} as any);
const SUPABASE_URL = ENV.EXPO_PUBLIC_SUPABASE_URL || 'https://eegzkhrnhzhwyvsrxtom.supabase.co';
const SUPABASE_ANON_KEY = ENV.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_nYRz1NbqX97GTTIRSGiljQ_pZf8Urye';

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
