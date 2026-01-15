// 数据类型定义

export interface Person {
  id: string;
  name: string;
  serialNumber: number;
  gender: 'male' | 'female';
  phone?: string;
  avatar?: string;
  customRestStartDate?: Date; // 手动设置的休息起始日期
}

export interface Room {
  id: string;
  name: string;
  requiredPersons: number; // 每个班次需要的人数
}

// 自定义排班规则
export interface CustomShiftRule {
  startDate: Date; // 排班开始日期
  endDate: Date;   // 排班结束日期
  startTime: string; // 每日排班开始时间 (HH:mm)
  endTime: string;   // 每日排班结束时间 (HH:mm)
  shiftDuration: number; // 每个班次的时长（小时）
  restDuration: number;  // 每个班次后的休息时长（小时）
  personIds: string[];   // 参与此排班的人员ID列表
}

// 房间的排班计划
export interface RoomSchedule {
  roomId: string;
  rule: CustomShiftRule;
  shifts: ShiftSlot[]; // 生成的班次
}

export interface Leave {
  id: string;
  personId: string;
  startDate: Date;
  endDate: Date;
  type: 'leave' | 'transfer';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
}

export interface PersonStatus {
  personId: string;
  isOnDuty: boolean;
  isResting: boolean;
  isOnLeave: boolean;
  isOnTransfer?: boolean;
  hasUpcomingShiftToday?: boolean; // 当天是否还有后续班次
  currentShiftStartTime?: Date;
  currentShiftEndTime?: Date;
  nextShiftStartTime?: Date;
  totalShiftHours: number;
  dutyDay?: number; // 值班第几天（如果正在值班或待班）
  restDay?: number; // 休息第几天（如果正在休息）
}

export interface Organization {
  id: string;
  name: string;
  secretKey: string;
  persons: Person[];
  rooms: Room[];
  roomSchedules?: RoomSchedule[]; // 各个房间的排班计划
  leaves: Leave[];
  startDate: Date; // 全局开始日期，可作为备用
}

export interface ShiftSlot {
  startTime: Date;
  endTime: Date;
  personIds: string[];
  roomId: string;
}

export interface CurrentDutyInfo {
  roomId: string;
  roomName: string;
  currentShift: ShiftSlot | null;
  onDutyPersons: Person[];
}

export interface PersonnelStats {
  total: number;
  male: number;
  female: number;
  onDuty: number;
  resting: number;
  onLeave: number;
}
