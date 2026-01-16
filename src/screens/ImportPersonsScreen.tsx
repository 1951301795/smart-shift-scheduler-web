// 导入人员界面 - 支持序号、姓名、性别三列格式

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { colors, spacing, fontSize, borderRadius, shadows } from '../theme/colors';
import { Card } from '../components/Card';
import { GradientButton } from '../components/GradientButton';
import { getOrganization, saveOrganization } from '../utils/storage';
import { Organization, Person } from '../types';

interface ImportPersonsScreenProps {
  route: any;
  navigation: any;
}

interface PersonData {
  serialNumber: number;
  name: string;
  gender: 'male' | 'female';
}

export const ImportPersonsScreen: React.FC<ImportPersonsScreenProps> = ({
  route,
  navigation,
}) => {
  const { orgId } = route.params;
  const [org, setOrg] = useState<Organization | null>(null);
  const [importedPersons, setImportedPersons] = useState<PersonData[]>([]);
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const organization = await getOrganization(orgId);
    if (organization) {
      setOrg(organization);
    }
  };

  const parseExcelFile = async (fileUri: string): Promise<PersonData[]> => {
    try {
      // 读取文件为Base64格式
      const base64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      // 将Base64转换为二进制字符串
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      // 使用xlsx库解析
      const workbook = XLSX.read(bytes, { type: 'array' });
      
      // 获取第一个工作表
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        console.error('Excel文件中没有工作表');
        return [];
      }
      
      const worksheet = workbook.Sheets[firstSheetName];
      
      // 将工作表转换为JSON数组
      const jsonData = XLSX.utils.sheet_to_json(worksheet, {
        header: 1, // 使用数组格式，第一行也是数据
        defval: '', // 空单元格的默认值
        raw: false, // 不保留原始值，转换为字符串
      });
      
      console.log('Excel解析结果，总行数:', jsonData.length);
      console.log('前3行数据:', jsonData.slice(0, 3));
      
      const persons: PersonData[] = [];
      let startRow = 0;
      
      // 检查第一行是否是表头
      if (jsonData.length > 0) {
        const firstRow = jsonData[0] as any[];
        const firstCell = String(firstRow[0] || '').trim();
        // 如果第一行包含"序号"等关键词，跳过表头
        if (firstCell.includes('序号') || 
            (firstCell.includes('姓名') && firstRow.length > 1 && String(firstRow[1] || '').includes('姓名'))) {
          startRow = 1;
          console.log('检测到表头行，从第2行开始解析');
        }
      }
      
      // 解析数据行
      for (let i = startRow; i < jsonData.length; i++) {
        const row = jsonData[i] as any[];
        
        // 跳过空行
        if (!row || row.length === 0 || (row[0] === '' && row[1] === '' && row[2] === '')) {
          continue;
        }
        
        // 获取三列数据
        const serialNumberStr = String(row[0] || '').trim();
        const name = String(row[1] || '').trim();
        const genderStr = String(row[2] || '').trim();
        
        // 解析序号
        const serialNumber = parseInt(serialNumberStr);
        if (isNaN(serialNumber) || serialNumber <= 0) {
          continue; // 跳过序号无效的行
        }
        
        // 验证姓名
        if (!name || name.length > 20) {
          continue; // 跳过无效姓名
        }
        
        // 解析性别
        let gender: 'male' | 'female';
        const genderLower = genderStr.toLowerCase();
        if (genderStr === '男' || genderLower === 'male' || genderLower === 'm') {
          gender = 'male';
        } else if (genderStr === '女' || genderLower === 'female' || genderLower === 'f') {
          gender = 'female';
        } else {
          continue; // 跳过性别无效的行
        }
        
        persons.push({
          serialNumber,
          name,
          gender,
        });
      }
      
      console.log('Excel解析完成，成功解析', persons.length, '条记录');
      
      // 按序号排序
      persons.sort((a, b) => a.serialNumber - b.serialNumber);
      
      // 去除重复的序号（保留第一个）
      const uniquePersons: PersonData[] = [];
      const seenSerialNumbers = new Set<number>();
      
      for (const person of persons) {
        if (!seenSerialNumbers.has(person.serialNumber)) {
          seenSerialNumbers.add(person.serialNumber);
          uniquePersons.push(person);
        }
      }
      
      console.log('去重后剩余', uniquePersons.length, '条记录');
      
      return uniquePersons;
    } catch (error) {
      console.error('Excel文件解析错误:', error);
      throw error;
    }
  };

  // Web 端文件处理
  const handleWebFileSelect = async (file: File) => {
    try {
      const fileName = file.name.toLowerCase();
      let persons: PersonData[] = [];

      if (fileName.endsWith('.xls') || fileName.endsWith('.xlsx')) {
        // Excel 文件处理
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          Alert.alert('提示', 'Excel文件中没有工作表');
          return;
        }
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: '',
          raw: false,
        });

        const parsedPersons: PersonData[] = [];
        let startRow = 0;

        // 检查表头
        if (jsonData.length > 0) {
          const firstRow = jsonData[0] as any[];
          const firstCell = String(firstRow[0] || '').trim();
          if (firstCell.includes('序号') || 
              (firstCell.includes('姓名') && firstRow.length > 1 && String(firstRow[1] || '').includes('姓名'))) {
            startRow = 1;
          }
        }

        for (let i = startRow; i < jsonData.length; i++) {
          const row = jsonData[i] as any[];
          if (!row || row.length === 0 || (row[0] === '' && row[1] === '' && row[2] === '')) {
            continue;
          }

          const serialNumberStr = String(row[0] || '').trim();
          const name = String(row[1] || '').trim();
          const genderStr = String(row[2] || '').trim();

          const serialNumber = parseInt(serialNumberStr);
          if (isNaN(serialNumber) || serialNumber <= 0 || !name || name.length > 20) {
            continue;
          }

          let gender: 'male' | 'female';
          const genderLower = genderStr.toLowerCase();
          if (genderStr === '男' || genderLower === 'male' || genderLower === 'm') {
            gender = 'male';
          } else if (genderStr === '女' || genderLower === 'female' || genderLower === 'f') {
            gender = 'female';
          } else {
            continue;
          }

          parsedPersons.push({ serialNumber, name, gender });
        }

        parsedPersons.sort((a, b) => a.serialNumber - b.serialNumber);
        const uniquePersons: PersonData[] = [];
        const seenSerialNumbers = new Set<number>();
        for (const person of parsedPersons) {
          if (!seenSerialNumbers.has(person.serialNumber)) {
            seenSerialNumbers.add(person.serialNumber);
            uniquePersons.push(person);
          }
        }

        if (uniquePersons.length === 0) {
          Alert.alert('提示', '未能从Excel文件中解析出有效的人员信息');
          return;
        }

        setImportedPersons(uniquePersons);
        Alert.alert('成功', `成功导入 ${uniquePersons.length} 名人员`);
        return;
      } else {
        // TXT/CSV 文件处理
        const text = await file.text();
        persons = parsePersonData(text);
      }

      if (persons.length === 0) {
        Alert.alert('提示', '未能从文件中解析出有效的人员信息');
        return;
      }

      setImportedPersons(persons);
      Alert.alert('成功', `成功导入 ${persons.length} 名人员`);
    } catch (error) {
      console.error('Web文件处理错误:', error);
      Alert.alert('错误', '读取文件失败，请重试');
    }
  };

  const handlePickDocument = async () => {
    // Web 端使用原生文件选择
    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.txt,.csv,.xls,.xlsx,text/plain,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      input.style.display = 'none';
      document.body.appendChild(input);

      input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        if (target.files && target.files.length > 0) {
          await handleWebFileSelect(target.files[0]);
        }
        document.body.removeChild(input);
      };

      input.click();
      return;
    }

    // 移动端使用 DocumentPicker
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/plain', 'text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        
        let content = '';
        
        // 根据文件类型选择读取方式
        const fileName = file.name.toLowerCase();
        if (fileName.endsWith('.txt') || fileName.endsWith('.csv')) {
          // TXT 和 CSV 文件可以直接读取为字符串
          try {
            content = await FileSystem.readAsStringAsync(file.uri, {
              encoding: FileSystem.EncodingType.UTF8,
            });
          } catch (error) {
            // 如果 UTF8 失败，尝试其他编码
            console.log('UTF8 读取失败，尝试 Base64');
            const base64 = await FileSystem.readAsStringAsync(file.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            // 简单的 Base64 解码（仅支持 ASCII 和基本中文）
            try {
              content = decodeURIComponent(escape(atob(base64)));
            } catch {
              content = atob(base64);
            }
          }
        } else if (fileName.endsWith('.xls') || fileName.endsWith('.xlsx')) {
          // Excel 文件使用 xlsx 库解析
          try {
            const persons = await parseExcelFile(file.uri);
            
            if (persons.length === 0) {
              Alert.alert(
                '提示',
                '未能从Excel文件中解析出有效的人员信息\n\n请确保Excel文件格式为：\n• 第一行为表头（可选）：序号、姓名、性别\n• 数据行：序号、姓名、性别\n• 序号必须是数字\n• 性别必须是"男"/"女"或"male"/"female"\n\n提示：\n• 确保数据在第一个工作表中\n• 确保列顺序为：序号、姓名、性别',
                [{ text: '知道了' }]
              );
              return;
            }
            
            setImportedPersons(persons);
            Alert.alert('成功', `成功导入 ${persons.length} 名人员`);
            return;
          } catch (error) {
            console.error('Excel文件解析错误:', error);
            Alert.alert(
              '错误',
              '读取Excel文件失败，请重试\n\n如果问题持续，请尝试将Excel文件另存为TXT或CSV格式后导入'
            );
            return;
          }
        } else {
          // 其他文件类型尝试作为文本读取
          content = await FileSystem.readAsStringAsync(file.uri, {
            encoding: FileSystem.EncodingType.UTF8,
          });
        }
        
        // 解析人员数据（序号、姓名、性别）
        const persons = parsePersonData(content);
        
        if (persons.length === 0) {
          // 显示更详细的错误信息
          const lines = content.split(/[\r\n]+/).filter(line => line.trim());
          const sampleLine = lines.find(line => {
            const trimmed = line.trim();
            return trimmed && !trimmed.includes('序号') && !trimmed.includes('姓名');
          });
          
          let errorMsg = '未能从文件中解析出有效的人员信息\n\n';
          errorMsg += '请确保文件格式为：\n序号  姓名  性别\n1  张三  男\n2  李四  女\n\n';
          
          if (sampleLine) {
            errorMsg += `检测到的第一行数据示例：\n"${sampleLine.substring(0, 50)}${sampleLine.length > 50 ? '...' : ''}"\n\n`;
          }
          
          errorMsg += '提示：\n';
          errorMsg += '• TXT/CSV文件：确保每行包含3列，列之间用制表符、逗号或空格分隔\n';
          errorMsg += '• Excel文件：确保列顺序为序号、姓名、性别，第一行可以是表头\n';
          errorMsg += '• 性别必须是"男"/"女"或"male"/"female"';
          
          Alert.alert('提示', errorMsg);
          console.log('解析失败的文件内容前1000字符:', content.substring(0, 1000));
          return;
        }

        setImportedPersons(persons);
        Alert.alert('成功', `成功导入 ${persons.length} 名人员`);
      }
    } catch (error) {
      Alert.alert('错误', '读取文件失败，请重试\n\n建议：请使用 TXT 或 CSV 格式的文件');
      console.error('文件读取错误:', error);
    }
  };

  const parsePersonData = (content: string): PersonData[] => {
    // 移除BOM和特殊字符
    content = content.replace(/^\uFEFF/, '');
    
    const persons: PersonData[] = [];
    
    // 按行分割
    const lines = content.split(/[\r\n]+/).filter(line => line.trim());
    
    console.log('开始解析，总行数:', lines.length);
    if (lines.length > 0) {
      console.log('前3行内容:', lines.slice(0, 3));
    }
    
    // 检测分隔符类型（优先检测制表符，然后是逗号，最后是空格）
    let delimiter: RegExp | null = null;
    if (lines.length > 0) {
      // 先检查所有行，找到第一个数据行（不是表头）
      const firstDataLine = lines.find(line => {
        const trimmed = line.trim();
        // 跳过明显的表头行
        if (trimmed.includes('序号') || 
            (trimmed.includes('姓名') && trimmed.includes('性别')) ||
            trimmed.match(/^序号[\s\t,，]+姓名[\s\t,，]+性别/i)) {
          return false;
        }
        // 检查是否是数据行（第一个字段是数字）
        const parts = trimmed.split(/[\s\t,，]+/);
        return parts.length >= 3 && !isNaN(parseInt(parts[0]));
      });
      
      if (firstDataLine) {
        console.log('检测到的第一行数据:', firstDataLine);
        // 检测制表符
        if (firstDataLine.includes('\t')) {
          delimiter = /\t+/;
          console.log('使用分隔符: 制表符');
        }
        // 检测逗号（包括全角逗号）
        else if (firstDataLine.includes(',') || firstDataLine.includes('，')) {
          delimiter = /[,，]+/;
          console.log('使用分隔符: 逗号');
        }
        // 使用空格（多个连续空格作为一个分隔符）
        else {
          delimiter = /\s{2,}/; // 两个或更多空格
          console.log('使用分隔符: 多个空格');
        }
      } else {
        // 如果找不到数据行，尝试从第一行检测（可能是表头，但分隔符应该一致）
        const firstLine = lines[0].trim();
        if (firstLine.includes('\t')) {
          delimiter = /\t+/;
          console.log('从表头检测到分隔符: 制表符');
        } else if (firstLine.includes(',') || firstLine.includes('，')) {
          delimiter = /[,，]+/;
          console.log('从表头检测到分隔符: 逗号');
        } else {
          delimiter = /\s{2,}/;
          console.log('从表头检测到分隔符: 多个空格');
        }
      }
    }
    
    // 如果没有检测到分隔符，使用默认的混合分隔符
    if (!delimiter) {
      delimiter = /[\t,，\s]+/;
      console.log('使用默认分隔符: 混合分隔符');
    }
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // 跳过空行
      if (!trimmedLine) {
        continue;
      }
      
      // 跳过表头行（包含"序号"、"姓名"、"性别"等关键词）
      if (trimmedLine.includes('序号') || 
          (trimmedLine.includes('姓名') && trimmedLine.includes('性别')) ||
          trimmedLine.match(/^序号[\s\t,，]+姓名[\s\t,，]+性别/i)) {
        continue;
      }
      
      // 分割行数据
      let parts: string[];
      
      // 如果使用空格分隔符，需要特殊处理（因为姓名中可能没有空格，但列之间可能有多个空格）
      if (delimiter.source === '\\s{2,}') {
        // 先尝试用多个空格分割
        parts = trimmedLine.split(/\s{2,}/).map(p => p.trim()).filter(p => p);
        
        // 如果分割后少于3部分，尝试用单个空格分割（但需要确保序号是数字）
        if (parts.length < 3) {
          const singleSpaceParts = trimmedLine.split(/\s+/).map(p => p.trim()).filter(p => p);
          // 如果第一部分是数字，且总共有3部分，使用单空格分割
          if (singleSpaceParts.length >= 3 && !isNaN(parseInt(singleSpaceParts[0]))) {
            parts = singleSpaceParts;
          }
        }
      } else {
        // 使用检测到的分隔符分割
        parts = trimmedLine.split(delimiter).map(p => p.trim()).filter(p => p);
      }
      
      if (parts.length < 3) {
        // 如果分割失败，尝试更宽松的分割方式
        const fallbackParts = trimmedLine.split(/[\s\t,，]+/).map(p => p.trim()).filter(p => p);
        if (fallbackParts.length >= 3) {
          parts = fallbackParts;
        } else {
          continue; // 跳过不完整的行
        }
      }
      
      // 解析序号
      const serialNumber = parseInt(parts[0]);
      if (isNaN(serialNumber) || serialNumber <= 0) {
        continue; // 跳过序号无效的行（包括表头）
      }
      
      // 解析姓名（取第二部分，去除可能的引号）
      let name = parts[1].replace(/^["']|["']$/g, '').trim();
      if (!name || name.length > 20) {
        continue; // 跳过无效姓名
      }
      
      // 解析性别（取第三部分，去除可能的引号和空格）
      const genderStr = parts[2].replace(/^["']|["']$/g, '').trim();
      let gender: 'male' | 'female';
      
      if (genderStr === '男' || genderStr === 'male' || genderStr === 'M' || genderStr === 'm' || genderStr === 'Male' || genderStr === 'MALE') {
        gender = 'male';
      } else if (genderStr === '女' || genderStr === 'female' || genderStr === 'F' || genderStr === 'f' || genderStr === 'Female' || genderStr === 'FEMALE') {
        gender = 'female';
      } else {
        continue; // 跳过性别无效的行
      }
      
      persons.push({
        serialNumber,
        name,
        gender,
      });
    }
    
    console.log('解析完成，成功解析', persons.length, '条记录');
    
    // 按序号排序
    persons.sort((a, b) => a.serialNumber - b.serialNumber);
    
    // 去除重复的序号（保留第一个）
    const uniquePersons: PersonData[] = [];
    const seenSerialNumbers = new Set<number>();
    
    for (const person of persons) {
      if (!seenSerialNumbers.has(person.serialNumber)) {
        seenSerialNumbers.add(person.serialNumber);
        uniquePersons.push(person);
      }
    }
    
    console.log('去重后剩余', uniquePersons.length, '条记录');
    
    return uniquePersons;
  };

  const handleManualAdd = () => {
    if (!manualInput.trim()) {
      Alert.alert('提示', '请输入人员信息');
      return;
    }

    const persons = parsePersonData(manualInput);
    
    if (persons.length === 0) {
      Alert.alert('提示', '未能解析出有效的人员信息\n\n请确保格式为：\n序号  姓名  性别\n1  张三  男\n2  李四  女');
      return;
    }
    
    setImportedPersons([...importedPersons, ...persons]);
    setManualInput('');
    Keyboard.dismiss();
  };

  const handleRemovePerson = (index: number) => {
    const newPersons = [...importedPersons];
    newPersons.splice(index, 1);
    setImportedPersons(newPersons);
  };

  const handleSave = async () => {
    if (!org) return;

    if (importedPersons.length === 0) {
      Alert.alert('提示', '请先导入或添加人员');
      return;
    }

    setLoading(true);

    try {
      // 创建新人员
      const newPersons: Person[] = importedPersons.map((personData, index) => {
        const personId = `person_${Date.now()}_${index}`;
        return {
          id: personId,
          name: personData.name,
          serialNumber: personData.serialNumber,
          gender: personData.gender,
        };
      });

      // 更新组织
      const updatedOrg: Organization = {
        ...org,
        persons: [...org.persons, ...newPersons],
      };

      await saveOrganization(updatedOrg);

      Alert.alert('成功', `已添加 ${newPersons.length} 名人员`, [
        {
          text: '确定',
          onPress: () => {
            // 返回上一页，会自动触发 focus 事件刷新数据
            navigation.goBack();
          },
        },
      ]);
    } catch (error) {
      Alert.alert('错误', '保存失败，请重试');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (!org) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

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
              <Text style={styles.title}>导入人员</Text>
              <View style={styles.placeholder} />
            </View>

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* 单位信息 */}
              <Card gradient style={styles.orgCard}>
                <Text style={styles.orgName}>{org.name}</Text>
                <Text style={styles.orgDesc}>
                  当前人数：{org.persons.length} 人
                </Text>
              </Card>

              {/* 导入方式 */}
              <Text style={styles.sectionTitle}>导入方式</Text>

              {/* 文件导入 */}
              <TouchableOpacity onPress={handlePickDocument}>
                <Card style={styles.importCard}>
                  <MaterialCommunityIcons
                    name="file-upload"
                    size={32}
                    color={colors.primary}
                  />
                  <View style={styles.importInfo}>
                    <Text style={styles.importTitle}>从文件导入</Text>
                    <Text style={styles.importDesc}>
                      支持 TXT、CSV、XLS、XLSX 文件
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color={colors.textSecondary}
                  />
                </Card>
              </TouchableOpacity>

              {/* 手动输入 */}
              <Card style={styles.manualCard}>
                <Text style={styles.manualTitle}>手动输入</Text>
                <Text style={styles.manualDesc}>
                  格式：序号 姓名 性别（每行一个）
                </Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="例如：&#10;1 张三 男&#10;2 李四 女&#10;3 王五 男"
                  placeholderTextColor={colors.textTertiary}
                  value={manualInput}
                  onChangeText={setManualInput}
                  multiline
                  numberOfLines={6}
                />
                <GradientButton
                  title="添加"
                  onPress={handleManualAdd}
                  style={styles.addButton}
                  icon={
                    <MaterialCommunityIcons
                      name="plus"
                      size={20}
                      color={colors.text}
                    />
                  }
                />
              </Card>

              {/* 已导入的人员 */}
              {importedPersons.length > 0 && (
                <>
                  <Text style={styles.sectionTitle}>
                    已导入人员 ({importedPersons.length})
                  </Text>
                  <Card style={styles.personsCard}>
                    {/* 表头 */}
                    <View style={styles.tableHeader}>
                      <Text style={[styles.tableHeaderText, styles.colSerialNumber]}>序号</Text>
                      <Text style={[styles.tableHeaderText, styles.colName]}>姓名</Text>
                      <Text style={[styles.tableHeaderText, styles.colGender]}>性别</Text>
                      <Text style={[styles.tableHeaderText, styles.colAction]}>操作</Text>
                    </View>
                    
                    {/* 人员列表 */}
                    <ScrollView style={styles.personsList}>
                      {importedPersons.map((person, index) => (
                        <View key={index} style={styles.personRow}>
                          <Text style={[styles.personCell, styles.colSerialNumber]}>
                            {person.serialNumber}
                          </Text>
                          <Text style={[styles.personCell, styles.colName]}>
                            {person.name}
                          </Text>
                          <View style={[styles.personCell, styles.colGender]}>
                            <View style={[
                              styles.genderBadge,
                              person.gender === 'male' ? styles.genderMale : styles.genderFemale
                            ]}>
                              <MaterialCommunityIcons
                                name={person.gender === 'male' ? 'gender-male' : 'gender-female'}
                                size={14}
                                color={person.gender === 'male' ? colors.primary : colors.accent}
                              />
                              <Text style={[
                                styles.genderText,
                                person.gender === 'male' ? styles.genderMaleText : styles.genderFemaleText
                              ]}>
                                {person.gender === 'male' ? '男' : '女'}
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.personCell, styles.colAction]}>
                            <TouchableOpacity
                              onPress={() => handleRemovePerson(index)}
                              style={styles.removeButton}
                            >
                              <MaterialCommunityIcons
                                name="close-circle"
                                size={20}
                                color={colors.error}
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                    </ScrollView>
                  </Card>

                  <GradientButton
                    title={`保存 ${importedPersons.length} 名人员`}
                    onPress={handleSave}
                    loading={loading}
                    style={styles.saveButton}
                    icon={
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color={colors.text}
                      />
                    }
                  />
                </>
              )}

              {/* 提示信息 */}
              <Card gradient style={styles.tipCard}>
                <MaterialCommunityIcons
                  name="information"
                  size={24}
                  color={colors.secondary}
                />
                <View style={styles.tipContent}>
                  <Text style={styles.tipTitle}>导入提示</Text>
                  <Text style={styles.tipText}>
                    • 文件格式：每行包含"序号 姓名 性别"三列{'\n'}
                    • 列之间用空格、制表符或逗号分隔{'\n'}
                    • 性别：男/女 或 male/female{'\n'}
                    • 序号用于排班顺序，男女分别排班{'\n'}
                    • 示例：{'\n'}
                    {'  '}1 张三 男{'\n'}
                    {'  '}2 李四 女{'\n'}
                    {'  '}3 王五 男
                  </Text>
                </View>
              </Card>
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
  orgCard: {
    marginBottom: spacing.lg,
  },
  orgName: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  orgDesc: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '600',
    marginBottom: spacing.md,
    marginTop: spacing.md,
  },
  importCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  importInfo: {
    flex: 1,
  },
  importTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  importDesc: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
  },
  manualCard: {
    marginBottom: spacing.md,
  },
  manualTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  manualDesc: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginBottom: spacing.md,
  },
  textArea: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    height: 120,
    textAlignVertical: 'top',
    marginBottom: spacing.md,
  },
  addButton: {
    marginTop: spacing.sm,
  },
  personsCard: {
    marginBottom: spacing.md,
    maxHeight: 400,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.backgroundTertiary,
    marginBottom: spacing.sm,
  },
  tableHeaderText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  colSerialNumber: {
    width: 60,
    textAlign: 'center',
  },
  colName: {
    flex: 1,
  },
  colGender: {
    width: 80,
    alignItems: 'center',
  },
  colAction: {
    width: 60,
    alignItems: 'center',
  },
  personsList: {
    maxHeight: 320,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  personCell: {
    color: colors.text,
    fontSize: fontSize.md,
  },
  genderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  genderMale: {
    backgroundColor: colors.primary + '20',
  },
  genderFemale: {
    backgroundColor: colors.accent + '20',
  },
  genderText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  genderMaleText: {
    color: colors.primary,
  },
  genderFemaleText: {
    color: colors.accent,
  },
  removeButton: {
    padding: spacing.xs,
  },
  saveButton: {
    marginBottom: spacing.md,
  },
  tipCard: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  tipText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
});
