# Vue 2 重写需求文档

## 📋 文档概述

本文档详细说明Vue 2重写项目的需求、技术规范和实现细节。

**请仔细阅读本文档，它是整个重写项目的核心指导文件。**

---

## 🎯 项目目标

将现有的Flask + 原生JavaScript企业服务管理系统重写为 **Flask后端 + Vue 2前端** 的现代化架构。

### 核心目标
1. **前端现代化**: 使用Vue 2 + Element UI构建现代化界面
2. **UI美化**: 不需要1:1复刻原设计，要设计更美观的企业级UI
3. **组件化开发**: 提高代码复用性和可维护性
4. **用户体验优化**: 流畅的交互和清晰的信息架构
5. **便于后续集成**: 代码结构清晰，便于后续连接真实数据库

---

## 🔧 技术栈要求

### 前端技术栈
- **核心框架**: Vue 2.6.x (不是Vue 3!)
- **UI组件库**: Element UI 2.15.x
- **路由**: Vue Router 3.x
- **状态管理**: Vuex 3.x
- **HTTP客户端**: Axios
- **图表库**: ECharts 5.x (用于数据可视化)
- **构建工具**: Vue CLI / Webpack
- **JavaScript**: ES6+

### 后端技术栈
- **框架**: Flask (保持不变)
- **数据源**: JSON Mock数据 (database/full_data.json)
- **API风格**: RESTful
- **响应格式**: 统一JSON格式

---

## 📦 本次重写范围（第一阶段）

### ✅ 必须实现的功能模块

#### 1. 登录页面
- 用户名/密码登录
- 记住我功能
- 登录验证
- 错误提示

#### 2. 首页（包含3个核心功能）
- **客户选择器**: 下拉选择 + 搜索
- **四象限任务看板**: 4象限展示、任务CRUD、拖拽排序
- **新闻展示模块**: 列表展示、详情查看、分页

#### 3. 贷后管理模块（完整功能）
- 贷后档案管理（列表、创建、编辑、详情）
- 月度监控（数据录入、历史查看、趋势图表）
- 季度财务（财务数据、应收应付TOP5）
- 风险预警（仪表盘、预警列表）

### ❌ 暂不实现
- 其他业务模块
- 文件上传下载
- 复杂权限管理

---

## 🎨 UI设计要求

### 总体原则
- ✅ 现代化设计（Element UI风格）
- ✅ 专业企业级界面
- ✅ 视觉一致性
- ❌ 不需要1:1复刻原设计

### 配色建议
- 主色: #409EFF (Element UI蓝) 或 #1890FF (蚂蚁金服蓝)
- 成功: #67C23A
- 警告: #E6A23C
- 危险: #F56C6C

### 布局结构
- 顶部导航栏 (Logo、面包屑、用户信息)
- 左侧菜单栏
- 主内容区

---

## 📁 推荐项目结构

```
src/
├── main.js
├── App.vue
├── router/index.js
├── store/
│   ├── index.js
│   └── modules/ (user, company, task, news, postLoan)
├── views/
│   ├── Login.vue
│   ├── Home.vue
│   └── PostLoan/ (Index, ProfileList, MonthlyReport...)
├── components/
│   ├── Layout/ (Header, Sidebar, MainLayout)
│   ├── CompanySelector.vue
│   ├── TaskBoard/
│   └── NewsCard.vue
├── api/ (request, auth, company, task, news, postLoan)
├── mock/full_data.json
└── utils/ (auth, validate, date)
```

---

## 🔌 API接口（使用Mock数据）

### 统一响应格式
```json
{
  "status": "success",
  "data": { ... },
  "message": "操作成功"
}
```

### 核心接口
- POST /api/login - 登录
- GET /api/companies/list - 客户列表
- GET /api/tasks - 任务列表
- GET /api/news/list - 新闻列表
- GET /api/post-loan/profiles - 贷后档案列表

详细API文档见 api_documentation.md

---

## 💾 Mock数据说明

数据来源: database/full_data.json (真实业务数据)

包含:
- 13家企业客户
- 23条任务
- 38条新闻
- 16个贷后档案
- 24个月度监控记录

---

## 🎬 详细功能需求

### 1. 登录页 (Login.vue)
- 表单: 用户名、密码、记住我
- 验证和错误提示
- Element UI: el-form, el-input, el-button

### 2. 客户选择器 (CompanySelector.vue)
- el-select + filterable (可搜索)
- 选中后更新Vuex的currentCompany
- 其他组件监听currentCompany变化

### 3. 四象限任务看板 (TaskBoard/)
- 2x2网格，4个象限
- 任务卡片: 标题、描述、截止日期、状态
- CRUD操作: 创建、编辑、删除、切换状态
- 可选: 拖拽排序(vuedraggable)

### 4. 新闻展示
- 列表或卡片展示
- 字段: 标题、摘要、来源、时间
- el-pagination 分页

### 5. 贷后管理

#### 档案管理
- el-table 列表
- 对话框表单: 客户、金额、日期、利率、风险等级
- 档案详情页

#### 月度监控
- 表单: 月份、收入、利润、现金流、存款、贷款
- ECharts趋势图: 折线图、柱状图

#### 季度财务
- 季度数据录入
- 应收应付TOP5表格
- ECharts可视化

---

## 🎯 Vuex状态管理

### user模块
```javascript
{
  state: { id, username, role, token, isAuthenticated },
  actions: { login, logout }
}
```

### company模块
```javascript
{
  state: { currentCompany, companyList },
  actions: { selectCompany, fetchCompanyList }
}
```

### task模块
```javascript
{
  state: { tasks: { important_urgent: [], ... } },
  actions: { fetchTasks, createTask, updateTask, deleteTask }
}
```

---

## 🔐 路由配置

```javascript
routes = [
  { path: '/login', component: Login },
  { 
    path: '/', 
    component: MainLayout,
    meta: { requiresAuth: true },
    children: [
      { path: 'home', component: Home },
      { path: 'news', component: News },
      { 
        path: 'post-loan',
        children: [
          { path: 'index', component: PostLoanIndex },
          { path: 'profiles', component: ProfileList },
          { path: 'monthly', component: MonthlyReport },
          { path: 'quarterly', component: QuarterlyReport }
        ]
      }
    ]
  }
]
```

路由守卫: 检查isAuthenticated

---

## ✅ 验收标准

- [ ] 登录功能正常
- [ ] 客户选择器工作正常
- [ ] 四象限看板所有功能可用
- [ ] 新闻展示正常
- [ ] 贷后管理所有功能可用
- [ ] 界面美观现代
- [ ] 代码清晰有注释
- [ ] 无Console错误

---

## 📝 交付方式

建议分阶段交付:
1. 项目初始化 + 登录页
2. 首页布局 + 客户选择器
3. 四象限任务看板
4. 新闻展示
5. 贷后档案管理
6. 月度监控 + 季度报告
7. 整体优化

每阶段完成后等待确认再继续。

---

## 🚀 开始开发

1. 阅读本文档和business_logic.md
2. 用Vue CLI创建项目
3. 安装Element UI和其他依赖
4. 配置Router和Vuex
5. 导入Mock数据
6. 从登录页开始开发...

---

## ❓ 常见问题

**Q: 为什么用Vue 2?**
A: 生态成熟，Element UI支持更好。

**Q: Mock数据怎么用?**
A: 前端拦截器或简单Flask服务返回JSON。

**Q: 必须用ECharts吗?**
A: 贷后管理的图表强烈建议用，体验更好。

---

**祝开发顺利！打造优秀的企业服务系统！** 🎉
