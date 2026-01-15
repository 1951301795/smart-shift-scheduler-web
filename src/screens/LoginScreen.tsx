// 登录界面 - 选择单位并验证密钥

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
  Modal,
  Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { GradientButton } from '../components/GradientButton';
import { Card } from '../components/Card';
import { loadOrganizations, verifyOrganizationKey, verifyAdminPassword } from '../utils/storage';
import { Organization } from '../types';

interface LoginScreenProps {
  navigation: any;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [secretKey, setSecretKey] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [adminModalVisible, setAdminModalVisible] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [hasRealtimeOrgs, setHasRealtimeOrgs] = useState(false);

  useEffect(() => {
    loadOrgs();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadOrgs();
    });
    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    let unsub: undefined | (() => void);
    let cancelled = false;
    let pollTimer: any;

    (async () => {
      try {
        const ENV = (typeof process !== 'undefined' && (process as any).env) || ({} as any);
        const provider = (ENV.EXPO_PUBLIC_PROVIDER || '').toString().toLowerCase();
        if (provider !== 'supabase') return;

        const { subscribeOrganizationsSupabase, listOrganizationsSupabase } = await import('../utils/cloud-supabase');

        // 轮询兜底：即使 Realtime 不可用，也能在几秒内同步到最新单位列表
        pollTimer = setInterval(async () => {
          try {
            const orgs = await listOrganizationsSupabase();
            if (!cancelled) setOrganizations(orgs);
          } catch {
            // ignore
          }
        }, 5000);

        unsub = await subscribeOrganizationsSupabase((orgs) => {
          if (cancelled) return;
          setOrganizations(orgs);
          setHasRealtimeOrgs(true);
        });
      } catch {
        // 订阅失败则靠 focus 刷新 + 轮询兜底
      }
    })();

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (unsub) unsub();
    };
  }, []);

  const loadOrgs = async () => {
    const orgs = await loadOrganizations();
    setOrganizations(orgs);
  };

  const handleLogin = async () => {
    if (!selectedOrgId) {
      Alert.alert('提示', '请选择单位');
      return;
    }

    if (!secretKey) {
      Alert.alert('提示', '请输入密钥');
      return;
    }

    setLoading(true);
    const isValid = await verifyOrganizationKey(selectedOrgId, secretKey.trim());
    setLoading(false);

    if (isValid) {
      navigation.navigate('Main', { orgId: selectedOrgId });
    } else {
      Alert.alert('错误', '密钥错误，请重试');
      setSecretKey('');
    }
  };

  const handleCreateOrg = () => {
    navigation.navigate('CreateOrganization');
  };

  const handleAdminLogin = () => {
    setAdminPassword('');
    setAdminModalVisible(true);
  };

  const handleAdminLoginConfirm = async () => {
    if (!adminPassword.trim()) {
      Alert.alert('提示', '请输入管理员密码');
      return;
    }
    const isValid = await verifyAdminPassword(adminPassword);
    if (isValid) {
      setAdminModalVisible(false);
      setAdminPassword('');
      navigation.navigate('AdminPanel');
    } else {
      Alert.alert('错误', '管理员密码错误');
      setAdminPassword('');
    }
  };

  return (
    <LinearGradient
      colors={colors.gradients.dark}
      style={styles.container}
    >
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
            <LinearGradient
              colors={colors.gradients.primary}
              style={styles.logo}
            >
              <MaterialCommunityIcons
                name="calendar-clock"
                size={48}
                color={colors.text}
              />
            </LinearGradient>
          </View>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>智能排班系统</Text>
          <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>Smart Shift Scheduler</Text>
        </View>

        {/* 单位选择 */}
        <Card style={styles.card}>
          <Text style={styles.label}>选择单位</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.orgList}
          >
            {organizations.map((org) => (
              <TouchableOpacity
                key={org.id}
                onPress={() => setSelectedOrgId(org.id)}
                style={[
                  styles.orgItem,
                  selectedOrgId === org.id && styles.orgItemSelected,
                ]}
              >
                <MaterialCommunityIcons
                  name="office-building"
                  size={32}
                  color={selectedOrgId === org.id ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.orgName,
                    selectedOrgId === org.id && styles.orgNameSelected,
                  ]}
                >
                  {org.name}
                </Text>
              </TouchableOpacity>
            ))}
            
            <TouchableOpacity
              onPress={handleCreateOrg}
              style={[styles.orgItem, styles.addOrgItem]}
            >
              <MaterialCommunityIcons
                name="plus-circle"
                size={32}
                color={colors.primary}
              />
              <Text style={styles.addOrgText}>新建单位</Text>
            </TouchableOpacity>
          </ScrollView>
        </Card>

        {/* 密钥输入 */}
        {selectedOrgId && (
          <Card style={styles.card}>
            <Text style={styles.label}>输入密钥</Text>
            <View style={styles.inputContainer}>
              <MaterialCommunityIcons
                name="key-variant"
                size={20}
                color={colors.textSecondary}
              />
              <TextInput
                style={styles.input}
                placeholder="请输入单位密钥"
                placeholderTextColor={colors.textTertiary}
                value={secretKey}
                onChangeText={setSecretKey}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>
          </Card>
        )}

        {/* 登录按钮 */}
        {selectedOrgId && secretKey && (
          <GradientButton
            title="进入系统"
            onPress={handleLogin}
            loading={loading}
            style={styles.loginButton}
            icon={
              <MaterialCommunityIcons
                name="login"
                size={20}
                color={colors.text}
              />
            }
          />
        )}

        {/* 提示信息 */}
        <View style={styles.footer}>
          <MaterialCommunityIcons
            name="information"
            size={16}
            color={colors.textTertiary}
          />
          <Text style={styles.footerText}>
            请联系管理员获取单位密钥
          </Text>
        </View>

        {/* 管理员入口 */}
        <TouchableOpacity onPress={handleAdminLogin} style={styles.adminButton}>
          <MaterialCommunityIcons
            name="shield-account"
            size={20}
            color={colors.textSecondary}
          />
          <Text style={styles.adminText}>管理员入口</Text>
        </TouchableOpacity>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* 管理员登录弹窗 */}
      <Modal
        visible={adminModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAdminModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setAdminModalVisible(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>管理员登录</Text>
            <Text style={styles.modalSubtitle}>请输入管理员密码</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="管理员密码"
              placeholderTextColor={colors.textTertiary}
              value={adminPassword}
              onChangeText={setAdminPassword}
              secureTextEntry
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => {
                  setAdminModalVisible(false);
                  setAdminPassword('');
                }}
              >
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalConfirmButton]}
                onPress={handleAdminLoginConfirm}
              >
                <Text style={styles.modalConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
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
    flexShrink: 1,
    width: '100%',
    textAlign: 'center',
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
  orgList: {
    flexDirection: 'row',
  },
  orgItem: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    marginRight: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
    minWidth: 100,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  orgItemSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '20',
  },
  orgName: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  orgNameSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  addOrgItem: {
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  addOrgText: {
    color: colors.primary,
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.md,
    paddingVertical: spacing.md,
  },
  loginButton: {
    marginBottom: spacing.lg,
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
  adminButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  adminText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalContent: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
  },
  modalTitle: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  modalSubtitle: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.lg,
  },
  modalInput: {
    backgroundColor: colors.backgroundTertiary,
    color: colors.text,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    fontSize: fontSize.md,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  modalButton: {
    flex: 1,
    padding: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
  },
  modalConfirmButton: {
    backgroundColor: colors.primary,
  },
  modalCancelText: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  modalConfirmText: {
    color: colors.text,
    fontWeight: '700',
  },
});

