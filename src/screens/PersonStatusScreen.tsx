// 人员管理界面 - 支持批量删除和全选

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Card } from '../components/Card';
import { PersonStatusCard } from '../components/PersonStatusCard';
import { getOrganization, saveOrganization, subscribeOrganization } from '../utils/storage';
import { isOrgAdminLoggedIn } from '../utils/auth';
import { Organization, PersonStatus } from '../types';
import { getAllPersonsStatus, getPersonnelStats } from '../utils/shiftAlgorithm';

type StatusFilter = 'all' | 'onDuty' | 'standby' | 'resting' | 'onLeave' | 'transfer';
type GenderFilter = 'all' | 'male' | 'female';

interface StatFilterCardProps {
  filter: StatusFilter;
  label: string;
  icon: any;
  count: number;
  iconColor: string;
  isActive: boolean;
  onSelect: (filter: StatusFilter) => void;
}

const StatFilterCard: React.FC<StatFilterCardProps> = ({
  filter,
  label,
  icon,
  count,
  iconColor,
  isActive,
  onSelect,
}) => (
  <TouchableOpacity
    onPress={() => onSelect(filter)}
    activeOpacity={0.85}
    style={styles.statCardWrapper}
  >
    <Card style={[styles.statCard, isActive && styles.statCardActive]}>
      <View style={styles.statCardContent}>
        <MaterialCommunityIcons name={icon} size={24} color={iconColor} />
        <View style={styles.statTextContainer}>
          <Text style={[styles.statLabel, isActive && styles.statLabelActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{label}</Text>
          <Text style={[styles.statValue, isActive && styles.statValueActive]}>{count}</Text>
        </View>
      </View>
    </Card>
  </TouchableOpacity>
);

interface PersonStatusScreenProps {
  route: any;
  navigation: any;
}

export const PersonStatusScreen: React.FC<PersonStatusScreenProps> = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  // 改进orgId获取逻辑：优先从route.params获取，然后尝试从父路由获取
  const orgId = route?.params?.orgId || 
    (navigation.getParent?.()?.getState?.()?.routes?.[navigation.getParent?.()?.getState?.()?.index || 0]?.params?.orgId);
  const [org, setOrg] = useState<Organization | null>(null);
  const [statuses, setStatuses] = useState<PersonStatus[]>([]);
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [filterGender, setFilterGender] = useState<GenderFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [editRestDayModalVisible, setEditRestDayModalVisible] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [newRestDay, setNewRestDay] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) {
      setError('未找到单位ID，请重新登录');
      return;
    }
    setError(null);
    loadData().catch(err => {
      console.error('加载数据失败:', err);
      setError('加载数据失败，请重试');
    });
    checkAdminStatus().catch(err => {
      console.error('检查管理员状态失败:', err);
    });
  }, [orgId]);

  // 实时订阅组织数据（云端或本地回退）
  useEffect(() => {
    if (!orgId) return;
    let unsub: undefined | (() => void);
    let isMounted = true;
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (!isMounted) return;
          if (o) {
            try {
              setOrg(o);
              setStatuses(getAllPersonsStatus(o));
              setError(null);
            } catch (err) {
              console.error('处理组织数据失败:', err);
              if (isMounted) setError('处理数据失败');
            }
          } else {
            setOrg(null);
            setStatuses([]);
          }
        });
      } catch (e) {
        console.error('订阅组织数据失败:', e);
        // 回退到一次性加载
        if (isMounted) {
          loadData().catch(err => {
            console.error('回退加载失败:', err);
            setError('加载数据失败，请重试');
          });
        }
      }
    })();
    return () => {
      isMounted = false;
      if (unsub) unsub();
    };
  }, [orgId]);

  const checkAdminStatus = async () => {
    if (!orgId) return;
    try {
      const adminStatus = await isOrgAdminLoggedIn(orgId);
      setIsAdmin(adminStatus);
    } catch (err) {
      console.error('检查管理员状态失败:', err);
      setIsAdmin(false);
    }
  };

  useEffect(() => {
    // 当页面获得焦点时刷新数据和管理员状态（例如从导入人员页面或设置页面返回时）
    const unsubscribe = navigation.addListener('focus', () => {
      if (orgId) {
        loadData();
        checkAdminStatus();
      }
    });
    return unsubscribe;
  }, [navigation, orgId]);

  const loadData = async () => {
    if (!orgId) {
      setError('未找到单位ID');
      return;
    }
    try {
      const organization = await getOrganization(orgId);
      if (!organization) {
        setError('单位不存在，请重新登录');
        setOrg(null);
        setStatuses([]);
        return;
      }
      setOrg(organization);
      setStatuses(getAllPersonsStatus(organization));
      setError(null);
    } catch (err) {
      console.error('加载单位数据失败:', err);
      setError('加载数据失败，请重试');
      setOrg(null);
      setStatuses([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const filteredPersons = org
    ? org.persons
        .filter(person => {
          const status = statuses.find(s => s.personId === person.id);
          if (!status) return false;
          if (searchText && !person.name.toLowerCase().includes(searchText.toLowerCase())) return false;
          if (filterStatus === 'onDuty' && !status.isOnDuty) return false;
          if (filterStatus === 'standby' && (!status.hasUpcomingShiftToday || status.isOnDuty)) return false;
          if (filterStatus === 'resting' && (status.isOnDuty || status.hasUpcomingShiftToday || status.isOnLeave)) return false;
          if (filterStatus === 'onLeave') {
            // 请假：只显示 type 为 'leave' 的请假
            const hasLeave = org.leaves.some(l => 
              l.personId === person.id && 
              l.status === 'approved' && 
              l.type === 'leave' &&
              new Date() >= new Date(l.startDate) && 
              new Date() <= new Date(l.endDate)
            );
            if (!hasLeave) return false;
          }
          if (filterStatus === 'transfer') {
            // 调休：只显示 type 为 'transfer' 的请假
            const hasTransfer = org.leaves.some(l => 
              l.personId === person.id && 
              l.status === 'approved' && 
              l.type === 'transfer' &&
              new Date() >= new Date(l.startDate) && 
              new Date() <= new Date(l.endDate)
            );
            if (!hasTransfer) return false;
          }
          if (filterGender === 'male' && person.gender !== 'male') return false;
          if (filterGender === 'female' && person.gender !== 'female') return false;
          return true;
        })
        .sort((a, b) => a.serialNumber - b.serialNumber)
    : [];

  // 计算性别按钮的数量：应用当前搜索与状态筛选，但不应用性别筛选
  const filteredForGenderCounts = org
    ? org.persons.filter(person => {
        const status = statuses.find(s => s.personId === person.id);
        if (!status) return false;
        if (searchText && !person.name.toLowerCase().includes(searchText.toLowerCase())) return false;
        if (filterStatus === 'onDuty' && !status.isOnDuty) return false;
        if (filterStatus === 'standby' && (!status.hasUpcomingShiftToday || status.isOnDuty)) return false;
        if (filterStatus === 'resting' && (status.isOnDuty || status.hasUpcomingShiftToday || status.isOnLeave)) return false;
        if (filterStatus === 'onLeave') {
          const hasLeave = org.leaves.some(l =>
            l.personId === person.id &&
            l.status === 'approved' &&
            l.type === 'leave' &&
            new Date() >= new Date(l.startDate) &&
            new Date() <= new Date(l.endDate)
          );
          if (!hasLeave) return false;
        }
        if (filterStatus === 'transfer') {
          const hasTransfer = org.leaves.some(l =>
            l.personId === person.id &&
            l.status === 'approved' &&
            l.type === 'transfer' &&
            new Date() >= new Date(l.startDate) &&
            new Date() <= new Date(l.endDate)
          );
          if (!hasTransfer) return false;
        }
        return true;
      })
    : [];

  const maleCountFiltered = filteredForGenderCounts.filter(p => p.gender === 'male').length;
  const femaleCountFiltered = filteredForGenderCounts.filter(p => p.gender === 'female').length;

  const handleToggleSelection = (personId: string) => {
    setSelectedPersonIds(prev =>
      prev.includes(personId) ? prev.filter(id => id !== personId) : [...prev, personId]
    );
  };

  const handleSelectAll = () => {
    if (selectedPersonIds.length === filteredPersons.length) {
      setSelectedPersonIds([]); // 取消全选
    } else {
      setSelectedPersonIds(filteredPersons.map(p => p.id)); // 全选
    }
  };

  const handleDeletePerson = (personId: string) => {
    if (!org) return;
    const person = org.persons.find(p => p.id === personId);
    Alert.alert('确认删除', `确定要删除人员 “${person?.name || ''}” 吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          const updatedOrg: Organization = {
            ...org,
            persons: org.persons.filter(p => p.id !== personId),
            leaves: org.leaves.filter(l => l.personId !== personId),
          };
          await saveOrganization(updatedOrg);
          await loadData();
        },
      },
    ]);
  };

  const [batchDeleteModalVisible, setBatchDeleteModalVisible] = useState(false);

  const handleBatchDelete = () => {
    if (!org || selectedPersonIds.length === 0) return;
    setBatchDeleteModalVisible(true);
  };

  const handleConfirmBatchDelete = async () => {
    if (!org) return;

    if (!isAdmin) {
      Alert.alert('权限不足', '只有管理员可以删除人员');
      setBatchDeleteModalVisible(false);
      return;
    }

    try {
      const updatedOrg = {
        ...org,
        persons: org.persons.filter(p => !selectedPersonIds.includes(p.id)),
        leaves: org.leaves.filter(l => !selectedPersonIds.includes(l.personId)),
      };
      await saveOrganization(updatedOrg);
      await loadData();
      setIsSelectionMode(false);
      setSelectedPersonIds([]);
    } catch (error) {
      console.error('批量删除失败:', error);
      Alert.alert('错误', '删除失败，请重试');
    } finally {
      setBatchDeleteModalVisible(false);
    }
  };

  const handleEditRestDay = (personId: string) => {
    const person = org?.persons.find(p => p.id === personId);
    const status = statuses.find(s => s.personId === personId);
    if (!person || !status) return;
    
    setEditingPersonId(personId);
    setNewRestDay(status.restDay?.toString() || '1');
    setEditRestDayModalVisible(true);
  };

  const handleSaveRestDay = async () => {
    if (!org || !editingPersonId) return;
    
    const restDayNum = parseInt(newRestDay);
    if (isNaN(restDayNum) || restDayNum < 1) {
      Alert.alert('提示', '请输入有效的天数（大于0的整数）');
      return;
    }

    // 计算新的休息起始日期
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const newRestStartDate = new Date(today);
    newRestStartDate.setDate(today.getDate() - (restDayNum - 1));

    const updatedOrg = {
      ...org,
      persons: org.persons.map(p => 
        p.id === editingPersonId 
          ? { ...p, customRestStartDate: newRestStartDate }
          : p
      ),
    };

    await saveOrganization(updatedOrg);
    await loadData();
    setEditRestDayModalVisible(false);
    setEditingPersonId(null);
    setNewRestDay('');
  };

  if (!orgId) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>未找到单位ID，请重新登录</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.retryButtonText}>返回登录</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.loadingContainer}>
        <MaterialCommunityIcons name="alert-circle" size={48} color={colors.error} />
        <Text style={[styles.loadingText, { color: colors.error, marginTop: spacing.md }]}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setError(null);
            loadData();
          }}
        >
          <Text style={styles.retryButtonText}>重试</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: colors.backgroundSecondary, marginTop: spacing.md }]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={[styles.retryButtonText, { color: colors.text }]}>返回登录</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!org) {
    return <View style={styles.loadingContainer}><Text style={styles.loadingText}>加载中...</Text></View>;
  }

  const stats = getPersonnelStats(org);
  const standbyCount = statuses.filter(s => s.hasUpcomingShiftToday && !s.isOnDuty).length;
  const transferCount = org.leaves.filter(l => 
    l.type === 'transfer' && 
    l.status === 'approved' && 
    new Date() >= new Date(l.startDate) && 
    new Date() <= new Date(l.endDate)
  ).length;
  const leaveCount = org.leaves.filter(l => 
    l.type === 'leave' && 
    l.status === 'approved' && 
    new Date() >= new Date(l.startDate) && 
    new Date() <= new Date(l.endDate)
  ).length;

  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <View style={styles.header}>
        {isSelectionMode ? (
          <TouchableOpacity style={styles.headerButton} onPress={handleSelectAll}>
            <Text style={styles.headerButtonText}>
              {selectedPersonIds.length === filteredPersons.length ? '取消全选' : '全选'}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.headerButton} onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
        <Text style={styles.title}>人员管理</Text>
        <TouchableOpacity style={styles.headerButton} onPress={() => { setIsSelectionMode(!isSelectionMode); setSelectedPersonIds([]); }}>
          <Text style={styles.headerButtonText}>{isSelectionMode ? '取消' : '管理'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="搜索人员姓名"
          placeholderTextColor={colors.textTertiary}
          value={searchText}
          onChangeText={setSearchText}
        />
        {searchText ? (
          <TouchableOpacity onPress={() => setSearchText('')}>
            <MaterialCommunityIcons name="close-circle" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.statsContainer}>
        <StatFilterCard
          filter="all"
          label="总人数"
          icon="account-group"
          count={stats.total}
          iconColor={colors.primary}
          isActive={filterStatus === 'all'}
          onSelect={setFilterStatus}
        />
        <StatFilterCard
          filter="onDuty"
          label="值班中"
          icon="shield-account"
          count={stats.onDuty}
          iconColor={colors.success}
          isActive={filterStatus === 'onDuty'}
          onSelect={setFilterStatus}
        />
        <StatFilterCard
          filter="standby"
          label="值班待班"
          icon="timer-sand"
          count={standbyCount}
          iconColor={colors.info}
          isActive={filterStatus === 'standby'}
          onSelect={setFilterStatus}
        />
        <StatFilterCard
          filter="resting"
          label="休息"
          icon="sleep"
          count={stats.resting}
          iconColor={colors.secondary}
          isActive={filterStatus === 'resting'}
          onSelect={setFilterStatus}
        />
        <StatFilterCard
          filter="onLeave"
          label="请假"
          icon="beach"
          count={leaveCount}
          iconColor={colors.warning}
          isActive={filterStatus === 'onLeave'}
          onSelect={setFilterStatus}
        />
        <StatFilterCard
          filter="transfer"
          label="调休"
          icon="calendar-sync"
          count={transferCount}
          iconColor={colors.accent}
          isActive={filterStatus === 'transfer'}
          onSelect={setFilterStatus}
        />
      </View>

      <View style={styles.genderFilterContainer}>
        <TouchableOpacity
          style={[styles.genderFilterButton, filterGender === 'all' && styles.genderFilterActive]}
          onPress={() => setFilterGender('all')}
        >
          <MaterialCommunityIcons name="account-group" size={18} color={filterGender === 'all' ? colors.text : colors.textSecondary} />
          <Text style={[styles.genderFilterText, filterGender === 'all' && styles.genderFilterTextActive]}>全部</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.genderFilterButton, filterGender === 'male' && styles.genderFilterActive]}
          onPress={() => setFilterGender('male')}
        >
          <MaterialCommunityIcons name="gender-male" size={18} color={filterGender === 'male' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.genderFilterText, filterGender === 'male' && styles.genderFilterTextActive]}>男 ({maleCountFiltered})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.genderFilterButton, filterGender === 'female' && styles.genderFilterActive]}
          onPress={() => setFilterGender('female')}
        >
          <MaterialCommunityIcons name="gender-female" size={18} color={filterGender === 'female' ? colors.accent : colors.textSecondary} />
          <Text style={[styles.genderFilterText, filterGender === 'female' && styles.genderFilterTextActive]}>女 ({femaleCountFiltered})</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {filteredPersons.map(person => {
          const status = statuses.find(s => s.personId === person.id);
          if (!status) return null;
          return (
            <PersonStatusCard
              key={person.id}
              person={person}
              status={status}
              org={org}
              isSelectionMode={isSelectionMode}
              isSelected={selectedPersonIds.includes(person.id)}
              onSelectionChange={handleToggleSelection}
              onPress={() => navigation.navigate('PersonDetail', { orgId, personId: person.id })}
              onDelete={isAdmin ? () => handleDeletePerson(person.id) : undefined}
              onEditRestDay={isAdmin ? handleEditRestDay : undefined}
            />
          );
        })}
      </ScrollView>

      {isSelectionMode && (
        <View
          style={[
            styles.batchActionsContainer,
            { paddingBottom: spacing.xl + (insets?.bottom || 0) },
          ]}
        >
          <TouchableOpacity
            style={styles.batchSelectAllButton}
            onPress={handleSelectAll}
          >
            <MaterialCommunityIcons
              name={selectedPersonIds.length === filteredPersons.length ? 'checkbox-marked-outline' : 'checkbox-blank-outline'}
              size={20}
              color={colors.primary}
            />
            <Text style={styles.batchSelectAllText}>
              {selectedPersonIds.length === filteredPersons.length ? '取消全选' : '全选'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.selectionCount}>删除所选（{selectedPersonIds.length}）</Text>
          <TouchableOpacity
            style={[styles.batchDeleteButton, selectedPersonIds.length === 0 && styles.batchDeleteButtonDisabled]}
            onPress={handleBatchDelete}
            disabled={selectedPersonIds.length === 0}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.text} />
            <Text style={styles.batchDeleteButtonText}>删除</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 编辑休息天数模态框 */}
      <Modal visible={editRestDayModalVisible} transparent animationType="fade" onRequestClose={() => setEditRestDayModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setEditRestDayModalVisible(false)}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>修改休息天数</Text>
                <TouchableOpacity onPress={() => setEditRestDayModalVisible(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.inputLabel}>当前休息第几天</Text>
                <TextInput
                  style={styles.input}
                  placeholder="请输入天数"
                  placeholderTextColor={colors.textTertiary}
                  value={newRestDay}
                  onChangeText={setNewRestDay}
                  keyboardType="number-pad"
                />
                <Text style={styles.inputHint}>输入数字后，系统将自动计算休息起始日期</Text>
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalCancelButton} onPress={() => setEditRestDayModalVisible(false)}>
                  <Text style={styles.modalCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalConfirmButton} onPress={handleSaveRestDay}>
                  <Text style={styles.modalConfirmText}>确定</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 批量删除确认模态框 */}
      <Modal visible={batchDeleteModalVisible} transparent animationType="fade" onRequestClose={() => setBatchDeleteModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setBatchDeleteModalVisible(false)}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>确认删除</Text>
                <TouchableOpacity onPress={() => setBatchDeleteModalVisible(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.inputLabel}>确定要删除选中的 {selectedPersonIds.length} 名人员吗？此操作不可恢复。</Text>
              </View>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalCancelButton} onPress={() => setBatchDeleteModalVisible(false)}>
                  <Text style={styles.modalCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalConfirmButton, { backgroundColor: colors.error }]} onPress={handleConfirmBatchDelete}>
                  <Text style={styles.modalConfirmText}>删除</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  loadingText: { color: colors.text, fontSize: fontSize.lg },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.lg,
  },
  retryButtonText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.lg },
  headerButton: { padding: spacing.sm, minWidth: 60, alignItems: 'center' },
  headerButtonText: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingBottom: 80, gap: spacing.md },
  batchActionsContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xl, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
  batchSelectAllButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: borderRadius.md, backgroundColor: colors.primary + '20' },
  batchSelectAllText: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '600', flexShrink: 1 },
  selectionCount: { flex: 1, textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.sm },
  batchDeleteButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.error, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: borderRadius.md },
  batchDeleteButtonDisabled: { backgroundColor: colors.textTertiary },
  batchDeleteButtonText: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', flexShrink: 1 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, marginHorizontal: spacing.lg, marginBottom: spacing.md, paddingHorizontal: spacing.md, borderRadius: borderRadius.md, gap: spacing.sm },
  searchInput: { flex: 1, color: colors.text, fontSize: fontSize.md, paddingVertical: spacing.md },
  statsContainer: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    paddingHorizontal: spacing.lg, 
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  statCardWrapper: {
    width: '31.5%',
  },
  statCard: { 
    paddingHorizontal: spacing.sm, 
    paddingVertical: spacing.sm, 
    backgroundColor: colors.card, 
    borderWidth: 2, 
    borderColor: 'transparent', 
    borderRadius: borderRadius.md,
    minHeight: 60,
  },
  statCardActive: { 
    borderColor: colors.primary, 
    backgroundColor: colors.primary + '20' 
  },
  statCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  statLabel: { 
    color: colors.textSecondary, 
    fontSize: fontSize.xs, 
    fontWeight: '600',
    marginBottom: 2,
  },
  statLabelActive: { 
    color: colors.primary, 
    fontWeight: '700' 
  },
  statValue: { 
    color: colors.text, 
    fontSize: fontSize.lg, 
    fontWeight: '700',
    lineHeight: fontSize.lg * 1.2,
  },
  statValueActive: { 
    color: colors.primary 
  },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl * 2 },
  emptyText: { color: colors.textTertiary, fontSize: fontSize.md, marginTop: spacing.md },
  genderFilterContainer: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  genderFilterButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm, borderRadius: borderRadius.md, backgroundColor: colors.card },
  genderFilterActive: { backgroundColor: colors.primary + '30', borderWidth: 1, borderColor: colors.primary },
  genderFilterText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  genderFilterTextActive: { color: colors.text, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', padding: spacing.lg },
  modalContent: { backgroundColor: colors.card, borderRadius: borderRadius.xl, padding: spacing.lg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  modalBody: { marginBottom: spacing.lg },
  inputLabel: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.sm },
  input: { backgroundColor: colors.backgroundTertiary, borderRadius: borderRadius.md, padding: spacing.md, color: colors.text, fontSize: fontSize.md },
  inputHint: { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: spacing.sm },
  modalActions: { flexDirection: 'row', gap: spacing.md },
  modalCancelButton: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: colors.backgroundTertiary },
  modalCancelText: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '600' },
  modalConfirmButton: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: colors.primary },
  modalConfirmText: { color: colors.text, fontSize: fontSize.md, fontWeight: '700' },
});
