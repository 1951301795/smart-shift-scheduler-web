// 申请/备注服务（员工提交申请，管理员审核）

import { supabase, Request } from '../config/supabase';

/**
 * 获取指定门店的申请列表
 */
export async function getRequests(storeId?: string, userId?: string): Promise<Request[]> {
  let query = supabase
    .from('requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  if (userId) {
    query = query.eq('user_id', userId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []) as Request[];
}

/**
 * 创建申请（员工提交）
 */
export async function createRequest(
  request: Omit<Request, 'id' | 'created_at' | 'updated_at' | 'status'>
): Promise<Request> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('未登录');

  const { data, error } = await supabase
    .from('requests')
    .insert({
      ...request,
      user_id: user.id,
      status: 'pending',
    })
    .select()
    .single();

  if (error) throw error;
  return data as Request;
}

/**
 * 更新申请状态（管理员审核）
 */
export async function updateRequestStatus(
  id: string,
  status: 'approved' | 'rejected'
): Promise<Request> {
  const { data, error } = await supabase
    .from('requests')
    .update({ status })
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Request;
}

/**
 * 删除申请
 */
export async function deleteRequest(id: string): Promise<void> {
  const { error } = await supabase
    .from('requests')
    .delete()
    .eq('id', id);

  if (error) throw error;
}
