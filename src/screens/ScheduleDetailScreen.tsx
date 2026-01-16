// 详细排班界面 - 显示每个人的具体值班情况

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Pressable,
} from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { Card } from '../components/Card';
import { getOrganization, subscribeOrganization } from '../utils/storage';
import { Organization, Room, ShiftSlot } from '../types';
import { generateDailySchedule } from '../utils/shiftAlgorithm';
import { format, addDays } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { WebDateSpinnerPicker } from '../components/WebDateSpinnerPicker';

// 数字转中文数字
const numberToChinese = (num: number): string => {
  const chineseNumbers = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  if (num <= 10) {
    return chineseNumbers[num];
  } else if (num < 20) {
    return '十' + chineseNumbers[num - 10];
  } else if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    return chineseNumbers[tens] + '十' + (ones > 0 ? chineseNumbers[ones] : '');
  }
  return num.toString();
};

// 获取星期几的中文名称
const getWeekdayName = (date: Date): string => {
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weekdays[date.getDay()];
};

// 规范化日期（将时间设置为 00:00:00.000）
const normalizeDate = (date: Date): Date => {
  const newDate = new Date(date);
  newDate.setHours(0, 0, 0, 0);
  return newDate;
};

interface ScheduleDetailScreenProps {
  route: any;
  navigation: any;
}

export const ScheduleDetailScreen: React.FC<ScheduleDetailScreenProps> = ({
  route,
  navigation,
}) => {
  const { orgId, roomId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [selectedDate, setSelectedDate] = useState(normalizeDate(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerInitialDate, setDatePickerInitialDate] = useState(normalizeDate(new Date()));
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    loadData();
    // 每30秒更新一次当前时间，确保状态实时刷新
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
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
            const foundRoom = o.rooms.find(r => r.id === roomId);
            setRoom(foundRoom || null);
          } else {
            setOrg(null);
            setRoom(null);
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
  }, [orgId, roomId]);

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    if (organization) {
      setOrg(organization);
      const foundRoom = organization.rooms.find(r => r.id === roomId);
      setRoom(foundRoom || null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (!org || !room) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  const schedule = generateDailySchedule(room, org, selectedDate);

  // 获取人员姓名
  const getPersonName = (personId: string): string => {
    if (!org?.persons) return '未知';
    const person = org.persons.find(p => p.id === personId);
    return person?.name || '未知';
  };

  // 获取人员所在组
  const getPersonGroup = (personId: string) => {
    if (!org?.persons) return null;
    const person = org.persons.find(p => p.id === personId);
    if (!person) return null;
    // 如果没有 groups，返回 null
    if (!org.groups) return null;
    return org.groups.find(g => g.id === person.groupId);
  };

  // 渲染班次卡片
  const renderShiftCard = (shift: ShiftSlot, index: number) => {
    // 判断班次状态
    const now = currentTime.getTime();
    const startTime = shift.startTime.getTime();
    const endTime = shift.endTime.getTime();
    
    let shiftStatus: 'upcoming' | 'ongoing' | 'finished';
    let statusText: string;
    let statusColor: string;
    let statusIcon: string;
    
    if (now < startTime) {
      shiftStatus = 'upcoming';
      statusText = '未开始';
      statusColor = '#6B7280'; // 灰色
      statusIcon = 'clock-outline';
    } else if (now >= startTime && now < endTime) {
      shiftStatus = 'ongoing';
      statusText = '当前值班';
      statusColor = '#10B981'; // 绿色
      statusIcon = 'account-clock';
    } else {
      shiftStatus = 'finished';
      statusText = '已结束';
      statusColor = '#9CA3AF'; // 浅灰色
      statusIcon = 'check-circle';
    }

    return (
      <Card 
        key={index} 
        gradient 
        style={[
          styles.shiftCard,
          shiftStatus === 'finished' && styles.shiftCardFinished
        ]}
      >
        <View style={styles.shiftHeader}>
          <View style={styles.shiftTimeContainer}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={20}
              color={shiftStatus === 'finished' ? '#6B7280' : colors.primary}
            />
            <Text style={[
              styles.shiftTime,
              shiftStatus === 'finished' && styles.shiftTimeFinished
            ]}>
              {format(shift.startTime, 'HH:mm')} - {format(shift.endTime, 'HH:mm')}
            </Text>
          </View>
          <View style={styles.shiftBadgeContainer}>
            <View style={[
              styles.shiftStatusBadge,
              { backgroundColor: statusColor + '20', borderColor: statusColor }
            ]}>
              <MaterialCommunityIcons
                name={statusIcon as any}
                size={14}
                color={statusColor}
              />
              <Text style={[styles.shiftStatusText, { color: statusColor }]}>
                {statusText}
              </Text>
            </View>
            <View style={styles.shiftBadge}>
              <Text style={[
                styles.shiftBadgeText,
                shiftStatus === 'finished' && styles.shiftBadgeTextFinished
              ]}>
                第{numberToChinese(index + 1)}班
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.personsContainer}>
          <View style={styles.personsHeader}>
            <Text style={styles.personsLabel}>值班人员：</Text>
            <View style={styles.personsList}>
              {shift.personIds.map((personId, idx) => {
                const group = getPersonGroup(personId);
                const displayGroupName = group && !/^[A-Z]组$/.test(group.name) ? group.name : '';
                return (
                  <View key={idx} style={styles.personInline}>
                    <View
                      style={[
                        styles.personChip,
                        { backgroundColor: group?.color + '30' || colors.primary + '30' }
                      ]}
                    >
                      <View
                        style={[
                          styles.personDot,
                          { backgroundColor: group?.color || colors.primary }
                        ]}
                      />
                      <Text
                        style={[
                          styles.personName,
                          { color: group?.color || colors.primary }
                        ]}
                      >
                        {getPersonName(personId)}
                      </Text>
                      {displayGroupName ? (
                        <Text style={styles.personGroup}>
                          {displayGroupName}
                        </Text>
                      ) : null}
                    </View>

                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </Card>
    );
  };


  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{room.name}</Text>
          <Text style={styles.subtitle}>详细排班表</Text>
        </View>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* 日期信息 - 下拉选择日期 */}
        <Card gradient glow style={styles.dateCard}>
          <TouchableOpacity
            style={styles.dateSelectorButton}
            onPress={() => {
              if (Platform.OS === 'android') {
                DateTimePickerAndroid.open({
                  value: selectedDate,
                  mode: 'date',
                  is24Hour: true,
                  onChange: (event, date) => {
                    if (event.type === 'set' && date) {
                      setSelectedDate(normalizeDate(date));
                    }
                  },
                });
                return;
              }

              console.log('打开日期选择器, 当前选中日期:', selectedDate);
              setDatePickerInitialDate(selectedDate);
              setShowDatePicker(true);
            }}
            activeOpacity={0.8}
          >
            <View style={styles.dateInfo}>
              <MaterialCommunityIcons
                name="calendar"
                size={24}
                color={colors.primary}
              />
              <View style={styles.dateTextContainer}>
                <View style={styles.dateRow}>
                  <Text style={styles.dateTitle}>
                    {format(selectedDate, 'yyyy年MM月dd日')}
                  </Text>
                  <Text style={[styles.dateSubtitle, format(selectedDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd') && styles.todayText]}>
                    {(() => {
                      const weekday = getWeekdayName(selectedDate);
                      console.log('显示星期:', weekday, '日期:', selectedDate);
                      return weekday;
                    })()}
                  </Text>
                </View>
              </View>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={colors.textSecondary}
              />
            </View>
          </TouchableOpacity>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{schedule.shifts.length}</Text>
              <Text style={styles.statLabel}>班次</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {schedule.shifts.reduce((sum, s) => sum + s.personIds.length, 0)}
              </Text>
              <Text style={styles.statLabel}>总人次</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{room.requiredPersons || 2}</Text>
              <Text style={styles.statLabel}>每班人数</Text>
            </View>
          </View>
        </Card>

        {/* 日期选择器 - 滑动选择 */}
        {Platform.OS !== 'android' && showDatePicker && (
          <Modal
            visible={showDatePicker}
            transparent
            animationType="fade"
            onRequestClose={() => setShowDatePicker(false)}
          >
            <Pressable
              style={styles.datePickerModal}
              onPress={() => setShowDatePicker(false)}
            >
              <Pressable onPress={(e) => e.stopPropagation()}>
                <View style={styles.datePickerContent}>
                  <Text style={styles.datePickerTitle}>选择日期</Text>
                  {Platform.OS === 'web' ? (
                    <View style={styles.webDatePickerContainer}>
                      <WebDateSpinnerPicker
                        value={datePickerInitialDate}
                        onChange={(date) => {
                          setDatePickerInitialDate(date);
                        }}
                      />
                    </View>
                  ) : (
                    <DateTimePicker
                      value={datePickerInitialDate}
                      mode="date"
                      display={Platform.OS === 'android' ? 'default' : 'spinner'}
                      onChange={(event, date) => {
                        if (Platform.OS === 'android') {
                          if (event.type === 'set' && date) {
                            setDatePickerInitialDate(date);
                          }
                          return;
                        }
                        if (date) {
                          setDatePickerInitialDate(date);
                        }
                      }}
                      locale="zh-CN"
                    />
                  )}
                  <View style={styles.datePickerActions}>
                    <TouchableOpacity
                      style={styles.datePickerCancelButton}
                      onPress={() => setShowDatePicker(false)}
                    >
                      <Text style={styles.datePickerCancelText}>取消</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.datePickerConfirmButton}
                      onPress={() => {
                        console.log('确定选择日期:', datePickerInitialDate);
                        setSelectedDate(normalizeDate(datePickerInitialDate));
                        setShowDatePicker(false);
                      }}
                    >
                      <Text style={styles.datePickerConfirmText}>确定</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Pressable>
            </Pressable>
          </Modal>
        )}

        {/* 班次列表 */}
        <View style={styles.shiftsSection}>
          <Text style={styles.sectionTitle}>今日班次</Text>
          {schedule.shifts.map((shift, index) => renderShiftCard(shift, index))}
        </View>

        {/* 统计信息 */}
        <Card gradient style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>值班统计</Text>
          <View style={styles.summaryContent}>
            <View style={styles.summaryItem}>
              <MaterialCommunityIcons
                name="account-group"
                size={24}
                color={colors.secondary}
              />
              <Text style={styles.summaryText}>
                共 {new Set(schedule.shifts.flatMap(s => s.personIds)).size} 人参与值班
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <MaterialCommunityIcons
                name="clock-check"
                size={24}
                color={colors.accent}
              />
              <Text style={styles.summaryText}>
                每人值班 {org.shiftRule.shiftDuration} 小时
              </Text>
            </View>
          </View>
        </Card>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.text,
    fontSize: fontSize.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.md,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  placeholder: {
    width: 40,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  dateCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  dateSelectorButton: {
    width: '100%',
  },
  dateInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  dateTextContainer: {
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  datePickerModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  datePickerContent: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    width: '90%',
    maxWidth: 400,
    gap: spacing.md,
  },
  datePickerTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
  },
  webDatePickerContainer: {
    width: '100%',
  },
  datePickerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.md,
  },
  datePickerCancelButton: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  datePickerConfirmButton: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  datePickerCancelText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  datePickerConfirmText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  datePickerButton: {
    backgroundColor: colors.primary,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  datePickerButtonText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  dateTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  dateSubtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  todayText: {
    color: colors.accent,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
  },
  shiftsSection: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  shiftCard: {
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  shiftCardFinished: {
    opacity: 0.6,
  },
  shiftTimeFinished: {
    color: '#6B7280',
  },
  shiftBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shiftStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
  },
  shiftStatusText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  shiftBadgeTextFinished: {
    color: '#6B7280',
  },
  shiftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  shiftTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  shiftTime: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  shiftBadge: {
    backgroundColor: colors.primary + '30',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  shiftBadgeText: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  personsContainer: {
    gap: spacing.xs,
  },
  personsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  personsLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  personsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  personInline: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  personSeparator: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  personDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  personName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  personGroup: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  summaryCard: {
    marginBottom: spacing.xxl,
    padding: spacing.md,
  },
  summaryTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  summaryContent: {
    gap: spacing.sm,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  summaryText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
});

