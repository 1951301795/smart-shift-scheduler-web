// 自动排班设置页面 - 修复布局 Bug

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  Platform,
  Pressable,
} from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import { getOrganization, saveOrganization, subscribeOrganization } from '../utils/storage';
import { isOrgAdminLoggedIn } from '../utils/auth';
import {
  Organization,
  Room,
  Person,
  CustomShiftRule,
  RoomSchedule,
  PersonStatus,
} from '../types';
import {
  getAllPersonsStatus,
  generateShiftsForRule,
} from '../utils/shiftAlgorithm';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { format, parse, startOfDay } from 'date-fns';
import { WebDateTimePicker } from '../components/WebDateTimePicker';
import { WebDateSpinnerPicker } from '../components/WebDateSpinnerPicker';

interface AutoScheduleScreenProps {
  route: any;
  navigation: any;
}

export const AutoScheduleScreen: React.FC<AutoScheduleScreenProps> = ({ route, navigation }) => {
  const { orgId, roomId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [persons, setPersons] = useState<Person[]>([]);
  const [personStatuses, setPersonStatuses] = useState<PersonStatus[]>([]);
  const [filterGender, setFilterGender] = useState<'all' | 'male' | 'female'>('all');
  const [isAdmin, setIsAdmin] = useState(false);

  const [rule, setRule] = useState<Partial<CustomShiftRule>>({
    startDate: new Date(),
    endDate: new Date(),
    startTime: '08:00',
    endTime: '20:00', // 保留用于兼容，但不再使用
    shiftDuration: 2,
    restDuration: 2, // 休息2小时
    personIds: [],
  });

  const [activePicker, setActivePicker] = useState<PickerField | null>(null);
  const [pickerMode, setPickerMode] = useState<PickerMode>('date');
  const [tempDateValue, setTempDateValue] = useState<Date>(new Date());
  const [tempNumberValue, setTempNumberValue] = useState<number>(2);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const checkAdminStatus = async () => {
    if (orgId) {
      const adminStatus = await isOrgAdminLoggedIn(orgId);
      setIsAdmin(adminStatus);
      if (!adminStatus) {
        Alert.alert('权限不足', '只有管理员可以使用自动排班功能，请先在设置中进行管理员认证。', [
          { text: '确定', onPress: () => navigation.goBack() }
        ]);
      }
    }
  };

  useEffect(() => {
    const loadData = async () => {
      const organization = await getOrganization(orgId);
      if (organization) {
        setOrg(organization);
        const currentRoom = organization.rooms.find(r => r.id === roomId);
        setRoom(currentRoom || null);
        const sortedPersons = [...organization.persons].sort(
          (a, b) => a.serialNumber - b.serialNumber
        );
        setPersons(sortedPersons);
        setPersonStatuses(getAllPersonsStatus(organization));
        const existingSchedule = organization.roomSchedules?.find(rs => rs.roomId === roomId);
        if (existingSchedule) {
          setRule({
            ...existingSchedule.rule,
            startDate: existingSchedule.rule.startDate ? new Date(existingSchedule.rule.startDate) : new Date(),
            endDate: existingSchedule.rule.endDate ? new Date(existingSchedule.rule.endDate) : new Date(),
          });
        }
      }
      checkAdminStatus();
    };
    loadData();

    const unsubscribe = navigation.addListener('focus', checkAdminStatus);
    return unsubscribe;
  }, [orgId, roomId, navigation]);

  // 实时订阅组织数据（云端或本地回退）
  useEffect(() => {
    if (!orgId) return;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (o) {
            setOrg(o);
            const currentRoom = o.rooms.find(r => r.id === roomId);
            setRoom(currentRoom || null);
            const sortedPersons = [...o.persons].sort(
              (a, b) => a.serialNumber - b.serialNumber
            );
            setPersons(sortedPersons);
            setPersonStatuses(getAllPersonsStatus(o));
            const existingSchedule = o.roomSchedules?.find(rs => rs.roomId === roomId);
            if (existingSchedule) {
              setRule({
                ...existingSchedule.rule,
                startDate: existingSchedule.rule.startDate ? new Date(existingSchedule.rule.startDate) : new Date(),
                endDate: existingSchedule.rule.endDate ? new Date(existingSchedule.rule.endDate) : new Date(),
              });
            }
          } else {
            setOrg(null);
            setRoom(null);
          }
        });
      } catch (e) {
        // 订阅失败则回退到一次性加载
        console.warn('实时订阅失败，使用一次性加载:', e);
      }
    })();
    return () => {
      if (unsub) unsub();
    };
  }, [orgId, roomId]);

  const handleValueChange = (field: keyof CustomShiftRule, value: any) => {
    setRule(prev => ({ ...prev, [field]: value }));
  };

  const handleTogglePerson = (personId: string) => {
    const currentIds = rule.personIds || [];
    const newIds = currentIds.includes(personId)
      ? currentIds.filter(id => id !== personId)
      : [...currentIds, personId];
    handleValueChange('personIds', newIds);
  };

  const handleSelectAllPersons = () => {
    if (!filteredPersons.length) return;
    const currentIds = rule.personIds || [];
    const filteredIds = filteredPersons.map(p => p.id);
    const allFilteredSelected = filteredIds.every(id => currentIds.includes(id));
    
    if (allFilteredSelected) {
      // 取消选中当前筛选的人员
      handleValueChange('personIds', currentIds.filter(id => !filteredIds.includes(id)));
    } else {
      // 选中当前筛选的所有人员（保留已选中的其他人员）
      const newIds = [...new Set([...currentIds, ...filteredIds])];
      handleValueChange('personIds', newIds);
    }
  };

  const openPicker = (field: PickerField) => {
    if (field === 'shiftDuration' || field === 'restDuration') {
      setActivePicker(field);
      setPickerMode('number');
      setTempNumberValue(
        (rule[field] as number | undefined) || (field === 'shiftDuration' ? 2 : 8)
      );
      return;
    }

    if (Platform.OS === 'android') {
      if (field === 'startDate' || field === 'endDate') {
        const current = (rule[field] as Date | undefined) ? new Date(rule[field] as Date) : new Date();
        DateTimePickerAndroid.open({
          value: current,
          mode: 'date',
          is24Hour: true,
          onChange: (event, date) => {
            if (event.type === 'set' && date) {
              handleValueChange(field, startOfDay(date));
            }
          },
        });
        return;
      }

      if (field === 'startTime' || field === 'endTime') {
        const timeString = (rule[field] as string) || (field === 'startTime' ? '08:00' : '20:00');
        const current = parse(timeString, 'HH:mm', new Date());
        DateTimePickerAndroid.open({
          value: current,
          mode: 'time',
          is24Hour: true,
          onChange: (event, date) => {
            if (event.type === 'set' && date) {
              handleValueChange(field, format(date, 'HH:mm'));
            }
          },
        });
        return;
      }
    }

    setActivePicker(field);

    const isDateField = field === 'startDate' || field === 'endDate';
    setPickerMode(isDateField ? 'date' : 'time');

    if (isDateField) {
      const current = (rule[field] as Date | undefined) ? new Date(rule[field] as Date) : new Date();
      setTempDateValue(current);
    } else {
      const timeString = (rule[field] as string) || (field === 'startTime' ? '08:00' : '20:00');
      setTempDateValue(parse(timeString, 'HH:mm', new Date()));
    }
  };

  const closePicker = () => {
    setActivePicker(null);
  };

  const confirmPicker = () => {
    if (!activePicker) return;

    if (pickerMode === 'number') {
      handleValueChange(activePicker as 'shiftDuration' | 'restDuration', tempNumberValue);
    } else if (activePicker === 'startDate' || activePicker === 'endDate') {
      handleValueChange(activePicker, startOfDay(tempDateValue));
    } else {
      handleValueChange(activePicker as 'startTime' | 'endTime', format(tempDateValue, 'HH:mm'));
    }

    closePicker();
  };

  const generateSchedule = () => {
    if (!org || !room || !rule.startDate || !rule.endDate || !rule.startTime || !rule.shiftDuration || !rule.personIds || rule.personIds.length === 0) {
      Alert.alert('错误', '请填写所有必填项并选择至少一名人员');
      return;
    }
    
    // 检查是否有足够的人员（至少2人）
    const selectedPersons = org.persons.filter(p => rule.personIds?.includes(p.id));
    
    if (selectedPersons.length < 2) {
      Alert.alert('错误', '需要至少选择2名人员才能进行排班（每组2人）');
      return;
    }

    const generatedShifts = generateShiftsForRule(rule as CustomShiftRule, room.id, org.persons, org.leaves);
    if (generatedShifts.length === 0) {
      Alert.alert('提示', '根据当前规则，未能生成任何班次。请检查日期范围或人员选择。');
      return;
    }

    const newSchedule: RoomSchedule = {
      roomId: room.id,
      rule: rule as CustomShiftRule,
      shifts: generatedShifts,
    };

    const updatedSchedules = (org.roomSchedules || []).filter(rs => rs.roomId !== roomId);
    updatedSchedules.push(newSchedule);

    const updatedOrg: Organization = { ...org, roomSchedules: updatedSchedules };

    saveOrganization(updatedOrg).then(() => {
      // 显示成功提示
      setToastMessage(`已成功生成 ${generatedShifts.length} 个班次！`);
      setToastType('success');
      setToastVisible(true);
      
      // 1.5秒后自动返回上一页
      setTimeout(() => {
        setToastVisible(false);
        navigation.goBack();
      }, 1500);
    }).catch((error) => {
      // 显示错误提示
      setToastMessage('生成排班失败，请重试');
      setToastType('error');
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
      console.error(error);
    });
  };

  const statusMap = useMemo(() => {
    const map = new Map<string, PersonStatus>();
    personStatuses.forEach(status => map.set(status.personId, status));
    return map;
  }, [personStatuses]);

  const renderStatusBadge = (status?: PersonStatus) => {
    if (!status) return <Text style={styles.statusUnknown}>状态未知</Text>;

    if (status.isOnLeave) {
      return <Text style={[styles.statusBadge, styles.statusLeave]}>请假中</Text>;
    }

    if (status.isOnDuty) {
      return <Text style={[styles.statusBadge, styles.statusDuty]}>值班中 (第{status.dutyDay || 1}天)</Text>;
    }

    if (status.hasUpcomingShiftToday) {
      return <Text style={[styles.statusBadge, styles.statusStandby]}>值班待班 (第{status.dutyDay || 1}天)</Text>;
    }

    return <Text style={[styles.statusBadge, styles.statusRest]}>休息 (第{status.restDay || 1}天)</Text>;
  };

  if (!org || !room) {
    return <View style={styles.loadingContainer}><Text style={styles.loadingText}>加载中...</Text></View>;
  }

  const filteredPersons = persons.filter(p => {
    if (filterGender === 'male') return p.gender === 'male';
    if (filterGender === 'female') return p.gender === 'female';
    return true;
  });

  const allSelected = rule.personIds && rule.personIds.length === filteredPersons.length && filteredPersons.length > 0;
  const selectedCount = rule.personIds?.length || 0;

  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>自动排班设置</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>为 "{room.name}" 设置排班</Text>
          <Text style={styles.cardSubtitle}>
            系统将自动将人员分成5组（每组2人，同性别），每组值班{rule.shiftDuration || 2}小时，休息{rule.restDuration || 2}小时，循环值班。
            请设置第一天的值班时间，系统将自动生成后续所有班次。
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>排班规则</Text>

          <TouchableOpacity style={styles.inputField} onPress={() => openPicker('startDate')}>
            <View>
              <Text style={styles.fieldLabel}>开始日期</Text>
              <Text style={styles.fieldValue}>
                {rule.startDate ? format(rule.startDate, 'yyyy年MM月dd日') : '请选择'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.inputField} onPress={() => openPicker('endDate')}>
            <View>
              <Text style={styles.fieldLabel}>结束日期</Text>
              <Text style={styles.fieldValue}>
                {rule.endDate ? format(rule.endDate, 'yyyy年MM月dd日') : '请选择'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.inputField} onPress={() => openPicker('startTime')}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>第一天的值班时间</Text>
              <Text style={styles.fieldValue}>{rule.startTime || '请选择'}</Text>
              <Text style={styles.fieldHint}>设置第一组第一天的开始值班时间，系统将自动生成后续班次</Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} style={{ marginLeft: spacing.sm }} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.inputField} onPress={() => openPicker('shiftDuration')}>
            <View>
              <Text style={styles.fieldLabel}>班次时长 (小时)</Text>
              <Text style={styles.fieldValue}>{rule.shiftDuration || 0} 小时</Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.inputField} onPress={() => openPicker('restDuration')}>
            <View>
              <Text style={styles.fieldLabel}>休息时长 (小时)</Text>
              <Text style={styles.fieldValue}>{rule.restDuration || 0} 小时</Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>选择人员 ({selectedCount})</Text>
            <TouchableOpacity onPress={handleSelectAllPersons} style={styles.selectAllButton}>
              <MaterialCommunityIcons
                name={allSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={20}
                color={colors.primary}
              />
              <Text style={styles.selectAllText}>{allSelected ? '取消全选' : '全选'}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.groupHint}>
            系统将自动将选中人员分成5组（每组2人，同性别），每组轮流值班。建议选择10人（5组×2人）。
          </Text>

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
              <Text style={[styles.genderFilterText, filterGender === 'male' && styles.genderFilterTextActive]}>男 ({persons.filter(p => p.gender === 'male').length})</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.genderFilterButton, filterGender === 'female' && styles.genderFilterActive]}
              onPress={() => setFilterGender('female')}
            >
              <MaterialCommunityIcons name="gender-female" size={18} color={filterGender === 'female' ? colors.accent : colors.textSecondary} />
              <Text style={[styles.genderFilterText, filterGender === 'female' && styles.genderFilterTextActive]}>女 ({persons.filter(p => p.gender === 'female').length})</Text>
            </TouchableOpacity>
          </View>

          {/* 显示分组预览 */}
          {selectedCount > 0 && (
            <View style={styles.groupsPreview}>
              <Text style={styles.groupsPreviewTitle}>分组预览（系统自动分配）</Text>
              {(() => {
                const selectedPersons = filteredPersons.filter(p => rule.personIds?.includes(p.id));
                const malePersons = selectedPersons.filter(p => p.gender === 'male');
                const femalePersons = selectedPersons.filter(p => p.gender === 'female');
                const useMale = malePersons.length >= femalePersons.length;
                const selectedGroup = useMale ? malePersons : femalePersons;
                const personsPerGroup = 2;
                const maxGroups = Math.min(5, Math.floor(selectedGroup.length / personsPerGroup));
                
                return Array.from({ length: maxGroups }, (_, i) => {
                  const group: Person[] = [];
                  for (let j = 0; j < personsPerGroup; j++) {
                    const personIndex = (i * personsPerGroup + j) % selectedGroup.length;
                    group.push(selectedGroup[personIndex]);
                  }
                  return group;
                }).map((group, index) => (
                  <View key={index} style={styles.groupCard}>
                    <View style={styles.groupContent}>
                      <View style={styles.groupHeader}>
                        <MaterialCommunityIcons name="account-group" size={14} color={colors.primary} />
                        <Text style={styles.groupNumber}>第{index + 1}组：</Text>
                      </View>
                      <View style={styles.groupPersons}>
                        {group.map((person, pIndex) => (
                          <View key={person.id} style={styles.groupPersonItem}>
                            <Text style={styles.groupPersonSerial}>{person.serialNumber}</Text>
                            <Text style={styles.groupPersonName}>{person.name}</Text>
                            {pIndex < group.length - 1 && <Text style={styles.groupSeparator}>、</Text>}
                          </View>
                        ))}
                      </View>
                    </View>
                  </View>
                ));
              })()}
            </View>
          )}

          <View style={styles.personList}>
            {filteredPersons.map(person => {
              const isSelected = rule.personIds?.includes(person.id);
              const status = statusMap.get(person.id);

              return (
                <TouchableOpacity
                  key={person.id}
                  style={[styles.personItem, isSelected && styles.personItemSelected]}
                  onPress={() => {
                    handleTogglePerson(person.id);
                  }}
                  onPressIn={() => {}}
                  activeOpacity={0.85}
                >
                  <View style={styles.personInfo}>
                    <View style={styles.personHeader}>
                      <Text style={styles.personSerial}>{person.serialNumber}</Text>
                      <Text style={styles.personName}>{person.name}</Text>
                      {renderStatusBadge(status)}
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={isSelected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                    size={20}
                    color={isSelected ? colors.primary : colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}

            {filteredPersons.length === 0 && (
              <View style={styles.emptyPersonsContainer}>
                <MaterialCommunityIcons name="account-off" size={32} color={colors.textSecondary} />
                <Text style={styles.emptyPersonsText}>
                  {persons.length === 0 ? '暂无人员，请先在人员管理中导入。' : `暂无${filterGender === 'male' ? '男' : filterGender === 'female' ? '女' : ''}性人员。`}
                </Text>
              </View>
            )}
          </View>
        </Card>
      </ScrollView>

      <View style={styles.footer}>
        <GradientButton title="确认生成排班" onPress={generateSchedule} style={styles.footerButton} />
      </View>

      <Modal visible={Platform.OS !== 'android' && !!activePicker} transparent animationType="fade" onRequestClose={closePicker}>
        <Pressable
          style={styles.modalOverlay}
          onPress={closePicker}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: Platform.OS === 'web' ? 400 : '100%' }}
          >
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>{pickerTitles[activePicker || 'startDate']}</Text>
              {pickerMode === 'number' ? (
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={tempNumberValue}
                    onValueChange={value => setTempNumberValue(value)}
                    style={styles.numberPicker}
                  >
                    {pickerNumberOptions[activePicker || 'shiftDuration'].map(value => (
                      <Picker.Item key={value} label={`${value} 小时`} value={value} />
                    ))}
                  </Picker>
                </View>
              ) : (
                <View style={styles.pickerContainer}>
                  {Platform.OS === 'web' && (pickerMode === 'date' || pickerMode === 'time') ? (
                    pickerMode === 'date' ? (
                      <WebDateSpinnerPicker
                        value={tempDateValue}
                        onChange={(date) => setTempDateValue(date)}
                      />
                    ) : (
                      <WebDateTimePicker
                        value={tempDateValue}
                        mode="time"
                        onChange={(date) => setTempDateValue(date)}
                      />
                    )
                  ) : (
                    <DateTimePicker
                      value={tempDateValue}
                      mode={pickerMode}
                      display={Platform.OS === 'android' ? 'default' : 'spinner'}
                      onChange={(event, date) => {
                        if (Platform.OS === 'android') {
                          if (event.type === 'set' && date) {
                            setTempDateValue(date);
                          }
                          return;
                        }
                        if (date) setTempDateValue(date);
                      }}
                      themeVariant="dark"
                      locale="zh-CN"
                    />
                  )}
                </View>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalButton} onPress={closePicker}>
                  <Text style={styles.modalButtonCancel}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, styles.modalButtonConfirm]} onPress={confirmPicker}>
                  <Text style={styles.modalButtonConfirmText}>确定</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Toast 提示 */}
      {toastVisible && (
        <View style={styles.toastContainer}>
          <View style={toastType === 'success' ? styles.toastSuccess : styles.toastError}>
            <MaterialCommunityIcons
              name={toastType === 'success' ? 'check-circle' : 'alert-circle'}
              size={20}
              color={toastType === 'success' ? colors.success : colors.error}
            />
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}
    </LinearGradient>
  );
};

type PickerField =
  | 'startDate'
  | 'endDate'
  | 'startTime'
  | 'endTime'
  | 'shiftDuration'
  | 'restDuration';

type PickerMode = 'date' | 'time' | 'number';

const pickerTitles: Record<PickerField, string> = {
  startDate: '选择开始日期',
  endDate: '选择结束日期',
  startTime: '选择第一天的值班时间',
  endTime: '选择每日结束时间',
  shiftDuration: '选择班次时长',
  restDuration: '选择休息时长',
};

const pickerNumberOptions: Record<PickerField, number[]> = {
  startDate: [],
  endDate: [],
  startTime: [],
  endTime: [],
  shiftDuration: Array.from({ length: 12 }, (_, i) => i + 1),
  restDuration: Array.from({ length: 24 }, (_, i) => i + 1),
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: colors.text, fontSize: fontSize.lg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  backButton: { padding: spacing.sm },
  headerPlaceholder: { width: 40 },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: 'bold' },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  card: { padding: spacing.lg, gap: spacing.md },
  cardTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: 'bold' },
  cardSubtitle: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  sectionTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputField: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  fieldLabel: { color: colors.textSecondary, fontSize: fontSize.sm, marginBottom: spacing.xs },
  fieldValue: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  fieldHint: { color: colors.text, opacity: 0.75, fontSize: fontSize.xs, marginTop: spacing.xs, flexWrap: 'wrap', maxWidth: '100%' },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary + '20',
  },
  selectAllText: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '600' },
  personList: { gap: spacing.xs },
  genderFilterContainer: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  genderFilterButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm, borderRadius: borderRadius.md, backgroundColor: colors.card },
  genderFilterActive: { backgroundColor: colors.primary + '30', borderWidth: 1, borderColor: colors.primary },
  genderFilterText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  genderFilterTextActive: { color: colors.text, fontWeight: '700' },
  personItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.background,
    minHeight: 44,
  },
  personItemSelected: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.primary + '20',
  },
  personInfo: { flex: 1 },
  personHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  personSerial: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm, minWidth: 30 },
  personName: { color: colors.text, fontSize: fontSize.md, fontWeight: '600', flex: 1 },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  statusDuty: { backgroundColor: colors.success + '30', color: colors.success },
  statusStandby: { backgroundColor: colors.info + '30', color: colors.info },
  statusRest: { backgroundColor: colors.secondary + '30', color: colors.secondary },
  statusLeave: { backgroundColor: colors.warning + '30', color: colors.warning },
  statusUnknown: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontStyle: 'italic',
  },
  groupHint: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  groupsPreview: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  groupsPreviewTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  groupCard: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  groupContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  groupNumber: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  groupPersons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  groupPersonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  groupPersonSerial: {
    color: colors.primary,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  groupPersonName: {
    color: colors.text,
    fontSize: fontSize.sm,
  },
  groupSeparator: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginHorizontal: 2,
  },
  emptyPersonsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyPersonsText: { color: colors.textSecondary, fontSize: fontSize.sm },
  footer: {
    padding: spacing.lg,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: colors.card + '96',
  },
  footerButton: { marginHorizontal: 0 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 14, 25, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalContent: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    gap: spacing.lg,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 400 : '100%',
    maxHeight: Platform.OS === 'web' ? 500 : '80%',
  },
  pickerContainer: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    maxHeight: 250,
  },
  modalTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  modalButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    backgroundColor: colors.backgroundTertiary,
  },
  modalButtonCancel: { color: colors.textSecondary, fontSize: fontSize.md, fontWeight: '600' },
  modalButtonConfirm: { backgroundColor: colors.primary },
  modalButtonConfirmText: { color: colors.text, fontSize: fontSize.md, fontWeight: '700' },
  numberPicker: { height: 200 },
  toastContainer: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  toastSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.success + '20',
    borderWidth: 1,
    borderColor: colors.success,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    minWidth: 200,
  },
  toastError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.error + '20',
    borderWidth: 1,
    borderColor: colors.error,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    minWidth: 200,
  },
  toastText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
});
