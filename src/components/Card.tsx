// iOS风格卡片组件

import React from 'react';
import { View, StyleSheet, ViewStyle, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, borderRadius, spacing, shadows } from '../theme/colors';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  blur?: boolean; // 磨砂玻璃效果
  elevated?: boolean; // 高级阴影效果
  noPadding?: boolean; // 无内边距
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  blur = false,
  elevated = false,
  noPadding = false,
}) => {
  // 如果启用磨砂玻璃效果
  if (blur && Platform.OS !== 'web') {
    return (
      <View style={[
        styles.container,
        elevated ? shadows.large : shadows.medium,
        style
      ]}>
        <BlurView
          intensity={colors.blur.intensity}
          tint={colors.blur.tint as any}
          style={[styles.blurContainer, !noPadding && styles.padding]}
        >
          {children}
        </BlurView>
      </View>
    );
  }

  // 标准卡片样式
  return (
    <View style={[
      styles.container,
      styles.solid,
      elevated ? shadows.large : shadows.medium,
      !noPadding && styles.padding,
      style
    ]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  solid: {
    backgroundColor: colors.card,
  },
  blurContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
  padding: {
    padding: spacing.md,
  },
});
