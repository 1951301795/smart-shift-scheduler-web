// 身份验证管理 - 基于单位的管理员认证

import AsyncStorage from '@react-native-async-storage/async-storage';

const ORG_ADMIN_KEY_PREFIX = '@org_admin_';

/**
 * 设置某个单位的管理员登录状态
 */
export async function setOrgAdminLoggedIn(orgId: string, isLoggedIn: boolean): Promise<void> {
  try {
    const key = `${ORG_ADMIN_KEY_PREFIX}${orgId}`;
    await AsyncStorage.setItem(key, JSON.stringify(isLoggedIn));
  } catch (e) {
    console.error('设置单位管理员登录状态失败:', e);
  }
}

/**
 * 获取某个单位的管理员登录状态
 */
export async function isOrgAdminLoggedIn(orgId: string): Promise<boolean> {
  try {
    const key = `${ORG_ADMIN_KEY_PREFIX}${orgId}`;
    const value = await AsyncStorage.getItem(key);
    return value ? JSON.parse(value) : false;
  } catch (e) {
    console.error('获取单位管理员登录状态失败:', e);
    return false;
  }
}

/**
 * 清除某个单位的管理员登录状态
 */
export async function clearOrgAdminStatus(orgId: string): Promise<void> {
  try {
    const key = `${ORG_ADMIN_KEY_PREFIX}${orgId}`;
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.error('清除单位管理员登录状态失败:', e);
  }
}

/**
 * 管理员登录验证
 * 密码格式：admin + 单位密钥
 */
export async function loginOrgAdmin(orgId: string, password: string): Promise<boolean> {
  try {
    // 获取单位信息以获取密钥
    const { getOrganization } = await import('./storage');
    const org = await getOrganization(orgId);
    
    if (!org) {
      return false;
    }
    
    // 构建正确的密码：admin + 单位密钥
    const correctPassword = `admin${org.secretKey}`;
    
    if (password === correctPassword) {
      await setOrgAdminLoggedIn(orgId, true);
      return true;
    }
    
    return false;
  } catch (e) {
    console.error('管理员登录验证失败:', e);
    return false;
  }
}

/**
 * 管理员登出
 */
export async function logoutOrgAdmin(orgId: string): Promise<void> {
  try {
    console.log('logoutOrgAdmin called for orgId:', orgId);
    await setOrgAdminLoggedIn(orgId, false);
    console.log('Admin logout completed successfully');
  } catch (error) {
    console.error('Error during admin logout:', error);
    throw error;
  }
}

