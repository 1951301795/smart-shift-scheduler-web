// 创建单位界面 - 简化版

import React, { useState } from 'react';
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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { GradientButton } from '../components/GradientButton';
import { Card } from '../components/Card';
import { saveOrganization } from '../utils/storage';
import { Organization, Room, ShiftRule } from '../types';

interface CreateOrganizationScreenProps {
  navigation: any;
}

export const CreateOrganizationScreen: React.FC<CreateOrganizationScreenProps> = ({
  navigation,
}) => {
  const [orgName, setOrgName] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [numRooms, setNumRooms] = useState('1');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!orgName || !secretKey) {
      Alert.alert('提示', '请填写单位名称和密钥');
      return;
    }

    const roomCount = parseInt(numRooms) || 1;

    setLoading(true);

    try {
      // 创建房间
      const rooms: Room[] = [];
      for (let i = 0; i < roomCount; i++) {
        rooms.push({
          id: `room_${i + 1}`,
          name: `${i + 1}号值班室`,
          requiredPersons: 2, // 固定为2人
        });
      }

      // 创建排班规则（固定为2小时值班，8小时休息）
      const shiftRule: ShiftRule = {
        shiftDuration: 2,
        restDuration: 8,
      };

      // 创建组织
      const organization: Organization = {
        id: `org_${Date.now()}`,
        name: orgName.trim(),
        secretKey: secretKey.trim(),
        persons: [], // 初始为空，需要后续导入
        rooms,
        shiftRule,
        leaves: [],
        startDate: new Date(),
      };

      await saveOrganization(organization);
      
      // 显示成功提示并自动返回登录页面
      Alert.alert('成功', `单位"${organization.name}"创建成功！`, [
        {
          text: '确定',
          onPress: () => {
            // 返回登录页面，会自动刷新单位列表
            navigation.navigate('Login');
          },
        },
      ]);
    } catch (error) {
      Alert.alert('错误', '创建失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    icon: string,
    keyboardType: any = 'default',
    secureTextEntry = false
  ) => (
    <Card style={styles.inputCard}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputContainer}>
        <MaterialCommunityIcons
          name={icon as any}
          size={20}
          color={colors.textSecondary}
        />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
        />
      </View>
    </Card>
  );

  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.innerContainer}>
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.title}>创建新单位</Text>
              <View style={styles.placeholder} />
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.sectionTitle}>基本信息</Text>
              {renderInput('单位名称', orgName, setOrgName, '请输入单位名称', 'office-building')}
              {renderInput('单位密钥', secretKey, setSecretKey, '请设置访问密钥', 'key-variant', 'default', true)}

              <Text style={styles.sectionTitle}>值班室配置</Text>
              {renderInput('值班室数量', numRooms, setNumRooms, '例如：1', 'door', 'numeric')}

              <Card gradient style={styles.infoCard}>
                <MaterialCommunityIcons
                  name="information"
                  size={24}
                  color={colors.secondary}
                />
                <View style={styles.infoContent}>
                  <Text style={styles.infoTitle}>排班规则</Text>
                  <Text style={styles.infoText}>
                    • 每个值班室固定2人值班{'\n'}
                    • 值班时长：2小时{'\n'}
                    • 休息时长：8小时{'\n'}
                    • 男女分别排班，按序号轮流{'\n'}
                    • 创建后请导入人员信息（包含序号、姓名、性别）
                  </Text>
                </View>
              </Card>

              <GradientButton
                title="创建单位"
                onPress={handleCreate}
                loading={loading}
                style={styles.createButton}
                icon={
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={20}
                    color={colors.text}
                  />
                }
              />
            </ScrollView>
          </View>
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
  innerContainer: {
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
  placeholder: {
    width: 40,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  inputCard: {
    marginBottom: spacing.md,
  },
  label: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.sm,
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
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  infoText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  createButton: {
    marginTop: spacing.md,
    marginBottom: spacing.xxl,
  },
});
