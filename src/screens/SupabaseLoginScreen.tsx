// Supabase 认证登录界面（邮箱/手机号 OTP）

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { GradientButton } from '../components/GradientButton';
import { Card } from '../components/Card';
import { signInWithEmail, signInWithPhone, verifyOtp, getCurrentUser, onAuthStateChange, AuthUser } from '../services/authService';

interface SupabaseLoginScreenProps {
  navigation: any;
  onLoginSuccess?: (user: AuthUser) => void;
}

export const SupabaseLoginScreen: React.FC<SupabaseLoginScreenProps> = ({ navigation, onLoginSuccess }) => {
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'input' | 'verify'>('input'); // input: 输入邮箱/手机号, verify: 输入验证码
  const [loading, setLoading] = useState(false);
  const [loginType, setLoginType] = useState<'email' | 'phone'>('email');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    // 检查是否已登录
    checkAuthState();

    // 监听认证状态变化
    const { data: { subscription } } = onAuthStateChange((authUser) => {
      setUser(authUser);
      if (authUser && onLoginSuccess) {
        onLoginSuccess(authUser);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const checkAuthState = async () => {
    try {
      const currentUser = await getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        if (onLoginSuccess) {
          onLoginSuccess(currentUser);
        }
      }
    } catch (error) {
      console.error('检查登录状态失败:', error);
    }
  };

  const handleSendOtp = async () => {
    if (!emailOrPhone.trim()) {
      Alert.alert('提示', loginType === 'email' ? '请输入邮箱地址' : '请输入手机号');
      return;
    }

    // 简单验证格式
    if (loginType === 'email' && !emailOrPhone.includes('@')) {
      Alert.alert('提示', '请输入有效的邮箱地址');
      return;
    }

    if (loginType === 'phone' && !emailOrPhone.startsWith('+')) {
      Alert.alert('提示', '手机号请以 + 开头，例如：+8613800138000');
      return;
    }

    setLoading(true);
    try {
      if (loginType === 'email') {
        await signInWithEmail(emailOrPhone.trim());
        Alert.alert('成功', '验证码已发送到您的邮箱，请查收');
      } else {
        await signInWithPhone(emailOrPhone.trim());
        Alert.alert('成功', '验证码已发送到您的手机，请查收');
      }
      setStep('verify');
    } catch (error: any) {
      Alert.alert('错误', error.message || '发送验证码失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      Alert.alert('提示', '请输入验证码');
      return;
    }

    setLoading(true);
    try {
      await verifyOtp(emailOrPhone.trim(), otp.trim(), loginType);
      const currentUser = await getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        Alert.alert('成功', '登录成功！', [
          {
            text: '确定',
            onPress: () => {
              if (onLoginSuccess) {
                onLoginSuccess(currentUser);
              } else {
                // 根据角色跳转
                if (currentUser.profile?.role === 'super_admin' || currentUser.profile?.role === 'manager') {
                  navigation.navigate('AdminPanel');
                } else {
                  navigation.navigate('Main', { storeId: currentUser.profile?.store_id });
                }
              }
            },
          },
        ]);
      }
    } catch (error: any) {
      Alert.alert('错误', error.message || '验证码错误，请重试');
      setOtp('');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = () => {
    setOtp('');
    handleSendOtp();
  };

  const handleBack = () => {
    setStep('input');
    setOtp('');
  };

  // 如果已登录，显示用户信息
  if (user) {
    return (
      <LinearGradient colors={colors.gradients.dark} style={styles.container}>
        <View style={styles.loggedInContainer}>
          <MaterialCommunityIcons name="check-circle" size={64} color={colors.primary} />
          <Text style={styles.loggedInTitle}>已登录</Text>
          <Text style={styles.loggedInSubtitle}>
            {user.email || user.phone || '用户'}
          </Text>
          <Text style={styles.loggedInRole}>
            角色: {user.profile?.role === 'super_admin' ? '超级管理员' : user.profile?.role === 'manager' ? '管理员' : '员工'}
          </Text>
          <GradientButton
            title="进入系统"
            onPress={() => {
              if (onLoginSuccess) {
                onLoginSuccess(user);
              } else {
                if (user.profile?.role === 'super_admin' || user.profile?.role === 'manager') {
                  navigation.navigate('AdminPanel');
                } else {
                  navigation.navigate('Main', { storeId: user.profile?.store_id });
                }
              }
            }}
            style={styles.enterButton}
          />
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Logo和标题 */}
            <View style={styles.header}>
              <View style={styles.logoContainer}>
                <LinearGradient colors={colors.gradients.primary} style={styles.logo}>
                  <MaterialCommunityIcons name="calendar-clock" size={48} color={colors.text} />
                </LinearGradient>
              </View>
              <Text style={styles.title}>智能排班系统</Text>
              <Text style={styles.subtitle}>Smart Shift Scheduler</Text>
            </View>

            {/* 登录方式切换 */}
            {step === 'input' && (
              <Card style={styles.card}>
                <View style={styles.loginTypeContainer}>
                  <TouchableOpacity
                    style={[styles.loginTypeButton, loginType === 'email' && styles.loginTypeButtonActive]}
                    onPress={() => setLoginType('email')}
                  >
                    <MaterialCommunityIcons
                      name="email"
                      size={24}
                      color={loginType === 'email' ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.loginTypeText, loginType === 'email' && styles.loginTypeTextActive]}>
                      邮箱登录
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.loginTypeButton, loginType === 'phone' && styles.loginTypeButtonActive]}
                    onPress={() => setLoginType('phone')}
                  >
                    <MaterialCommunityIcons
                      name="phone"
                      size={24}
                      color={loginType === 'phone' ? colors.primary : colors.textSecondary}
                    />
                    <Text style={[styles.loginTypeText, loginType === 'phone' && styles.loginTypeTextActive]}>
                      手机登录
                    </Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}

            {/* 输入邮箱/手机号 */}
            {step === 'input' && (
              <Card style={styles.card}>
                <Text style={styles.label}>
                  {loginType === 'email' ? '邮箱地址' : '手机号'}
                </Text>
                <View style={styles.inputContainer}>
                  <MaterialCommunityIcons
                    name={loginType === 'email' ? 'email' : 'phone'}
                    size={20}
                    color={colors.textSecondary}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder={loginType === 'email' ? '请输入邮箱地址' : '请输入手机号（+86...）'}
                    placeholderTextColor={colors.textTertiary}
                    value={emailOrPhone}
                    onChangeText={setEmailOrPhone}
                    keyboardType={loginType === 'email' ? 'email-address' : 'phone-pad'}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
                <GradientButton
                  title="发送验证码"
                  onPress={handleSendOtp}
                  loading={loading}
                  style={styles.sendButton}
                />
              </Card>
            )}

            {/* 输入验证码 */}
            {step === 'verify' && (
              <Card style={styles.card}>
                <Text style={styles.label}>验证码</Text>
                <Text style={styles.hint}>
                  验证码已发送到 {loginType === 'email' ? '邮箱' : '手机'}：{emailOrPhone}
                </Text>
                <View style={styles.inputContainer}>
                  <MaterialCommunityIcons name="key-variant" size={20} color={colors.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="请输入6位验证码"
                    placeholderTextColor={colors.textTertiary}
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </View>
                <View style={styles.verifyActions}>
                  <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                    <Text style={styles.backButtonText}>返回</Text>
                  </TouchableOpacity>
                  <GradientButton
                    title="验证登录"
                    onPress={handleVerifyOtp}
                    loading={loading}
                    style={styles.verifyButton}
                  />
                </View>
                <TouchableOpacity onPress={handleResendOtp} style={styles.resendButton}>
                  <Text style={styles.resendText}>重新发送验证码</Text>
                </TouchableOpacity>
              </Card>
            )}

            {/* 提示信息 */}
            <View style={styles.footer}>
              <MaterialCommunityIcons name="information" size={16} color={colors.textTertiary} />
              <Text style={styles.footerText}>
                {loginType === 'email'
                  ? '验证码将发送到您的邮箱'
                  : '验证码将发送到您的手机（需要配置 SMS 提供商）'}
              </Text>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: spacing.xxl * 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoContainer: {
    marginBottom: spacing.lg,
  },
  logo: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.glow,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xxxl,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '300',
  },
  card: {
    marginBottom: spacing.lg,
  },
  label: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
  },
  loginTypeContainer: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  loginTypeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
    gap: spacing.sm,
  },
  loginTypeButtonActive: {
    backgroundColor: colors.primary + '20',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  loginTypeText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  loginTypeTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    paddingVertical: spacing.md,
  },
  sendButton: {
    marginTop: spacing.sm,
  },
  verifyActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  backButton: {
    flex: 1,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
  },
  backButtonText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  verifyButton: {
    flex: 2,
  },
  resendButton: {
    marginTop: spacing.md,
    alignItems: 'center',
  },
  resendText: {
    color: colors.primary,
    fontSize: fontSize.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  footerText: {
    color: colors.textTertiary,
    fontSize: fontSize.sm,
  },
  loggedInContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loggedInTitle: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  loggedInSubtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    marginBottom: spacing.xs,
  },
  loggedInRole: {
    color: colors.textTertiary,
    fontSize: fontSize.sm,
    marginBottom: spacing.xl,
  },
  enterButton: {
    minWidth: 200,
  },
});
