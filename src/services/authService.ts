// Supabase 认证服务
// 支持邮箱和手机号登录（OTP）

import { supabase, Profile } from '../config/supabase';

export interface AuthUser {
  id: string;
  email?: string;
  phone?: string;
  profile: Profile | null;
}

/**
 * 使用邮箱发送 OTP（验证码）
 */
export async function signInWithEmail(email: string) {
  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true, // 如果用户不存在则自动创建
    },
  });
  if (error) throw error;
  return data;
}

/**
 * 使用手机号发送 OTP（验证码）
 * 注意：需要配置 SMS 提供商（Twilio 或自定义）
 */
export async function signInWithPhone(phone: string) {
  const { data, error } = await supabase.auth.signInWithOtp({
    phone,
    options: {
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
  return data;
}

/**
 * 验证 OTP 并登录
 */
export async function verifyOtp(emailOrPhone: string, token: string, type: 'email' | 'phone' = 'email') {
  const { data, error } = await supabase.auth.verifyOtp({
    [type]: emailOrPhone,
    token,
    type: type, // 使用传入的 type 参数
  });
  if (error) throw error;
  return data;
}

/**
 * 获取当前登录用户及其 profile
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;

  // 获取用户 profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError) {
    console.warn('获取用户 profile 失败:', profileError);
    // 如果 profile 不存在，创建一个默认的（staff 角色）
    const newProfile = await createDefaultProfile(user.id, user.phone || user.email || '');
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      profile: newProfile,
    };
  }

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    profile: profile as Profile,
  };
}

/**
 * 创建默认 profile（如果用户首次登录时没有 profile）
 */
async function createDefaultProfile(userId: string, phoneOrEmail: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: userId,
      phone: phoneOrEmail.startsWith('+') ? phoneOrEmail : null,
      role: 'staff', // 默认为员工
      store_id: null,
    })
    .select()
    .single();

  if (error) {
    // 如果插入失败（可能已存在），尝试获取
    const { data: existing } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (existing) return existing as Profile;
    throw error;
  }

  return data as Profile;
}

/**
 * 登出
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * 监听认证状态变化
 */
export function onAuthStateChange(callback: (user: AuthUser | null) => void) {
  return supabase.auth.onAuthStateChange(async (event, session) => {
    if (session?.user) {
      const user = await getCurrentUser();
      callback(user);
    } else {
      callback(null);
    }
  });
}
