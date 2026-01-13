// 示例数据生成器 - 用于演示和测试

import { Organization, Group, Person, Room, ShiftRule } from '../types';
import { colors } from '../theme/colors';

/**
 * 生成示例单位数据
 */
export function generateSampleOrganization(
  name: string = '示例消防大队',
  secretKey: string = '123456'
): Organization {
  // 创建3个组
  const groups: Group[] = [
    {
      id: 'group_a',
      name: 'A组',
      color: colors.groupColors[0],
      personIds: [],
    },
    {
      id: 'group_b',
      name: 'B组',
      color: colors.groupColors[1],
      personIds: [],
    },
    {
      id: 'group_c',
      name: 'C组',
      color: colors.groupColors[2],
      personIds: [],
    },
  ];

  // 不创建任何假人员数据
  const persons: Person[] = [];

  // 创建房间
  const rooms: Room[] = [
    {
      id: 'room_1',
      name: '1号值班室',
      requiredPersons: 10,
      activeGroupIds: ['group_a', 'group_b'],
    },
  ];

  // 排班规则
  const shiftRule: ShiftRule = {
    shiftDuration: 2,
    restDuration: 8,
    rotationDays: 5,
  };

  // 创建组织
  const organization: Organization = {
    id: `org_${Date.now()}`,
    name,
    secretKey,
    groups,
    persons,
    rooms,
    shiftRule,
    leaves: [],
    rotationHistory: [],
    startDate: new Date(),
  };

  return organization;
}

/**
 * 生成多个示例单位
 */
export function generateMultipleSampleOrganizations(): Organization[] {
  return [
    generateSampleOrganization('消防大队', '123456'),
    generateSampleOrganization('医院急诊科', 'hospital2024'),
    generateSampleOrganization('保安队', 'security888'),
  ];
}

/**
 * 生成随机人员名字
 */
export function generateRandomName(): string {
  const surnames = ['张', '李', '王', '刘', '陈', '杨', '赵', '黄', '周', '吴'];
  const names = ['伟', '强', '磊', '洋', '明', '军', '杰', '涛', '鹏', '浩', '宇', '峰', '亮', '超', '斌'];
  
  const surname = surnames[Math.floor(Math.random() * surnames.length)];
  const name = names[Math.floor(Math.random() * names.length)];
  
  return surname + name;
}

/**
 * 生成随机电话号码
 */
export function generateRandomPhone(): string {
  const prefixes = ['138', '139', '158', '159', '188', '189'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const number = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
  
  return prefix + number;
}

