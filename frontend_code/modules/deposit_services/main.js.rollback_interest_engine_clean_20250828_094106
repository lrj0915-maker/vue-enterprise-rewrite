/**
 * 协定存款业务模块 - 完全对标银企直联模块
 * 提供协定存款相关文档生成和数据管理功能
 */

class DepositServicesModule {
    constructor() {
        this.container = null;
        this.currentCompany = null;
        this.customerData = null;
        this.currentCompanyId = null;
        this.currentFullData = null;
        this.eventListeners = [];
        this.generationStatus = {};
    }

    /**
     * 模块初始化 - 完全对标银企直联模块
     */
    async init(customerData) {
        console.log('💰 [协定存款] 模块初始化', customerData);

        // 获取正确的容器元素
        this.container = document.getElementById('module-content-area');
        if (!this.container) {
            console.error('找不到模块容器 module-content-area');
            return;
        }

        // 保存客户数据
        this.customerData = customerData;
        this.currentCompany = customerData; // 保持兼容性
        this.currentCompanyId = customerData?.id || customerData?.company_id;

        console.log('💰 [协定存款] 客户数据设置完成:', {
            customerData: this.customerData,
            currentCompanyId: this.currentCompanyId
        });

        // 渲染模块界面
        this.render();

        // 加载数据
        await this.loadData();
    }

    /**
     * 渲染模块界面 - 完全对标银企直联模块
     */
    render() {
        if (!this.container) {
            console.error('找不到模块容器');
            return;
        }

        this.container.innerHTML = `
            <!-- 固定资料清单 - 协定存款模块 -->
            <div class="fixed-task-checklist">
                <div class="checklist-title">📋 协定存款资料清单</div>
                <div class="checklist-content">
                    <div class="task-item" data-task="deposit-agreement">
                        <input type="checkbox" class="task-checkbox" id="check-deposit-agreement">
                        <span class="task-text">1. 协定存款协议</span>
                    </div>
                    <div class="task-item" data-task="business-application">
                        <input type="checkbox" class="task-checkbox" id="check-business-application">
                        <span class="task-text">2. 一般业务申请书</span>
                    </div>
                    <div class="task-item" data-task="basic-materials">
                        <input type="checkbox" class="task-checkbox" id="check-basic-materials">
                        <span class="task-text">3. 基础资料（客户提供）</span>
                    </div>
                    <div class="task-item" data-task="authorization-letter">
                        <input type="checkbox" class="task-checkbox" id="check-authorization-letter">
                        <span class="task-text">4. 授权书</span>
                    </div>
                </div>
            </div>

            <div class="deposit-services-module">
                <!-- 模块头部 - 完全对标银企直联模块 -->
                <div class="module-header">
                    <div class="header-left">
                        <h2 class="module-title">💰 协定存款服务</h2>
                        <p class="module-subtitle">为 ${this.customerData?.name || this.customerData?.company_name || '客户'} 提供协定存款服务</p>
                    </div>
                </div>

                <!-- 数据展示和编辑区域 - 完全对标银企直联模块 -->
                <div class="card" id="data-display-section">
                    <h3>📊 公司数据展示与编辑</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        查看和编辑公司相关数据，修改后自动保存
                    </p>

                    <div style="text-align: center; margin: 15px 0;">
                        <button id="load-company-data" class="btn btn-primary" onclick="depositModule.loadCompanyDataDisplay()">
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

                <!-- 文档生成区域 - 完全对标银企直联模块 -->
                <div class="card" id="document-generation-section">
                    <h3>📤 文档生成功能</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        以下协定存款文档可一键生成或单独生成
                    </p>

                    <div style="text-align: center; margin-bottom: 20px;">
                        <button id="generate-all-documents" class="btn btn-primary" onclick="depositModule.generateDocuments()" style="padding: 12px 24px; font-size: 16px;">
                            ✨ 一键生成全部文档
                        </button>
                    </div>

                    <div style="display: grid; gap: 10px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📄 协定存款协议</span>
                                <small style="display: block; color: #6c757d;">协定存款业务协议文档</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="depositModule.generateSingleDocument('deposit-agreement')">
                                生成
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📋 一般业务申请书</span>
                                <small style="display: block; color: #6c757d;">协定存款业务申请文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="depositModule.generateSingleDocument('business-application')">
                                生成
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📑 基础资料</span>
                                <small style="display: block; color: #6c757d;">需要客户提供的基础资料清单</small>
                            </div>
                            <button class="btn btn-outline-secondary btn-sm" disabled>
                                客户提供
                            </button>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📝 授权书</span>
                                <small style="display: block; color: #6c757d;">协定存款业务授权文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="depositModule.generateSingleDocument('authorization-letter')">
                                生成
                            </button>
                        </div>
                    </div>

                    <!-- 状态反馈区域 -->
                    <div id="status-feedback" class="status-feedback" style="display: none;">
                        <span class="status-icon"></span>
                        <span class="status-message"></span>
                    </div>
                </div>
            </div>
        `;

        // 绑定事件
        this.bindEvents();

        // 绑定资料清单勾选事件
        this.bindChecklistEvents();
    }

    /**
     * 绑定事件处理 - 对标银企直联模块
     */
    bindEvents() {
        // 清理之前的事件监听器
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];

        // 自动保存功能 - 监听所有带有data-auto-save属性的字段
        const autoSaveFields = document.querySelectorAll('[data-auto-save="true"]');
        autoSaveFields.forEach(field => {
            const handler = () => this.autoSaveField(field);
            field.addEventListener('blur', handler);
            field.addEventListener('change', handler);
            this.eventListeners.push({ element: field, event: 'blur', handler });
            this.eventListeners.push({ element: field, event: 'change', handler });
        });
    }

    /**
     * 绑定资料清单勾选事件 - 对标银企直联模块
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
                    console.log(`✅ 协定存款资料项目已勾选: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    console.log(`⬜ 协定存款资料项目已取消: ${taskId}`);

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
        const storageKey = `deposit_services_checklist_${this.currentCompanyId}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    /**
     * 从本地存储加载勾选状态
     */
    loadChecklistState() {
        const storageKey = `deposit_services_checklist_${this.currentCompanyId}`;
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

        console.log(`✅ 协定存款模块清单状态已加载，存储键: ${storageKey}`);

        // 检查是否所有项目都已勾选
        this.checkAllItemsCompleted();
    }

    /**
     * 检查是否所有项目都已勾选
     */
    checkAllItemsCompleted() {
        const allCheckboxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = this.container.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');

        if (allCheckboxes.length > 0 && allCheckboxes.length === checkedBoxes.length) {
            console.log('🎉 协定存款所有资料项目已完成！');
            // 可以在这里添加完成后的特殊效果
        }
    }

    /**
     * 重置清单状态（清理localStorage中的勾选状态）
     */
    resetChecklistState() {
        const storageKey = `deposit_services_checklist_${this.currentCompanyId}`;
        localStorage.removeItem(storageKey);

        // 重新加载清单状态（此时会是未勾选状态）
        this.loadChecklistState();

        console.log(`✅ 协定存款模块清单状态已重置`);
    }

    /**
     * 更新资料清单状态 - 文档生成成功后自动勾选
     */
    updateMaterialsStatus() {
        // 自动勾选所有资料项目
        const taskTypes = ['deposit-agreement', 'business-application', 'basic-materials', 'authorization-letter'];

        taskTypes.forEach(taskType => {
            const checkbox = this.container.querySelector(`[data-task="${taskType}"] .task-checkbox`);
            if (checkbox && !checkbox.checked) {
                checkbox.checked = true;
                checkbox.closest('.task-item').classList.add('completed');
                this.saveChecklistState(taskType, true);
                console.log(`✅ 协定存款资料清单项目已自动勾选: ${taskType}`);
            }
        });

        console.log('✅ 协定存款资料清单状态已更新');
    }

    /**
     * 加载公司数据展示 - 完全对标银企直联模块
     */
    async loadCompanyDataDisplay() {
        try {
            console.log('🔍 [协定存款] 开始加载公司数据...');

            // 验证客户数据
            if (!this.currentCompanyId) {
                console.error('❌ [协定存款] 缺少客户ID');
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
            console.log('✅ [协定存款] 完整数据加载成功:', this.currentFullData);

            // 渲染数据展示界面
            this.renderDataDisplayInterface();

            // 显示数据容器
            if (container) {
                container.style.display = 'block';
            }

            this.updateStatusFeedback('公司数据加载成功，可以进行编辑', 'success');

        } catch (error) {
            console.error('❌ [协定存款] 数据加载失败:', error);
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
     * 渲染数据展示界面 - 协定存款模块专用，只显示协议生成必需字段
     */
    renderDataDisplayInterface() {
        const container = document.getElementById('company-data-container');
        if (!container || !this.currentFullData) {
            return;
        }

        // 从完整数据中提取协定存款协议生成所需的核心字段
        const fullData = this.currentFullData.full_data;

        // 只保留协定存款协议生成必需的字段
        const depositData = {
            core_info: {
                company_name: fullData.company_name,
                company_short_name: fullData.company_short_name,
                bank_account_number: fullData.bank_account_number
            },
            agreement_info: {
                agreement_number: this.generateAgreementNumber(fullData.company_short_name),
                party_a_info: this.generatePartyAInfo(fullData.company_name, fullData.bank_account_number)
            },
        };

        container.innerHTML = `
            <div style="display: grid; gap: 20px;">
                ${this.renderDataGroup('核心信息', depositData.core_info, 'core')}
                ${this.renderDataGroup('协议信息', depositData.agreement_info, 'agreement')}
            </div>
        `;

        // 绑定自动保存事件
        this.bindAutoSaveEvents();

    }

    /**
     * 加载数据（简化版）
     */
    async loadData() {
        console.log('💰 [协定存款] 模块数据加载完成');
    }

    /**
     * 生成协议编号 - 遵循MD文档第6.2节"后端动态文本生成模式"
     */
    generateAgreementNumber(companyShortName) {
        if (!companyShortName) {
            return '建八[公司简称]2025001号';
        }
        return `建八${companyShortName}2025001号`;
    }

    /**
     * 生成甲方信息 - 遵循MD文档第6.2节"后端动态文本生成模式"
     */
    generatePartyAInfo(companyName, bankAccountNumber) {
        if (!companyName || !bankAccountNumber) {
            return '[公司名称][银行账号]';
        }
        return `${companyName}${bankAccountNumber}`;
    }


    /**
     * 渲染数据组 - 完全对标银企直联模块的风格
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
     * 获取字段显示名称 - 协定存款模块专用，只显示协议生成必需字段
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            // 核心信息 - 协议生成必需字段
            'company_name': '公司名称',
            'company_short_name': '公司简称',
            'bank_account_number': '银行账号',

            // 协议信息 - 动态生成字段
            'agreement_number': '协议编号',
            'party_a_info': '甲方信息'
        };

        return displayNames[fieldName] || fieldName;
    }

    /**
     * 获取字段类型 - 协定存款模块专用
     */
    getFieldType(fieldName) {
        const telFields = ['legal_rep_phone'];
        const numberFields = ['registered_capital'];
        const textareaFields = ['business_scope', 'registered_address'];

        if (telFields.includes(fieldName)) {
            return 'tel';
        } else if (numberFields.includes(fieldName)) {
            return 'number';
        } else if (textareaFields.includes(fieldName)) {
            return 'textarea';
        } else {
            return 'text';
        }
    }

    /**
     * 判断字段是否只读
     */
    isReadonlyField(fieldName) {
        // 协议信息字段设为只读（动态生成）
        const readonlyFields = ['agreement_number', 'party_a_info'];
        return readonlyFields.includes(fieldName);
    }

    /**
     * 绑定自动保存事件
     */
    bindAutoSaveEvents() {
        const autoSaveFields = document.querySelectorAll('[data-auto-save="true"]');
        autoSaveFields.forEach(field => {
            const handler = () => this.autoSaveField(field);
            field.addEventListener('blur', handler);
            field.addEventListener('change', handler);
            this.eventListeners.push({ element: field, event: 'blur', handler });
            this.eventListeners.push({ element: field, event: 'change', handler });
        });
    }


    /**
     * 自动保存字段数据
     */
    async autoSaveField(field) {
        try {
            const fieldName = field.dataset.fieldName;
            const fieldValue = field.value;

            if (!fieldName || !this.currentCompanyId) {
                return;
            }

            console.log(`💾 [协定存款] 自动保存字段: ${fieldName} = ${fieldValue}`);

            // 调用API保存数据 - 修复：使用正确的自动保存API端点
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

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success') {
                console.log(`✅ [协定存款] 字段 ${fieldName} 保存成功`);
                // 显示自动保存状态
                this.showAutoSaveStatus();
                // 可以在这里添加视觉反馈，比如短暂的绿色边框
                field.style.borderColor = '#28a745';
                setTimeout(() => {
                    field.style.borderColor = '';
                }, 1000);
            } else {
                throw new Error(result.message || '保存失败');
            }

        } catch (error) {
            console.error('❌ [协定存款] 自动保存失败:', error);
            // 可以在这里添加错误反馈，比如红色边框
            field.style.borderColor = '#dc3545';
            setTimeout(() => {
                field.style.borderColor = '';
            }, 2000);
        }
    }

    /**
     * 显示自动保存状态
     */
    showAutoSaveStatus() {
        const statusElement = document.getElementById('auto-save-status');
        if (statusElement) {
            statusElement.style.display = 'inline';
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 2000);
        }
    }

    /**
     * 更新状态反馈
     */
    updateStatusFeedback(message, type = 'info') {
        const feedbackContainer = document.getElementById('status-feedback');
        const iconElement = feedbackContainer?.querySelector('.status-icon');
        const messageElement = feedbackContainer?.querySelector('.status-message');

        if (!feedbackContainer || !iconElement || !messageElement) {
            return;
        }

        // 设置图标和样式
        const typeConfig = {
            'loading': { icon: '🔄', class: 'status-loading' },
            'success': { icon: '✅', class: 'status-success' },
            'error': { icon: '❌', class: 'status-error' },
            'info': { icon: 'ℹ️', class: 'status-info' }
        };

        const config = typeConfig[type] || typeConfig['info'];

        iconElement.textContent = config.icon;
        messageElement.textContent = message;

        // 重置样式类
        feedbackContainer.className = `status-feedback ${config.class}`;
        feedbackContainer.style.display = 'block';

        // 自动隐藏成功和信息消息
        if (type === 'success' || type === 'info') {
            setTimeout(() => {
                feedbackContainer.style.display = 'none';
            }, 3000);
        }
    }

    /**
     * 生成所有文档 - 对标银企直联模块
     */
    async generateDocuments() {
        try {
            console.log('📄 [协定存款] 开始生成所有文档...');

            // 验证客户数据
            if (!this.currentCompanyId) {
                alert('请先选择一个客户');
                return;
            }

            // 获取客户名称
            let companyName = this.customerData?.company_name || this.customerData?.name;
            if (!companyName && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
                companyName = unifiedCockpitManager.currentCustomer.name || unifiedCockpitManager.currentCustomer.company_name;
            }

            if (!companyName) {
                alert('无法获取客户名称，请重新选择客户');
                return;
            }

            // 显示生成状态
            const generateButton = document.getElementById('generate-all-documents');
            if (generateButton) {
                generateButton.disabled = true;
                generateButton.innerHTML = '🔄 生成中...';
            }

            this.updateStatusFeedback('正在生成所有文档...', 'loading');

            // 依次生成各个文档
            const documents = ['deposit-agreement', 'business-application', 'authorization-letter'];
            const results = [];

            for (const docType of documents) {
                try {
                    const result = await this.generateSingleDocument(docType, false);
                    results.push({ type: docType, success: true, result });
                } catch (error) {
                    console.error(`❌ [协定存款] 生成 ${docType} 失败:`, error);
                    results.push({ type: docType, success: false, error: error.message });
                }
            }

            // 统计结果
            const successCount = results.filter(r => r.success).length;
            const totalCount = results.length;

            if (successCount === totalCount) {
                // 获取输出路径信息
                const firstSuccessResult = results.find(r => r.success);
                const outputPath = firstSuccessResult?.result?.data?.output_path || '';

                this.updateStatusFeedback(`所有文档生成成功 (${successCount}/${totalCount})，已保存到: ${outputPath}`, 'success');

                // 自动勾选所有资料清单项目
                this.updateMaterialsStatus();
            } else {
                this.updateStatusFeedback(`部分文档生成成功 (${successCount}/${totalCount})`, 'error');
            }

        } catch (error) {
            console.error('❌ [协定存款] 生成所有文档失败:', error);
            this.updateStatusFeedback('生成文档失败: ' + error.message, 'error');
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
     * 生成单个文档 - 对标银企直联模块
     */
    async generateSingleDocument(documentType, showFeedback = true) {
        try {
            console.log(`📄 [协定存款] 开始生成文档: ${documentType}`);

            // 验证客户数据
            if (!this.currentCompanyId) {
                if (showFeedback) alert('请先选择一个客户');
                throw new Error('缺少客户ID');
            }

            // 获取客户名称
            let companyName = this.customerData?.company_name || this.customerData?.name;
            if (!companyName && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
                companyName = unifiedCockpitManager.currentCustomer.name || unifiedCockpitManager.currentCustomer.company_name;
            }

            if (!companyName) {
                if (showFeedback) alert('无法获取客户名称，请重新选择客户');
                throw new Error('无法获取客户名称');
            }

            if (showFeedback) {
                this.updateStatusFeedback(`正在生成${this.getDocumentDisplayName(documentType)}...`, 'loading');
            }

            // 准备API请求数据
            const requestData = {
                company_name: companyName,
                document_type: documentType,
                company_id: this.currentCompanyId
            };


            // 调用文档生成API - 使用新的协定存款API
            const apiUrl = documentType === 'deposit-agreement'
                ? '/api/modules/deposit-services/generate'
                : '/api/documents/generate_deposit_document';

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ [协定存款] API请求失败:', response.status, errorText);
                throw new Error(`API请求失败 (${response.status}): ${errorText}`);
            }

            // 处理JSON响应 - 对标银企直联模块
            const result = await response.json();
            console.log(`📄 [协定存款] API响应数据:`, result);

            if (result.status === 'success') {
                const data = result.data;
                const fileCount = data.file_count || 0;
                const outputPath = data.output_path || '';

                console.log(`✅ [协定存款] ${documentType} 生成成功`);
                console.log(`📁 [协定存款] 输出路径: ${outputPath}`);
                console.log(`📊 [协定存款] 生成文件数: ${fileCount}`);

                if (showFeedback) {
                    this.updateStatusFeedback(`${this.getDocumentDisplayName(documentType)}生成成功，已保存到: ${outputPath}`, 'success');
                }

                return { success: true, documentType, companyName, data };
            } else {
                throw new Error(result.message || '文档生成失败');
            }

        } catch (error) {
            console.error(`❌ [协定存款] 生成 ${documentType} 失败:`, error);
            if (showFeedback) {
                this.updateStatusFeedback(`生成${this.getDocumentDisplayName(documentType)}失败: ${error.message}`, 'error');
            }
            throw error;
        }
    }

    /**
     * 获取文档显示名称
     */
    getDocumentDisplayName(documentType) {
        const displayNames = {
            'deposit-agreement': '协定存款协议',
            'business-application': '一般业务申请书',
            'authorization-letter': '授权书'
        };
        return displayNames[documentType] || documentType;
    }

    /**
     * 获取文档文件扩展名
     */
    getDocumentExtension(documentType) {
        const extensions = {
            'deposit-agreement': 'docx',
            'business-application': 'pdf',
            'authorization-letter': 'pdf'
        };
        return extensions[documentType] || 'docx';
    }

    /**
     * 清理资源 - 对标银企直联模块
     */
    destroy() {
        try {
            // 清理事件监听器
            this.eventListeners.forEach(({ element, event, handler }) => {
                element.removeEventListener(event, handler);
            });
            this.eventListeners = [];

            // 清空容器
            if (this.container) {
                this.container.innerHTML = '';
            }

            // 重置状态
            this.container = null;
            this.customerData = null;
            this.currentCompany = null;
            this.currentCompanyId = null;
            this.currentFullData = null;

            console.log('✅ 协定存款模块销毁完成');

        } catch (error) {
            console.error('❌ 协定存款模块销毁失败:', error);
        }
    }
}

// 创建全局实例
window.depositModule = new DepositServicesModule();
