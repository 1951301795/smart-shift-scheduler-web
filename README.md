# 智能排班系统 (Smart Shift Scheduler)

一款功能强大的智能排班管理系统，支持多单位、多组别、多房间的复杂排班场景。

## 🚀 快速开始

### 首次运行

1. **安装依赖**
```bash
npm install
```

2. **启动项目**

**方式一：双击运行（推荐）**
```
双击 start.bat 文件
```

**方式二：命令行运行**
```bash
npm start
```

### 在设备上查看

1. **使用 Expo Go（推荐）**
   - 在手机上安装 Expo Go 应用
   - 扫描终端中显示的二维码
   - 即可在真机上预览应用

2. **使用模拟器**
   - Android: 按 `a`
   - iOS: 按 `i`
   - Web: 按 `w`

## ✨ 核心功能

### 📋 智能排班
- **自动排班**：根据规则自动生成每日排班表
- **灵活轮换**：支持多组人员按设定天数自动轮换
- **实时状态**：清晰显示每个人的值班状态（值班第几天、休息第几天）

### 👥 人员管理
- **Excel 导入**：支持从 Excel、CSV、TXT 文件批量导入人员
- **手动添加**：支持手动输入人员姓名（每行一个或逗号分隔）
- **状态追踪**：实时显示每个人的值班天数、休息天数、总值班天数

### 🏖️ 请假/出差管理
- **快速申请**：点击人员卡片即可申请请假或出差
- **自选天数**：灵活选择请假/出差天数
- **自动跳过**：请假/出差期间自动从排班中移除
- **历史记录**：查看所有请假/出差历史

### 🏢 多单位支持
- **单位隔离**：每个单位独立管理，数据互不干扰
- **密钥保护**：每个单位设置独立密钥，保障数据安全

## 📱 使用指南

### 1. 创建单位
- 设置单位名称和访问密钥
- 配置组数和每组人数
- 设置房间数量和每班人数
- 定义值班时长和轮换天数

### 2. 导入人员
- 点击首页"导入人员"按钮
- 选择文件导入（支持 Excel、CSV、TXT）
- 或手动输入人员姓名
- 系统自动去重并保存

### 3. 查看人员状态
- 点击"人员状态"查看所有人员
- 可按状态筛选（全部/值班中/休息中/请假中）
- 点击人员卡片查看详细信息

### 4. 申请请假/出差
- 在人员详情页点击"申请请假"或"申请出差"
- 输入天数和原因
- 系统自动计算日期并提交
- 请假/出差期间自动跳过值班

## 🏗️ 项目结构

```
duty app/
├── src/                          # 源代码
│   ├── components/               # 可复用组件
│   │   ├── Card.tsx             # 卡片组件
│   │   ├── GradientButton.tsx   # 渐变按钮
│   │   └── PersonStatusCard.tsx # 人员状态卡片
│   ├── screens/                 # 页面组件
│   │   ├── LoginScreen.tsx      # 登录页
│   │   ├── CreateOrganizationScreen.tsx  # 创建单位
│   │   ├── HomeScreen.tsx       # 首页
│   │   ├── PersonStatusScreen.tsx        # 人员状态列表
│   │   ├── PersonDetailScreen.tsx        # 人员详情
│   │   └── ImportPersonsScreen.tsx       # 导入人员
│   ├── navigation/              # 导航配置
│   │   └── AppNavigator.tsx
│   ├── utils/                   # 工具函数
│   │   ├── shiftAlgorithm.ts   # 排班算法
│   │   └── storage.ts          # 数据存储
│   ├── theme/                   # 主题配置
│   │   └── colors.ts
│   └── types/                   # TypeScript 类型
│       └── index.ts
├── App.tsx                      # 应用入口
├── start.bat                    # 启动脚本（双击运行）
└── package.json                 # 项目配置
```

## 📦 技术栈

- React Native + Expo SDK 54
- TypeScript
- React Navigation
- AsyncStorage
- Expo Document Picker（文件选择）
- Expo File System（文件读取）
- date-fns（日期处理）

## 🎨 特色

- 🌙 炫酷深色主题
- ✨ 流畅动画效果
- 📱 完美适配移动端
- ⌨️ 支持中文输入
- 🔒 数据本地存储
- 🚀 性能优化

## 📝 版本信息

- Expo SDK: 54.0.0
- React Native: 0.76.5
- Node.js: 16+

## 📦 打包分发

想要将应用打包成可以分发给其他人使用的安装包？请查看：

- **[打包分发指南.md](./打包分发指南.md)** - 详细的打包和分发说明
- **[用户使用说明.md](./用户使用说明.md)** - 给最终用户的使用说明

### 快速打包

**Web 版本（最简单）**
```bash
# 方式一：使用脚本
双击 build-web.bat

# 方式二：使用命令
npm run build:web
```

打包完成后，`web-build` 目录包含所有静态文件，可以直接分发给用户。

**Android APK**
```bash
# 需要先安装 EAS CLI 和登录 Expo 账号
双击 build-android.bat

# 或使用命令
npm run build:android
```

**iOS IPA**
```bash
# 需要在 Mac 上运行，需要 Xcode 和 Apple 开发者账号
双击 build-ios.bat

# 或使用命令
npm run build:ios
```

更多详细信息请查看 [打包分发指南.md](./打包分发指南.md)

## 🔧 常见问题

### 键盘无法收起？
- 点击空白区域即可收起键盘
- 所有输入界面都支持键盘自动避让

### 如何导入 Excel 文件？
- 支持 .xlsx、.xls、.csv、.txt 格式
- 文件内容：每行一个姓名，或用逗号分隔
- 示例：
  ```
  张三
  李四
  王五
  ```
  或
  ```
  张三,李四,王五
  ```

### 请假期间会被排班吗？
- 不会！系统会自动跳过请假/出差人员
- 排班时只会安排可用人员

---

**双击 `start.bat` 开始使用！** 🎉
