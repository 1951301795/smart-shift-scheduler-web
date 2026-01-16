// 核心排班算法 - 支持自定义规则

import {
  Organization,
  Room,
  Person,
  PersonStatus,
  ShiftSlot,
  Leave,
  CurrentDutyInfo,
  PersonnelStats,
  CustomShiftRule,
} from '../types';
import {
  isWithinInterval,
  addHours,
  setHours,
  setMinutes,
  isBefore,
  isAfter,
  startOfDay,
  isSameDay,
  differenceInCalendarDays,
} from 'date-fns';

/**
 * 检查人员是否在指定时间段内请假
 */
export function isPersonOnLeave(
  personId: string,
  date: Date,
  leaves: Leave[]
): boolean {
  return leaves.some(leave =>
    leave.personId === personId &&
    leave.status === 'approved' &&
    leave.type === 'leave' &&
    isWithinInterval(date, { start: leave.startDate, end: leave.endDate })
  );
}

export function isPersonOnTransfer(
  personId: string,
  date: Date,
  leaves: Leave[]
): boolean {
  return leaves.some(leave =>
    leave.personId === personId &&
    leave.status === 'approved' &&
    leave.type === 'transfer' &&
    isWithinInterval(date, { start: leave.startDate, end: leave.endDate })
  );
}

/**
 * 获取可用人员
 */
export function getAvailablePersons(
  persons: Person[],
  date: Date,
  leaves: Leave[]
): Person[] {
  return persons.filter(person => !isPersonOnLeave(person.id, date, leaves));
}

/**
 * 根据自定义规则生成排班表
 * 支持5组人员循环值班：每组2人（同性别），值班2小时、休息2小时
 */
export function generateShiftsForRule(rule: CustomShiftRule, roomId: string, allPersons: Person[], leaves: Leave[]): ShiftSlot[] {
  const shifts: ShiftSlot[] = [];
  const { startDate, endDate, startTime, shiftDuration, personIds, restDuration } = rule;

  const participatingPersons = allPersons
    .filter(p => personIds.includes(p.id))
    .sort((a, b) => a.serialNumber - b.serialNumber);

  if (participatingPersons.length === 0) return [];

  // 按性别分开并排序
  const malePersons = participatingPersons.filter(p => p.gender === 'male').sort((a, b) => a.serialNumber - b.serialNumber);
  const femalePersons = participatingPersons.filter(p => p.gender === 'female').sort((a, b) => a.serialNumber - b.serialNumber);

  // 确定使用哪个性别的人员（优先使用人数多的，如果人数相同则使用男性）
  const useMale = malePersons.length >= femalePersons.length;
  const selectedPersons = useMale ? malePersons : femalePersons;
  
  if (selectedPersons.length < 2) {
    return []; // 至少需要2人才能排班
  }

  // 每组需要2人，最多5组
  const personsPerGroup = 2;
  const maxGroups = Math.min(5, Math.floor(selectedPersons.length / personsPerGroup));
  
  if (maxGroups === 0) return [];

  // 将人员分成5组（每组2人，同性别）
  const groups: Person[][] = [];
  for (let i = 0; i < maxGroups; i++) {
    const group: Person[] = [];
    for (let j = 0; j < personsPerGroup; j++) {
      const personIndex = (i * personsPerGroup + j) % selectedPersons.length;
      group.push(selectedPersons[personIndex]);
    }
    groups.push(group);
  }

  if (groups.length === 0) return [];

  // 解析第一天的第一个班次开始时间
  const firstShiftStart = setMinutes(
    setHours(startOfDay(startDate), parseInt(startTime.split(':')[0])),
    parseInt(startTime.split(':')[1])
  );

  // 跟踪每个组的上次值班结束时间（初始化为很早的时间，让第一组可以从 firstShiftStart 开始）
  const groupLastEndTime: Date[] = groups.map(() => {
    const earlyTime = new Date(firstShiftStart);
    earlyTime.setTime(earlyTime.getTime() - restDuration * 60 * 60 * 1000 - 1); // 设置为可以立即开始的时间
    return earlyTime;
  });

  // 从第一天的开始时间开始，连续生成班次
  let currentShiftStart = firstShiftStart;
  const endDateTime = addHours(startOfDay(endDate), 24); // 结束日期的24:00

  // 连续生成班次，直到结束日期
  while (isBefore(currentShiftStart, endDateTime)) {
    // 找到可以值班的组（休息时间已足够）
    let availableGroupIndex = -1;
    let earliestAvailableTime: Date | null = null;

    // 第一遍：找到在当前时间或之前就可以开始值班的组
    for (let i = 0; i < groups.length; i++) {
      const lastEndTime = groupLastEndTime[i];
      const nextAvailableTime = addHours(lastEndTime, restDuration);
      
      // 如果这个组可以值班（休息时间已足够，且不晚于当前时间）
      if (isBefore(nextAvailableTime, currentShiftStart) || 
          nextAvailableTime.getTime() <= currentShiftStart.getTime()) {
        // 选择最早可以开始的组
        if (!earliestAvailableTime || isBefore(nextAvailableTime, earliestAvailableTime)) {
          earliestAvailableTime = nextAvailableTime;
          availableGroupIndex = i;
        }
      }
    }

    // 如果没有在当前时间可用的组，找到最早可以开始的组
    if (availableGroupIndex === -1) {
      for (let i = 0; i < groups.length; i++) {
        const lastEndTime = groupLastEndTime[i];
        const nextAvailableTime = addHours(lastEndTime, restDuration);
        
        if (!earliestAvailableTime || isBefore(nextAvailableTime, earliestAvailableTime)) {
          earliestAvailableTime = nextAvailableTime;
          availableGroupIndex = i;
        }
      }
      
      // 如果找到的组，更新当前时间到该组可以开始的时间
      if (availableGroupIndex !== -1 && earliestAvailableTime && isAfter(earliestAvailableTime, currentShiftStart)) {
        currentShiftStart = earliestAvailableTime;
      }
    }

    // 如果仍然没有可用的组，或者当前时间已超出结束时间，停止
    if (availableGroupIndex === -1 || isAfter(currentShiftStart, endDateTime)) {
      break;
    }

    const shiftEnd = addHours(currentShiftStart, shiftDuration);
    
    // 如果班次超出结束日期，停止
    if (isAfter(shiftEnd, endDateTime)) {
      break;
    }

    // 获取当前组的人员（同性别）
    const currentGroup = groups[availableGroupIndex];
    const assignedPersonIds: string[] = [];

    // 检查组内人员是否可用（不在请假中）
    for (const person of currentGroup) {
      if (!isPersonOnLeave(person.id, currentShiftStart, leaves)) {
        assignedPersonIds.push(person.id);
      }
    }

    // 如果有可用人员，创建班次
    if (assignedPersonIds.length > 0) {
      shifts.push({
        startTime: new Date(currentShiftStart),
        endTime: new Date(shiftEnd),
        personIds: assignedPersonIds,
        roomId,
      });
      
      // 更新该组的上次值班结束时间
      groupLastEndTime[availableGroupIndex] = new Date(shiftEnd);
    } else {
      // 即使人员不可用，也更新该组的时间，避免死循环
      groupLastEndTime[availableGroupIndex] = new Date(shiftEnd);
    }

    // 下一班次从当前班次结束后开始（让其他组有机会值班）
    currentShiftStart = shiftEnd;
  }

  return shifts;
}

/**
 * 获取当前时间指定房间的值班信息
 */
export function getCurrentDutyInfo(
  room: Room,
  org: Organization,
  currentTime: Date = new Date()
): CurrentDutyInfo {
  const roomSchedule = (org.roomSchedules || []).find(rs => rs.roomId === room.id);

  let currentShift: ShiftSlot | null = null;

  if (roomSchedule && roomSchedule.shifts.length > 0) {
    // 确保 shift 的时间是 Date 对象
    const shiftsWithDates = roomSchedule.shifts.map(shift => ({
      ...shift,
      startTime: shift.startTime instanceof Date ? shift.startTime : new Date(shift.startTime),
      endTime: shift.endTime instanceof Date ? shift.endTime : new Date(shift.endTime),
    }));

    // 查找包含当前时间的班次（使用 isWithinInterval）
    currentShift = shiftsWithDates.find(shift =>
      isWithinInterval(currentTime, { start: shift.startTime, end: shift.endTime })
    ) || null;
  }

  const onDutyPersons = currentShift && currentShift.personIds
    ? (currentShift.personIds
        .map(id => (org.persons || []).find(p => p.id === id))
        .filter(Boolean) as Person[])
    : [];

  return {
    roomId: room.id,
    roomName: room.name,
    currentShift,
    onDutyPersons,
  };
}

// ... (其他辅助函数如 getAllCurrentDutyInfo, calculatePersonStatus, getPersonnelStats 保持不变) ...

export function getAllCurrentDutyInfo(org: Organization, currentTime: Date = new Date()): CurrentDutyInfo[] {
  if (!org.rooms || org.rooms.length === 0) {
    return [];
  }
  return org.rooms.map(room => getCurrentDutyInfo(room, org, currentTime));
}

export function calculatePersonStatus(personId: string, org: Organization, currentDate: Date = new Date()): PersonStatus {
  const allDutyInfo = getAllCurrentDutyInfo(org, currentDate);
  const isOnDuty = allDutyInfo.some(info => info.onDutyPersons.some(p => p.id === personId));
  const isOnLeave = isPersonOnLeave(personId, currentDate, org.leaves || []);
  const isOnTransfer = isPersonOnTransfer(personId, currentDate, org.leaves || []);
  let currentShiftStartTime: Date | undefined, currentShiftEndTime: Date | undefined;

  if (isOnDuty) {
    const dutyInfo = allDutyInfo.find(info => info.onDutyPersons.some(p => p.id === personId));
    if (dutyInfo?.currentShift) {
      currentShiftStartTime = dutyInfo.currentShift.startTime;
      currentShiftEndTime = dutyInfo.currentShift.endTime;
    }
  }

  // 获取该人员的所有班次（按时间排序）
  const allPersonShifts = (org.roomSchedules || [])
    .flatMap(rs => rs.shifts || [])
    .filter(shift => shift.personIds && shift.personIds.includes(personId))
    .map(shift => ({
      ...shift,
      startTime: shift.startTime instanceof Date ? shift.startTime : new Date(shift.startTime),
      endTime: shift.endTime instanceof Date ? shift.endTime : new Date(shift.endTime),
    }))
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

  // 判断是否在值班待班状态
  // 逻辑：如果当前时间在该人员的第一个班次开始和最后一个班次结束之间，且不在值班中，则为待班
  let hasUpcomingShiftToday = false;
  if (!isOnDuty && !isOnLeave && allPersonShifts.length > 0) {
    const firstShift = allPersonShifts[0];
    const lastShift = allPersonShifts[allPersonShifts.length - 1];
    
    // 如果当前时间在第一个班次开始之后，且在最后一个班次结束之前，则为待班状态
    if (isAfter(currentDate, firstShift.startTime) && isBefore(currentDate, lastShift.endTime)) {
      hasUpcomingShiftToday = true;
    }
    // 或者当前时间在今天，且今天有班次
    else {
      const todayStart = startOfDay(currentDate);
      const todayEnd = addHours(todayStart, 24);

      const upcomingShifts = allPersonShifts.filter(shift => 
        isAfter(shift.startTime, currentDate) &&
        isBefore(shift.startTime, todayEnd)
      );
      
      if (upcomingShifts.length > 0) {
        hasUpcomingShiftToday = true;
      }
    }
  }

  // 计算值班天数和休息天数
  let dutyDay: number | undefined;
  let restDay: number | undefined;

  // 获取人员信息以检查是否有手动设置的休息起始日期
  const person = (org.persons || []).find(p => p.id === personId);

  if (allPersonShifts.length > 0) {
    const firstShift = allPersonShifts[0];
    const firstShiftDay = startOfDay(firstShift.startTime);

    if (isOnDuty || hasUpcomingShiftToday) {
      // 如果正在值班或待班，计算从第一个班次开始到今天的天数
      dutyDay = differenceInCalendarDays(startOfDay(currentDate), firstShiftDay) + 1;
    } else if (!isOnLeave) {
      // 如果在休息（不在值班也不在请假），计算休息天数
      // 优先使用手动设置的休息起始日期
      if (person?.customRestStartDate) {
        const customRestStart = person.customRestStartDate instanceof Date 
          ? person.customRestStartDate 
          : new Date(person.customRestStartDate);
        restDay = differenceInCalendarDays(startOfDay(currentDate), startOfDay(customRestStart)) + 1;
      } else {
        // 否则使用最后一个班次结束时间计算
        const lastShift = allPersonShifts[allPersonShifts.length - 1];
        const lastShiftEndDay = startOfDay(lastShift.endTime);
        
        // 如果当前时间在最后一个班次之后，计算休息天数
        if (isAfter(currentDate, lastShift.endTime)) {
          restDay = differenceInCalendarDays(startOfDay(currentDate), lastShiftEndDay) + 1;
        }
      }
    }
  } else if (!isOnLeave) {
    // 如果没有排班记录且不在请假，也要计算休息天数
    // 优先使用手动设置的休息起始日期
    if (person?.customRestStartDate) {
      const customRestStart = person.customRestStartDate instanceof Date 
        ? person.customRestStartDate 
        : new Date(person.customRestStartDate);
      restDay = differenceInCalendarDays(startOfDay(currentDate), startOfDay(customRestStart)) + 1;
    } else {
      // 如果没有手动设置，默认从今天开始算第1天
      restDay = 1;
    }
  }

  return {
    personId,
    isOnDuty,
    isResting: !isOnDuty && !isOnLeave && !isOnTransfer && !hasUpcomingShiftToday,
    isOnLeave,
    isOnTransfer,
    hasUpcomingShiftToday,
    currentShiftStartTime,
    currentShiftEndTime,
    nextShiftStartTime: undefined, // 简化
    totalShiftHours: 0, // 简化
    dutyDay,
    restDay,
  };
}

export function getAllPersonsStatus(org: Organization, currentDate: Date = new Date()): PersonStatus[] {
  if (!org.persons || org.persons.length === 0) {
    return [];
  }
  return org.persons.map(person => calculatePersonStatus(person.id, org, currentDate));
}

export function getPersonnelStats(org: Organization, currentDate: Date = new Date()): PersonnelStats {
  const allStatuses = getAllPersonsStatus(org, currentDate);
  const persons = org.persons || [];
  return {
    total: persons.length,
    male: persons.filter(p => p.gender === 'male').length,
    female: persons.filter(p => p.gender === 'female').length,
    onDuty: allStatuses.filter(s => s.isOnDuty).length,
    resting: allStatuses.filter(s => s.isResting).length,
    onLeave: allStatuses.filter(s => s.isOnLeave).length,
  };
}

/**
 * 生成指定日期的排班表
 */
export function generateDailySchedule(
  room: Room,
  org: Organization,
  date: Date
): { shifts: ShiftSlot[] } {
  const roomSchedule = (org.roomSchedules || []).find(rs => rs.roomId === room.id);
  
  if (!roomSchedule || roomSchedule.shifts.length === 0) {
    return { shifts: [] };
  }

  // 筛选出指定日期的班次
  const dayStart = startOfDay(date);
  const dayEnd = addHours(dayStart, 24);
  
  const dayShifts = roomSchedule.shifts
    .map(shift => ({
      ...shift,
      startTime: shift.startTime instanceof Date ? shift.startTime : new Date(shift.startTime),
      endTime: shift.endTime instanceof Date ? shift.endTime : new Date(shift.endTime),
    }))
    .filter(shift => {
      // 班次开始时间在当天，或者班次跨越了当天
      return isSameDay(shift.startTime, date) || 
             (isBefore(shift.startTime, dayEnd) && isAfter(shift.endTime, dayStart));
    })
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

  return { shifts: dayShifts };
}
