# 企业服务系统 - 业务逻辑说明

本文档详细说明系统的核心业务逻辑，供Vue重写时参考。

---

## 1. 用户认证系统

### 1.1 登录流程
**相关函数**: `api_login()`, `serve_login()`

**流程说明**:
1. 用户访问系统，如果未登录则跳转到登录页 (`/login`)
2. 用户输入用户名和密码
3. 后端验证：
   - 查询`users`表匹配用户名
   - 使用`werkzeug.security.check_password_hash`验证密码
   - 验证成功后使用Flask-Login的`login_user()`建立会话
4. 支持"记住我"功能（30天有效期）
5. 登录成功后跳转到首页 (`/`)

**数据表**: `users`
- 字段：id, username, password_hash, role, created_at, last_login

**角色系统**:
- `admin`: 管理员，拥有全部权限
- `user`: 普通用户，部分功能受限

### 1.2 退出登录
**相关函数**: `api_logout()`

使用Flask-Login的`logout_user()`清除会话，返回登录页。

---

## 2. 客户管理系统

### 2.1 客户列表和选择
**相关函数**: `get_companies_list()`, `company_data_api()`

**功能说明**:
1. **客户列表获取** (`GET /api/companies/list`):
   - 返回所有客户的基本信息
   - 包含：客户ID、统一社会信用代码、公司名称、简称等
   - 数据来源：`companies`表

2. **客户选择器**:
   - 前端展示下拉选择框
   - 支持搜索（按公司名称或简称）
   - 选中客户后，全局状态存储当前客户ID
   - 其他功能模块基于当前选中客户加载数据

### 2.2 客户详情
**相关函数**: `get_company_details()`, `get_company_full_data()`

**数据结构**:
- `companies`表有**104个字段**，包含：
  - 基本信息：名称、地址、联系人
  - 财务信息：授信额度、贷款信息
  - 业务信息：产品类型、合同信息
  - 状态信息：创建时间、更新时间

### 2.3 客户数据补充
**相关函数**: `save_company_supplement_info()`, `auto_save_company_data()`

**功能**:
- 用户可以在线补充客户信息
- 支持自动保存（防止数据丢失）
- 实时验证必填字段

---

## 3. 四象限任务管理系统

### 3.1 四象限概念
将任务按照**重要性**和**紧急性**分为4个象限：
1. **重要且紧急** (important_urgent): 立即处理
2. **重要不紧急** (important_not_urgent): 计划处理
3. **紧急不重要** (urgent_not_important): 委托处理
4. **不重要不紧急** (not_important_not_urgent): 有空再做

### 3.2 任务CRUD操作

#### 3.2.1 获取任务列表
**函数**: `get_tasks()`
**接口**: `GET /api/tasks`

**查询参数**:
- `company_id` (可选): 筛选特定客户的任务
- `quadrant` (可选): 筛选特定象限的任务
- `status` (可选): 筛选任务状态（pending/completed）

**返回**:
- 任务列表，包含：任务ID、标题、描述、象限、优先级、状态、截止日期等

#### 3.2.2 创建任务
**函数**: `create_task()`
**接口**: `POST /api/tasks`

**请求体**:
```json
{
  "title": "任务标题",
  "description": "任务描述",
  "quadrant": "important_urgent",
  "priority": 1,
  "deadline": "2025-12-31",
  "company_id": "xxx" (可选)
}
```

#### 3.2.3 更新任务
**函数**: `update_task()`
**接口**: `PUT /api/tasks/:task_id`

支持更新任务的所有字段。

#### 3.2.4 切换任务状态
**函数**: `toggle_task_status()`
**接口**: `PUT /api/tasks/:task_id/toggle`

在pending和completed之间切换。

#### 3.2.5 归档任务
**函数**: `archive_completed_task()`
**接口**: `POST /api/tasks/:task_id/archive`

将已完成的任务移动到归档表 (`completed_tasks_archive`)。

#### 3.2.6 删除任务
**函数**: `delete_task()`
**接口**: `DELETE /api/tasks/:task_id`

永久删除任务。

### 3.3 任务展示逻辑
**前端展示**:
- 4个区域，对应4个象限
- 每个象限内的任务按优先级和截止日期排序
- 支持拖拽在象限之间移动任务
- 任务卡片显示：标题、截止日期、关联客户（如有）

---

## 4. 新闻聚合系统

### 4.1 新闻数据来源
**相关函数**: `init_news_module()`, `get_today_news()`

**功能说明**:
1. **新闻爬取**:
   - 使用`core/news_crawler.py`定时抓取新闻
   - 来源：多个财经新闻网站
   - 存储到`daily_news_digest`表

2. **新闻代理**:
   - 系统内嵌新闻聚合服务（基于newsnow）
   - 路由：`/news/`, `/news-api/*`
   - 代理外部新闻源API

### 4.2 新闻展示
**接口**: `GET /api/news/list` (需要自己实现或使用现有代理)

**数据表**: `daily_news_digest`
- 字段：id, title, summary, url, source, published_date, image_url, created_at

**前端展示**:
- 新闻列表：标题、摘要、来源、时间
- 点击查看详情（跳转到原文或展示完整内容）
- 支持分页或无限滚动加载
- 可按日期筛选

### 4.3 新闻图片处理
**函数**: `refresh_news_images()`

处理新闻图片的本地化存储和更新。

---

## 5. 贷后管理系统（重点）

### 5.1 贷后管理概述
贷后管理是对已放款客户的持续监控和风险管理。

**核心功能**:
1. 贷后档案管理
2. 月度监控
3. 季度财务数据
4. 应收应付款TOP5
5. 监控报告生成

### 5.2 贷后档案管理

#### 5.2.1 创建贷后档案
**函数**: `create_post_loan_profile()`
**接口**: `POST /api/post-loan/profiles`

**数据表**: `post_loan_profiles`
**字段**:
- company_id: 关联客户ID
- loan_amount: 贷款金额
- loan_start_date: 放款日期
- loan_end_date: 到期日期
- interest_rate: 利率
- status: 状态（active/closed）
- risk_level: 风险等级

**业务逻辑**:
1. 选择客户
2. 填写贷款基本信息
3. 系统自动创建监控任务（提醒定期更新数据）

#### 5.2.2 查看贷后档案
**函数**: `get_post_loan_profile()`
**接口**: `GET /api/post-loan/profiles/:company_id`

返回客户的贷后档案详情。

#### 5.2.3 批量导入贷后数据
**函数**: `import_post_loan_csv()`, `import_post_loan_data_from_csv()`
**接口**: `POST /api/post-loan/import`

支持从CSV文件批量导入贷后数据。

### 5.3 月度监控

**数据表**: `post_loan_monitoring_reports`

**监控内容**:
- 每月更新客户经营数据
- 字段包括：
  - 营业收入
  - 利润
  - 现金流
  - 存款余额
  - 贷款余额
  - 风险预警指标

**函数**:
- 创建监控报告
- 更新监控数据
- 查看历史监控记录

### 5.4 季度财务数据

**数据表**:
- `post_loan_quarterly_data`: 季度财务指标
- `post_loan_quarterly_receivables`: 季度应收账款
- `post_loan_quarterly_payables`: 季度应付账款
- `post_loan_ar_top5`: 应收账款TOP5客户
- `post_loan_ap_top5`: 应付账款TOP5客户

**业务逻辑**:
1. 每季度收集客户财务数据
2. 录入主要财务指标
3. 录入应收/应付款TOP5明细
4. 系统自动计算财务比率和风险指标

### 5.5 银行信贷明细

**数据表**: `post_loan_bank_details`

**内容**:
- 客户在其他银行的授信情况
- 已使用额度
- 未使用额度
- 风险敞口分析

### 5.6 风险预警

**逻辑**:
- 根据财务指标自动计算风险等级
- 异常指标自动提醒
- 生成风险预警报告

**预警指标示例**:
- 资产负债率 > 70%
- 流动比率 < 1.0
- 应收账款周转率异常
- 存款大幅下降

### 5.7 前端界面建议

**贷后管理主页**:
- 左侧：贷后客户列表（按风险等级排序）
- 右侧：选中客户的详细监控数据

**功能模块**:
1. **档案管理**:
   - 创建档案表单
   - 档案列表
   - 档案详情页

2. **月度监控**:
   - 月度数据录入表单
   - 历史数据列表
   - 数据趋势图表（ECharts）

3. **季度报告**:
   - 季度财务录入
   - TOP5应收/应付款录入
   - 自动生成财务分析报告

4. **风险预警**:
   - 风险仪表盘
   - 预警列表
   - 详细分析页

---

## 6. 业务模块系统

系统还包含多个业务模块，每个模块都有独立的功能：

### 6.1 产品准入 (product_admission)
- 新产品申请和审批流程

### 6.2 额度复核 (quota_review)
- 客户授信额度的定期复核

### 6.3 客户评级 (client_rating)
- 客户信用评级
- 生成评级报告

### 6.4 合同放款 (contract_disbursement)
- 合同制作
- 放款流程管理

### 6.5 存款服务 (deposit_services)
- 协定存款业务
- 生成存款协议

### 6.6 利息计算 (interest_calculation)
- 贷款利息计算
- 生成付息通知书

### 6.7 价格减免 (price_reduction)
- 服务价格优惠申请
- 审批流程

### 6.8 客户拓展 (customer_engagement)
- 客户营销计划
- 服务方案制定

---

## 7. 数据流转逻辑

### 7.1 典型使用流程
```
1. 用户登录
   ↓
2. 进入首页
   ↓
3. 选择客户（客户选择器）
   ↓
4. 查看该客户的：
   - 四象限任务
   - 贷后监控数据
   - 业务办理进度
   ↓
5. 处理任务/更新数据/办理业务
   ↓
6. 系统记录操作日志
```

### 7.2 数据关联
- **客户** (`companies`) 是核心
- **任务** (`tasks`) 可关联客户
- **贷后档案** (`post_loan_profiles`) 必须关联客户
- **业务模块数据** 通过`company_id`关联客户

---

## 8. 前端状态管理建议

### 8.1 Vuex State结构
```javascript
{
  user: {
    id: '',
    username: '',
    role: '',
    isAuthenticated: false
  },
  currentCompany: {
    id: '',
    name: '',
    shortName: '',
    // ...其他字段
  },
  tasks: {
    important_urgent: [],
    important_not_urgent: [],
    urgent_not_important: [],
    not_important_not_urgent: []
  },
  news: {
    list: [],
    total: 0,
    currentPage: 1
  },
  postLoan: {
    profiles: [],
    currentProfile: null,
    monitoringReports: []
  }
}
```

### 8.2 关键Actions
- `login()`: 登录
- `logout()`: 登出
- `selectCompany()`: 选择客户
- `fetchTasks()`: 获取任务
- `createTask()`: 创建任务
- `updateTask()`: 更新任务
- `fetchNews()`: 获取新闻
- `fetchPostLoanProfile()`: 获取贷后档案

---

## 9. Mock数据使用说明

在Vue重写版本中，所有数据都来自`database/full_data.json`。

### 9.1 Mock API实现方式
**方案A**: Flask后端Mock
```python
# 读取full_data.json
with open('database/full_data.json', 'r', encoding='utf-8') as f:
    mock_data = json.load(f)

@app.route('/api/companies/list')
def get_companies_mock():
    return jsonify({
        "status": "success",
        "data": mock_data['companies'],
        "message": "获取成功"
    })
```

**方案B**: Vue前端Mock
```javascript
// 在Vue项目中导入JSON
import mockData from '@/mock/full_data.json'

// 在axios拦截器或vuex action中使用
```

### 9.2 数据筛选和查询
虽然是Mock数据，但前端仍需实现：
- 列表分页
- 条件筛选
- 搜索功能
- 排序功能

示例：
```javascript
// 客户搜索
const searchCompanies = (keyword) => {
  return mockData.companies.filter(c =>
    c.company_name.includes(keyword) ||
    c.short_name.includes(keyword)
  )
}
```

---

## 10. 关键业务规则

### 10.1 权限控制
- 管理员可以访问所有功能
- 普通用户不能访问：
  - 用户管理
  - 系统配置
  - 部分敏感报表

### 10.2 数据验证
- 必填字段检查
- 数据格式验证（日期、金额、手机号等）
- 业务逻辑验证（如贷款到期日期必须晚于起始日期）

### 10.3 自动计算
- 贷后管理中的财务比率自动计算
- 风险等级自动评估
- 任务优先级自动排序

---

## 总结

本文档涵盖了系统的核心业务逻辑，特别详细说明了**贷后管理模块**的完整功能。

在Vue重写时，建议：
1. 严格遵循现有业务逻辑
2. 使用Element UI组件提升用户体验
3. 用ECharts美化数据展示
4. 保持数据结构与现有系统一致
5. 优先实现核心功能，再完善细节

如有疑问，请参考`backend_code/main.py`中的具体实现代码。
