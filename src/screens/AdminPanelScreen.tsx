// 管理员面板 - 管理所有单位

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  RefreshControl,
  Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import {
  loadOrganizations,
  deleteOrganization,
  updateOrganizationSecretKey,
  updateAdminPassword,
  subscribeOrganization,
} from '../utils/storage';
import { Organization } from '../types';

interface AdminPanelScreenProps {
  navigation: any;
}

export const AdminPanelScreen: React.FC<AdminPanelScreenProps> = ({ navigation }) => {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [adminPasswordModalVisible, setAdminPasswordModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [toastMessage, setToastMessage] = useState('');
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [newSecretKey, setNewSecretKey] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  // 实时订阅所有组织数据变化
  useEffect(() => {
    const subscriptions: (() => void)[] = [];
    let isMounted = true;
    
    const setupSubscriptions = async () => {
      // 先加载一次获取所有组织
      const orgs = await loadOrganizations();
      if (!isMounted) return;
      
      const orgIds = new Set<string>();
      for (const org of orgs) {
        if (orgIds.has(org.id)) continue; // 避免重复订阅
        orgIds.add(org.id);
        
        try {
          const unsub = await subscribeOrganization(org.id, (updatedOrg) => {
            if (!isMounted) return;
            if (updatedOrg) {
              // 更新对应的组织
              setOrganizations(prev => {
                const index = prev.findIndex(o => o.id === org.id);
                if (index !== -1) {
                  const updated = [...prev];
                  updated[index] = updatedOrg;
                  return updated;
                }
                // 如果是新组织，添加到列表
                return [...prev, updatedOrg];
              });
            } else {
              // 组织被删除
              setOrganizations(prev => prev.filter(o => o.id !== org.id));
            }
          });
          subscriptions.push(unsub);
        } catch (e) {
          if (isMounted) {
            console.warn(`订阅组织 ${org.id} 失败:`, e);
          }
        }
      }
    };

    setupSubscriptions();

    return () => {
      isMounted = false;
      subscriptions.forEach(unsub => unsub());
    };
  }, []); // 只在组件挂载时设置一次订阅

  const loadData = async () => {
    setRefreshing(true);
    const orgs = await loadOrganizations();
    setOrganizations(orgs);
    setRefreshing(false);
  };

  const handleDeleteOrg = (org: Organization) => {
    setSelectedOrg(org);
    setDeleteModalVisible(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedOrg) return;
    
    const orgName = selectedOrg.name;
    try {
      await deleteOrganization(selectedOrg.id);
      // 先刷新数据，再关闭弹窗，避免渲染冲突
      await loadData();
      setDeleteModalVisible(false);
      setSelectedOrg(null);

      setToastMessage(`单位"${orgName}"已删除`);
      setToastType('success');
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
    } catch (error) {
      setDeleteModalVisible(false);
      setSelectedOrg(null);
      setTimeout(() => {
        setToastMessage('删除失败，请重试');
        setToastType('error');
        setToastVisible(true);
        setTimeout(() => setToastVisible(false), 2000);
      }, 500);
    }
  };

  const handleEditSecretKey = (org: Organization) => {
    setSelectedOrg(org);
    setNewSecretKey('');
    setEditModalVisible(true);
  };

  const handleSaveSecretKey = async () => {
    if (!selectedOrg || !newSecretKey.trim()) {
      setToastMessage('请输入新密钥');
      setToastType('error');
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
      return;
    }

    try {
      await updateOrganizationSecretKey(selectedOrg.id, newSecretKey);
      const orgName = selectedOrg.name;
      setEditModalVisible(false);
      setSelectedOrg(null);
      setNewSecretKey('');
      await loadData();
      setTimeout(() => {
        setToastMessage(`单位"${orgName}"的密钥已更新`);
        setToastType('success');
        setToastVisible(true);
        setTimeout(() => setToastVisible(false), 2000);
      }, 500);
    } catch (error) {
      setEditModalVisible(false);
      setSelectedOrg(null);
      setNewSecretKey('');
      setTimeout(() => {
        setToastMessage('更新失败，请重试');
        setToastType('error');
        setToastVisible(true);
        setTimeout(() => setToastVisible(false), 2000);
      }, 500);
    }
  };

  const handleChangeAdminPassword = () => {
    setNewAdminPassword('');
    setConfirmAdminPassword('');
    setAdminPasswordModalVisible(true);
  };

  const handleSaveAdminPassword = async () => {
    if (!newAdminPassword.trim()) {
      setToastMessage('请输入新密码');
      setToastType('error');
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
      return;
    }

    if (newAdminPassword !== confirmAdminPassword) {
      setToastMessage('两次输入的密码不一致');
      setToastType('error');
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
      return;
    }

    try {
      await updateAdminPassword(newAdminPassword);
      setAdminPasswordModalVisible(false);
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setTimeout(() => {
        setToastMessage('管理员密码已更新');
        setToastType('success');
        setToastVisible(true);
        setTimeout(() => setToastVisible(false), 2000);
      }, 500);
    } catch (error) {
      setAdminPasswordModalVisible(false);
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setTimeout(() => {
        setToastMessage('更新失败，请重试');
        setToastType('error');
        setToastVisible(true);
        setTimeout(() => setToastVisible(false), 2000);
      }, 500);
    }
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
        <Text style={styles.title}>管理员面板</Text>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={loadData}
        >
          <MaterialCommunityIcons name="refresh" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadData}
            tintColor={colors.primary}
          />
        }
      >
        {/* 统计信息 */}
        <Card gradient style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{organizations.length}</Text>
              <Text style={styles.statLabel}>单位总数</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {organizations.reduce((sum, org) => sum + org.persons.length, 0)}
              </Text>
              <Text style={styles.statLabel}>总人数</Text>
            </View>
          </View>
        </Card>

        {/* 管理员设置 */}
        <Card style={styles.settingsCard}>
          <Text style={styles.sectionTitle}>管理员设置</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={handleChangeAdminPassword}
          >
            <MaterialCommunityIcons name="key-variant" size={24} color={colors.primary} />
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>修改管理员密码</Text>
              <Text style={styles.settingDesc}>更改管理员登录密码</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </Card>

        {/* 单位列表 */}
        <Text style={styles.sectionTitle}>单位管理</Text>
        {organizations.length === 0 ? (
          <Card style={styles.emptyCard}>
            <MaterialCommunityIcons name="office-building-off" size={48} color={colors.textSecondary} />
            <Text style={styles.emptyText}>暂无单位</Text>
          </Card>
        ) : (
          organizations.map((org) => (
            <Card key={org.id} style={styles.orgCard}>
              <View style={styles.orgHeader}>
                <View style={styles.orgInfo}>
                  <MaterialCommunityIcons name="office-building" size={32} color={colors.primary} />
                  <View style={styles.orgDetails}>
                    <Text style={styles.orgName}>{org.name}</Text>
                    <Text style={styles.orgMeta}>
                      {org.rooms.length} 个房间 · {org.persons.length} 人
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.orgActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => handleEditSecretKey(org)}
                >
                  <MaterialCommunityIcons name="key-variant" size={18} color={colors.accent} />
                  <Text style={[styles.actionText, { color: colors.accent }]}>修改密钥</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.deleteButton]}
                  onPress={() => handleDeleteOrg(org)}
                >
                  <MaterialCommunityIcons name="delete" size={18} color={colors.error} />
                  <Text style={[styles.actionText, { color: colors.error }]}>删除</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* 修改单位密钥弹窗 */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditModalVisible(false);
          setSelectedOrg(null);
          setNewSecretKey('');
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            setEditModalVisible(false);
            setSelectedOrg(null);
            setNewSecretKey('');
          }}
        >
          <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>修改单位密钥</Text>
              <Text style={styles.modalSubtitle}>
                单位：{selectedOrg?.name}
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder="请输入新密钥"
                placeholderTextColor={colors.textTertiary}
                value={newSecretKey}
                onChangeText={setNewSecretKey}
                secureTextEntry
                autoFocus
              />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => {
                  setEditModalVisible(false);
                  setSelectedOrg(null);
                  setNewSecretKey('');
                }}
              >
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalConfirmButton]}
                onPress={handleSaveSecretKey}
              >
                <Text style={styles.modalConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* 修改管理员密码弹窗 */}
      <Modal
        visible={adminPasswordModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setAdminPasswordModalVisible(false);
          setNewAdminPassword('');
          setConfirmAdminPassword('');
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            setAdminPasswordModalVisible(false);
            setNewAdminPassword('');
            setConfirmAdminPassword('');
          }}
        >
          <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>修改管理员密码</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="请输入新密码"
              placeholderTextColor={colors.textTertiary}
              value={newAdminPassword}
              onChangeText={setNewAdminPassword}
              secureTextEntry
              autoFocus
            />
            <TextInput
              style={styles.modalInput}
              placeholder="请确认新密码"
              placeholderTextColor={colors.textTertiary}
              value={confirmAdminPassword}
              onChangeText={setConfirmAdminPassword}
              secureTextEntry
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => {
                  setAdminPasswordModalVisible(false);
                  setNewAdminPassword('');
                  setConfirmAdminPassword('');
                }}
              >
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalConfirmButton]}
                onPress={handleSaveAdminPassword}
              >
                <Text style={styles.modalConfirmText}>确定</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* 删除确认弹窗 */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setDeleteModalVisible(false);
          setSelectedOrg(null);
        }}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            setDeleteModalVisible(false);
            setSelectedOrg(null);
          }}
        >
          <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>确认删除</Text>
              <Text style={styles.modalSubtitle}>
                确定要删除单位"{selectedOrg?.name}"吗？{'\n'}此操作不可恢复！
              </Text>
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.modalButton}
                  onPress={() => {
                    setDeleteModalVisible(false);
                    setSelectedOrg(null);
                  }}
                >
                  <Text style={styles.modalCancelText}>取消</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.modalDeleteButton]}
                  onPress={handleConfirmDelete}
                >
                  <Text style={[styles.modalConfirmText, { color: colors.error }]}>删除</Text>
                </TouchableOpacity>
              </View>
            </View>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  backButton: {
    padding: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  refreshButton: {
    padding: spacing.sm,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  statsCard: {
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: '700',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
  settingsCard: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  settingDesc: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    marginTop: spacing.md,
  },
  orgCard: {
    marginBottom: spacing.md,
  },
  orgHeader: {
    marginBottom: spacing.md,
  },
  orgInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  orgDetails: {
    flex: 1,
  },
  orgName: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  orgMeta: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  orgActions: {
    flexDirection: 'row',
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
  },
  deleteButton: {
    backgroundColor: colors.error + '20',
  },
  actionText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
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
    marginBottom: spacing.md,
    fontSize: fontSize.md,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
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
  modalDeleteButton: {
    backgroundColor: colors.error + '30',
    borderWidth: 1,
    borderColor: colors.error,
  },
  modalCancelText: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  modalConfirmText: {
    color: colors.text,
    fontWeight: '700',
  },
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

