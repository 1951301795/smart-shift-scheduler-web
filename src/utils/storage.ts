// 本地存储管理 + 云端适配

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Organization } from '../types';


const STORAGE_KEY = '@smart_shift_scheduler';
const ADMIN_KEY = '@smart_shift_admin';
const ADMIN_PASSWORD = 'admin123456'; // 默认管理员密码，可以后续修改

import Constants from 'expo-constants';

// 云端提供商与开关
const providerFromConstants = Constants.expoConfig?.extra?.EXPO_PUBLIC_PROVIDER as string | undefined;
const PROVIDER: 'supabase' | 'firebase' | 'leancloud' | 'local' =
  (providerFromConstants?.toLowerCase() as any) || 'local';
const USE_CLOUD = PROVIDER !== 'local';

// 本地订阅器（仅在本地模式下用于同设备内的实时通知）
const localSubscribers = new Map<string, Set<(org: Organization | null) => void>>();

function notifyLocal(orgId: string, data: Organization | null) {
  const set = localSubscribers.get(orgId);
  if (!set) return;
  set.forEach(cb => {
    try {
      cb(data);
    } catch (e) {
      console.warn('本地订阅回调错误:', e);
    }
  });
}

/**
 * 保存所有组织数据
 */
export async function saveOrganizations(orgs: Organization[]): Promise<void> {
  try {
    const jsonValue = JSON.stringify(orgs, (key, value) => {
      // 将Date对象转换为ISO字符串
      if (value instanceof Date) {
        return value.toISOString();
      }
      return value;
    });
    await AsyncStorage.setItem(STORAGE_KEY, jsonValue);
  } catch (e) {
    console.error('保存数据失败:', e);
    throw e;
  }
}

/**
 * 加载所有组织数据（支持云端）
 */
export async function loadOrganizations(): Promise<Organization[]> {
  try {
    if (USE_CLOUD) {
      if (PROVIDER === 'supabase') {
        const { listOrganizationsSupabase } = await import('./cloud-supabase');
        return await listOrganizationsSupabase();
      } else if (PROVIDER === 'firebase') {
        const { listOrganizationsCloud } = await import('./cloud');
        return await listOrganizationsCloud();
      } else if (PROVIDER === 'leancloud') {
        const { listOrganizationsCloud } = await import('./cloud');
        return await listOrganizationsCloud();
      }
    }
    const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
    if (jsonValue === null) {
      return [];
    }
    
    const orgs = JSON.parse(jsonValue, (key, value) => {
      // 将ISO字符串转换回Date对象
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
        return new Date(value);
      }
      return value;
    });
    
    return orgs;
  } catch (e) {
    console.error('加载数据失败:', e);
    return [];
  }
}

/**
 * 保存单个组织（支持云端）
 */
export async function saveOrganization(org: Organization): Promise<void> {
  try {
    if (USE_CLOUD) {
      if (PROVIDER === 'supabase') {
        const { saveOrganizationSupabase } = await import('./cloud-supabase');
        await saveOrganizationSupabase(org);
      } else if (PROVIDER === 'firebase') {
        const { saveOrganizationCloud } = await import('./cloud');
        await saveOrganizationCloud(org);
      } else if (PROVIDER === 'leancloud') {
        const { saveOrganizationCloud } = await import('./cloud');
        await saveOrganizationCloud(org);
      }
    } else {
      const orgs = await loadOrganizations();
      const index = orgs.findIndex(o => o.id === org.id);
      if (index !== -1) {
        orgs[index] = org;
      } else {
        orgs.push(org);
      }
      await saveOrganizations(orgs);
      notifyLocal(org.id, org);
    }
  } catch (e) {
    console.error('保存组织失败:', e);
    throw e;
  }
}

/**
 * 删除组织（支持云端）
 */
export async function deleteOrganization(orgId: string): Promise<void> {
  try {
    if (USE_CLOUD) {
      if (PROVIDER === 'supabase') {
        const { deleteOrganizationSupabase } = await import('./cloud-supabase');
        await deleteOrganizationSupabase(orgId);
      } else if (PROVIDER === 'firebase') {
        const { deleteOrganizationCloud } = await import('./cloud');
        await deleteOrganizationCloud(orgId);
      } else if (PROVIDER === 'leancloud') {
        const { deleteOrganizationCloud } = await import('./cloud');
        await deleteOrganizationCloud(orgId);
      }
    } else {
      const orgs = await loadOrganizations();
      const filtered = orgs.filter(o => o.id !== orgId);
      await saveOrganizations(filtered);
      notifyLocal(orgId, null);
    }
  } catch (e) {
    console.error('删除组织失败:', e);
    throw e;
  }
}

/**
 * 获取单个组织（支持云端）
 */
export async function getOrganization(orgId: string): Promise<Organization | null> {
  try {
    if (USE_CLOUD) {
      if (PROVIDER === 'supabase') {
        const { getOrganizationSupabase } = await import('./cloud-supabase');
        return await getOrganizationSupabase(orgId);
      } else if (PROVIDER === 'firebase') {
        const { getOrganizationCloud } = await import('./cloud');
        return await getOrganizationCloud(orgId);
      } else if (PROVIDER === 'leancloud') {
        const { getOrganizationCloud } = await import('./cloud');
        return await getOrganizationCloud(orgId);
      }
    }
    const orgs = await loadOrganizations();
    return orgs.find(o => o.id === orgId) || null;
  } catch (e) {
    console.error('获取组织失败:', e);
    return null;
  }
}

/**
 * 实时订阅组织（云端/本地）
 */
export async function subscribeOrganization(orgId: string, cb: (org: Organization | null) => void): Promise<() => void> {
  if (USE_CLOUD) {
    try {
      if (PROVIDER === 'supabase') {
        const { subscribeOrganizationSupabase } = await import('./cloud-supabase');
        return await subscribeOrganizationSupabase(orgId, cb);
      } else if (PROVIDER === 'firebase') {
        const { subscribeOrganizationCloud } = await import('./cloud');
        return await subscribeOrganizationCloud(orgId, cb);
      } else if (PROVIDER === 'leancloud') {
        const { subscribeOrganizationCloud } = await import('./cloud');
        return await subscribeOrganizationCloud(orgId, cb);
      }
    } catch (e) {
      console.warn('云端订阅失败，回退到一次性加载:', e);
      const current = await getOrganization(orgId);
      cb(current);
      return () => {};
    }
  }
  // 本地模式：注册到进程内事件表，并立即回调当前值
  let set = localSubscribers.get(orgId);
  if (!set) {
    set = new Set();
    localSubscribers.set(orgId, set);
  }
  set.add(cb);
  getOrganization(orgId).then(cb).catch(() => cb(null));
  return () => {
    const s = localSubscribers.get(orgId);
    if (!s) return;
    s.delete(cb);
    if (s.size === 0) localSubscribers.delete(orgId);
  };
}

/**
 * 验证组织密钥
 */
export async function verifyOrganizationKey(
  orgId: string,
  secretKey: string
): Promise<boolean> {
  try {
    const org = await getOrganization(orgId);
    if (!org) return false;
    
    // 去除前后空格进行比较
    const trimmedInputKey = secretKey.trim();
    const trimmedStoredKey = org.secretKey.trim();
    
    console.log('验证密钥:', {
      orgId,
      inputKey: trimmedInputKey,
      storedKey: trimmedStoredKey,
      match: trimmedStoredKey === trimmedInputKey
    });
    
    return trimmedStoredKey === trimmedInputKey;
  } catch (e) {
    console.error('验证密钥失败:', e);
    return false;
  }
}

/**
 * 清空所有数据
 */
export async function clearAllData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.error('清空数据失败:', e);
    throw e;
  }
}

/**
 * 验证管理员密码
 */
export async function verifyAdminPassword(password: string): Promise<boolean> {
  try {
    const storedPassword = await AsyncStorage.getItem(ADMIN_KEY);
    const adminPassword = storedPassword || ADMIN_PASSWORD;
    return adminPassword === password.trim();
  } catch (e) {
    console.error('验证管理员密码失败:', e);
    return false;
  }
}

/**
 * 更新管理员密码
 */
export async function updateAdminPassword(newPassword: string): Promise<void> {
  try {
    await AsyncStorage.setItem(ADMIN_KEY, newPassword.trim());
  } catch (e) {
    console.error('更新管理员密码失败:', e);
    throw e;
  }
}

/**
 * 更新单位密钥
 */
export async function updateOrganizationSecretKey(
  orgId: string,
  newSecretKey: string
): Promise<void> {
  try {
    const org = await getOrganization(orgId);
    if (!org) {
      throw new Error('单位不存在');
    }
    org.secretKey = newSecretKey.trim();
    await saveOrganization(org);
  } catch (e) {
    console.error('更新单位密钥失败:', e);
    throw e;
  }
}

