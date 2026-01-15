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
  Pressable,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';

import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import { getOrganization, saveOrganization, subscribeOrganization, deleteOrganization } from '../utils/storage';
import { isOrgAdminLoggedIn, loginOrgAdmin, logoutOrgAdmin } from '../utils/auth';
import { Organization, Person } from '../types';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as XLSX from 'xlsx';

interface SettingsScreenProps {
  route: any;
  navigation: any;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ route, navigation }) => {
  const { orgId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [showEditOrgModal, setShowEditOrgModal] = useState(false);
  const [showAddPersonModal, setShowAddPersonModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [newOrgName, setNewOrgName] = useState('');
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonSerial, setNewPersonSerial] = useState('');
  const [newPersonGender, setNewPersonGender] = useState<'male' | 'female'>('male');

  useEffect(() => {
      loadData();
      checkAdminStatus();
  }, [orgId]);

  // 实时订阅组织数据（云端或本地回退）
  useEffect(() => {
    if (!orgId) return;
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (o) {
            setOrg(o);
            setNewOrgName(o.name);
          } else {
            setOrg(null);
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
  }, [orgId]);

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    setOrg(organization);
    if (organization) {
      setNewOrgName(organization.name);
    }
  };

  const checkAdminStatus = async () => {
      const adminStatus = await isOrgAdminLoggedIn(orgId);
      setIsAdmin(adminStatus);
  };

  const handleAdminLogin = async () => {
    if (!org || !adminPassword.trim()) {
      Alert.alert('错误', '请输入管理员密码');
      return;
    }

    const success = await loginOrgAdmin(orgId, adminPassword);
    if (success) {
      setIsAdmin(true);
      setShowAdminLoginModal(false);
      setAdminPassword('');
      Alert.alert('成功', '管理员登录成功');
    } else {
      Alert.alert('错误', '密码错误');
    }
  };

  const handleAdminLogout = () => {
    console.log('Logout button pressed');
    Alert.alert(
      '确认登出',
      '确定要登出管理员账户吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确认',
          onPress: async () => {
            try {
              console.log('Logging out admin for org:', orgId);
              await logoutOrgAdmin(orgId);
              // 重新检查管理员状态以确保UI更新
              await checkAdminStatus();
              console.log('Admin logged out successfully');
              Alert.alert('成功', '已登出管理员账户');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('错误', '登出时发生错误');
            }
          },
        },
      ]
    );
  };

  const handleDeleteOrg = async () => {
    if (!org) return;
    if (!isAdmin) {
      Alert.alert('权限不足', '只有管理员可以删除单位');
      return;
    }

    Alert.alert(
      '确认删除单位',
      `确定要删除单位“${org.name}”吗？\n\n此操作不可恢复，单位内的房间、人员与排班数据都会被删除。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteOrganization(orgId);
              Alert.alert('成功', '单位已删除');
              navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
            } catch (e) {
              console.error('删除单位失败:', e);
              Alert.alert('错误', '删除单位失败，请重试');
            }
          },
        },
      ]
    );
  };

  const handleUpdateOrgName = async () => {
    if (!org || !newOrgName.trim()) {
      Alert.alert('错误', '请输入有效的单位名称');
      return;
    }

    const updatedOrg: Organization = { ...org, name: newOrgName.trim() };
    await saveOrganization(updatedOrg);
    setOrg(updatedOrg);
    setShowEditOrgModal(false);
    Alert.alert('成功', '单位名称已更新');
  };

  const handleImportPersons = async () => {
    console.log('Import button pressed');
    
    if (!isAdmin) {
      Alert.alert('权限不足', '此功能需要管理员权限');
      return;
    }

    // Web 端：使用原生文件选择并直接用 File API 读取
    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      input.style.display = 'none';
      document.body.appendChild(input);
      
      input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        const file = target.files && target.files[0];
        if (!file) {
          document.body.removeChild(input);
          return;
        }
        try {
          const proceed = typeof window !== 'undefined' && window.confirm(`已选择文件: ${file.name}\n\n确认导入？`);
          if (!proceed) return;
          await processWebFile(file);
        } catch (err) {
          console.error('Web file import failed:', err);
          Alert.alert('导入失败', `读取/解析文件失败：${(err as any).message || err}`);
        } finally {
          document.body.removeChild(input);
        }
      };
      
      input.click();
      return;
    }

    try {
      console.log('Opening document picker...');
      
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.ms-excel', // .xls
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
          'application/excel',
          'application/x-excel',
          'application/x-msexcel'
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      console.log('Document picker result:', result);

      if (!result.canceled) {
        if (result.assets && result.assets.length > 0) {
          const file = result.assets[0];
          console.log('Selected file:', file);
          
          Alert.alert(
            '确认导入',
            `已选择文件: ${file.name}\n\n将导入示例人员数据，确认继续？`,
            [
              { text: '取消', style: 'cancel' },
              { 
                text: '确认导入', 
                onPress: async () => {
                  console.log('User confirmed import');
                  await processImportFile(file);
                }
              },
            ]
          );
        } else {
          console.log('No assets in result');
          Alert.alert('错误', '未找到选择的文件');
        }
      } else {
        console.log('File selection was canceled');
      }
    } catch (error) {
      console.error('Document picker error:', error);
      Alert.alert('错误', `选择文件时出错: ${error.message || error}`);
    }
  };

  // Web 平台文件处理：使用浏览器 File API，避免 DocumentPicker 在 Web 的兼容性问题
  const processWebFile = async (file: File) => {
    try {
      if (!org) {
        Alert.alert('错误', '未找到组织信息');
        return;
      }
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        Alert.alert('错误', 'Excel文件中没有工作表');
        return;
      }
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
      if (!jsonData || jsonData.length === 0) {
        Alert.alert('错误', 'Excel文件为空或格式不正确');
        return;
      }

      // 尝试解析两种列顺序：
      // 1) 姓名 | 性别 | 序号（可无表头）
      // 2) 序号 | 姓名 | 性别（可无表头）
      let startRow = 0;
      let nameIdx = 0, genderIdx = 1, serialIdx = 2;
      const firstRow = (jsonData[0] as any[]).map(c => String(c || '').trim());
      const hasHeader = firstRow.some(c => c.includes('姓名') || c.includes('性别') || c.includes('序号'));
      if (hasHeader) {
        startRow = 1;
        const n = firstRow.findIndex(c => c.includes('姓名'));
        const g = firstRow.findIndex(c => c.includes('性别'));
        const s = firstRow.findIndex(c => c.includes('序号'));
        nameIdx = n >= 0 ? n : 0;
        genderIdx = g >= 0 ? g : 1;
        serialIdx = s >= 0 ? s : 2;
      }

      const tryParse = (nIdx: number, gIdx: number, sIdx: number) => {
        const persons: Person[] = [];
        const ts = Date.now();
        let maxSerialNumber = org.persons.length > 0 ? Math.max(...org.persons.map(p => p.serialNumber)) : 0;
        for (let i = startRow; i < jsonData.length; i++) {
          const row = (jsonData[i] as any[]);
          if (!row || row.length === 0) continue;
          const name = String(row[nIdx] || '').trim();
          const genderStr = String(row[gIdx] || '').trim();
          const serialStr = String(row[sIdx] || '').trim();
          if (!name) continue;
          let gender: 'male' | 'female' | null = null;
          const gl = genderStr.toLowerCase();
          if (genderStr === '男' || gl === 'male' || gl === 'm') gender = 'male';
          if (genderStr === '女' || gl === 'female' || gl === 'f') gender = 'female';
          if (!gender) continue;
          let serialNumber: number;
          if (serialStr && !isNaN(Number(serialStr))) {
            serialNumber = Number(serialStr);
            if (org.persons.some(p => p.serialNumber === serialNumber) || persons.some(p => p.serialNumber === serialNumber)) {
              serialNumber = ++maxSerialNumber;
            }
          } else {
            serialNumber = ++maxSerialNumber;
          }
          persons.push({ id: `person_${ts}_${i}`, name, serialNumber, gender });
          maxSerialNumber = Math.max(maxSerialNumber, serialNumber);
        }
        return persons;
      };

      let importedPersons = tryParse(nameIdx, genderIdx, serialIdx);
      if (!hasHeader) {
        const alt = tryParse(1, 2, 0);
        if (alt.length > importedPersons.length) importedPersons = alt;
      }

      if (importedPersons.length === 0) {
        Alert.alert('错误', '未找到有效的人员数据\n\n请确认表格列顺序为：姓名、性别、序号 或 序号、姓名、性别，并且第一行可为表头');
        return;
      }

      const updatedOrg: Organization = { ...org, persons: [...org.persons, ...importedPersons] };
      await saveOrganization(updatedOrg);
      setOrg(updatedOrg);

      const maleCount = importedPersons.filter(p => p.gender === 'male').length;
      const femaleCount = importedPersons.filter(p => p.gender === 'female').length;
      Alert.alert('导入成功', `已导入 ${importedPersons.length} 名人员\n男性：${maleCount} 人\n女性：${femaleCount} 人`);
    } catch (err) {
      console.error('Web import error:', err);
      Alert.alert('导入失败', `读取/解析文件失败：${(err as any).message || err}`);
    }
  };

  const processImportFile = async (file: any) => {
    try {
      console.log('Processing file:', file);
      
      if (!org) {
        Alert.alert('错误', '未找到组织信息');
        return;
      }

      // 读取文件内容（Base64），直接交给 XLSX 解析，避免 atob 在 RN 环境不可用
      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // 使用 XLSX 解析 Base64
      const workbook = XLSX.read(base64, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        Alert.alert('错误', 'Excel文件中没有工作表');
        return;
      }
      const worksheet = workbook.Sheets[sheetName];

      // 将工作表转换为二维数组
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
      console.log('Excel data rows:', jsonData.length);

      if (!jsonData || jsonData.length === 0) {
        Alert.alert('错误', 'Excel文件为空或格式不正确');
        return;
      }

      // 映射检测：支持两种列顺序（有/无表头）
      let startRow = 0;
      let nameIdx = 0, genderIdx = 1, serialIdx = 2; // 默认姓名-性别-序号
      const firstRow = (jsonData[0] as any[]).map(c => String(c || '').trim());
      const hasHeader = firstRow.some(c => c.includes('姓名') || c.includes('性别') || c.includes('序号'));
      if (hasHeader) {
        startRow = 1;
        nameIdx = Math.max(firstRow.findIndex(c => c.includes('姓名')), 0);
        genderIdx = Math.max(firstRow.findIndex(c => c.includes('性别')), 1);
        serialIdx = firstRow.findIndex(c => c.includes('序号')) >= 0 ? firstRow.findIndex(c => c.includes('序号')) : 2;
      }

      const tryParseWithIndexes = (nIdx: number, gIdx: number, sIdx: number) => {
        const persons: Person[] = [];
        const timestamp = Date.now();
        let maxSerialNumber = org.persons.length > 0 ? Math.max(...org.persons.map(p => p.serialNumber)) : 0;
        for (let i = startRow; i < jsonData.length; i++) {
          const row = (jsonData[i] as any[]);
          if (!row || row.length === 0) continue;

          const name = String(row[nIdx] || '').trim();
          const genderStr = String(row[gIdx] || '').trim();
          const serialStr = String(row[sIdx] || '').trim();

          if (!name) continue;

          // 解析性别
          let gender: 'male' | 'female' | null = null;
          const gLower = genderStr.toLowerCase();
          if (genderStr === '男' || gLower === 'male' || gLower === 'm') gender = 'male';
          if (genderStr === '女' || gLower === 'female' || gLower === 'f') gender = 'female';
          if (!gender) continue;

          // 解析序号
          let serialNumber: number | null = null;
          if (serialStr && !isNaN(Number(serialStr))) {
            serialNumber = Number(serialStr);
            if (org.persons.some(p => p.serialNumber === serialNumber!) || persons.some(p => p.serialNumber === serialNumber!)) {
              serialNumber = ++maxSerialNumber;
            }
          } else {
            serialNumber = ++maxSerialNumber;
          }

          persons.push({ id: `person_${timestamp}_${i}`, name, serialNumber, gender });
          maxSerialNumber = Math.max(maxSerialNumber, serialNumber);
        }
        return persons;
      };

      // 先按检测到/默认的姓名-性别-序号顺序解析
      let importedPersons = tryParseWithIndexes(nameIdx, genderIdx, serialIdx);

      // 如果没有表头且解析数量很少，尝试 序号-姓名-性别 顺序
      if (!hasHeader) {
        const altPersons = tryParseWithIndexes(1, 2, 0);
        if (altPersons.length > importedPersons.length) {
          importedPersons = altPersons;
        }
      }

      if (importedPersons.length === 0) {
        Alert.alert('错误', '未找到有效的人员数据\n\n请确认表格列顺序为：姓名、性别、序号 或 序号、姓名、性别，并且第一行可为表头');
        return;
      }

      // 合并到组织
      const updatedOrg: Organization = {
        ...org,
        persons: [...org.persons, ...importedPersons],
      };

      await saveOrganization(updatedOrg);
      setOrg(updatedOrg);

      const maleCount = importedPersons.filter(p => p.gender === 'male').length;
      const femaleCount = importedPersons.filter(p => p.gender === 'female').length;

      Alert.alert(
        '导入成功',
        `已导入 ${importedPersons.length} 名人员\n男性：${maleCount} 人\n女性：${femaleCount} 人`
      );
    } catch (error) {
      console.error('Import error:', error);
      Alert.alert('导入失败', `导入文件时出错：${(error as any).message || error}`);
    }
  };

  const handleAddPersonManually = async () => {
    if (!org || !newPersonName.trim() || !newPersonSerial.trim()) {
      Alert.alert('错误', '请填写完整的人员信息');
      return;
    }

    // 检查序号是否重复
    const serialNumber = parseInt(newPersonSerial);
    if (isNaN(serialNumber) || org.persons.some(p => p.serialNumber === serialNumber)) {
      Alert.alert('错误', '序号无效或已存在');
      return;
    }

    const newPerson: Person = {
      id: `person_${Date.now()}`,
      name: newPersonName.trim(),
      serialNumber: serialNumber,
      gender: newPersonGender,
    };

    const updatedOrg: Organization = {
      ...org,
      persons: [...org.persons, newPerson],
    };

    await saveOrganization(updatedOrg);
    setOrg(updatedOrg);
    setNewPersonName('');
    setNewPersonSerial('');
    setNewPersonGender('male');
    setShowAddPersonModal(false);
    Alert.alert('成功', '人员添加成功');
  };

  if (!org) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* 导航栏 */}
      <View style={styles.navigationBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>设置</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
        {/* 管理员状态 */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="shield-account" size={24} color={colors.primary} />
            <Text style={styles.sectionTitle}>管理员权限</Text>
          </View>
          
          <View style={styles.adminStatusContainer}>
            <Text style={styles.adminStatusText}>
              当前状态: {isAdmin ? '已登录' : '未登录'}
            </Text>
            <View style={[styles.statusIndicator, { backgroundColor: isAdmin ? colors.success : colors.error }]} />
          </View>

          {isAdmin ? (
            <GradientButton
              title="登出管理员"
              variant="secondary"
              onPress={handleAdminLogout}
              style={styles.actionButton}
            />
          ) : (
            <GradientButton
              title="管理员登录"
              onPress={() => setShowAdminLoginModal(true)}
              style={styles.actionButton}
            />
          )}
        </Card>

        {/* 单位管理 */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="office-building" size={24} color={colors.primary} />
            <Text style={styles.sectionTitle}>单位管理</Text>
          </View>
          
          <View style={styles.orgInfoContainer}>
            <Text style={styles.orgInfoLabel}>当前单位名称:</Text>
            <Text style={styles.orgInfoValue}>{org.name}</Text>
            </View>

          <GradientButton
            title="修改单位名称"
            variant="secondary"
            onPress={() => setShowEditOrgModal(true)}
            style={styles.actionButton}
            disabled={!isAdmin}
          />

          <GradientButton
            title="删除单位"
            variant="secondary"
            onPress={handleDeleteOrg}
            style={styles.actionButton}
            disabled={!isAdmin}
          />
          </Card>

        {/* 人员管理 */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="account-group" size={24} color={colors.primary} />
            <Text style={styles.sectionTitle}>人员管理</Text>
          </View>
          
          <View style={styles.personCountContainer}>
            <Text style={styles.personCountText}>
              当前人员数量: {org.persons.length} 人
            </Text>
            </View>

          <View style={styles.buttonRow}>
            <GradientButton
              title="导入Excel"
              onPress={handleImportPersons}
              style={[styles.actionButton, styles.halfButton]}
              disabled={!isAdmin}
            />
            <GradientButton
              title="手动添加"
              variant="secondary"
              onPress={() => setShowAddPersonModal(true)}
              style={[styles.actionButton, styles.halfButton]}
              disabled={!isAdmin}
            />
          </View>
          
          <GradientButton
            title="管理人员"
            variant="secondary"
            onPress={() => navigation.navigate('PersonManagement', { orgId })}
            style={styles.actionButton}
          />
          </Card>


      </ScrollView>

      {/* 管理员登录模态框 */}
      <Modal visible={showAdminLoginModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowAdminLoginModal(false)}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>管理员登录</Text>
            <TextInput
              style={styles.input}
              placeholder="请输入管理员密码"
              placeholderTextColor={colors.textTertiary}
              value={adminPassword}
              onChangeText={setAdminPassword}
              secureTextEntry
            />
            <GradientButton title="登录" onPress={handleAdminLogin} />
            <GradientButton 
              title="取消" 
              variant="secondary" 
              onPress={() => {
                setShowAdminLoginModal(false);
                setAdminPassword('');
              }} 
              style={{marginTop: spacing.sm}} 
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* 编辑单位名称模态框 */}
      <Modal visible={showEditOrgModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowEditOrgModal(false)}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>修改单位名称</Text>
            <TextInput
              style={styles.input}
              placeholder="请输入新的单位名称"
              placeholderTextColor={colors.textTertiary}
              value={newOrgName}
              onChangeText={setNewOrgName}
            />
            <GradientButton title="确认修改" onPress={handleUpdateOrgName} />
            <GradientButton 
              title="取消" 
              variant="secondary" 
              onPress={() => {
                setShowEditOrgModal(false);
                setNewOrgName(org?.name || '');
              }} 
              style={{marginTop: spacing.sm}} 
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* 手动添加人员模态框 */}
      <Modal visible={showAddPersonModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowAddPersonModal(false)}>
          <Pressable style={styles.modalContent} onPress={e => e.stopPropagation()}>
            <Text style={styles.modalTitle}>手动添加人员</Text>
            
            <TextInput
              style={styles.input}
              placeholder="请输入姓名"
              placeholderTextColor={colors.textTertiary}
              value={newPersonName}
              onChangeText={setNewPersonName}
            />
            
            <TextInput
              style={styles.input}
              placeholder="请输入序号"
              placeholderTextColor={colors.textTertiary}
              value={newPersonSerial}
              onChangeText={setNewPersonSerial}
              keyboardType="numeric"
            />
            
            <View style={styles.genderContainer}>
              <Text style={styles.genderLabel}>性别:</Text>
              <View style={styles.genderButtons}>
                <TouchableOpacity
                  style={[
                    styles.genderButton,
                    newPersonGender === 'male' && styles.genderButtonActive
                  ]}
                  onPress={() => setNewPersonGender('male')}
                >
                  <Text style={[
                    styles.genderButtonText,
                    newPersonGender === 'male' && styles.genderButtonTextActive
                  ]}>男</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.genderButton,
                    newPersonGender === 'female' && styles.genderButtonActive
                  ]}
                  onPress={() => setNewPersonGender('female')}
                >
                  <Text style={[
                    styles.genderButtonText,
                    newPersonGender === 'female' && styles.genderButtonTextActive
                  ]}>女</Text>
                </TouchableOpacity>
              </View>
            </View>
            
            <GradientButton title="确认添加" onPress={handleAddPersonManually} />
            <GradientButton 
              title="取消" 
              variant="secondary" 
              onPress={() => {
                setShowAddPersonModal(false);
                setNewPersonName('');
                setNewPersonSerial('');
                setNewPersonGender('male');
              }} 
              style={{marginTop: spacing.sm}} 
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  navigationBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: Platform.OS === 'ios' ? 44 : spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.backgroundSecondary,
  },
  backButton: {
    padding: spacing.xs,
  },
  navTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text,
  },
  placeholder: {
    width: 40,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
  },
  sectionCard: {
    marginBottom: spacing.lg,
    backgroundColor: colors.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text,
  },
  adminStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  adminStatusText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  actionButton: {
    marginTop: spacing.sm,
  },
  orgInfoContainer: {
    marginBottom: spacing.md,
  },
  orgInfoLabel: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  orgInfoValue: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500',
  },
  personCountContainer: {
    marginBottom: spacing.md,
  },
  personCountText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.backgroundSecondary,
  },
  settingItemText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    padding: spacing.lg,
    paddingBottom: 40,
    ...shadows.large,
  },
  modalTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: spacing.lg,
    color: colors.text,
  },
  input: {
    backgroundColor: colors.backgroundSecondary,
    color: colors.text,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    fontSize: fontSize.md,
  },
  passwordHint: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textAlign: 'center',
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  halfButton: {
    flex: 1,
  },
  genderContainer: {
    marginBottom: spacing.lg,
  },
  genderLabel: {
    fontSize: fontSize.md,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  genderButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  genderButton: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.backgroundSecondary,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
  },
  genderButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  genderButtonText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  genderButtonTextActive: {
    color: '#FFFFFF',
  },
});
