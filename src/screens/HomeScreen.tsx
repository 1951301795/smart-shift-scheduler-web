// HomeScreen.tsx - Redesigned for iOS Look and Feel

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
  Pressable,
  Animated,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import { getOrganization, saveOrganization, subscribeOrganization } from '../utils/storage';
import { isOrgAdminLoggedIn } from '../utils/auth';
import { Organization, Room } from '../types';
import { getCurrentDutyInfo } from '../utils/shiftAlgorithm';
import { format } from 'date-fns';

interface HomeScreenProps {
  route: any;
  navigation: any;
}

const getBeijingTime = (): Date => {
  const now = new Date();
  const utcTime = now.getTime() + (now.getTimezoneOffset() * 60000);
  const beijingTime = new Date(utcTime + (8 * 3600000));
  return beijingTime;
};

// Animated Header Component
const AnimatedHeader = ({ orgName, scrollY }: { orgName: string; scrollY: Animated.Value }) => {
  const headerHeight = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [120, 80],
    extrapolate: 'clamp',
  });

  const titleSize = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [fontSize.xxl, fontSize.lg],
    extrapolate: 'clamp',
  });

  const titleOpacity = scrollY.interpolate({
    inputRange: [0, 50],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View style={[styles.headerContainer, { height: headerHeight }]}>
      <BlurView intensity={90} tint="light" style={StyleSheet.absoluteFill}>
        <Animated.Text style={[styles.headerTitle, { fontSize: titleSize, opacity: titleOpacity }]}>
          {orgName}
        </Animated.Text>
      </BlurView>
    </Animated.View>
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({ route, navigation }) => {
  const orgId = route.params?.orgId || navigation.getParent()?.getState()?.routes[navigation.getParent()?.getState()?.index || 0]?.params?.orgId;
  const [org, setOrg] = useState<Organization | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [currentDate, setCurrentDate] = useState(getBeijingTime());
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [showEditRoomModal, setShowEditRoomModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (orgId) {
      loadData();
      checkAdminStatus();
    }
    const unsubscribe = navigation.addListener('focus', () => {
      if (orgId) checkAdminStatus();
    });
    const timer = setInterval(() => setCurrentDate(getBeijingTime()), 1000);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [orgId, navigation]);

  // 实时订阅组织数据（云端或本地回退）
  useEffect(() => {
    if (!orgId) return;
    let unsub: (() => void) | undefined;
    let isMounted = true;
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (!isMounted) return;
          if (o) {
            setOrg(o);
          } else {
            setOrg(null);
          }
        });
      } catch (e) {
        // 订阅失败则回退到一次性加载
        if (isMounted) {
          console.warn('实时订阅失败，使用一次性加载:', e);
          loadData();
        }
      }
    })();
    return () => {
      isMounted = false;
      if (unsub) unsub();
    };
  }, [orgId]); // loadData 在组件内定义，不需要作为依赖

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    setOrg(organization);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const checkAdminStatus = async () => {
    if (orgId) {
      const adminStatus = await isOrgAdminLoggedIn(orgId);
      setIsAdmin(adminStatus);
    }
  };

  const handleAddRoom = async () => {
    if (!org || !newRoomName.trim()) return;
    const newRoom: Room = { id: `room_${Date.now()}`, name: newRoomName.trim(), requiredPersons: 2 };
    const updatedOrg: Organization = { ...org, rooms: [...org.rooms, newRoom] };
    await saveOrganization(updatedOrg);
    setOrg(updatedOrg);
    setNewRoomName('');
    setShowAddRoomModal(false);
  };

  const handleEditRoom = (room: Room) => {
    setEditingRoom(room);
    setNewRoomName(room.name);
    setShowEditRoomModal(true);
  };

  const handleUpdateRoom = async () => {
    if (!org || !editingRoom || !newRoomName.trim()) return;
    const updatedRooms = org.rooms.map(room => 
      room.id === editingRoom.id 
        ? { ...room, name: newRoomName.trim() }
        : room
    );
    const updatedOrg: Organization = { ...org, rooms: updatedRooms };
    await saveOrganization(updatedOrg);
    setOrg(updatedOrg);
    setNewRoomName('');
    setEditingRoom(null);
    setShowEditRoomModal(false);
  };

  if (!org) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>{orgId ? '加载中...' : '未找到单位信息'}</Text>
      </View>
    );
  }

  const handleDeleteRoom = async (room: Room) => {
    if (!org) return;
    if (!isAdmin) {
      Alert.alert('权限不足', '只有管理员可以删除房间');
      return;
    }

    Alert.alert('确认删除', `确定要删除房间“${room.name}”吗？\n\n注意：删除房间将同时删除该房间的排班数据。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          const updatedOrg: Organization = {
            ...org,
            rooms: org.rooms.filter(r => r.id !== room.id),
            roomSchedules: (org.roomSchedules || []).filter(rs => rs.roomId !== room.id),
          };
          await saveOrganization(updatedOrg);
          setOrg(updatedOrg);
        },
      },
    ]);
  };

  const renderRoomCard = (room: Room) => {
    const dutyInfo = getCurrentDutyInfo(room, org, currentDate);
    const { currentShift, onDutyPersons } = dutyInfo;
    const isDutyOn = onDutyPersons.length > 0;

    return (
      <Card key={room.id} style={styles.roomCard} elevated>
        <View style={styles.roomHeader}>
          <View style={styles.roomTitleContainer}>
            <MaterialCommunityIcons name="door-open" size={24} color={colors.primary} />
            <Text style={styles.roomTitle}>{room.name}</Text>
          </View>
          <View style={styles.roomActions}>
            {isDutyOn && (
              <View style={[styles.statusBadge, { backgroundColor: colors.success }]}>
                <Text style={styles.statusBadgeText}>值班中</Text>
              </View>
            )}
            <TouchableOpacity 
              style={styles.editButton}
              onPress={() => handleEditRoom(room)}
            >
              <MaterialCommunityIcons name="pencil" size={20} color={colors.primary} />
            </TouchableOpacity>
            {isAdmin && (
              <TouchableOpacity
                style={[styles.editButton, { backgroundColor: colors.error + '20' }]}
                onPress={() => handleDeleteRoom(room)}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {currentShift && (
          <View style={styles.shiftTimeContainer}>
            <MaterialCommunityIcons name="clock-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.shiftTime}>
              {format(currentShift.startTime, 'HH:mm')} - {format(currentShift.endTime, 'HH:mm')}
            </Text>
          </View>
        )}

        <View style={styles.dutyPersonsContainer}>
          {onDutyPersons.length > 0 ? (
            onDutyPersons.map(person => (
              <View key={person.id} style={styles.personRow}>
                <Text style={styles.personName}>{person.name}</Text>
                <Text style={styles.personSerial}>({person.serialNumber})</Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>暂无值班人员</Text>
          )}
        </View>

        <View style={styles.actionsContainer}>
          <GradientButton
            title="详细排班"
            variant="secondary"
            onPress={() => navigation.navigate('ScheduleDetail', { orgId, roomId: room.id })}
          />
          <GradientButton
            title="自动排班"
            onPress={() => {
              if (isAdmin) {
                navigation.navigate('AutoSchedule', { orgId, roomId: room.id });
              } else {
                Alert.alert('权限不足', '此功能需要管理员权限。');
              }
            }}
          />
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      {/* 顶部导航栏 */}
      <View style={styles.navigationBar}>
        <TouchableOpacity
          style={styles.switchOrgButton}
          onPress={() => navigation.navigate('Login')}
        >
          <MaterialCommunityIcons name="swap-horizontal" size={20} color={colors.text} />
          <Text style={styles.switchOrgText}>切换单位</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>{org.name}</Text>
        <TouchableOpacity
          style={styles.settingsButton}
          onPress={() => navigation.navigate('Settings', { orgId })}
        >
          <MaterialCommunityIcons name="cog" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.headerContent}>
          <Text style={styles.dateText}>{format(currentDate, 'yyyy年MM月dd日 HH:mm:ss')}</Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>值班房间</Text>
          <TouchableOpacity onPress={() => setShowAddRoomModal(true)}>
            <MaterialCommunityIcons name="plus-circle" size={32} color={colors.primary} />
          </TouchableOpacity>
        </View>
        {org.rooms.length > 0 ? org.rooms.map(renderRoomCard) : <Text style={styles.emptyText}>请添加值班房间</Text>}
      </Animated.ScrollView>

      {/* 添加房间模态框 */}
      <Modal visible={showAddRoomModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowAddRoomModal(false)}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>添加房间</Text>
            <TextInput
              style={styles.input}
              placeholder="请输入房间名称"
              placeholderTextColor={colors.textTertiary}
              value={newRoomName}
              onChangeText={setNewRoomName}
            />
            <GradientButton title="确认添加" onPress={handleAddRoom} />
            <GradientButton title="取消" variant="secondary" onPress={() => setShowAddRoomModal(false)} style={{marginTop: spacing.sm}} />
          </Pressable>
        </Pressable>
      </Modal>

      {/* 编辑房间模态框 */}
      <Modal visible={showEditRoomModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowEditRoomModal(false)}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>编辑房间名称</Text>
            <TextInput
              style={styles.input}
              placeholder="请输入房间名称"
              placeholderTextColor={colors.textTertiary}
              value={newRoomName}
              onChangeText={setNewRoomName}
            />
            <GradientButton title="确认修改" onPress={handleUpdateRoom} />
            <GradientButton title="取消" variant="secondary" onPress={() => {
              setShowEditRoomModal(false);
              setEditingRoom(null);
              setNewRoomName('');
            }} style={{marginTop: spacing.sm}} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  loadingText: { color: colors.text, fontSize: fontSize.lg },
  navigationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 44 : spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.backgroundSecondary,
  },
  navTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text,
  },
  switchOrgButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
    maxWidth: 120,
  },
  switchOrgText: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  settingsButton: {
    padding: spacing.xs,
  },
  scrollContent: {
    padding: spacing.md,
  },
  headerContent: {
    marginBottom: spacing.lg,
  },
  dateText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text,
  },
  roomCard: {
    marginBottom: spacing.lg,
    backgroundColor: colors.card,
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  roomTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  roomTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
  },
  roomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.round,
  },
  statusBadgeText: {
    color: '#FFFFFF',
    fontSize: fontSize.xs,
    fontWeight: 'bold',
  },
  editButton: {
    padding: spacing.xs,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.backgroundSecondary,
  },
  shiftTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  shiftTime: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  dutyPersonsContainer: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  personName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500',
  },
  personSerial: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.backgroundSecondary,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    padding: spacing.lg,
    paddingBottom: 40, // For home indicator
    ...shadows.large,
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: spacing.lg,
    color: colors.text,
  },
  input: {
    backgroundColor: colors.backgroundSecondary,
    color: colors.text,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    fontSize: fontSize.md,
  },
});
