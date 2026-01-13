// iOS-style Theme Configuration

export const colors = {
  // 主色调 - iOS 蓝
  primary: '#007AFF', // Apple's standard blue
  primaryDark: '#0056B3',
  primaryLight: '#58AFFF',
  
  // 辅助色
  secondary: '#FF9500', // iOS Orange
  accent: '#FF2D55', // iOS Pink/Red
  success: '#34C759', // iOS Green
  warning: '#FFCC00', // iOS Yellow
  error: '#FF3B30', // iOS Red
  info: '#007AFF', // Same as primary for info
  
  // 背景色 - iOS 系统灰色
  background: '#F2F2F7', // System Gray 6
  backgroundSecondary: '#E5E5EA', // System Gray 5
  backgroundTertiary: '#D1D1D6', // System Gray 4
  
  // 卡片和表面 - 分组背景
  card: '#FFFFFF', // Primary Grouped Background
  cardHover: '#F2F2F7',
  surface: '#FFFFFF', // Similar to card
  
  // 文字颜色 - iOS 标准
  text: '#000000', // Black (for high contrast)
  textSecondary: '#8E8E93', // Gray (secondary labels)
  textTertiary: '#C7C7CC', // Gray (tertiary labels)
  textDisabled: '#D1D1D6', // System Gray 4 (disabled text)
  
  // 边框和分隔线
  border: '#C7C7CC', // Separator
  borderLight: '#D1D1D6',
  
  // 组别颜色 (Vibrant iOS colors)
  groupColors: [
    '#007AFF', // Blue
    '#AF52DE', // Purple
    '#34C759', // Green
    '#FF9500', // Orange
    '#FF3B30', // Red
    '#FF2D55', // Pink
    '#5AC8FA', // Teal
    '#5856D6', // Indigo
  ],
  
  // 渐变色 (Subtle gradients)
  gradients: {
    primary: ['#007AFF', '#58AFFF'],
    secondary: ['#FF9500', '#FFB95A'],
    accent: ['#FF2D55', '#FF6F8A'],
    dark: ['#F2F2F7', '#E5E5EA'],
    card: ['#FFFFFF', '#F2F2F7'],
  },
  
  // 状态颜色
  status: {
    onDuty: '#34C759',
    resting: '#8E8E93',
    onLeave: '#FF9500',
    upcoming: '#007AFF',
  },
  
  // 透明和模糊效果
  overlay: 'rgba(0, 0, 0, 0.4)',
  overlayLight: 'rgba(0, 0, 0, 0.2)',
  shadow: 'rgba(0, 0, 0, 0.1)',
  blur: {
    intensity: 80,
    tint: 'light',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const borderRadius = {
  sm: 8,      // Small elements, tags
  md: 12,     // Standard cards, buttons
  lg: 20,     // Larger pop-ups, modals
  xl: 24,
  round: 999, // Circular elements
};

export const fontSize = {
  xs: 12,   // Caption
  sm: 15,   // Footnote
  md: 17,   // Body
  lg: 20,   // Title 3
  xl: 28,   // Title 1
  xxl: 34,  // Large Title
  xxxl: 48,
};

export const shadows = {
  small: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  glow: {
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
};
