// Web端滑动日期选择器组件

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';

interface WebDateSpinnerPickerProps {
  value: Date;
  onChange: (date: Date) => void;
}

export const WebDateSpinnerPicker: React.FC<WebDateSpinnerPickerProps> = ({
  value,
  onChange,
}) => {
  console.log('WebDateSpinnerPicker 渲染, value:', value);
  const [selectedYear, setSelectedYear] = useState(value.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(value.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState(value.getDate());

  // 当外部 value 变化时，同步内部状态
  useEffect(() => {
    console.log('WebDateSpinnerPicker value prop changed:', value);
    const year = value.getFullYear();
    const month = value.getMonth() + 1;
    const day = value.getDate();

    if (year !== selectedYear) {
      console.log(`Syncing year: ${selectedYear} -> ${year}`);
      setSelectedYear(year);
    }
    if (month !== selectedMonth) {
      console.log(`Syncing month: ${selectedMonth} -> ${month}`);
      setSelectedMonth(month);
    }
    if (day !== selectedDay) {
      console.log(`Syncing day: ${selectedDay} -> ${day}`);
      setSelectedDay(day);
    }
  }, [value]);

  useEffect(() => {
    // 确保日期有效（处理月份变化时日期超出范围的情况）
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const validDay = Math.min(selectedDay, daysInMonth);
    if (validDay !== selectedDay) {
      setSelectedDay(validDay);
      return;
    }
    const newDate = new Date(selectedYear, selectedMonth - 1, validDay);
    // 避免循环更新
    const currentTime = value.getTime();
    const newTime = newDate.getTime();
    if (Math.abs(currentTime - newTime) > 1000) { // 允许1秒误差
      onChange(newDate);
    }
  }, [selectedYear, selectedMonth, selectedDay]);

  const yearScrollRef = useRef<ScrollView>(null);
  const monthScrollRef = useRef<ScrollView>(null);
  const dayScrollRef = useRef<ScrollView>(null);

  const years = Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - 5 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // 滚动到选中项
  useEffect(() => {
    const scrollToSelected = (ref: React.RefObject<ScrollView>, selectedIndex: number, items: number[]) => {
      if (ref.current && selectedIndex >= 0 && Platform.OS === 'web') {
        setTimeout(() => {
          const scrollElement = (ref.current as any)?._component || (ref.current as any);
          if (scrollElement) {
            const itemHeight = 44;
            const scrollOffset = selectedIndex * itemHeight - 100;
            if (scrollElement.scrollTo) {
              scrollElement.scrollTo({ top: Math.max(0, scrollOffset), behavior: 'auto' });
            } else if (scrollElement.scrollTop !== undefined) {
              scrollElement.scrollTop = Math.max(0, scrollOffset);
            }
          }
        }, 50);
      }
    };

    scrollToSelected(yearScrollRef, years.indexOf(selectedYear), years);
    scrollToSelected(monthScrollRef, months.indexOf(selectedMonth), months);
    scrollToSelected(dayScrollRef, days.indexOf(selectedDay), days);
  }, [selectedYear, selectedMonth, selectedDay, years, months, days]);

  const renderSpinner = (
    items: number[],
    selected: number,
    onSelect: (value: number) => void,
    label: string,
    scrollRef: React.RefObject<ScrollView>
  ) => {
    return (
      <View style={styles.spinnerContainer}>
        <Text style={styles.spinnerLabel}>{label}</Text>
        <ScrollView
          ref={scrollRef}
          style={styles.spinner}
          contentContainerStyle={styles.spinnerContent}
          showsVerticalScrollIndicator={false}
        >
          {items.map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.spinnerItem,
                selected === item && styles.spinnerItemSelected,
              ]}
              onPress={() => onSelect(item)}
            >
              <Text
                style={[
                  styles.spinnerItemText,
                  selected === item && styles.spinnerItemTextSelected,
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  if (Platform.OS !== 'web') {
    return null;
  }

  return (
    <View style={styles.container}>
      {renderSpinner(years, selectedYear, setSelectedYear, '年', yearScrollRef)}
      {renderSpinner(months, selectedMonth, setSelectedMonth, '月', monthScrollRef)}
      {renderSpinner(days, selectedDay, setSelectedDay, '日', dayScrollRef)}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  spinnerContainer: {
    flex: 1,
    alignItems: 'center',
  },
  spinnerLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.xs,
    fontWeight: '600',
  },
  spinner: {
    maxHeight: 200,
    width: '100%',
  },
  spinnerContent: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  spinnerItem: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    minWidth: 60,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
    marginVertical: 2,
  },
  spinnerItemSelected: {
    backgroundColor: colors.primary + '30',
  },
  spinnerItemText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
  },
  spinnerItemTextSelected: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
});

