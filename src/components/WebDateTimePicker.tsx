// Web端日期时间选择器组件

import React, { useEffect, useRef } from 'react';
import { View, Platform } from 'react-native';
import { colors, spacing, borderRadius } from '../theme/colors';

interface WebDateTimePickerProps {
  value: Date;
  mode: 'date' | 'time';
  onChange: (date: Date) => void;
  locale?: string;
}

export const WebDateTimePicker: React.FC<WebDateTimePickerProps> = ({
  value,
  mode,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (Platform.OS === 'web' && inputRef.current) {
      const input = inputRef.current as any;
      if (mode === 'date') {
        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, '0');
        const day = String(value.getDate()).padStart(2, '0');
        input.value = `${year}-${month}-${day}`;
      } else {
        const hours = String(value.getHours()).padStart(2, '0');
        const minutes = String(value.getMinutes()).padStart(2, '0');
        input.value = `${hours}:${minutes}`;
      }
    }
  }, [value, mode]);

  if (Platform.OS !== 'web') {
    return null;
  }

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      const newDate = new Date(e.target.value);
      // 保持时间不变
      newDate.setHours(value.getHours());
      newDate.setMinutes(value.getMinutes());
      onChange(newDate);
    }
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      const [hours, minutes] = e.target.value.split(':').map(Number);
      const newDate = new Date(value);
      newDate.setHours(hours);
      newDate.setMinutes(minutes);
      onChange(newDate);
    }
  };

  return (
    <View style={{ width: '100%' }}>
      {mode === 'date' ? (
        <input
          ref={inputRef}
          type="date"
          onChange={handleDateChange}
          style={{
            width: '100%',
            padding: spacing.md,
            backgroundColor: colors.backgroundTertiary,
            color: colors.text,
            border: `1px solid ${colors.border}`,
            borderRadius: borderRadius.md,
            fontSize: 16,
            fontFamily: 'inherit',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
      ) : (
        <input
          ref={inputRef}
          type="time"
          onChange={handleTimeChange}
          style={{
            width: '100%',
            padding: spacing.md,
            backgroundColor: colors.backgroundTertiary,
            color: colors.text,
            border: `1px solid ${colors.border}`,
            borderRadius: borderRadius.md,
            fontSize: 16,
            fontFamily: 'inherit',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
      )}
    </View>
  );
};

