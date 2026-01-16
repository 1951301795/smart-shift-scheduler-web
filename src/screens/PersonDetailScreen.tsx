// 人员详情界面 - 修复版

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import { getOrganization, saveOrganization, subscribeOrganization } from '../utils/storage';
import { Organization, Person, PersonStatus, Leave } from '../types';
import { calculatePersonStatus } from '../utils/shiftAlgorithm';
import { format, addHours } from 'date-fns';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

type LeavePickerField = 'startDate' | 'startTime' | 'endDate' | 'endTime';

interface PersonDetailScreenProps {
  route: any;
  navigation: any;
}

export const PersonDetailScreen: React.FC<PersonDetailScreenProps> = ({ route, navigation }) => {
  const { orgId, personId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [status, setStatus] = useState<PersonStatus | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [leaveType, setLeaveType] = useState<'leave' | 'transfer'>('leave');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [leaveStart, setLeaveStart] = useState<Date>(new Date());
  const [leaveEnd, setLeaveEnd] = useState<Date>(addHours(new Date(), 8));
  const [activePicker, setActivePicker] = useState<LeavePickerField | null>(null);
  const [tempPickerDate, setTempPickerDate] = useState<Date>(new Date());

  useEffect(() => {
    loadData();
  }, []);

  // 实时订阅组织数据（云端或本地回退）
  useEffect(() => {
    if (!orgId) return;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (o) {
            setOrg(o);
            const foundPerson = o.persons.find(p => p.id === personId);
            if (foundPerson) {
              setPerson(foundPerson);
              const personStatus = calculatePersonStatus(foundPerson.id, o);
              setStatus(personStatus);
            }
          } else {
            setOrg(null);
            setPerson(null);
            setStatus(null);
          }
        });
      } catch (e) {
        // 订阅失败则回退到一次性加载
        console.warn('实时订阅失败，使用一次性加载:', e);
        loadData();
      }
    })();
    return () => {
      if (unsub) unsub();
    };
  }, [orgId, personId]);

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    if (organization) {
      setOrg(organization);
      const foundPerson = organization.persons.find(p => p.id === personId);
      if (foundPerson) {
        setPerson(foundPerson);
        const personStatus = calculatePersonStatus(foundPerson.id, organization);
        setStatus(personStatus);
      }
    }
  };

  const handleSubmitLeave = async () => {
    if (!org || !person) return;

    if (leaveEnd <= leaveStart) {
      Alert.alert('提示', '结束时间必须晚于开始时间');
      return;
    }

    setLoading(true);

    try {
      const newLeave: Leave = {
        id: `leave_${Date.now()}`,
        personId: person.id,
        startDate: leaveStart,
        endDate: leaveEnd,
        type: leaveType,
        reason: '', // 不再需要原因
        status: 'approved', // 直接批准
        createdAt: new Date(),
      };

      const updatedOrg = {
        ...org,
        leaves: [...org.leaves, newLeave],
      };

      await saveOrganization(updatedOrg);
      
      // 先关闭 loading，再显示成功提示
      setLoading(false);
      
      Alert.alert('成功', `${leaveType === 'leave' ? '请假' : '调休'}已生效`, [
        {
          text: '确定',
          onPress: () => {
            setModalVisible(false);
            const now = new Date();
            setLeaveStart(now);
            setLeaveEnd(addHours(now, 8));
            loadData();
          },
        },
      ]);
    } catch (error) {
      setLoading(false);
      Alert.alert('错误', '提交失败，请重试');
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    if (!org) return;

    Alert.alert('确认', '确定要取消这个申请吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '确定',
        onPress: async () => {
          const updatedOrg = {
            ...org,
            leaves: org.leaves.filter(l => l.id !== leaveId),
          };
          await saveOrganization(updatedOrg);
          loadData();
        },
      },
    ]);
  };

  const openLeaveRequestModal = (type: 'leave' | 'transfer') => {
    setLeaveType(type);
    const now = new Date();
    setLeaveStart(now);
    setLeaveEnd(addHours(now, 8));
    setReason('');
    setActivePicker(null);
    setModalVisible(true);
  };

  const getLeaveDurationLabel = () => {
    const diffMs = leaveEnd.getTime() - leaveStart.getTime();
    if (diffMs <= 0) return '0 小时';
    const totalMinutes = Math.round(diffMs / (1000 * 60));
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes - days * 24 * 60) / 60);
    const minutes = totalMinutes % 60;

    const parts: string[] = [];
    if (days) parts.push(`${days} 天`);
    if (hours) parts.push(`${hours} 小时`);
    if (minutes) parts.push(`${minutes} 分钟`);

    return parts.join(' ') || '不到 1 分钟';
  };

const openLeavePicker = (field: LeavePickerField) => {
  if (Platform.OS === 'android') {
    const isDate = field === 'startDate' || field === 'endDate';
    const target = field.startsWith('start') ? leaveStart : leaveEnd;

    DateTimePickerAndroid.open({
      value: new Date(target),
      mode: isDate ? 'date' : 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;

        if (field === 'startDate') {
          const updated = new Date(leaveStart);
          updated.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
          setLeaveStart(updated);
          if (updated >= leaveEnd) setLeaveEnd(addHours(updated, 1));
          return;
        }

        if (field === 'startTime') {
          const updated = new Date(leaveStart);
          updated.setHours(date.getHours(), date.getMinutes(), 0, 0);
          setLeaveStart(updated);
          if (updated >= leaveEnd) setLeaveEnd(addHours(updated, 1));
          return;
        }

        if (field === 'endDate') {
          const updated = new Date(leaveEnd);
          updated.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
          if (updated <= leaveStart) {
            setLeaveEnd(addHours(leaveStart, 1));
          } else {
            setLeaveEnd(updated);
          }
          return;
        }

        if (field === 'endTime') {
          const updated = new Date(leaveEnd);
          updated.setHours(date.getHours(), date.getMinutes(), 0, 0);
          if (updated <= leaveStart) {
            setLeaveEnd(addHours(leaveStart, 1));
          } else {
            setLeaveEnd(updated);
          }
          return;
        }
      },
    });

    return;
  }

  setActivePicker(field);

  // 非 Android：继续使用弹窗选择（回显当前已选值）
  if (field === 'startDate') {
    setTempPickerDate(new Date(leaveStart));
  } else if (field === 'endDate') {
    setTempPickerDate(new Date(leaveEnd));
  } else {
    const target = field.startsWith('start') ? leaveStart : leaveEnd;
    setTempPickerDate(new Date(target));
  }
};

const closeLeavePicker = () => setActivePicker(null);

const confirmLeavePicker = () => {
  if (!activePicker) return;

  if (activePicker === 'startDate') {
    const updated = new Date(leaveStart);
    updated.setFullYear(
      tempPickerDate.getFullYear(),
      tempPickerDate.getMonth(),
      tempPickerDate.getDate()
    );
    setLeaveStart(updated);
    if (updated >= leaveEnd) {
      setLeaveEnd(addHours(updated, 1));
    }
  } else if (activePicker === 'startTime') {
    const updated = new Date(leaveStart);
    updated.setHours(tempPickerDate.getHours(), tempPickerDate.getMinutes(), 0, 0);
    setLeaveStart(updated);
    if (updated >= leaveEnd) {
      setLeaveEnd(addHours(updated, 1));
    }
  } else if (activePicker === 'endDate') {
    const updated = new Date(leaveEnd);
    updated.setFullYear(
      tempPickerDate.getFullYear(),
      tempPickerDate.getMonth(),
      tempPickerDate.getDate()
    );
    if (updated <= leaveStart) {
      setLeaveEnd(addHours(leaveStart, 1));
    } else {
      setLeaveEnd(updated);
    }
  } else if (activePicker === 'endTime') {
    const updated = new Date(leaveEnd);
    updated.setHours(tempPickerDate.getHours(), tempPickerDate.getMinutes(), 0, 0);
    if (updated <= leaveStart) {
      setLeaveEnd(addHours(leaveStart, 1));
    } else {
      setLeaveEnd(updated);
    }
  }

  closeLeavePicker();
};

  if (!org || !person || !status) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  const personLeaves = org.leaves.filter(l => l.personId === person.id);
  const activeLeaves = personLeaves.filter(l => {
    const now = new Date();
    return l.startDate <= now && l.endDate >= now && l.status === 'approved';
  });

  const getStatusInfo = () => {
    if (status.isOnLeave) return { icon: 'beach', label: '请假中', color: colors.warning };
    if (status.isOnTransfer) return { icon: 'calendar-sync', label: '调休中', color: colors.accent };
    if (status.isOnDuty) return { icon: 'shield-account', label: '值班中', color: colors.success };
    return { icon: 'sleep', label: '休息中', color: colors.secondary };
  };

  const statusInfo = getStatusInfo();
  const leaveDurationLabel = getLeaveDurationLabel();

  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>人员详情</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 人员基本信息 */}
        <Card gradient glow style={styles.personCard}>
          <View style={styles.personHeader}>
            <View style={styles.avatar}>
              <MaterialCommunityIcons name="account" size={48} color={colors.primary} />
            </View>
            <View style={styles.personInfo}>
              <Text style={styles.personName}>{person.name}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.serialBadge}>
                  <Text style={styles.serialText}>序号 {person.serialNumber}</Text>
                </View>
                <View style={[styles.genderBadge, person.gender === 'male' ? styles.genderMale : styles.genderFemale]}>
                  <MaterialCommunityIcons
                    name={person.gender === 'male' ? 'gender-male' : 'gender-female'}
                    size={14}
                    color={person.gender === 'male' ? colors.primary : colors.accent}
                  />
                  <Text style={[styles.genderText, person.gender === 'male' ? styles.genderMaleText : styles.genderFemaleText]}>
                    {person.gender === 'male' ? '男' : '女'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </Card>

        {/* 当前状态 */}
        <Card style={styles.statusCard}>
          <Text style={styles.sectionTitle}>当前状态</Text>
          <View style={[styles.statusBanner, { backgroundColor: statusInfo.color + '20' }]}>
            <MaterialCommunityIcons name={statusInfo.icon as any} size={48} color={statusInfo.color} />
            <Text style={[styles.statusLabel, { color: statusInfo.color }]}>{statusInfo.label}</Text>
          </View>
          {status.isOnDuty && status.currentShiftStartTime && status.currentShiftEndTime && (
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="clock-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.detailText}>
                {format(status.currentShiftStartTime, 'HH:mm')} - {format(status.currentShiftEndTime, 'HH:mm')}
              </Text>
            </View>
          )}
        </Card>

        {/* 当前请假/调休 */}
        {activeLeaves.length > 0 && (
          <Card style={styles.activeLeaveCard}>
            <View style={styles.activeLeaveHeader}>
              <MaterialCommunityIcons name="alert-circle" size={24} color={colors.warning} />
              <Text style={styles.activeLeaveTitle}>当前请假/调休</Text>
            </View>
            {activeLeaves.map(leave => (
              <View key={leave.id} style={styles.activeLeaveItem}>
                <View style={styles.activeLeaveInfo}>
                  <Text style={styles.activeLeaveType}>{leave.type === 'leave' ? '🏖️ 请假中' : '🔄 调休中'}</Text>
                  <Text style={styles.activeLeaveDate}>
                    {format(leave.startDate, 'MM月dd日')} - {format(leave.endDate, 'MM月dd日')}
                  </Text>
                  <Text style={styles.activeLeaveReason}>{leave.reason}</Text>
                </View>
              </View>
            ))}
          </Card>
        )}

        {/* 操作按钮 */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openLeaveRequestModal('leave')}
          >
            <LinearGradient colors={colors.gradients.primary} style={styles.actionGradient}>
              <MaterialCommunityIcons name="beach" size={24} color={colors.text} />
              <Text style={styles.actionText}>申请请假</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => openLeaveRequestModal('transfer')}
          >
            <LinearGradient colors={colors.gradients.accent} style={styles.actionGradient}>
              <MaterialCommunityIcons name="calendar-sync" size={24} color={colors.text} />
              <Text style={styles.actionText}>申请调休</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* 历史记录 */}
        {personLeaves.length > 0 && (
          <Card style={styles.historyCard}>
            <Text style={styles.sectionTitle}>历史记录</Text>
            {personLeaves
              .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
              .map(leave => (
                <View key={leave.id} style={styles.historyItem}>
                  <View style={styles.historyIcon}>
                    <MaterialCommunityIcons
                      name={leave.type === 'leave' ? 'beach' : 'calendar-sync'}
                      size={20}
                      color={leave.type === 'leave' ? colors.primary : colors.accent}
                    />
                  </View>
                  <View style={styles.historyInfo}>
                    <Text style={styles.historyType}>{leave.type === 'leave' ? '请假' : '调休'}</Text>
                    <Text style={styles.historyDate}>
                      {format(leave.startDate, 'yyyy-MM-dd')} 至 {format(leave.endDate, 'yyyy-MM-dd')}
                    </Text>
                  </View>
                  {leave.status === 'approved' && leave.endDate >= new Date() && (
                    <TouchableOpacity onPress={() => handleCancelLeave(leave.id)} style={styles.cancelButton}>
                      <MaterialCommunityIcons name="close-circle" size={24} color={colors.error} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
          </Card>
        )}
      </ScrollView>

      {/* 请假/调休模态框 */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
          <Pressable style={styles.modalOverlay} onPress={() => setModalVisible(false)}>
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{leaveType === 'leave' ? '申请请假' : '申请调休'}</Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <MaterialCommunityIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalBody}>
                <Text style={styles.inputLabel}>开始时间</Text>
                <View style={styles.dateTimeRow}>
                  <TouchableOpacity style={styles.dateField} onPress={() => openLeavePicker('startDate')}>
                    <MaterialCommunityIcons name="calendar" size={18} color={colors.primary} />
                    <Text style={styles.dateFieldText}>{format(leaveStart, 'yyyy年MM月dd日')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dateField} onPress={() => openLeavePicker('startTime')}>
                    <MaterialCommunityIcons name="clock-outline" size={18} color={colors.secondary} />
                    <Text style={styles.dateFieldText}>{format(leaveStart, 'HH:mm')}</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>结束时间</Text>
                <View style={styles.dateTimeRow}>
                  <TouchableOpacity style={styles.dateField} onPress={() => openLeavePicker('endDate')}>
                    <MaterialCommunityIcons name="calendar-check" size={18} color={colors.primary} />
                    <Text style={styles.dateFieldText}>{format(leaveEnd, 'yyyy年MM月dd日')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.dateField} onPress={() => openLeavePicker('endTime')}>
                    <MaterialCommunityIcons name="clock-check" size={18} color={colors.secondary} />
                    <Text style={styles.dateFieldText}>{format(leaveEnd, 'HH:mm')}</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.durationHint}>总时长：{leaveDurationLabel}</Text>
              </View>

              <GradientButton title="确定" onPress={handleSubmitLeave} loading={loading} style={styles.submitButton} />
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={Platform.OS !== 'android' && !!activePicker} transparent animationType="fade" onRequestClose={closeLeavePicker}>
        <Pressable style={styles.pickerOverlay} onPress={closeLeavePicker}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View style={styles.pickerContent}>
            <Text style={styles.pickerTitle}>{leavePickerTitles[activePicker || 'startDate']}</Text>
            <DateTimePicker
              value={tempPickerDate}
              mode={activePicker === 'startDate' || activePicker === 'endDate' ? 'date' : 'time'}
              display={Platform.OS === 'android' ? 'default' : 'spinner'}
              onChange={(event, date) => {
                if (Platform.OS === 'android') {
                  if (event.type === 'set' && date) {
                    setTempPickerDate(date);
                  }
                  return;
                }
                if (date) setTempPickerDate(date);
              }}
              locale="zh-CN"
              themeVariant="dark"
            />
            <View style={styles.pickerActions}>
              <TouchableOpacity style={styles.pickerButton} onPress={closeLeavePicker}>
                <Text style={styles.pickerButtonCancel}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.pickerButton, styles.pickerButtonConfirm]} onPress={confirmLeavePicker}>
                <Text style={styles.pickerButtonConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
};

const leavePickerTitles: Record<LeavePickerField, string> = {
  startDate: '选择开始日期',
  startTime: '选择开始时间',
  endDate: '选择结束日期',
  endTime: '选择结束时间',
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.text, fontSize: fontSize.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.lg },
  backButton: { padding: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  placeholder: { width: 40 },
  scrollContent: { padding: spacing.lg },
  personCard: { marginBottom: spacing.md },
  personHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' },
  personInfo: { flex: 1 },
  personName: { color: colors.text, fontSize: fontSize.xxl, fontWeight: '700', marginBottom: spacing.sm },
  badgeRow: { flexDirection: 'row', gap: spacing.sm },
  serialBadge: { backgroundColor: colors.backgroundTertiary, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: borderRadius.sm },
  serialText: { color: colors.textSecondary, fontSize: fontSize.sm },
  genderBadge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: borderRadius.sm },
  genderMale: { backgroundColor: colors.primary + '20' },
  genderFemale: { backgroundColor: colors.accent + '20' },
  genderText: { fontSize: fontSize.xs, fontWeight: '600' },
  genderMaleText: { color: colors.primary },
  genderFemaleText: { color: colors.accent },
  statusCard: { marginBottom: spacing.md },
  sectionTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: '600', marginBottom: spacing.md },
  statusBanner: { alignItems: 'center', padding: spacing.xl, borderRadius: borderRadius.md, marginBottom: spacing.md },
  statusLabel: { fontSize: fontSize.xl, fontWeight: '700', marginTop: spacing.md },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, backgroundColor: colors.backgroundTertiary, borderRadius: borderRadius.md },
  detailText: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  activeLeaveCard: { marginBottom: spacing.md, backgroundColor: colors.warning + '20', borderWidth: 2, borderColor: colors.warning },
  activeLeaveHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  activeLeaveTitle: { color: colors.warning, fontSize: fontSize.lg, fontWeight: '600' },
  activeLeaveItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  activeLeaveInfo: { flex: 1 },
  activeLeaveType: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.xs },
  activeLeaveDate: { color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs },
  activeLeaveReason: { color: colors.textSecondary, fontSize: fontSize.sm },
  actionButtons: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  actionButton: { flex: 1, borderRadius: borderRadius.md, overflow: 'hidden', ...shadows.medium },
  actionGradient: { padding: spacing.lg, alignItems: 'center', gap: spacing.sm },
  actionText: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  historyCard: { marginBottom: spacing.md },
  historyItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: colors.backgroundTertiary, borderRadius: borderRadius.md, marginBottom: spacing.sm },
  historyIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  historyInfo: { flex: 1 },
  historyType: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.xs },
  historyDate: { color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs },
  historyReason: { color: colors.textSecondary, fontSize: fontSize.sm },
  cancelButton: { padding: spacing.sm },
  modalContainer: { flex: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.7)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: colors.card, borderTopLeftRadius: borderRadius.xl, borderTopRightRadius: borderRadius.xl, padding: spacing.lg, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  modalTitle: { color: colors.text, fontSize: fontSize.xl, fontWeight: '700' },
  modalBody: { marginBottom: spacing.lg },
  dateTimeRow: { flexDirection: 'row', gap: spacing.md },
  dateField: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.backgroundTertiary, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.md },
  dateFieldText: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  durationHint: { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: spacing.sm },
  inputLabel: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', marginBottom: spacing.sm, marginTop: spacing.md },
  input: { backgroundColor: colors.backgroundTertiary, borderRadius: borderRadius.md, padding: spacing.md, color: colors.text, fontSize: fontSize.md },
  textArea: { height: 100, textAlignVertical: 'top' },
  submitButton: { marginTop: spacing.md },
  pickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: spacing.lg },
  pickerContent: { backgroundColor: colors.card, borderRadius: borderRadius.xl, padding: spacing.lg, gap: spacing.lg },
  pickerTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  pickerActions: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  pickerButton: { flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: borderRadius.md, backgroundColor: colors.backgroundTertiary },
  pickerButtonCancel: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '600' },
  pickerButtonConfirm: { backgroundColor: colors.primary },
  pickerButtonConfirmText: { color: colors.text, fontSize: fontSize.md, fontWeight: '700' },
});
