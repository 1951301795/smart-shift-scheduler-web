// Supabase 适配层：读写与实时订阅（organizations 表，data jsonb 持久化 Organization）
// 使用动态导入以避免在未安装依赖时构建失败

import type { Organization } from '../types';

import Constants from 'expo-constants';

let _client: any = null;

export async function initSupabase() {
  if (_client) return _client;

  const url = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL as string;
  const anon = Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY as string;

  if (!url || !anon) {
    throw new Error('缺少 Supabase 配置：EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY 未在 app.json extra 或 EAS env 中配置');
  }

  const { createClient } = await import('@supabase/supabase-js');
  _client = createClient(url, anon, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return _client;
}

// -------- 序列化/反序列化 Date --------
const ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.?\d*(Z|[+\-]\d{2}:?\d{2})?$/;

function serialize(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Date) return obj.toISOString();
  if (Array.isArray(obj)) return obj.map(serialize);
  if (typeof obj === 'object') {
    const out: any = {};
    for (const k of Object.keys(obj)) out[k] = serialize(obj[k]);
    return out;
  }
  return obj;
}

function revive(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string' && ISO_REGEX.test(obj)) return new Date(obj);
  if (Array.isArray(obj)) return obj.map(revive);
  if (typeof obj === 'object') {
    const out: any = {};
    for (const k of Object.keys(obj)) out[k] = revive(obj[k]);
    return out;
  }
  return obj;
}

// -------- CRUD --------
export async function getOrganizationSupabase(orgId: string): Promise<Organization | null> {
  const supabase = await initSupabase();
  const { data, error } = await supabase
    .from('organizations')
    .select('data')
    .eq('org_id', orgId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return revive(data.data) as Organization;
}

export async function saveOrganizationSupabase(org: Organization): Promise<void> {
  const supabase = await initSupabase();
  const payload = { org_id: org.id, data: serialize(org) };
  const { error } = await supabase
    .from('organizations')
    .upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: 'org_id' });
  if (error) throw error;
}

export async function deleteOrganizationSupabase(orgId: string): Promise<void> {
  const supabase = await initSupabase();
  const { error } = await supabase.from('organizations').delete().eq('org_id', orgId);
  if (error) throw error;
}

export async function listOrganizationsSupabase(): Promise<Organization[]> {
  const supabase = await initSupabase();
  const { data, error } = await supabase
    .from('organizations')
    .select('data')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((row: any) => revive(row.data) as Organization);
}

// -------- Realtime 订阅 --------
export async function subscribeOrganizationsSupabase(cb: (orgs: Organization[]) => void): Promise<() => void> {
  const supabase = await initSupabase();
  // 先推送一次当前值
  listOrganizationsSupabase().then(cb).catch(() => cb([]));

  const channel = supabase
    .channel('organizations_list')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'organizations' },
      (payload: any) => {
        // 收到任何变更后，都重新拉取整个列表
        // 这是最简单的实现，对于列表不大的情况足够高效
        listOrganizationsSupabase().then(cb).catch(() => cb([]));
      }
    )
    .subscribe(status => {
      // 可选：处理订阅状态
      // console.log('Supabase organizations list channel status:', status)
    });

  return () => {
    try { supabase.removeChannel(channel); } catch { /* noop */ }
  };
}

export async function subscribeOrganizationSupabase(orgId: string, cb: (org: Organization | null) => void): Promise<() => void> {
  const supabase = await initSupabase();
  // 先推送一次当前值
  getOrganizationSupabase(orgId).then(cb).catch(() => cb(null));

  const channel = supabase
    .channel(`org_${orgId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'organizations', filter: `org_id=eq.${orgId}` },
      (payload: any) => {
        if (payload.eventType === 'DELETE') {
          cb(null);
          return;
        }
        const row = payload.new || payload.record;
        if (row && row.data) {
          cb(revive(row.data) as Organization);
        } else {
          // 回退读一次
          getOrganizationSupabase(orgId).then(cb).catch(() => cb(null));
        }
      }
    )
    .subscribe(status => {
      // 可选：处理订阅状态
      // console.log('Supabase channel status:', status)
    });

  return () => {
    try { supabase.removeChannel(channel); } catch { /* noop */ }
  };
}


