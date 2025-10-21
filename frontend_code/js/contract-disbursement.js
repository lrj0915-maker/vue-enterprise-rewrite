// 合同支用模块 - 基于第12章业务模块通用设计标准和MD规范
class ContractDisbursementModule {
    constructor() {
        this.moduleContainer = null;
        this.currentCompany = null;
        this.currentCompanyData = null;
        this.currentCompanyId = null;
        this.currentFullData = null;
        this.eventListeners = [];
        this.bindModuleEvents();
    }

    // 事件绑定
    bindModuleEvents() {
        // 绑定单个文档生成按钮事件
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('generate-single-doc')) {
                e.preventDefault();
                const docId = e.target.getAttribute('data-doc-id');
                this.generateSingleDocument(docId);
            }
        });
        
        console.log('🔗 合同支用模块事件绑定完成');
    }

    // 初始化方法 - 统一驾驶舱管理器调用
    async init(customerData) {
        console.log('📋 合同支用模块初始化');
        
        if (customerData) {
            this.currentCompany = {
                id: customerData.id,
                name: customerData.name
            };
            this.currentCompanyId = customerData.id;
            this.currentCompanyData = customerData;
            console.log(`✅ 获取客户信息: ${this.currentCompany.name}`);
            await this.loadContractDisbursementModule();
        } else {
            console.error('❌ 未获取到客户信息');
            this.showErrorState('请先选择客户');
        }
    }

    // 模块被点击时的处理
    handleModuleClick() {
        console.log('📋 合同支用模块被点击');
        
        // 从统一驾驶舱管理器获取客户上下文
        if (typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
            this.currentCompany = {
                id: unifiedCockpitManager.currentCustomer.id,
                name: unifiedCockpitManager.currentCustomer.name
            };
            console.log(`✅ 获取客户信息: ${this.currentCompany.name}`);
            this.loadContractDisbursementModule();
        } else {
            console.error('❌ 未获取到客户信息');
            this.showErrorState('请先选择客户');
        }
    }

    // 加载模块
    async loadContractDisbursementModule() {
        console.log('🔄 加载合同支用模块界面');
        
        // 获取模块容器
        this.moduleContainer = this.getOrCreateModuleContainer();
        if (!this.moduleContainer) {
            console.error('❌ 无法获取模块容器');
            return;
        }

        // 渲染模块界面
        await this.renderModuleInterface();
    }

    // 获取或创建模块容器
    getOrCreateModuleContainer() {
        const container = document.getElementById('module-content-area');
        if (!container) {
            console.error('❌ 未找到统一驾驶舱的模块容器');
            return null;
        }
        console.log('✅ 找到统一驾驶舱模块容器');
        return container;
    }

    // 渲染模块界面
    async renderModuleInterface() {
        console.log('🎨 渲染合同支用模块界面');
        
        const html = `
            <div class="contract-disbursement-module">
                <!-- 模块标题区域 - 统一风格 -->
                <div class="module-header">
                    <h2 style="color: #2d3748; font-size: 24px; font-weight: 700; margin-bottom: 8px;">📄 合同支用管理</h2>
                    <p style="color: #718096; font-size: 14px; margin: 0 0 20px 0;">
                        为 ${this.currentCompany ? this.currentCompany.name : '未选择客户'} 提供合同支用文档服务
                    </p>
                </div>

                <!-- 资料清单（左上角固定） -->
                <div class="fixed-task-checklist">
                    <div class="checklist-title">📋 合同支用资料清单</div>
                    <div class="checklist-content">
                        <div class="task-item" data-task="item1">
                            <input type="checkbox" class="task-checkbox" id="check-item1">
                            <span class="task-text">1. 信贷业务申请书</span>
                        </div>
                        <div class="task-item" data-task="item2">
                            <input type="checkbox" class="task-checkbox" id="check-item2">
                            <span class="task-text">2. 借款人决议</span>
                        </div>
                        <div class="task-item" data-task="item3">
                            <input type="checkbox" class="task-checkbox" id="check-item3">
                            <span class="task-text">3. 合同制作信息清单</span>
                        </div>
                        <div class="task-item" data-task="item4">
                            <input type="checkbox" class="task-checkbox" id="check-item4">
                            <span class="task-text">4. 提款申请书</span>
                        </div>
                        <div class="task-item" data-task="item5">
                            <input type="checkbox" class="task-checkbox" id="check-item5">
                            <span class="task-text">5. 条件落实情况表</span>
                        </div>
                    </div>
                </div>

                <!-- 主内容区域 -->
                <div class="module-content" style="padding: 20px;">
                    <!-- 客户信息区域 - 统一风格 -->
                    <div class="card" style="margin-bottom: 20px;">
                        <h3>👤 当前客户信息</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            合同支用模块帮助您快速生成贷款合同支用相关的全套文档，包括申请书、决议、清单等标准化文件。
                        </p>
                    </div>

                    <!-- 数据展示和编辑区域 -->
                    <div class="card" style="margin-bottom: 20px;">
                        <h3>📊 公司数据展示与编辑</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            查看和编辑公司相关数据，修改后自动保存
                        </p>
                        
                        <div style="text-align: center; margin: 15px 0;">
                            <button id="load-company-data" class="btn btn-primary" onclick="contractDisbursementModule.loadCompanyDataDisplay()">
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

                    <!-- 文档生成区域 - 统一风格 -->
                    <div class="card" style="margin-bottom: 20px;">
                        <h3>📤 文档生成功能</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            以下合同支用文档可一键生成或单独生成
                        </p>
                        
                    <div style="text-align: center; margin-bottom: 20px;">
                        <button id="generate-all-documents" class="btn btn-primary" onclick="contractDisbursementModule.generateDocuments()" style="padding: 12px 24px; font-size: 16px;">
                            ✨ 一键生成全部文档
                        </button>
                    </div>

                    <div style="display: grid; gap: 10px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📄 信贷业务申请书</span>
                                <small style="display: block; color: #6c757d;">合同支用业务申请文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="contractDisbursementModule.generateSingleDocument('credit-application')">
                                生成
                            </button>
                        </div>
                            
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📋 借款人决议</span>
                                <small style="display: block; color: #6c757d;">借款决策文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="contractDisbursementModule.generateSingleDocument('borrower-resolution')">
                                生成
                            </button>
                        </div>
                            
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📑 提款申请书</span>
                                <small style="display: block; color: #6c757d;">贷款提取申请文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="contractDisbursementModule.generateSingleDocument('withdrawal-application')">
                                生成
                            </button>
                        </div>
                            
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📝 条件落实情况表</span>
                                <small style="display: block; color: #6c757d;">贷款条件落实确认文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="contractDisbursementModule.generateSingleDocument('condition-fulfillment')">
                                生成
                            </button>
                        </div>
                            
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                            <div>
                                <span style="font-weight: 600;">📊 合同制作信息清单</span>
                                <small style="display: block; color: #6c757d;">合同要素信息汇总文件</small>
                            </div>
                            <button class="btn btn-outline-primary btn-sm" onclick="contractDisbursementModule.generateSingleDocument('contract-checklist')">
                                生成
                            </button>
                        </div>
                        </div>

                        <!-- 生成状态显示区 -->
                        <div class="generation-status" id="generation-status">
                            <!-- 生成状态将在这里显示 -->
                        </div>
                    </div>

                    <!-- 生成结果区域 -->
                    <div id="generation-result" class="card" style="display: none; margin-top: 20px;">
                        <h3>✅ 生成结果</h3>
                        <div id="result-content"></div>
                    </div>
                </div>
            </div>
        `;

        this.moduleContainer.innerHTML = html;
        
        // 绑定清单事件
        this.bindChecklistEvents();
        
        // 加载清单状态
        this.loadChecklistState();
    }

    // 绑定清单事件
    bindChecklistEvents() {
        const checkboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        
        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskItem = e.target.closest('.task-item');
                const taskId = taskItem.getAttribute('data-task');
                
                if (e.target.checked) {
                    taskItem.classList.add('completed');
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    this.saveChecklistState(taskId, false);
                }
                
                this.checkAllItemsCompleted();
            });
        });
    }

    // 保存清单状态
    saveChecklistState(taskId, isChecked) {
        const storageKey = `contract_disbursement_checklist_${this.currentCompany?.id || 'default'}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    // 加载清单状态
    loadChecklistState() {
        const storageKey = `contract_disbursement_checklist_${this.currentCompany?.id || 'default'}`;
        const checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        
        // 先重置所有状态为未勾选
        const allCheckboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const allTaskItems = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-item');
        
        allCheckboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
        
        allTaskItems.forEach(taskItem => {
            taskItem.classList.remove('completed');
        });
        
        // 根据保存的状态设置勾选
        Object.keys(checklistState).forEach(taskId => {
            const checkbox = this.moduleContainer.querySelector(`[data-task="${taskId}"] .task-checkbox`);
            const taskItem = this.moduleContainer.querySelector(`[data-task="${taskId}"]`);
            
            if (checkbox && taskItem && checklistState[taskId] === true) {
                checkbox.checked = true;
                taskItem.classList.add('completed');
            }
        });
    }

    // 检查是否全部完成
    checkAllItemsCompleted() {
        const checkboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');
        
        if (checkboxes.length === checkedBoxes.length && checkboxes.length > 0) {
            console.log('🎉 所有资料项目已准备完成！');
        }
    }

    // 加载公司数据展示 - 对标银企直联模块
    async loadCompanyDataDisplay() {
        try {
            console.log('🔍 [合同支用] 开始加载公司数据...');
            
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
            console.log('✅ [合同支用] 完整数据加载成功:', this.currentFullData);
            
            // 渲染数据展示界面
            this.renderDataDisplayInterface();
            
            // 显示数据容器
            if (container) {
                container.style.display = 'block';
            }
            
            this.updateStatusFeedback('公司数据加载成功，可以进行编辑', 'success');
            
        } catch (error) {
            console.error('❌ [合同支用] 数据加载失败:', error);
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

    // 渲染数据展示界面 - 合同支用模块专用
    renderDataDisplayInterface() {
        const container = document.getElementById('company-data-container');
        if (!container || !this.currentFullData) {
            return;
        }

        // 从完整数据中提取合同支用相关字段
        const fullData = this.currentFullData.full_data;
        
        // 按合同支用业务逻辑重新组织数据
        const contractData = {
            basic_info: {
                company_name: fullData.company_name,
                company_short_name: fullData.company_short_name,
                unified_social_credit_code: fullData.unified_social_credit_code,
                legal_representative: fullData.legal_representative,
                registered_address: fullData.registered_address,
                registered_capital: fullData.registered_capital,
                business_scope: fullData.business_scope
            },
            contact_info: {
                legal_rep_phone: fullData.legal_rep_phone,
                finance_contact_phone: fullData.finance_contact_phone,
                finance_supervisor_name: fullData.finance_supervisor_name
            },
            financial_info: {
                bank_account_number: fullData.bank_account_number,
                total_credit_limit: fullData.total_credit_limit,
                single_loan_amount: fullData.single_loan_amount,
                current_disbursement_amount: fullData.current_disbursement_amount
            },
            contract_info: {
                loan_purpose: fullData.loan_purpose || '',
                contract_amount: fullData.contract_amount || '',
                contract_amount_in_wan: fullData.contract_amount_in_wan || '',
                loan_term_months: fullData.loan_term_months || '',
                interest_rate: fullData.interest_rate || ''
            },
            guarantee_info: {
                guarantor_name: fullData.guarantor_name || '',
                guarantor_address: fullData.guarantor_address || ''
            }
        };

        container.innerHTML = `
            <div style="display: grid; gap: 20px;">
                ${this.renderDataGroup('基础信息', contractData.basic_info, 'basic')}
                ${this.renderDataGroup('联系信息', contractData.contact_info, 'contact')}
                ${this.renderDataGroup('财务信息', contractData.financial_info, 'financial')}
                ${this.renderDataGroup('合同信息', contractData.contract_info, 'contract')}
                ${this.renderDataGroup('担保信息', contractData.guarantee_info, 'guarantee')}
            </div>
        `;

        // 绑定自动保存事件
        this.bindAutoSaveEvents();
    }

    // 渲染数据组 - 与银企直联模块保持一致的风格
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

    // 获取字段显示名称 - 合同支用模块专用
    getFieldDisplayName(fieldName) {
        const displayNames = {
            // 基础信息（只读）
            'company_name': '公司名称',
            'company_short_name': '公司简称',
            'unified_social_credit_code': '统一社会信用代码',
            'legal_representative': '法定代表人',
            'registered_address': '注册地址',
            'registered_capital': '注册资本',
            'business_scope': '经营范围',
            
            // 联系信息
            'legal_rep_phone': '法人联系电话',
            'finance_contact_phone': '财务联系电话',
            'finance_supervisor_name': '财务主管姓名',
            
            // 财务信息
            'bank_account_number': '银行账号',
            'total_credit_limit': '总授信额度',
            'single_loan_amount': '单笔贷款金额',
            'current_disbursement_amount': '本次支用金额',
            
            // 合同信息
            'loan_purpose': '贷款用途',
            'contract_amount': '合同金额',
            'contract_amount_in_wan': '合同金额(万元)',
            'loan_term_months': '贷款期限(月)',
            'interest_rate': '利率(%)',
            
            // 担保信息
            'guarantor_name': '担保人姓名',
            'guarantor_address': '担保人地址'
        };

        return displayNames[fieldName] || fieldName;
    }

    // 获取字段类型 - 合同支用模块专用
    getFieldType(fieldName) {
        const telFields = ['legal_rep_phone', 'finance_contact_phone'];
        const numberFields = [
            'registered_capital', 'contract_amount', 'contract_amount_in_wan',
            'loan_term_months', 'interest_rate', 'total_credit_limit',
            'single_loan_amount', 'current_disbursement_amount'
        ];
        const textareaFields = [
            'business_scope', 'loan_purpose', 'registered_address', 'guarantor_address'
        ];
        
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

    // 判断字段是否只读
    isReadonlyField(fieldName) {
        // 核心标识字段保持只读，其他字段允许编辑
        const readonlyFields = [
            'company_name', 'company_short_name', 'unified_social_credit_code',
            'legal_representative', 'registered_address'
        ];
        return readonlyFields.includes(fieldName);
    }

    // 绑定自动保存事件
    bindAutoSaveEvents() {
        const autoSaveFields = document.querySelectorAll('[data-auto-save="true"]');
        
        autoSaveFields.forEach(field => {
            // 防抖处理
            let saveTimeout;
            
            // 输入事件（带防抖）
            field.addEventListener('input', () => {
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => {
                    this.autoSaveField(field);
                }, 1000); // 1秒后自动保存
            });
            
            // 失焦事件（立即保存）
            field.addEventListener('blur', () => {
                clearTimeout(saveTimeout);
                this.autoSaveField(field);
            });
            
            // 保存到事件监听器列表
            this.eventListeners.push({ 
                element: field, 
                event: 'input', 
                handler: field.oninput 
            });
            this.eventListeners.push({ 
                element: field, 
                event: 'blur', 
                handler: field.onblur 
            });
        });
    }

    // 自动保存字段数据
    async autoSaveField(field) {
        try {
            const fieldName = field.dataset.fieldName;
            const fieldValue = field.value;
            
            if (!fieldName || !this.currentCompanyId) {
                return;
            }
            
            console.log(`💾 [合同支用] 自动保存字段: ${fieldName} = ${fieldValue}`);
            
            // 调用API保存数据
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
                console.log(`✅ [合同支用] 字段 ${fieldName} 保存成功`);
                // 显示自动保存状态
                this.showAutoSaveStatus();
                // 视觉反馈
                field.style.borderColor = '#28a745';
                setTimeout(() => {
                    field.style.borderColor = '';
                }, 1000);
            } else {
                throw new Error(result.message || '保存失败');
            }
            
        } catch (error) {
            console.error('❌ [合同支用] 自动保存失败:', error);
            // 错误反馈
            field.style.borderColor = '#dc3545';
            setTimeout(() => {
                field.style.borderColor = '';
            }, 2000);
        }
    }

    // 显示自动保存状态
    showAutoSaveStatus() {
        const statusElement = document.getElementById('auto-save-status');
        if (statusElement) {
            statusElement.style.display = 'inline';
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 2000);
        }
    }

    // 更新状态反馈
    updateStatusFeedback(message, type = 'info') {
        const statusDiv = document.getElementById('generation-status');
        const statusMessage = document.getElementById('status-message');
        
        if (!statusDiv || !statusMessage) {
            return;
        }
        
        const typeConfig = {
            'loading': { icon: '🔄', color: '#007bff' },
            'success': { icon: '✅', color: '#28a745' },
            'error': { icon: '❌', color: '#dc3545' },
            'info': { icon: 'ℹ️', color: '#17a2b8' }
        };
        
        const config = typeConfig[type] || typeConfig['info'];
        
        statusMessage.innerHTML = `${config.icon} ${message}`;
        statusMessage.style.color = config.color;
        statusDiv.style.display = 'block';
        
        // 自动隐藏成功和信息消息
        if (type === 'success' || type === 'info') {
            setTimeout(() => {
                statusDiv.style.display = 'none';
            }, 3000);
        }
    }

    // 生成文档
    async generateDocuments() {
        console.log('📄 [合同支用] 开始生成文档');
        
        if (!this.currentCompany) {
            alert('请先选择客户');
            return;
        }

        // 更新状态反馈
        this.updateStatusFeedback('正在生成文档，请稍候...', 'loading');

        try {
            // 准备按钮状态
            const generateButton = event?.target || document.querySelector('[onclick*="generateDocuments"]');
            const originalText = generateButton?.innerHTML;
            if (generateButton) {
                generateButton.disabled = true;
                generateButton.innerHTML = '🔄 生成中...';
            }

            const response = await fetch('/api/modules/contract-disbursement/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_name: this.currentCompany.name,
                    company_id: this.currentCompanyId
                })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                console.log('✅ [合同支用] 文档生成成功:', result);
                this.showGenerationResult(result.data);
                this.updateStatusFeedback('文档生成成功！', 'success');
                
                // 更新资料清单状态
                this.updateMaterialsStatus();
            } else {
                console.error('❌ [合同支用] 文档生成失败:', result.message);
                this.updateStatusFeedback(`生成失败: ${result.message}`, 'error');
            }
            
            // 恢复按钮状态
            if (generateButton) {
                generateButton.disabled = false;
                generateButton.innerHTML = originalText || '📄 生成全部文档';
            }
            
        } catch (error) {
            console.error('❌ [合同支用] 请求失败:', error);
            this.updateStatusFeedback('网络请求失败，请检查服务器连接', 'error');
            
            // 恢复按钮状态
            const generateButton = event?.target || document.querySelector('[onclick*="generateDocuments"]');
            if (generateButton) {
                generateButton.disabled = false;
                generateButton.innerHTML = '📄 生成全部文档';
            }
        }
    }

    // 显示生成结果
    showGenerationResult(data) {
        const resultDiv = document.getElementById('generation-result');
        const resultContent = document.getElementById('result-content');
        
        resultDiv.style.display = 'block';
        
        let html = `
            <p><strong>生成文件数量：</strong>${data.file_count}个</p>
            <p><strong>输出路径：</strong>${data.output_path}</p>
            <div style="margin-top: 15px;">
                <h4>📂 生成的文件列表：</h4>
                <ul style="list-style-type: none; padding-left: 0;">
        `;
        
        data.generated_files.forEach(file => {
            html += `<li style="padding: 5px 0;">✅ ${file}</li>`;
        });
        
        html += `
                </ul>
            </div>
            <div style="text-align: center; margin-top: 20px;">
                <button class="btn btn-success" onclick="alert('文档已保存到: ${data.output_path}')">
                    📁 打开输出目录
                </button>
            </div>
        `;
        
        resultContent.innerHTML = html;
    }

    // 显示错误状态
    showErrorState(message) {
        if (this.moduleContainer) {
            this.moduleContainer.innerHTML = `
                <div class="card">
                    <div class="card-header">
                        <h2 class="card-title">📄 合同支用</h2>
                    </div>
                    <div style="padding: 20px; text-align: center;">
                        <h3 style="color: #dc3545;">⚠️ ${message}</h3>
                        <button class="btn btn-primary" onclick="location.reload()">刷新页面</button>
                    </div>
                </div>
            `;
        }
    }

    // 销毁方法 - 清理资源（对标银企直联模块）
    async destroy() {
        try {
            console.log('🗑️ [合同支用] 模块销毁...');
            
            // 清理事件监听器
            this.clearEventListeners();
            
            // 清空容器
            if (this.moduleContainer) {
                this.moduleContainer.innerHTML = '';
            }
            
            // 重置状态
            this.moduleContainer = null;
            this.currentCompany = null;
            this.currentCompanyData = null;
            this.currentCompanyId = null;
            this.currentFullData = null;
            
            console.log('✅ [合同支用] 模块销毁完成');
            
        } catch (error) {
            console.error('❌ [合同支用] 模块销毁失败:', error);
        }
    }

    // 清理事件监听器
    clearEventListeners() {
        this.eventListeners.forEach(({ element, event, handler }) => {
            if (element && handler) {
                element.removeEventListener(event, handler);
            }
        });
        this.eventListeners = [];
    }

    // 更新资料清单状态 - 文档生成成功后自动勾选
    updateMaterialsStatus() {
        // 自动勾选所有资料项目
        const taskTypes = ['item1', 'item2', 'item3', 'item4', 'item5'];
        
        taskTypes.forEach(taskType => {
            const checkbox = this.moduleContainer?.querySelector(`[data-task="${taskType}"] .task-checkbox`);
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

    // 生成单个文档
    async generateSingleDocument(docId) {
        console.log(`📄 [合同支用] 开始生成单个文档: ${docId}`);
        
        if (!this.currentCompany) {
            alert('请先选择客户');
            return;
        }

        // 获取文档名称映射
        const docNames = {
            'credit-application': '信贷业务申请书',
            'borrower-resolution': '借款人决议',
            'withdrawal-application': '提款申请书',
            'condition-fulfillment': '条件落实情况表',
            'contract-checklist': '合同制作信息清单'
        };

        const docName = docNames[docId] || docId;
        this.updateGenerationStatus(`正在生成: ${docName}...`, 'info');

        try {
            // 更新按钮状态
            const button = document.querySelector(`[data-doc-id="${docId}"]`);
            const originalText = button?.innerHTML;
            if (button) {
                button.disabled = true;
                button.innerHTML = '⏳ 生成中...';
            }

            const response = await fetch('/api/modules/contract-disbursement/generate-single', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_name: this.currentCompany.name,
                    company_id: this.currentCompanyId,
                    document_id: docId
                })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                console.log(`✅ [合同支用] ${docName} 生成成功:`, result);
                
                // 触发文件下载
                if (result.data.download_url) {
                    this.triggerFileDownload(result.data.download_url, result.data.filename || `${docName}.docx`);
                }
                
                this.updateGenerationStatus(`${docName} 生成并下载完成`, 'success');
            } else {
                console.error(`❌ [合同支用] ${docName} 生成失败:`, result.message);
                this.updateGenerationStatus(`生成失败: ${result.message}`, 'error');
            }
            
            // 恢复按钮状态
            if (button) {
                button.disabled = false;
                button.innerHTML = originalText || '📥 下载';
            }
            
        } catch (error) {
            console.error(`❌ [合同支用] ${docName} 请求失败:`, error);
            this.updateGenerationStatus(`网络请求失败: ${docName}`, 'error');
            
            // 恢复按钮状态
            const button = document.querySelector(`[data-doc-id="${docId}"]`);
            if (button) {
                button.disabled = false;
                button.innerHTML = '📥 下载';
            }
        }
    }

    // 触发文件下载
    triggerFileDownload(downloadUrl, filename) {
        try {
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = filename;
            link.style.display = 'none';
            link.target = '_blank';
            
            document.body.appendChild(link);
            link.click();
            
            setTimeout(() => {
                document.body.removeChild(link);
            }, 1000);
            
            console.log(`✅ 文件下载已启动: ${filename}`);
        } catch (error) {
            console.error('❌ 文件下载失败:', error);
            this.updateGenerationStatus('文件下载失败', 'error');
        }
    }

    // 更新生成状态显示 - 适配新布局
    updateGenerationStatus(message, type = 'info') {
        const statusContainer = document.getElementById('generation-status');
        if (!statusContainer) return;

        const statusClass = {
            'info': 'status-info',
            'success': 'status-success', 
            'error': 'status-error'
        }[type] || 'status-info';

        statusContainer.innerHTML = `
            <div class="status-message ${statusClass}">
                ${message}
            </div>
        `;
    }
}

// 创建全局实例
const contractDisbursementModule = new ContractDisbursementModule();
console.log('✅ 合同支用模块加载完成');