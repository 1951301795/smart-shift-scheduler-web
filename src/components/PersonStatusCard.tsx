// 人员状态卡片组件 - 支持批量选择

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Card } from './Card';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Person, PersonStatus, Organization } from '../types';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { format } from 'date-fns';

interface PersonStatusCardProps {
  person: Person;
  status: PersonStatus;
  org: Organization;
  onPress?: () => void;
  onDelete?: (personId: string) => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (personId: string) => void;
  onEditRestDay?: (personId: string) => void; // 新增：编辑休息天数回调
}

export const PersonStatusCard: React.FC<PersonStatusCardProps> = ({
  person,
  status,
  org,
  onPress,
  onDelete,
  isSelectionMode = false,
  isSelected = false,
  onSelectionChange,
  onEditRestDay,
}) => {
  const getStatusInfo = () => {
    if (status.isOnLeave) return { icon: 'beach' as const, label: '请假中', color: colors.warning, bgColor: colors.warning + '20' }; // 橙色
    if (status.isOnDuty) return { icon: 'shield-account' as const, label: `值班中 (第${status.dutyDay || 1}天)`, color: colors.success, bgColor: colors.success + '20' }; // 绿色
    if (status.hasUpcomingShiftToday) {
      return { icon: 'timer-sand' as const, label: `值班待班 (第${status.dutyDay || 1}天)`, color: colors.info, bgColor: colors.info + '20' }; // 蓝色
    }
    return { icon: 'sleep' as const, label: `休息 (第${status.restDay || 1}天)`, color: colors.textSecondary, bgColor: colors.textSecondary + '20' }; // 灰色
  };

  const statusInfo = getStatusInfo();

  const handleDelete = () => {
    Alert.alert('确认删除', `确定要删除人员 "${person.name}" 吗？`, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: () => onDelete && onDelete(person.id) },
    ]);
  };

  const handleCardPress = () => {
    if (isSelectionMode) {
      onSelectionChange && onSelectionChange(person.id);
    } else {
      onPress && onPress();
    }
  };

  return (
    <TouchableOpacity onPress={handleCardPress} activeOpacity={0.8}>
      <Card gradient glow={status.isOnDuty} style={isSelected && styles.selectedCard}>
        <View style={styles.container}>
          {isSelectionMode && (
            <View style={styles.checkboxContainer}>
              <MaterialCommunityIcons 
                name={isSelected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                size={20} 
                color={isSelected ? colors.primary : colors.textSecondary} 
              />
            </View>
          )}

          <View style={styles.header}>
            <View style={styles.serialNumberContainer}>
              <Text style={styles.serialNumber}>{person.serialNumber}</Text>
            </View>
            <View style={styles.nameContainer}>
              <Text style={styles.name} numberOfLines={1}>
                {person.name}
              </Text>
              {!isSelectionMode && status.isOnDuty && status.currentShiftStartTime && status.currentShiftEndTime && (
                <View style={styles.shiftTimeContainer}>
                  <MaterialCommunityIcons name="clock-outline" size={12} color={statusInfo.color} />
                  <Text style={[styles.shiftTimeText, { color: statusInfo.color }]}>
                    {format(status.currentShiftStartTime, 'HH:mm')}-{format(status.currentShiftEndTime, 'HH:mm')}
                  </Text>
                </View>
              )}
            </View>
            <TouchableOpacity 
              style={[styles.statusBadge, { backgroundColor: statusInfo.bgColor }]} 
              onPress={() => statusInfo.icon === 'sleep' && onEditRestDay && !isSelectionMode && onEditRestDay(person.id)}
              disabled={!onEditRestDay || statusInfo.icon !== 'sleep' || isSelectionMode}
            >
              <MaterialCommunityIcons name={statusInfo.icon} size={12} color={statusInfo.color} />
              <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
              {statusInfo.icon === 'sleep' && !isSelectionMode && onEditRestDay && (
                <MaterialCommunityIcons name="pencil-outline" size={12} color={colors.textSecondary} style={{ marginLeft: 4 }} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Card>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { 
    padding: spacing.xs,
    paddingHorizontal: spacing.sm,
    minHeight: 48,
  },
  selectedCard: { borderColor: colors.primary, borderWidth: 2 },
  checkboxContainer: { 
    position: 'absolute', 
    top: spacing.xs, 
    right: spacing.xs, 
    zIndex: 1,
    padding: spacing.xs,
  },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  serialNumberContainer: { 
    width: 24, 
    height: 24, 
    borderRadius: 12, 
    backgroundColor: colors.primary + '30', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  serialNumber: { color: colors.primary, fontSize: fontSize.xs, fontWeight: '700' },
  nameContainer: { flex: 1 },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  shiftTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  shiftTimeText: {
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
  statusBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 4, 
    paddingHorizontal: spacing.xs, 
    paddingVertical: 2, 
    borderRadius: borderRadius.sm 
  },
  statusText: { fontSize: fontSize.xs, fontWeight: '600' },
});
