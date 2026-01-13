// 排班数据服务（CRUD + 实时订阅）

import { supabase, Shift } from '../config/supabase';

/**
 * 获取指定门店的排班列表
 */
export async function getShifts(storeId: string, startDate?: string, endDate?: string): Promise<Shift[]> {
  let query = supabase
    .from('shifts')
    .select('*')
    .eq('store_id', storeId)
    .order('date', { ascending: true })
    .order('start_time', { ascending: true });

  if (startDate) {
    query = query.gte('date', startDate);
  }
  if (endDate) {
    query = query.lte('date', endDate);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Shift[];
}

/**
 * 创建排班
 */
export async function createShift(shift: Omit<Shift, 'id' | 'created_at' | 'updated_at' | 'updated_by'>): Promise<Shift> {
  const { data: { user } } = await supabase.auth.getUser();
  
  const { data, error } = await supabase
    .from('shifts')
    .insert({
      ...shift,
      updated_by: user?.id || null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Shift;
}

/**
 * 更新排班
 */
export async function updateShift(id: string, updates: Partial<Omit<Shift, 'id' | 'created_at' | 'updated_at'>>): Promise<Shift> {
  const { data: { user } } = await supabase.auth.getUser();
  
  const { data, error } = await supabase
    .from('shifts')
    .update({
      ...updates,
      updated_by: user?.id || null,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Shift;
}

/**
 * 删除排班
 */
export async function deleteShift(id: string): Promise<void> {
  const { error } = await supabase
    .from('shifts')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

/**
 * 实时订阅排班变化
 * @param storeId 门店ID
 * @param callback 变化回调函数
 * @returns 取消订阅的函数
 */
export function subscribeShifts(
  storeId: string,
  callback: (shifts: Shift[]) => void
): () => void {
  // 先获取一次当前数据
  getShifts(storeId).then(callback).catch(console.error);

  const channel = supabase
    .channel(`shifts_${storeId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'shifts',
        filter: `store_id=eq.${storeId}`,
      },
      async (payload) => {
        // 当有变化时，重新获取完整列表
        try {
          const shifts = await getShifts(storeId);
          callback(shifts);
        } catch (error) {
          console.error('获取排班列表失败:', error);
        }
      }
    )
    .subscribe();

  // 返回取消订阅的函数
  return () => {
    supabase.removeChannel(channel);
  };
}
