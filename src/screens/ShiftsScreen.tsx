// 排班列表页面（带实时订阅）

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Card } from '../components/Card';
import { getShifts, subscribeShifts, createShift, updateShift, deleteShift, Shift } from '../services/shiftService';
import { getCurrentUser } from '../services/authService';

interface ShiftsScreenProps {
  navigation: any;
  route: {
    params?: {
      storeId: string;
    };
  };
}

export const ShiftsScreen: React.FC<ShiftsScreenProps> = ({ navigation, route }) => {
  const storeId = route.params?.storeId || '';
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    if (!storeId) {
      Alert.alert('错误', '缺少门店ID');
      navigation.goBack();
      return;
    }

    loadUser();
    loadShifts();
    setupRealtimeSubscription();

    return () => {
      // 清理订阅（在组件卸载时）
    };
  }, [storeId]);

  const loadUser = async () => {
    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('获取用户信息失败:', error);
    }
  };

  const loadShifts = async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const data = await getShifts(storeId);
      setShifts(data);
    } catch (error: any) {
      Alert.alert('错误', error.message || '加载排班失败');
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = () => {
    if (!storeId) return;

    // 订阅实时变化
    const unsubscribe = subscribeShifts(storeId, (updatedShifts) => {
      console.log('📢 收到排班更新，自动刷新列表');
      setShifts(updatedShifts);
    });

    // 返回清理函数（在 useEffect 的 return 中调用）
    return unsubscribe;
  };

  const isAdmin = user?.profile?.role === 'super_admin' || user?.profile?.role === 'manager';

  const handleAddShift = () => {
    // TODO: 导航到添加排班页面
    Alert.alert('提示', '添加排班功能待实现');
  };

  const handleEditShift = (shift: Shift) => {
    // TODO: 导航到编辑排班页面
    Alert.alert('提示', '编辑排班功能待实现');
  };

  const handleDeleteShift = async (shiftId: string) => {
    if (!isAdmin) {
      Alert.alert('错误', '您没有权限删除排班');
      return;
    }

    Alert.alert('确认', '确定要删除这条排班吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteShift(shiftId);
            // 实时订阅会自动更新列表
          } catch (error: any) {
            Alert.alert('错误', error.message || '删除失败');
          }
        },
      },
    ]);
  };

  const renderShiftItem = ({ item }: { item: Shift }) => (
    <Card style={styles.shiftCard}>
      <View style={styles.shiftHeader}>
        <View style={styles.shiftInfo}>
          <Text style={styles.shiftDate}>{item.date}</Text>
          <Text style={styles.shiftTime}>
            {item.start_time} - {item.end_time}
          </Text>
        </View>
        {isAdmin && (
          <View style={styles.shiftActions}>
            <TouchableOpacity onPress={() => handleEditShift(item)} style={styles.actionButton}>
              <MaterialCommunityIcons name="pencil" size={20} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleDeleteShift(item.id)} style={styles.actionButton}>
              <MaterialCommunityIcons name="delete" size={20} color={colors.error || '#ff4444'} />
            </TouchableOpacity>
          </View>
        )}
      </View>
      <Text style={styles.shiftPosition}>岗位: {item.position}</Text>
      <Text style={styles.shiftPerson}>人员: {item.person_name}</Text>
      {item.note && <Text style={styles.shiftNote}>{item.note}</Text>}
    </Card>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>排班列表</Text>
        {isAdmin && (
          <TouchableOpacity onPress={handleAddShift} style={styles.addButton}>
            <MaterialCommunityIcons name="plus" size={24} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={shifts}
        renderItem={renderShiftItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadShifts} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="calendar-blank" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>暂无排班数据</Text>
          </View>
        }
      />

      {/* 实时更新提示 */}
      <View style={styles.realtimeIndicator}>
        <MaterialCommunityIcons name="wifi" size={16} color={colors.primary} />
        <Text style={styles.realtimeText}>实时同步已启用</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.backgroundTertiary,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
  },
  addButton: {
    padding: spacing.sm,
  },
  listContent: {
    padding: spacing.md,
  },
  shiftCard: {
    marginBottom: spacing.md,
  },
  shiftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  shiftInfo: {
    flex: 1,
  },
  shiftDate: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  shiftTime: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  shiftActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    padding: spacing.xs,
  },
  shiftPosition: {
    fontSize: fontSize.md,
    color: colors.text,
    marginTop: spacing.xs,
  },
  shiftPerson: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  shiftNote: {
    fontSize: fontSize.sm,
    color: colors.textTertiary,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
  },
  emptyText: {
    fontSize: fontSize.md,
    color: colors.textTertiary,
    marginTop: spacing.md,
  },
  realtimeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
    backgroundColor: colors.backgroundTertiary,
    gap: spacing.xs,
  },
  realtimeText: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
  },
});
