/**
 * 银企直联模块 - 遵循第8章标准规范
 * 实现数据展示、自动保存、文档生成功能
 */

class YingqiZhilianModule {
    constructor() {
        this.container = null;
        this.customerData = null;
        this.currentCompanyId = null;
        this.currentFullData = null;
        this.eventListeners = [];

        // 模块名称（用于本地存储）
        this.moduleName = 'yingqi_zhilian';
    }

    /**
     * 标准初始化接口
     * @param {HTMLElement} containerElement - 外壳提供的容器
     * @param {Object} customerData - 外壳提供的客户数据
     */
    async init(containerElement, customerData) {
        console.log('🏦 银企直联模块初始化...', { containerElement, customerData });

        this.container = containerElement;
        this.customerData = customerData;
        this.currentCompanyId = customerData?.id;

        // 确保客户上下文正确获取
        if (!this.customerData && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
            this.customerData = {
                id: unifiedCockpitManager.currentCustomer.id,
                name: unifiedCockpitManager.currentCustomer.name,
                company_name: unifiedCockpitManager.currentCustomer.name  // 兼容性字段
            };
            this.currentCompanyId = this.customerData.id;
            console.log('✅ 从统一驾驶舱获取客户信息:', this.customerData);
        }

        // 确保customerData中包含name字段（兼容性处理）
        if (this.customerData && !this.customerData.name && this.customerData.company_name) {
            this.customerData.name = this.customerData.company_name;
            console.log('✅ 添加name字段兼容性处理:', this.customerData);
        }

        // 验证客户数据完整性
        if (!this.customerData || !this.currentCompanyId) {
            console.error('❌ 客户数据不完整:', { customerData: this.customerData, currentCompanyId: this.currentCompanyId });
            throw new Error('客户数据不完整，无法初始化模块');
        }

        try {
            // 渲染模块界面
            this.renderModuleInterface();

            // 绑定事件
            this.bindEvents();

            // 绑定资料清单勾选事件
            this.bindChecklistEvents();

            console.log('✅ 银企直联模块初始化完成');

        } catch (error) {
            console.error('❌ 银企直联模块初始化失败:', error);
            throw error;
        }
    }

    /**
     * 标准销毁接口
     */
    async destroy() {
        console.log('🗑️ 银企直联模块销毁...');
        
        try {
            // 清除事件监听
            this.clearEventListeners();
            
            // 清空容器
            if (this.container) {
                this.container.innerHTML = '';
            }
            
            // 重置状态
            this.container = null;
            this.customerData = null;
            
            console.log('✅ 银企直联模块销毁完成');
            
        } catch (error) {
            console.error('❌ 银企直联模块销毁失败:', error);
        }
    }

    renderModuleInterface() {
        if (!this.container) {
            throw new Error('容器未初始化');
        }

        this.container.innerHTML = `
            <!-- 固定资料清单 - 银企直联模块 -->
            <div class="fixed-task-checklist">
                <div class="checklist-title">📋 银企直联资料清单</div>
                <div class="checklist-content">
                    <div class="task-item" data-task="oa-document">
                        <input type="checkbox" class="task-checkbox" id="check-oa-document">
                        <span class="task-text">1. OA正文</span>
                    </div>
                    <div class="task-item" data-task="authorization-letter">
                        <input type="checkbox" class="task-checkbox" id="check-authorization-letter">
                        <span class="task-text">2. 授权书</span>
                    </div>
                    <div class="task-item" data-task="service-agreement">
                        <input type="checkbox" class="task-checkbox" id="check-service-agreement">
                        <span class="task-text">3. 银企直联服务协议</span>
                    </div>
                    <div class="task-item" data-task="application-form">
                        <input type="checkbox" class="task-checkbox" id="check-application-form">
                        <span class="task-text">4. 综合申请书</span>
                    </div>
                </div>
            </div>

            <div class="yingqi-zhilian-module">
                <!-- 模块头部 -->
                <div class="module-header">
                    <div class="header-left">
                        <h2 class="module-title">🏦 银企直联服务</h2>
                        <p class="module-subtitle">为 ${this.customerData?.name || this.customerData?.company_name || '客户'} 提供银企直联服务</p>
                    </div>
                    <div class="header-right">
                        <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回模块选择</button>
                    </div>
                </div>

                <!-- 数据展示和编辑区域 -->
                <div class="card" id="data-display-section">
                    <h3>📊 公司数据展示与编辑</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        查看和编辑公司相关数据，修改后自动保存
                    </p>

                    <div style="text-align: center; margin: 15px 0;">
                        <button id="load-company-data" class="btn btn-primary" onclick="yingqiZhilianModule.loadCompanyDataDisplay()">
                            🔍 检索公司数据
                        </button>
                        <span id="auto-save-status" style="margin-left: 15px; color: #28a745; display: none;">
                            ✅ 已自动保存
                        </span>
                    </div>

                    <div id="company-data-container" style="display: none;">
                        <!-- 动态生成的公司数据表单将在这里显示 -->
                    </div>
                </div>

                <!-- 文档生成区域 -->
                <div class="card" id="document-generation-section">
                    <h3>📤 文档生成功能</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        以下银企直联文档可一键生成或单独生成
                    </p>

                    <div style="text-align: center; margin-bottom: 20px;">
                        <button id="generate-all-documents" class="btn btn-primary" onclick="yingqiZhilianModule.generateDocuments()" style="padding: 12px 24px; font-size: 16px;">
                            ✨ 一键生成全部文档
                        </button>
                    </div>

                    <div style="display: grid; gap: 10px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📄 OA正文</span>
                                <small style="display: block; color: #6c757d;">银企直联业务OA正文文档</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="yingqiZhilianModule.generateSingleDocument('oa-document')">
                                生成
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📋 授权书</span>
                                <small style="display: block; color: #6c757d;">银企直联业务授权文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="yingqiZhilianModule.generateSingleDocument('authorization-letter')">
                                生成
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📑 服务协议</span>
                                <small style="display: block; color: #6c757d;">银企直联服务协议文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="yingqiZhilianModule.generateSingleDocument('service-agreement')">
                                生成
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📝 综合申请书</span>
                                <small style="display: block; color: #6c757d;">银企直联业务申请文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="yingqiZhilianModule.generateSingleDocument('application-form')">
                                生成
                            </button>
                        </div>
                    </div>

                    <div id="generation-result" style="display: none; margin-top: 15px;">
                        <!-- 文档生成结果将在这里显示 -->
                    </div>
                </div>

                <!-- 状态反馈区域 -->
                <div class="status-feedback" id="status-feedback">
                    <div class="feedback-content">
                        <span class="feedback-icon">ℹ️</span>
                        <span class="feedback-text">请先检索公司数据，然后生成文档</span>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 绑定资料清单勾选事件
     */
    bindChecklistEvents() {
        // 为所有勾选框绑定事件
        const checkboxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox');

        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskItem = e.target.closest('.task-item');
                const taskId = taskItem.getAttribute('data-task');

                if (e.target.checked) {
                    taskItem.classList.add('completed');
                    console.log(`✅ 银企直联资料项目已勾选: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    console.log(`⬜ 银企直联资料项目已取消: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, false);
                }

                // 检查是否所有项目都已勾选
                this.checkAllItemsCompleted();
            });
        });

        // 加载之前保存的勾选状态
        this.loadChecklistState();
    }

    /**
     * 保存勾选状态到本地存储
     */
    saveChecklistState(taskId, isChecked) {
        const storageKey = `${this.moduleName}_checklist_${this.currentCompanyId}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    /**
     * 从本地存储加载勾选状态
     */
    loadChecklistState() {
        const storageKey = `${this.moduleName}_checklist_${this.currentCompanyId}`;
        const checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');

        // 首先确保所有复选框都是未勾选状态（修复默认勾选问题）
        const allCheckboxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const allTaskItems = this.container.querySelectorAll('.fixed-task-checklist .task-item');

        allCheckboxes.forEach(checkbox => {
            checkbox.checked = false;
        });

        allTaskItems.forEach(taskItem => {
            taskItem.classList.remove('completed');
        });

        // 然后根据保存的状态设置勾选状态
        Object.keys(checklistState).forEach(taskId => {
            const checkbox = this.container.querySelector(`[data-task="${taskId}"] .task-checkbox`);
            const taskItem = this.container.querySelector(`[data-task="${taskId}"]`);

            if (checkbox && taskItem && checklistState[taskId] === true) {
                checkbox.checked = true;
                taskItem.classList.add('completed');
            }
        });

        console.log(`✅ 银企直联模块清单状态已加载，存储键: ${storageKey}`);
    }

    /**
     * 检查是否所有项目都已勾选
     */
    checkAllItemsCompleted() {
        const checkboxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');

        if (checkboxes.length > 0 && checkedBoxes.length === checkboxes.length) {
            console.log('🎉 所有银企直联资料项目已完成！');
            // 可以在这里添加完成提示或其他逻辑
        }
    }

    /**
     * 重置清单状态（清理localStorage中的勾选状态）
     */
    resetChecklistState() {
        const storageKey = `${this.moduleName}_checklist_${this.currentCompanyId}`;
        localStorage.removeItem(storageKey);

        // 重新加载清单状态（此时会是未勾选状态）
        this.loadChecklistState();

        console.log(`✅ 银企直联模块清单状态已重置`);
    }

    /**
     * 加载公司数据展示
     */
    async loadCompanyDataDisplay() {
        try {
            console.log('🔍 [数据展示] 开始加载公司数据...');

            if (!this.currentCompanyId) {
                alert('请先选择一个客户');
                return;
            }

            // 显示加载状态
            const loadButton = document.getElementById('load-company-data');
            const container = document.getElementById('company-data-container');

            if (loadButton) {
                loadButton.disabled = true;
                loadButton.innerHTML = '🔄 加载中...';
            }

            // 获取完整公司数据
            const response = await fetch(`/api/companies/${this.currentCompanyId}/full-data`);

            if (!response.ok) {
                throw new Error(`API请求失败: ${response.status}`);
            }

            const result = await response.json();

            if (result.status !== 'success') {
                throw new Error(result.message || 'API返回错误');
            }

            this.currentFullData = result.data;
            console.log('✅ [数据展示] 完整数据加载成功:', this.currentFullData);

            // 渲染数据展示界面
            this.renderDataDisplayInterface();

            // 显示数据容器
            if (container) {
                container.style.display = 'block';
            }

            this.updateStatusFeedback('公司数据加载成功，可以进行编辑', 'success');

        } catch (error) {
            console.error('❌ [数据展示] 加载失败:', error);
            this.updateStatusFeedback('加载公司数据失败: ' + error.message, 'error');
        } finally {
            // 恢复按钮状态
            const loadButton = document.getElementById('load-company-data');
            if (loadButton) {
                loadButton.disabled = false;
                loadButton.innerHTML = '🔍 检索公司数据';
            }
        }
    }

    /**
     * 渲染数据展示界面 - 银企直联模块专用（精简版）
     */
    renderDataDisplayInterface() {
        const container = document.getElementById('company-data-container');
        if (!container || !this.currentFullData) {
            return;
        }

        // 从完整数据中提取银企直联相关字段
        const fullData = this.currentFullData.full_data;

        // 按银企直联业务逻辑重新组织数据 - 仅显示模板相关字段
        const yingqiData = {
            basic_info: {
                company_name: fullData.company_name,
                company_short_name: fullData.company_short_name,
                unified_social_credit_code: fullData.unified_social_credit_code,
                legal_representative: fullData.legal_representative,
                registered_address: fullData.registered_address
            },
            contact_info: {
                legal_rep_phone: fullData.legal_rep_phone
            },
            business_info: {
                business_scope: fullData.business_scope,
                bank_account_number: fullData.bank_account_number,
                organization_code: fullData.organization_code,
                registration_capital: fullData.registration_capital
            }
        };

        container.innerHTML = `
            <div style="display: grid; gap: 20px;">
                ${this.renderDataGroup('基础信息', yingqiData.basic_info, 'basic')}
                ${this.renderDataGroup('联系信息', yingqiData.contact_info, 'contact')}
                ${this.renderDataGroup('业务信息', yingqiData.business_info, 'business')}
            </div>
        `;

        // 绑定自动保存事件
        this.bindAutoSaveEvents();
    }

    /**
     * 渲染数据组 - 与合同支用模块保持一致的风格
     */
    renderDataGroup(groupTitle, groupData, groupKey) {
        const fields = Object.entries(groupData).filter(([key, value]) => value !== null);

        if (fields.length === 0) {
            return '';
        }

        const fieldsHtml = fields.map(([fieldName, fieldValue]) => {
            const displayName = this.getFieldDisplayName(fieldName);
            const fieldType = this.getFieldType(fieldName);
            const isReadonly = this.isReadonlyField(fieldName);

            // 根据字段类型选择不同的输入元素
            let inputElement;
            if (fieldType === 'textarea') {
                inputElement = `
                    <textarea
                        id="field-${fieldName}"
                        data-field-name="${fieldName}"
                        ${isReadonly ? 'readonly' : ''}
                        style="padding: 6px 10px; border: 1px solid ${isReadonly ? '#e9ecef' : '#ced4da'}; border-radius: 4px; background-color: ${isReadonly ? '#f8f9fa' : 'white'}; min-height: 60px; resize: vertical; font-family: inherit;"
                        ${isReadonly ? '' : 'data-auto-save="true"'}
                    >${fieldValue || ''}</textarea>
                `;
            } else {
                inputElement = `
                    <input
                        type="${fieldType}"
                        id="field-${fieldName}"
                        data-field-name="${fieldName}"
                        value="${fieldValue || ''}"
                        ${isReadonly ? 'readonly' : ''}
                        style="padding: 6px 10px; border: 1px solid ${isReadonly ? '#e9ecef' : '#ced4da'}; border-radius: 4px; background-color: ${isReadonly ? '#f8f9fa' : 'white'};"
                        ${isReadonly ? '' : 'data-auto-save="true"'}
                    />
                `;
            }

            return `
                <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 10px; align-items: ${fieldType === 'textarea' ? 'start' : 'center'}; padding: 8px; border-bottom: 1px solid #eee;">
                    <label style="font-weight: 600; color: #495057; ${fieldType === 'textarea' ? 'padding-top: 8px;' : ''}">${displayName}:</label>
                    ${inputElement}
                </div>
            `;
        }).join('');

        return `
            <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden;">
                <div style="background: #f8f9fa; padding: 12px; border-bottom: 1px solid #dee2e6;">
                    <h4 style="margin: 0; color: #495057; font-size: 16px;">📋 ${groupTitle}</h4>
                </div>
                <div style="padding: 15px;">
                    ${fieldsHtml}
                </div>
            </div>
        `;
    }

    /**
     * 获取字段显示名称 - 银企直联模块专用字段（优化版）
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            // 基础信息（只读）
            'company_name': '公司名称',
            'company_short_name': '公司简称',
            'unified_social_credit_code': '统一社会信用代码',
            'legal_representative': '法定代表人',
            'registered_address': '注册地址',

            // 联系信息
            'legal_rep_phone': '法人联系电话',

            // 银企直联相关信息
            'bank_account_number': '银行账号',
            'business_scope': '经营范围',
            'organization_code': '组织机构代码',
            'registration_capital': '注册资本'
        };

        return displayNames[fieldName] || fieldName;
    }

    /**
     * 获取字段类型 - 银企直联模块专用（优化版）
     */
    getFieldType(fieldName) {
        // 银企直联模块字段类型定义
        const telFields = ['legal_rep_phone'];
        const textareaFields = ['business_scope', 'registered_address'];
        const numberFields = ['registration_capital'];

        if (telFields.includes(fieldName)) {
            return 'tel';
        } else if (numberFields.includes(fieldName)) {
            return 'number';
        } else if (textareaFields.includes(fieldName)) {
            return 'textarea';  // 长文本字段使用textarea
        } else {
            return 'text';
        }
    }

    /**
     * 判断字段是否只读 - 银企直联模块专用
     */
    isReadonlyField(fieldName) {
        // 核心标识字段保持只读，模板相关字段允许编辑
        const readonlyFields = [
            'company_name', 'unified_social_credit_code', 'legal_representative'
        ];
        return readonlyFields.includes(fieldName);
    }

    getActionButtonClass(taskId) {
        if (taskId === 'service-agreement' || taskId === 'oa-document') {
            return 'primary';
        }
        return 'secondary';
    }

    /**
     * 绑定自动保存事件
     */
    bindAutoSaveEvents() {
        const autoSaveInputs = document.querySelectorAll('input[data-auto-save="true"]');

        autoSaveInputs.forEach(input => {
            // 防抖处理
            let saveTimeout;

            input.addEventListener('input', () => {
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => {
                    this.autoSaveField(input);
                }, 1000); // 1秒后自动保存
            });

            input.addEventListener('blur', () => {
                clearTimeout(saveTimeout);
                this.autoSaveField(input);
            });
        });
    }

    /**
     * 自动保存字段
     */
    async autoSaveField(inputElement) {
        try {
            const fieldName = inputElement.dataset.fieldName;
            const fieldValue = inputElement.value;

            console.log(`💾 [自动保存] 保存字段: ${fieldName} = ${fieldValue}`);

            const response = await fetch(`/api/companies/${this.currentCompanyId}/auto-save`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    field_name: fieldName,
                    field_value: fieldValue
                })
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.showAutoSaveStatus('✅ 已自动保存');
                console.log(`✅ [自动保存] 字段 ${fieldName} 保存成功`);
            } else {
                console.error(`❌ [自动保存] 字段 ${fieldName} 保存失败:`, result.message);
                this.showAutoSaveStatus('❌ 保存失败', 'error');
            }

        } catch (error) {
            console.error('❌ [自动保存] 保存错误:', error);
            this.showAutoSaveStatus('❌ 保存错误', 'error');
        }
    }

    /**
     * 显示自动保存状态
     */
    showAutoSaveStatus(message, type = 'success') {
        const statusElement = document.getElementById('auto-save-status');
        if (!statusElement) return;

        statusElement.textContent = message;
        statusElement.style.color = type === 'success' ? '#28a745' : '#dc3545';
        statusElement.style.display = 'inline';

        // 3秒后隐藏状态
        setTimeout(() => {
            statusElement.style.display = 'none';
        }, 3000);
    }

    /**
     * 生成文档
     */
    async generateDocuments() {
        try {
            console.log('📄 [文档生成] 开始生成银企直联文档...');

            // 多层次验证客户数据
            if (!this.currentCompanyId) {
                console.error('❌ [文档生成] 客户ID缺失');
                alert('请先选择一个客户');
                return;
            }

            // 尝试从多个来源获取客户名称 - 兼容多种字段格式
            let companyName = this.customerData?.company_name || this.customerData?.name;
            console.log('📄 [文档生成] 从customerData获取客户名称:', companyName, '数据:', this.customerData);

            if (!companyName && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
                companyName = unifiedCockpitManager.currentCustomer.name || unifiedCockpitManager.currentCustomer.company_name;
                console.log('📄 [文档生成] 从统一驾驶舱获取客户名称:', companyName);
            }

            if (!companyName) {
                console.error('❌ [文档生成] 无法获取客户名称', {
                    customerData: this.customerData,
                    customerDataKeys: this.customerData ? Object.keys(this.customerData) : 'null',
                    unifiedCockpitManager: typeof unifiedCockpitManager !== 'undefined' ? unifiedCockpitManager.currentCustomer : 'undefined'
                });
                alert('无法获取客户名称，请重新选择客户');
                return;
            }

            console.log('📄 [文档生成] 客户验证通过 - ID:', this.currentCompanyId, '名称:', companyName);

            // 显示生成状态
            const generateButton = document.getElementById('generate-all-documents');
            const resultContainer = document.getElementById('generation-result');

            if (generateButton) {
                generateButton.disabled = true;
                generateButton.innerHTML = '🔄 生成中...';
            }

            // 准备API请求数据
            const requestData = {
                company_name: companyName
            };
            console.log('📄 [文档生成] 发送API请求数据:', requestData);

            // 调用文档生成API
            const response = await fetch('/api/modules/yingqi-zhilian/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });

            console.log('📄 [文档生成] API响应状态:', response.status);

            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ [文档生成] API请求失败:', response.status, errorText);
                throw new Error(`API请求失败 (${response.status}): ${errorText}`);
            }

            const result = await response.json();
            console.log('📄 [文档生成] API响应数据:', result);

            if (result.status === 'success') {
                const data = result.data;
                const fileCount = data.file_count || 0;
                const outputPath = data.output_path || '';

                console.log('✅ [文档生成] 生成成功:', data);

                // 显示生成结果
                if (resultContainer) {
                    resultContainer.innerHTML = `
                        <div class="alert alert-success">
                            <h4>✅ 文档生成成功</h4>
                            <p>共生成 ${fileCount} 个文档文件</p>
                            <p><strong>保存路径：</strong>${outputPath}</p>
                        </div>
                    `;
                    resultContainer.style.display = 'block';
                }

                this.updateStatusFeedback(`文档生成成功，共生成${fileCount}个文件`, 'success');

                // 更新资料清单状态
                this.updateMaterialsStatus();

            } else {
                throw new Error(result.message || '文档生成失败');
            }

        } catch (error) {
            console.error('❌ [文档生成] 生成失败:', error);

            const resultContainer = document.getElementById('generation-result');
            if (resultContainer) {
                resultContainer.innerHTML = `
                    <div class="alert alert-danger">
                        <h4>❌ 文档生成失败</h4>
                        <p>${error.message}</p>
                    </div>
                `;
                resultContainer.style.display = 'block';
            }

            this.updateStatusFeedback('文档生成失败: ' + error.message, 'error');
        } finally {
            // 恢复按钮状态
            const generateButton = document.getElementById('generate-all-documents');
            if (generateButton) {
                generateButton.disabled = false;
                generateButton.innerHTML = '✨ 一键生成全部文档';
            }
        }
    }

    /**
     * 生成单个文档
     */
    async generateSingleDocument(documentType) {
        try {
            console.log(`📄 [单独文档生成] 开始生成: ${documentType}`);

            // 验证客户数据
            if (!this.currentCompanyId) {
                alert('请先选择一个客户');
                return;
            }

            // 兼容多种字段格式获取客户名称
            let companyName = this.customerData?.company_name || this.customerData?.name;
            console.log(`📄 [单独文档生成] 从customerData获取客户名称:`, companyName, '数据:', this.customerData);

            if (!companyName && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
                companyName = unifiedCockpitManager.currentCustomer.name || unifiedCockpitManager.currentCustomer.company_name;
                console.log(`📄 [单独文档生成] 从统一驾驶舱获取客户名称:`, companyName);
            }

            if (!companyName) {
                console.error(`❌ [单独文档生成] 无法获取客户名称`, {
                    customerData: this.customerData,
                    customerDataKeys: this.customerData ? Object.keys(this.customerData) : 'null'
                });
                alert('无法获取客户名称，请重新选择客户');
                return;
            }

            // 显示生成状态
            const generateButton = event.target;
            const originalText = generateButton.innerHTML;
            generateButton.disabled = true;
            generateButton.innerHTML = '🔄 生成中...';

            // 调用单独文档生成API（这里可以扩展为不同的API端点）
            const response = await fetch('/api/modules/yingqi-zhilian/generate-single', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_name: companyName,
                    document_type: documentType
                })
            });

            console.log(`📄 [单独文档生成] API响应状态:`, response.status);

            if (!response.ok) {
                // 如果单独API不存在，回退到全量生成
                console.log(`📄 [单独文档生成] 回退到全量生成API`);
                return this.generateDocuments();
            }

            const result = await response.json();
            console.log(`📄 [单独文档生成] API响应数据:`, result);

            if (result.status === 'success') {
                console.log(`✅ [单独文档生成] ${documentType} 生成成功`);

                // 显示生成结果
                const resultContainer = document.getElementById('generation-result');
                if (resultContainer) {
                    resultContainer.innerHTML = `
                        <div class="alert alert-success">
                            <h4>✅ ${this.getDocumentDisplayName(documentType)} 生成成功</h4>
                            <p>文档已保存到指定目录</p>
                        </div>
                    `;
                    resultContainer.style.display = 'block';
                }

                // 更新对应的资料清单项目
                this.updateSingleMaterialStatus(documentType);

                this.updateStatusFeedback(`${this.getDocumentDisplayName(documentType)} 生成成功`, 'success');

            } else {
                throw new Error(result.message || '文档生成失败');
            }

        } catch (error) {
            console.error(`❌ [单独文档生成] ${documentType} 生成失败:`, error);
            alert(`生成 ${this.getDocumentDisplayName(documentType)} 失败: ${error.message}`);
        } finally {
            // 恢复按钮状态
            if (event && event.target) {
                event.target.disabled = false;
                event.target.innerHTML = '生成';
            }
        }
    }

    /**
     * 获取文档显示名称
     */
    getDocumentDisplayName(documentType) {
        const displayNames = {
            'oa-document': 'OA正文',
            'authorization-letter': '授权书',
            'service-agreement': '服务协议',
            'application-form': '综合申请书'
        };
        return displayNames[documentType] || documentType;
    }

    /**
     * 更新单个资料清单项目状态
     */
    updateSingleMaterialStatus(documentType) {
        const checkbox = this.container.querySelector(`[data-task="${documentType}"] .task-checkbox`);
        if (checkbox && !checkbox.checked) {
            checkbox.checked = true;
            checkbox.closest('.task-item').classList.add('completed');
            this.saveChecklistState(documentType, true);
            console.log(`✅ 资料清单项目已自动勾选: ${documentType}`);
        }

        // 检查是否所有项目都已完成
        this.checkAllItemsCompleted();
    }

    /**
     * 更新资料清单状态 - 全部文档生成后
     */
    updateMaterialsStatus() {
        // 自动勾选所有资料项目
        const taskTypes = ['oa-document', 'authorization-letter', 'service-agreement', 'application-form'];

        taskTypes.forEach(taskType => {
            const checkbox = this.container.querySelector(`[data-task="${taskType}"] .task-checkbox`);
            if (checkbox && !checkbox.checked) {
                checkbox.checked = true;
                checkbox.closest('.task-item').classList.add('completed');
                this.saveChecklistState(taskType, true);
                console.log(`✅ 资料清单项目已自动勾选: ${taskType}`);
            }
        });

        // 检查是否所有项目都已完成
        this.checkAllItemsCompleted();
    }

    /**
     * 更新状态反馈
     */
    updateStatusFeedback(message, type = 'info') {
        const feedbackElement = document.getElementById('status-feedback');
        if (!feedbackElement) return;

        const iconMap = {
            'info': 'ℹ️',
            'success': '✅',
            'error': '❌',
            'warning': '⚠️'
        };

        const icon = iconMap[type] || 'ℹ️';

        feedbackElement.innerHTML = `
            <div class="feedback-content">
                <span class="feedback-icon">${icon}</span>
                <span class="feedback-text">${message}</span>
            </div>
        `;
    }

    bindEvents() {
        // 绑定任务按钮点击事件
        const actionButtons = this.container.querySelectorAll('.action-btn');
        actionButtons.forEach(button => {
            const clickHandler = (e) => {
                const action = e.target.getAttribute('data-action');
                if (action) {
                    this.handleTaskAction(action);
                }
            };
            button.addEventListener('click', clickHandler);
            this.eventListeners.push({ element: button, event: 'click', handler: clickHandler });
        });
    }

    async handleTaskAction(action) {
        console.log('🎯 执行任务:', action);
        
        try {
            switch (action) {
                case 'generate-agreement':
                    await this.generateServiceAgreement();
                    break;
                case 'generate-oa':
                    await this.openOAWorkspace();
                    break;
                case 'download-auth':
                    this.downloadAuthForm();
                    break;
                case 'download-app':
                    this.downloadAppForm();
                    break;
                default:
                    console.warn('未知操作:', action);
            }
        } catch (error) {
            console.error('❌ 任务执行失败:', error);
            this.updateStatusFeedback(`操作失败: ${error.message}`, 'error');
        }
    }

    async generateServiceAgreement() {
        this.updateStatusFeedback('正在生成《服务协议》...', 'processing');

        try {
            const response = await fetch('http://localhost:5000/api/documents/generate_agreement', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ company_id: this.customerData.id })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `HTTP ${response.status}`);
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${this.customerData.company_name}_服务协议.docx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            this.updateStatusFeedback('《服务协议》生成成功，已自动下载', 'success');
            this.markTaskCompleted('service-agreement');

        } catch (error) {
            console.error('生成服务协议失败:', error);
            this.updateStatusFeedback(`生成文档失败: ${error.message}`, 'error');
        }
    }

    async openOAWorkspace() {
        this.updateStatusFeedback('正在打开OA协作工作台...', 'processing');
        
        try {
            // 显示OA工作台模态窗口
            const modal = this.container.querySelector('#oa-workspace-modal');
            if (modal) {
                modal.style.display = 'flex';
                
                // 这里可以加载OA工作台的具体实现
                // 为了简化，暂时显示一个占位符
                const modalContent = modal.querySelector('.oa-workspace-content');
                modalContent.innerHTML = `
                    <div class="oa-workspace-placeholder">
                        <h3>🤖 OA正文人机协作工作台</h3>
                        <p>此功能正在加载中...</p>
                        <button onclick="this.closest('.oa-workspace-modal').style.display='none'">关闭</button>
                    </div>
                `;
                
                this.updateStatusFeedback('OA协作工作台已打开', 'success');
            }
        } catch (error) {
            console.error('打开OA工作台失败:', error);
            this.updateStatusFeedback(`打开工作台失败: ${error.message}`, 'error');
        }
    }

    downloadAuthForm() {
        this.updateStatusFeedback('《授权书》下载完成（模拟）', 'success');
        this.markTaskCompleted('authorization-form');
    }

    downloadAppForm() {
        this.updateStatusFeedback('《申请书》下载完成（模拟）', 'success');
        this.markTaskCompleted('application-form');
    }

    markTaskCompleted(taskId) {
        // 更新任务状态
        const task = this.workflowTasks.find(t => t.id === taskId);
        if (task) {
            task.completed = true;
        }

        // 更新界面
        const checkbox = this.container.querySelector(`#task-${taskId}`);
        if (checkbox) {
            checkbox.checked = true;
        }

        const button = this.container.querySelector(`[data-action="${this.getTaskAction(taskId)}"]`);
        if (button) {
            button.disabled = true;
        }

        this.updateProgress();
    }

    updateProgress() {
        const completedTasks = this.workflowTasks.filter(task => task.completed).length;
        const totalTasks = this.workflowTasks.length;
        const percentage = (completedTasks / totalTasks) * 100;

        const progressFill = this.container.querySelector('#progress-fill');
        const progressText = this.container.querySelector('#progress-text');

        if (progressFill) {
            progressFill.style.width = `${percentage}%`;
        }

        if (progressText) {
            progressText.textContent = `${completedTasks}/${totalTasks} 已完成`;
        }
    }

    updateStatusFeedback(message, type = 'info') {
        const feedback = this.container.querySelector('#status-feedback');
        if (!feedback) return;

        const icons = {
            info: 'ℹ️',
            success: '✅',
            error: '❌',
            processing: '⏳'
        };

        feedback.innerHTML = `
            <div class="feedback-content ${type}">
                <span class="feedback-icon">${icons[type] || icons.info}</span>
                <span class="feedback-text">${message}</span>
            </div>
        `;
    }

    clearEventListeners() {
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];
    }
}

// 将模块类暴露到全局作用域
window.YingqiZhilianModule = YingqiZhilianModule;

// 创建全局实例供HTML直接调用
window.yingqiZhilianModule = null;
