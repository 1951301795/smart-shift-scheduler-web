// 人员管理页面 - 优化布局，不显示删除按钮

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing, fontSize, borderRadius } from '../theme/colors';
import { Card } from '../components/Card';
import { getOrganization, subscribeOrganization } from '../utils/storage';
import { Organization, Person } from '../types';

interface PersonManagementScreenProps {
  route: any;
  navigation: any;
}

export const PersonManagementScreen: React.FC<PersonManagementScreenProps> = ({
  route,
  navigation,
}) => {
  const { orgId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  // 实时订阅组织数据
  useEffect(() => {
    let unsub: undefined | (() => void);
    (async () => {
      try {
        unsub = await subscribeOrganization(orgId, (o) => {
          if (o) setOrg(o);
        });
      } catch (e) {
        // 订阅失败则维持一次性加载
      }
    })();
    return () => { if (unsub) unsub(); };
  }, [orgId]);

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    if (organization) {
      setOrg(organization);
    }
  };

  if (!org) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  // 按序号排序
  const sortedPersons = [...org.persons].sort((a, b) => a.serialNumber - b.serialNumber);

  // 按性别分组
  const malePersons = sortedPersons.filter(p => p.gender === 'male');
  const femalePersons = sortedPersons.filter(p => p.gender === 'female');

  const renderPersonCard = (person: Person) => {
    return (
      <View key={person.id} style={styles.personCard}>
        <View style={styles.personLeft}>
          <View style={[
            styles.serialBadge,
            person.gender === 'male' ? styles.serialBadgeMale : styles.serialBadgeFemale
          ]}>
            <Text style={[
              styles.serialText,
              person.gender === 'male' ? styles.serialTextMale : styles.serialTextFemale
            ]}>
              {person.serialNumber}
            </Text>
          </View>
          <Text style={styles.personName} numberOfLines={1}>
            {person.name}
          </Text>
        </View>
        <View style={[
          styles.genderBadge,
          person.gender === 'male' ? styles.genderBadgeMale : styles.genderBadgeFemale
        ]}>
          <MaterialCommunityIcons
            name={person.gender === 'male' ? 'gender-male' : 'gender-female'}
            size={16}
            color={person.gender === 'male' ? colors.primary : colors.accent}
          />
        </View>
      </View>
    );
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
        <Text style={styles.title}>人员管理</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 统计信息 */}
        <Card gradient style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{sortedPersons.length}</Text>
              <Text style={styles.statLabel}>总人数</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {malePersons.length}
              </Text>
              <Text style={styles.statLabel}>男性</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.accent }]}>
                {femalePersons.length}
              </Text>
              <Text style={styles.statLabel}>女性</Text>
            </View>
          </View>
        </Card>

        {/* 人员列表 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            全部人员 ({sortedPersons.length})
          </Text>
          <Card style={styles.personsCard}>
            {sortedPersons.map(person => renderPersonCard(person))}
          </Card>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  personsCard: {
    padding: spacing.sm,
  },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
  },
  personLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  serialBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serialBadgeMale: {
    backgroundColor: colors.primary + '30',
  },
  serialBadgeFemale: {
    backgroundColor: colors.accent + '30',
  },
  serialText: {
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  serialTextMale: {
    color: colors.primary,
  },
  serialTextFemale: {
    color: colors.accent,
  },
  personName: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    flex: 1,
  },
  genderBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBadgeMale: {
    backgroundColor: colors.primary + '20',
  },
  genderBadgeFemale: {
    backgroundColor: colors.accent + '20',
  },
});

