// 公告/通知服务（CRUD + 实时订阅）

import { supabase, Announcement } from '../config/supabase';

/**
 * 获取指定门店的公告列表
 */
export async function getAnnouncements(storeId: string, limit: number = 50): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('store_id', storeId)
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data || []) as Announcement[];
}

/**
 * 创建公告
 */
export async function createAnnouncement(
  announcement: Omit<Announcement, 'id' | 'created_at' | 'updated_at' | 'updated_by' | 'published_at'>
): Promise<Announcement> {
  const { data: { user } } = await supabase.auth.getUser();
  
  const { data, error } = await supabase
    .from('announcements')
    .insert({
      ...announcement,
      published_at: new Date().toISOString(),
      updated_by: user?.id || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Announcement;
}

/**
 * 更新公告
 */
export async function updateAnnouncement(
  id: string,
  updates: Partial<Omit<Announcement, 'id' | 'created_at' | 'updated_at' | 'published_at'>>
): Promise<Announcement> {
  const { data: { user } } = await supabase.auth.getUser();
  
  const { data, error } = await supabase
    .from('announcements')
    .update({
      ...updates,
      updated_by: user?.id || null,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Announcement;
}

/**
 * 删除公告
 */
export async function deleteAnnouncement(id: string): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

/**
 * 实时订阅公告变化
 */
export function subscribeAnnouncements(
  storeId: string,
  callback: (announcements: Announcement[]) => void
): () => void {
  // 先获取一次当前数据
  getAnnouncements(storeId).then(callback).catch(console.error);

  const channel = supabase
    .channel(`announcements_${storeId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'announcements',
        filter: `store_id=eq.${storeId}`,
      },
      async (payload) => {
        // 当有变化时，重新获取完整列表
        try {
          const announcements = await getAnnouncements(storeId);
          callback(announcements);
        } catch (error) {
          console.error('获取公告列表失败:', error);
        }
      }
    )
    .subscribe();

  // 返回取消订阅的函数
  return () => {
    supabase.removeChannel(channel);
  };
}
