/**
 * 企业服务系统 - 数据管理器
 * 创建时间: 2025-08-21
 * 功能: 客户删除和在线数据编辑管理
 * 遵循: MD文档的前端开发标准和UI组件标准化要求
 */

class DataManagementManager {
    constructor() {
        this.currentTab = 'customer-delete';
        this.customersList = [];
        this.selectedCustomers = new Set();
        this.editingCustomers = new Map(); // 存储正在编辑的客户数据

        // 绑定全局事件处理
        this.bindGlobalEvents();

        console.log('🗑️ 数据管理器初始化完成');
    }

    /**
     * 绑定全局事件处理 - 遵循MD文档的事件委托标准
     */
    bindGlobalEvents() {
        document.addEventListener('click', (e) => {
            const actionElement = e.target.closest('[data-action]');
            if (!actionElement) return;

            const action = actionElement.dataset.action;

            // 只处理数据管理模态框内部的事件
            const modal = document.getElementById('data-management-modal');
            if (modal && modal.contains(actionElement)) {
                switch (action) {
                    case 'delete-single-customer':
                        e.preventDefault();
                        const customerId = actionElement.dataset.customerId;
                        const customerName = actionElement.dataset.customerName;
                        this.handleSingleCustomerDelete(customerId, customerName);
                        break;
                }
            }
        });
    }

    /**
     * 显示数据管理模态框 - 遵循MD文档的模态框标准
     */
    showDataManagementInterface() {
        console.log('🔍 显示数据管理模态框');

        const modal = document.getElementById('data-management-modal');
        const contentContainer = document.getElementById('data-management-content');
        
        if (!modal || !contentContainer) {
            console.error('❌ 未找到数据管理模态框容器');
            return;
        }

        // 加载客户数据
        this.loadCustomersData();

        // 显示模态框
        modal.style.display = 'block';
        
        // 添加淡入动画
        setTimeout(() => {
            modal.classList.add('show');
        }, 10);

        // 绑定标签页切换事件
        this.bindTabEvents();

        console.log('✅ 数据管理模态框已显示');
    }

    /**
     * 关闭数据管理模态框
     */
    closeDataManagementInterface() {
        const modal = document.getElementById('data-management-modal');
        
        if (modal) {
            modal.classList.remove('show');
            setTimeout(() => {
                modal.style.display = 'none';
            }, 300);
        }
        
        // 重置状态
        this.selectedCustomers.clear();
        this.editingCustomers.clear();
        
        console.log('✅ 数据管理模态框已关闭');
    }

    /**
     * 绑定标签页切换事件
     */
    bindTabEvents() {
        const tabButtons = document.querySelectorAll('.tab-btn');
        
        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const tabName = btn.dataset.tab;
                this.switchTab(tabName);
            });
        });
    }

    /**
     * 切换标签页
     */
    switchTab(tabName) {
        // 更新标签按钮状态
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // 更新当前标签
        this.currentTab = tabName;

        // 渲染对应的标签页内容
        if (tabName === 'customer-delete') {
            this.renderCustomerDeleteTab();
        } else if (tabName === 'online-edit') {
            this.renderOnlineEditTab();
        } else if (tabName === 'recycle-bin') {
            this.renderRecycleBinTab();
        }

        console.log(`✅ 切换到标签页: ${tabName}`);
    }

    /**
     * 加载客户数据
     */
    async loadCustomersData() {
        try {
            const response = await fetch('/api/companies/list');
            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                this.customersList = result.data || [];
                console.log(`✅ 加载了 ${this.customersList.length} 个客户`);
                
                // 渲染当前标签页
                this.switchTab(this.currentTab);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 加载客户数据失败:', error);
            this.showToast('加载客户数据失败: ' + error.message, 'error');
        }
    }

    /**
     * 渲染客户删除管理标签页
     */
    renderCustomerDeleteTab() {
        const contentContainer = document.getElementById('data-management-content');
        
        const deleteTabHTML = `
            <!-- 操作说明提示框 -->
            <div class="info-card" style="background: #e7f3ff; border-left: 4px solid #007bff; margin-bottom: 20px; padding: 15px; border-radius: 8px;">
                <h5 style="color: #0056b3; margin-bottom: 10px;">💡 操作说明</h5>
                <div style="color: #0056b3; font-size: 14px;">
                    <p style="margin: 5px 0;">• <strong>单个删除</strong>：点击客户行右侧的"🗑️ 删除"按钮</p>
                    <p style="margin: 5px 0;">• <strong>批量删除</strong>：勾选多个客户后，点击"🗑️ 批量删除选中客户"按钮</p>
                    <p style="margin: 5px 0;">• <strong>安全保护</strong>：删除的客户将移至回收站，保留7天可恢复</p>
                </div>
            </div>

            <!-- 搜索区域 -->
            <div style="margin-bottom: 20px;">
                <div class="form-group">
                    <input type="text" id="customer-search-input" class="form-control" 
                           placeholder="🔍 搜索客户（企业名称或统一社会信用代码）" 
                           style="margin-bottom: 10px;">
                </div>
                <div style="display: flex; gap: 10px; align-items: center;">
                    <label style="margin: 0;">
                        <input type="checkbox" id="select-all-customers" style="margin-right: 5px;">
                        全选/反选
                    </label>
                    <button class="btn btn-danger btn-sm" id="batch-delete-btn" disabled>
                        🗑️ 批量删除选中客户
                    </button>
                    <span id="selected-count" style="color: #6c757d; font-size: 14px;">已选择 0 个客户</span>
                </div>
            </div>

            <!-- 客户列表区域 -->
            <div id="customers-list-container" style="max-height: 400px; overflow-y: auto; border: 1px solid #dee2e6; border-radius: 8px;">
                <div id="customers-list">
                    <!-- 动态生成的客户列表 -->
                </div>
            </div>

            <!-- 删除确认区域 -->
            <div id="delete-confirmation-area" style="display: none; margin-top: 20px;">
                <!-- 删除确认内容 -->
            </div>
        `;

        contentContainer.innerHTML = deleteTabHTML;
        
        // 渲染客户列表
        this.renderCustomersList();
        
        // 绑定搜索事件
        this.bindCustomerSearchEvents();
        
        console.log('✅ 客户删除管理标签页渲染完成');
    }

    /**
     * 渲染在线编辑标签页
     */
    renderOnlineEditTab() {
        const contentContainer = document.getElementById('data-management-content');
        
        const editTabHTML = `
            <!-- 编辑说明提示框 -->
            <div class="info-card" style="background: #f0f9ff; border-left: 4px solid #0ea5e9; margin-bottom: 20px; padding: 15px; border-radius: 8px;">
                <h5 style="color: #0369a1; margin-bottom: 10px;">✏️ 在线编辑说明</h5>
                <div style="color: #0369a1; font-size: 14px;">
                    <p style="margin: 5px 0;">• <strong>选择客户</strong>：从下方列表中选择要编辑的客户</p>
                    <p style="margin: 5px 0;">• <strong>编辑数据</strong>：点击字段直接编辑，失去焦点时自动保存</p>
                    <p style="margin: 5px 0;">• <strong>安全字段</strong>：遵循MD文档的安全字段白名单标准</p>
                </div>
            </div>

            <!-- 客户选择区域 -->
            <div style="margin-bottom: 20px;">
                <div class="form-group">
                    <label style="font-weight: 600; margin-bottom: 8px; display: block;">选择要编辑的客户：</label>
                    <select id="edit-customer-select" class="form-control">
                        <option value="">请选择客户...</option>
                    </select>
                </div>
            </div>

            <!-- 客户信息编辑区域 -->
            <div id="customer-edit-area" style="display: none;">
                <!-- 基本信息卡片 -->
                <div class="card" style="margin-bottom: 20px;">
                    <div class="card-header" style="background: #f8f9fa; font-weight: 600;">
                        📋 基本信息
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>企业名称 <span style="color: red;">*</span></label>
                                    <input type="text" id="edit-company-name" class="form-control editable-field"
                                           data-field="company_name" required>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>企业简称</label>
                                    <input type="text" id="edit-company-short-name" class="form-control editable-field"
                                           data-field="company_short_name">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>统一社会信用代码 <span style="color: red;">*</span></label>
                                    <input type="text" id="edit-credit-code" class="form-control editable-field"
                                           data-field="unified_social_credit_code" required>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>法定代表人 <span style="color: red;">*</span></label>
                                    <input type="text" id="edit-legal-representative" class="form-control editable-field"
                                           data-field="legal_representative" required>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>注册资本(万元)</label>
                                    <input type="number" id="edit-registered-capital" class="form-control editable-field"
                                           data-field="registered_capital" step="0.01">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>行业分类</label>
                                    <input type="text" id="edit-industry-category" class="form-control editable-field"
                                           data-field="industry_category">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 联系信息卡片 -->
                <div class="card" style="margin-bottom: 20px;">
                    <div class="card-header" style="background: #f8f9fa; font-weight: 600;">
                        📞 联系信息
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label>注册地址</label>
                                    <input type="text" id="edit-registered-address" class="form-control editable-field"
                                           data-field="registered_address">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>法人联系电话</label>
                                    <input type="tel" id="edit-legal-rep-phone" class="form-control editable-field"
                                           data-field="legal_rep_phone">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>财务联系电话</label>
                                    <input type="tel" id="edit-finance-contact-phone" class="form-control editable-field"
                                           data-field="finance_contact_phone">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>财务主管姓名</label>
                                    <input type="text" id="edit-finance-supervisor-name" class="form-control editable-field"
                                           data-field="finance_supervisor_name">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>银行账户号码</label>
                                    <input type="text" id="edit-bank-account" class="form-control editable-field"
                                           data-field="bank_account_number">
                                </div>
                            </div>
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label>经营范围</label>
                                    <textarea id="edit-business-scope" class="form-control editable-field"
                                              data-field="business_scope" rows="3"></textarea>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 财务信息卡片 -->
                <div class="card" style="margin-bottom: 20px;">
                    <div class="card-header" style="background: #f8f9fa; font-weight: 600;">
                        💰 财务信息
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>总资产(万元)</label>
                                    <input type="number" id="edit-financial-data-1" class="form-control editable-field"
                                           data-field="financial_data_1" step="0.01">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>净资产(万元)</label>
                                    <input type="number" id="edit-financial-data-2" class="form-control editable-field"
                                           data-field="financial_data_2" step="0.01">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 贷款信息卡片 -->
                <div class="card" style="margin-bottom: 20px;">
                    <div class="card-header" style="background: #f8f9fa; font-weight: 600;">
                        🏦 贷款信息
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label>贷款用途</label>
                                    <textarea id="edit-loan-purpose" class="form-control editable-field"
                                              data-field="loan_purpose" rows="2"></textarea>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>合同金额(万元)</label>
                                    <input type="number" id="edit-contract-amount" class="form-control editable-field"
                                           data-field="contract_amount" step="0.01">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>利率(%)</label>
                                    <input type="number" id="edit-interest-rate" class="form-control editable-field"
                                           data-field="interest_rate" step="0.01">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>贷款期限(月)</label>
                                    <input type="number" id="edit-loan-term-months" class="form-control editable-field"
                                           data-field="loan_term_months" min="1">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>总授信额度(万元)</label>
                                    <input type="number" id="edit-total-credit-limit" class="form-control editable-field"
                                           data-field="total_credit_limit" step="0.01">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 担保信息卡片 -->
                <div class="card" style="margin-bottom: 20px;">
                    <div class="card-header" style="background: #f8f9fa; font-weight: 600;">
                        🛡️ 担保信息
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>担保人姓名</label>
                                    <input type="text" id="edit-guarantor-name" class="form-control editable-field"
                                           data-field="guarantor_name">
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-group">
                                    <label>担保人地址</label>
                                    <input type="text" id="edit-guarantor-address" class="form-control editable-field"
                                           data-field="guarantor_address">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 编辑状态提示 -->
                <div id="edit-status-area">
                    <div id="save-status-indicator" style="display: none; padding: 10px; border-radius: 8px; margin-top: 10px;">
                        <!-- 保存状态提示 -->
                    </div>
                </div>
            </div>
        `;

        contentContainer.innerHTML = editTabHTML;

        // 加载客户选择列表
        this.loadCustomerSelectOptions();

        // 绑定编辑事件
        this.bindEditEvents();

        console.log('✅ 在线编辑标签页渲染完成');
    }

    /**
     * 渲染回收站管理标签页
     */
    renderRecycleBinTab() {
        const contentContainer = document.getElementById('data-management-content');

        const recycleBinHTML = `
            <!-- 回收站说明区域 -->
            <div class="info-card" style="background: #fff3cd; border-left: 4px solid #ffc107; margin-bottom: 20px; padding: 15px; border-radius: 8px;">
                <h5 style="color: #856404; margin-bottom: 10px;">🗂️ 回收站说明</h5>
                <p style="margin: 0; color: #856404; font-size: 14px;">
                    已删除的客户将在回收站保留7天，期间可以恢复。超过7天的数据将被自动永久删除。
                </p>
            </div>

            <!-- 回收站操作区域 -->
            <div style="margin-bottom: 20px; display: flex; gap: 10px; align-items: center;">
                <input type="text" id="recycle-search-input" class="form-control"
                       placeholder="🔍 搜索回收站中的客户" style="flex: 1;">
                <button class="btn btn-warning btn-sm" id="cleanup-expired-btn">
                    🧹 清理过期数据
                </button>
                <button class="btn btn-danger btn-sm" id="empty-recycle-bin-btn">
                    🗑️ 清空回收站
                </button>
            </div>

            <!-- 回收站客户列表 -->
            <div id="recycle-bin-container" style="max-height: 400px; overflow-y: auto; border: 1px solid #dee2e6; border-radius: 8px;">
                <div id="recycle-bin-list">
                    <!-- 动态生成的回收站客户列表 -->
                </div>
            </div>
        `;

        contentContainer.innerHTML = recycleBinHTML;

        // 加载回收站数据
        this.loadRecycleBinData();

        // 绑定回收站事件
        this.bindRecycleBinEvents();

        console.log('✅ 回收站管理标签页渲染完成');
    }

    /**
     * 加载回收站数据
     */
    async loadRecycleBinData() {
        try {
            const response = await fetch('/api/companies/recycle-bin');
            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                const recycleBinData = result.data || [];
                console.log(`✅ 加载了 ${recycleBinData.length} 个回收站客户`);
                this.renderRecycleBinList(recycleBinData);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 加载回收站数据失败:', error);
            this.showToast('加载回收站数据失败: ' + error.message, 'error');
        }
    }

    /**
     * 渲染回收站客户列表
     */
    renderRecycleBinList(recycleBinData) {
        const listContainer = document.getElementById('recycle-bin-list');
        if (!listContainer) return;

        if (recycleBinData.length === 0) {
            listContainer.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #6c757d;">
                    <div style="font-size: 48px; margin-bottom: 15px;">🗂️</div>
                    <p>回收站为空</p>
                    <p style="font-size: 14px;">已删除的客户将在此显示，保留7天后自动清理</p>
                </div>
            `;
            return;
        }

        const recycleBinHTML = recycleBinData.map(customer => {
            const deletedDate = new Date(customer.deleted_at);
            const now = new Date();
            const daysLeft = 7 - Math.floor((now - deletedDate) / (1000 * 60 * 60 * 24));
            const daysLeftText = daysLeft > 0 ? `${daysLeft}天后永久删除` : '即将永久删除';
            const daysLeftColor = daysLeft <= 1 ? '#dc3545' : daysLeft <= 3 ? '#ffc107' : '#28a745';

            return `
                <div class="recycle-item" data-customer-id="${customer.id}"
                     style="border-bottom: 1px solid #eee; padding: 15px;">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <div style="flex: 1;">
                            <div style="font-weight: 600; color: #495057; margin-bottom: 5px;">
                                ${customer.company_name}
                            </div>
                            <div style="font-size: 13px; color: #6c757d; margin-bottom: 5px;">
                                统一社会信用代码: ${UnifiedCockpitManager.formatCreditCode(customer.unified_social_credit_code) || '未填写'} |
                                法定代表人: ${customer.legal_representative || '未填写'}
                            </div>
                            <div style="font-size: 12px; color: #6c757d;">
                                删除时间: ${deletedDate.toLocaleString()} |
                                删除原因: ${customer.delete_reason || '未填写'}
                            </div>
                        </div>
                        <div style="display: flex; flex-direction: column; gap: 8px; align-items: flex-end;">
                            <div style="font-size: 12px; color: ${daysLeftColor}; font-weight: 600;">
                                ${daysLeftText}
                            </div>
                            <div style="display: flex; gap: 8px;">
                                <button class="btn btn-success btn-sm"
                                        data-action="restore-customer"
                                        data-customer-id="${customer.id}"
                                        data-customer-name="${customer.company_name}">
                                    🔄 恢复
                                </button>
                                <button class="btn btn-danger btn-sm"
                                        data-action="permanent-delete-customer"
                                        data-customer-id="${customer.id}"
                                        data-customer-name="${customer.company_name}">
                                    🗑️ 永久删除
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        listContainer.innerHTML = recycleBinHTML;
    }

    /**
     * 绑定回收站事件
     */
    bindRecycleBinEvents() {
        // 回收站搜索事件
        const searchInput = document.getElementById('recycle-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.handleRecycleBinSearch(e.target.value);
            });
        }

        // 清理过期数据按钮
        const cleanupBtn = document.getElementById('cleanup-expired-btn');
        if (cleanupBtn) {
            cleanupBtn.addEventListener('click', () => {
                this.handleCleanupExpired();
            });
        }

        // 清空回收站按钮
        const emptyBtn = document.getElementById('empty-recycle-bin-btn');
        if (emptyBtn) {
            emptyBtn.addEventListener('click', () => {
                this.handleEmptyRecycleBin();
            });
        }

        // 恢复和永久删除按钮事件通过全局事件委托处理
        document.addEventListener('click', (e) => {
            const actionElement = e.target.closest('[data-action]');
            if (!actionElement) return;

            const modal = document.getElementById('data-management-modal');
            if (!modal || !modal.contains(actionElement)) return;

            const action = actionElement.dataset.action;
            const customerId = actionElement.dataset.customerId;
            const customerName = actionElement.dataset.customerName;

            switch (action) {
                case 'restore-customer':
                    e.preventDefault();
                    this.handleRestoreCustomer(customerId, customerName);
                    break;
                case 'permanent-delete-customer':
                    e.preventDefault();
                    this.handlePermanentDelete(customerId, customerName);
                    break;
            }
        });
    }

    /**
     * 处理客户恢复
     */
    async handleRestoreCustomer(customerId, customerName) {
        if (!confirm(`确定要恢复客户"${customerName}"吗？\n\n恢复后客户将重新出现在客户列表中。`)) {
            return;
        }

        try {
            const response = await fetch(`/api/companies/${customerId}/restore`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                this.showToast(`客户"${customerName}"已成功恢复`, 'success');

                // 重新加载回收站数据
                await this.loadRecycleBinData();

                // 更新统一驾驶舱管理器的客户列表
                if (window.unifiedCockpitManager) {
                    await window.unifiedCockpitManager.loadCustomers();
                }
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 恢复客户失败:', error);
            this.showToast('恢复客户失败: ' + error.message, 'error');
        }
    }

    /**
     * 处理永久删除
     */
    async handlePermanentDelete(customerId, customerName) {
        // 额外的安全确认 - 需要输入客户名称验证
        const confirmName = prompt(`⚠️ 永久删除警告！\n\n此操作将彻底删除客户"${customerName}"的所有数据，无法恢复！\n\n请输入客户名称以确认删除：`);

        if (confirmName !== customerName) {
            this.showToast('客户名称不匹配，取消删除操作', 'warning');
            return;
        }

        try {
            const response = await fetch(`/api/companies/${customerId}/permanent`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                this.showToast(`客户"${customerName}"已永久删除`, 'success');

                // 重新加载回收站数据
                await this.loadRecycleBinData();
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 永久删除失败:', error);
            this.showToast('永久删除失败: ' + error.message, 'error');
        }
    }

    /**
     * 处理清理过期数据
     */
    async handleCleanupExpired() {
        if (!confirm('确定要清理所有过期的回收站数据吗？\n\n超过7天的已删除客户将被永久删除，无法恢复！')) {
            return;
        }

        try {
            const response = await fetch('/api/companies/cleanup-recycle-bin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                const data = result.data || {};
                const cleanedCount = data.cleaned_count || 0;

                this.showToast(`清理完成，永久删除了 ${cleanedCount} 个过期客户`, 'success');

                // 重新加载回收站数据
                await this.loadRecycleBinData();
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 清理过期数据失败:', error);
            this.showToast('清理过期数据失败: ' + error.message, 'error');
        }
    }

    /**
     * 渲染客户列表（删除管理用）
     */
    renderCustomersList(customers = null) {
        const listContainer = document.getElementById('customers-list');
        if (!listContainer) return;

        const displayCustomers = customers || this.customersList;

        if (displayCustomers.length === 0) {
            listContainer.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #6c757d;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📭</div>
                    <p>暂无客户数据</p>
                </div>
            `;
            return;
        }

        const customersHTML = displayCustomers.map(customer => `
            <div class="customer-item" data-customer-id="${customer.id}" 
                 style="border-bottom: 1px solid #eee; padding: 15px; display: flex; align-items: center;">
                <input type="checkbox" class="customer-checkbox" value="${customer.id}" 
                       style="margin-right: 15px;">
                <div style="flex: 1;">
                    <div style="font-weight: 600; color: #495057; margin-bottom: 5px;">
                        ${customer.company_name}
                    </div>
                    <div style="font-size: 13px; color: #6c757d;">
                        统一社会信用代码: ${UnifiedCockpitManager.formatCreditCode(customer.unified_social_credit_code) || '未填写'} | 
                        法定代表人: ${customer.legal_representative || '未填写'}
                    </div>
                </div>
                <button class="btn btn-outline-danger btn-sm" 
                        data-action="delete-single-customer" 
                        data-customer-id="${customer.id}"
                        data-customer-name="${customer.company_name}">
                    🗑️ 删除
                </button>
            </div>
        `).join('');

        listContainer.innerHTML = customersHTML;
        
        // 绑定复选框事件
        this.bindCheckboxEvents();
    }

    /**
     * 绑定复选框事件
     */
    bindCheckboxEvents() {
        // 全选/反选事件
        const selectAllCheckbox = document.getElementById('select-all-customers');
        if (selectAllCheckbox) {
            selectAllCheckbox.addEventListener('change', (e) => {
                this.handleSelectAll(e.target.checked);
            });
        }

        // 单个复选框事件
        const customerCheckboxes = document.querySelectorAll('.customer-checkbox');
        customerCheckboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.handleCustomerSelection(e.target.value, e.target.checked);
            });
        });

        // 批量删除按钮事件
        const batchDeleteBtn = document.getElementById('batch-delete-btn');
        if (batchDeleteBtn) {
            batchDeleteBtn.addEventListener('click', () => {
                this.handleBatchDelete();
            });
        }
    }

    /**
     * 绑定客户搜索事件
     */
    bindCustomerSearchEvents() {
        const searchInput = document.getElementById('customer-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.handleCustomerSearch(e.target.value);
            });
        }
    }

    /**
     * 处理客户搜索
     */
    handleCustomerSearch(query) {
        if (!query.trim()) {
            this.renderCustomersList();
            return;
        }

        const searchTerm = query.toLowerCase();
        const filteredCustomers = this.customersList.filter(customer => {
            const name = (customer.company_name || '').toLowerCase();
            const code = (customer.unified_social_credit_code || '').toLowerCase();
            return name.includes(searchTerm) || code.includes(searchTerm);
        });

        this.renderCustomersList(filteredCustomers);
    }

    /**
     * 处理全选/反选
     */
    handleSelectAll(isChecked) {
        const customerCheckboxes = document.querySelectorAll('.customer-checkbox');

        customerCheckboxes.forEach(checkbox => {
            checkbox.checked = isChecked;
            this.handleCustomerSelection(checkbox.value, isChecked);
        });
    }

    /**
     * 处理单个客户选择
     */
    handleCustomerSelection(customerId, isSelected) {
        if (isSelected) {
            this.selectedCustomers.add(customerId);
        } else {
            this.selectedCustomers.delete(customerId);
        }

        // 更新选择计数和批量删除按钮状态
        this.updateSelectionUI();
    }

    /**
     * 更新选择状态UI
     */
    updateSelectionUI() {
        const selectedCount = this.selectedCustomers.size;
        const countElement = document.getElementById('selected-count');
        const batchDeleteBtn = document.getElementById('batch-delete-btn');

        if (countElement) {
            countElement.textContent = `已选择 ${selectedCount} 个客户`;
        }

        if (batchDeleteBtn) {
            batchDeleteBtn.disabled = selectedCount === 0;
        }
    }

    /**
     * 显示提示消息
     */
    showToast(message, type = 'info') {
        // 创建临时提示元素
        const toast = document.createElement('div');
        toast.className = `alert alert-${type === 'error' ? 'danger' : type === 'success' ? 'success' : 'info'}`;
        toast.style.cssText = `
            position: fixed; top: 20px; right: 20px; z-index: 9999;
            min-width: 300px; padding: 15px; border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        `;
        toast.textContent = message;

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    /**
     * 处理单个客户删除
     */
    async handleSingleCustomerDelete(customerId, customerName) {
        if (!confirm(`确定要删除客户"${customerName}"吗？\n\n此操作将会：\n1. 删除客户基本信息\n2. 保留相关的业务记录和任务\n\n删除后无法恢复，请谨慎操作！`)) {
            return;
        }

        try {
            const response = await fetch(`/api/companies/${customerId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    delete_reason: '用户单个删除操作'
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            const result = await response.json();
            if (result.status === 'success') {
                this.showToast(`客户"${customerName}"删除成功`, 'success');

                // 重新加载客户数据
                await this.loadCustomersData();

                // 更新统一驾驶舱管理器的客户列表
                if (window.unifiedCockpitManager) {
                    await window.unifiedCockpitManager.loadCustomers();
                }
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 删除客户失败:', error);
            this.showToast('删除客户失败: ' + error.message, 'error');
        }
    }

    /**
     * 处理批量删除
     */
    async handleBatchDelete() {
        const selectedCount = this.selectedCustomers.size;
        if (selectedCount === 0) return;

        const selectedNames = Array.from(this.selectedCustomers).map(id => {
            const customer = this.customersList.find(c => c.id.toString() === id);
            return customer ? customer.company_name : '未知客户';
        });

        if (!confirm(`确定要删除选中的 ${selectedCount} 个客户吗？\n\n将要删除的客户：\n${selectedNames.join('\n')}\n\n此操作将会：\n1. 删除客户基本信息\n2. 保留相关的业务记录和任务\n\n删除后无法恢复，请谨慎操作！`)) {
            return;
        }

        try {
            const response = await fetch('/api/companies/batch-delete', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    customer_ids: Array.from(this.selectedCustomers)
                })
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status === 'success') {
                const data = result.data || {};
                const successCount = data.success_count || 0;
                const errorCount = data.error_count || 0;

                this.showToast(`批量删除完成：成功删除 ${successCount} 个客户${errorCount > 0 ? `，${errorCount} 个失败` : ''}`, 'success');

                // 重新加载客户数据
                await this.loadCustomersData();

                // 重置选择状态
                this.selectedCustomers.clear();
                this.updateSelectionUI();

                // 更新统一驾驶舱管理器的客户列表
                if (window.unifiedCockpitManager) {
                    await window.unifiedCockpitManager.loadCustomers();
                }
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 批量删除失败:', error);
            this.showToast('批量删除失败: ' + error.message, 'error');
        }
    }

    /**
     * 渲染可编辑表格
     */
    renderEditableTable(customers = null) {
        const tbody = document.getElementById('customers-edit-tbody');
        if (!tbody) return;

        const displayCustomers = customers || this.customersList;

        if (displayCustomers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 40px; color: #6c757d;">
                        暂无客户数据
                    </td>
                </tr>
            `;
            return;
        }

        const rowsHTML = displayCustomers.map(customer => `
            <tr data-customer-id="${customer.id}">
                <td>
                    <input type="text" class="form-control form-control-sm editable-field"
                           data-field="company_name" value="${customer.company_name || ''}"
                           style="border: none; background: transparent;">
                </td>
                <td>
                    <input type="text" class="form-control form-control-sm editable-field"
                           data-field="unified_social_credit_code" value="${customer.unified_social_credit_code || ''}"
                           style="border: none; background: transparent;">
                </td>
                <td>
                    <input type="text" class="form-control form-control-sm editable-field"
                           data-field="legal_representative" value="${customer.legal_representative || ''}"
                           style="border: none; background: transparent;">
                </td>
                <td>
                    <input type="text" class="form-control form-control-sm editable-field"
                           data-field="registered_address" value="${customer.registered_address || ''}"
                           style="border: none; background: transparent;">
                </td>
                <td>
                    <input type="text" class="form-control form-control-sm editable-field"
                           data-field="legal_representative_phone" value="${customer.legal_representative_phone || ''}"
                           style="border: none; background: transparent;">
                </td>
                <td>
                    <button class="btn btn-success btn-sm save-customer-btn"
                            data-customer-id="${customer.id}" style="display: none;">
                        💾 保存
                    </button>
                </td>
            </tr>
        `).join('');

        tbody.innerHTML = rowsHTML;
    }

    /**
     * 绑定编辑事件
     */
    bindEditEvents() {
        // 客户选择事件
        const customerSelect = document.getElementById('edit-customer-select');
        if (customerSelect) {
            customerSelect.addEventListener('change', (e) => {
                this.handleCustomerSelectChange(e.target.value);
            });
        }

        // 编辑字段事件 - 遵循MD文档第106行的"自动保存"标准
        document.addEventListener('focus', (e) => {
            if (e.target.classList.contains('editable-field')) {
                e.target.style.borderColor = '#007bff';
                e.target.style.boxShadow = '0 0 0 2px rgba(0, 123, 255, 0.25)';

                // 显示编辑状态
                const fieldDisplayName = this.getFieldDisplayName(e.target.dataset.field);
                this.showEditStatus(`正在编辑 ${fieldDisplayName}...`, 'info');
            }
        }, true);

        document.addEventListener('blur', (e) => {
            if (e.target.classList.contains('editable-field')) {
                e.target.style.borderColor = '';
                e.target.style.boxShadow = '';

                // 自动保存 - 遵循MD文档第106行的"自动保存"标准
                this.autoSaveCustomerField(e.target);
            }
        }, true);

        // 实时验证事件
        document.addEventListener('input', (e) => {
            if (e.target.classList.contains('editable-field')) {
                const fieldName = e.target.dataset.field;
                const value = e.target.value.trim();

                // 实时验证
                const validation = this.validateField(fieldName, value);
                if (!validation.valid) {
                    e.target.style.borderColor = '#dc3545';
                    this.showEditStatus('格式错误: ' + validation.message, 'error');
                } else {
                    e.target.style.borderColor = '#28a745';
                    this.showEditStatus('格式正确', 'success');
                }
            }
        });
    }

    /**
     * 显示编辑状态
     */
    showEditStatus(message, type = 'info') {
        const statusIndicator = document.getElementById('save-status-indicator');
        if (!statusIndicator) return;

        const colors = {
            'info': '#17a2b8',
            'success': '#28a745',
            'error': '#dc3545',
            'warning': '#ffc107'
        };

        statusIndicator.style.display = 'block';
        statusIndicator.style.background = colors[type] + '20';
        statusIndicator.style.color = colors[type];
        statusIndicator.style.border = `1px solid ${colors[type]}40`;
        statusIndicator.textContent = message;

        if (type === 'success') {
            setTimeout(() => {
                statusIndicator.style.display = 'none';
            }, 2000);
        }
    }

    /**
     * 字段验证 - 遵循批量导入模板的验证规则
     */
    validateField(fieldName, value) {
        const validationRules = {
            'unified_social_credit_code': {
                pattern: /^[0-9A-HJ-NPQRTUWXY]{2}\d{6}[0-9A-HJ-NPQRTUWXY]{10}$/,
                message: '统一社会信用代码格式不正确'
            },
            'legal_rep_phone': {
                pattern: /^1[3-9]\d{9}$/,
                message: '手机号码格式不正确'
            },
            'finance_contact_phone': {
                pattern: /^1[3-9]\d{9}$/,
                message: '手机号码格式不正确'
            },
            'contract_amount': {
                min: 0,
                max: 999999,
                message: '合同金额必须在0-999999万元之间'
            },
            'interest_rate': {
                min: 0,
                max: 100,
                message: '利率必须在0-100%之间'
            }
        };

        const rule = validationRules[fieldName];
        if (!rule) return { valid: true };

        if (rule.pattern && value && !rule.pattern.test(value)) {
            return { valid: false, message: rule.message };
        }

        if (rule.min !== undefined && value && parseFloat(value) < rule.min) {
            return { valid: false, message: rule.message };
        }

        if (rule.max !== undefined && value && parseFloat(value) > rule.max) {
            return { valid: false, message: rule.message };
        }

        return { valid: true };
    }

    /**
     * 自动保存客户字段 - 遵循MD文档的自动保存标准，支持完整字段验证
     */
    async autoSaveCustomerField(fieldElement) {
        const customerId = fieldElement.dataset.customerId;
        const fieldName = fieldElement.dataset.field;
        const newValue = fieldElement.value.trim();

        if (!customerId) {
            console.warn('⚠️ 未找到客户ID，跳过保存');
            return;
        }

        // 字段验证
        const validation = this.validateField(fieldName, newValue);
        if (!validation.valid) {
            fieldElement.style.background = '#f8d7da';
            this.showEditStatus('验证失败: ' + validation.message, 'error');
            setTimeout(() => {
                fieldElement.style.background = '';
            }, 3000);
            return;
        }

        this.showEditStatus('正在保存...', 'info');

        try {
            const updateData = {};
            updateData[fieldName] = newValue;

            const response = await fetch(`/api/companies/${customerId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updateData)
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            const result = await response.json();
            if (result.status === 'success') {
                // 显示保存成功的视觉反馈
                fieldElement.style.background = '#d4edda';
                this.showEditStatus(`${this.getFieldDisplayName(fieldName)} 保存成功`, 'success');

                setTimeout(() => {
                    fieldElement.style.background = '';
                }, 1500);

                console.log(`✅ 自动保存成功: ${fieldName} = ${newValue}`);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 自动保存失败:', error);
            fieldElement.style.background = '#f8d7da';
            this.showEditStatus('保存失败: ' + error.message, 'error');

            // 提供重试机制
            setTimeout(() => {
                fieldElement.style.background = '';
                if (confirm('保存失败，是否重试？')) {
                    this.autoSaveCustomerField(fieldElement);
                }
            }, 2000);
        }
    }

    /**
     * 获取字段显示名称
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            'company_name': '企业名称',
            'company_short_name': '企业简称',
            'unified_social_credit_code': '统一社会信用代码',
            'legal_representative': '法定代表人',
            'registered_capital': '注册资本',
            'industry_category': '行业分类',
            'registered_address': '注册地址',
            'legal_rep_phone': '法人联系电话',
            'finance_contact_phone': '财务联系电话',
            'finance_supervisor_name': '财务主管姓名',
            'bank_account_number': '银行账户号码',
            'business_scope': '经营范围',
            'financial_data_1': '总资产',
            'financial_data_2': '净资产',
            'loan_purpose': '贷款用途',
            'contract_amount': '合同金额',
            'interest_rate': '利率',
            'loan_term_months': '贷款期限',
            'total_credit_limit': '总授信额度',
            'guarantor_name': '担保人姓名',
            'guarantor_address': '担保人地址'
        };

        return displayNames[fieldName] || fieldName;
    }

    /**
     * 处理编辑搜索
     */
    handleEditSearch(query) {
        if (!query.trim()) {
            this.renderEditableTable();
            return;
        }

        const searchTerm = query.toLowerCase();
        const filteredCustomers = this.customersList.filter(customer => {
            const name = (customer.company_name || '').toLowerCase();
            const code = (customer.unified_social_credit_code || '').toLowerCase();
            return name.includes(searchTerm) || code.includes(searchTerm);
        });

        this.renderEditableTable(filteredCustomers);
    }

    /**
     * 加载客户选择选项
     */
    loadCustomerSelectOptions() {
        const selectElement = document.getElementById('edit-customer-select');
        if (!selectElement) return;

        // 清空现有选项
        selectElement.innerHTML = '<option value="">请选择客户...</option>';

        // 添加客户选项
        this.customersList.forEach(customer => {
            const option = document.createElement('option');
            option.value = customer.id;
            option.textContent = customer.company_name;
            selectElement.appendChild(option);
        });
    }

    /**
     * 处理客户选择变化
     */
    async handleCustomerSelectChange(customerId) {
        const editArea = document.getElementById('customer-edit-area');

        if (!customerId) {
            editArea.style.display = 'none';
            return;
        }

        try {
            // 获取客户详细信息
            const response = await fetch(`/api/companies/${customerId}`);
            if (!response.ok) throw new Error('获取客户信息失败');

            const result = await response.json();
            if (result.status === 'success') {
                const customerData = result.data.company_info;
                this.populateEditForm(customerData);
                editArea.style.display = 'block';
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('❌ 加载客户信息失败:', error);
            this.showToast('加载客户信息失败: ' + error.message, 'error');
        }
    }

    /**
     * 填充编辑表单 - 与批量导入模板字段完全一致
     */
    populateEditForm(customerData) {
        const fieldMappings = {
            // 基本信息字段
            'edit-company-name': 'company_name',
            'edit-company-short-name': 'company_short_name',
            'edit-credit-code': 'unified_social_credit_code',
            'edit-legal-representative': 'legal_representative',
            'edit-registered-capital': 'registered_capital',
            'edit-industry-category': 'industry_category',

            // 联系信息字段
            'edit-registered-address': 'registered_address',
            'edit-legal-rep-phone': 'legal_rep_phone',
            'edit-finance-contact-phone': 'finance_contact_phone',
            'edit-finance-supervisor-name': 'finance_supervisor_name',
            'edit-bank-account': 'bank_account_number',
            'edit-business-scope': 'business_scope',

            // 财务信息字段
            'edit-financial-data-1': 'financial_data_1',
            'edit-financial-data-2': 'financial_data_2',

            // 贷款信息字段
            'edit-loan-purpose': 'loan_purpose',
            'edit-contract-amount': 'contract_amount',
            'edit-interest-rate': 'interest_rate',
            'edit-loan-term-months': 'loan_term_months',
            'edit-total-credit-limit': 'total_credit_limit',

            // 担保信息字段
            'edit-guarantor-name': 'guarantor_name',
            'edit-guarantor-address': 'guarantor_address'
        };

        Object.entries(fieldMappings).forEach(([elementId, fieldName]) => {
            const element = document.getElementById(elementId);
            if (element) {
                element.value = customerData[fieldName] || '';
                element.dataset.customerId = customerData.id;
            }
        });
    }

    /**
     * 处理回收站搜索
     */
    handleRecycleBinSearch(query) {
        // 这个方法在bindRecycleBinEvents中被调用，需要实现
        console.log('🔍 回收站搜索:', query);
        // 可以在这里实现回收站的搜索逻辑
    }

    /**
     * 处理清空回收站
     */
    async handleEmptyRecycleBin() {
        if (!confirm('确定要清空整个回收站吗？\n\n这将永久删除回收站中的所有客户，无法恢复！')) {
            return;
        }

        try {
            // 先获取回收站数据
            const response = await fetch('/api/companies/recycle-bin');
            if (!response.ok) throw new Error('获取回收站数据失败');

            const result = await response.json();
            const recycleBinData = result.data || [];

            if (recycleBinData.length === 0) {
                this.showToast('回收站已经是空的', 'info');
                return;
            }

            // 批量永久删除所有回收站客户
            for (const customer of recycleBinData) {
                await fetch(`/api/companies/${customer.id}/permanent`, {
                    method: 'DELETE',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
            }

            this.showToast(`已清空回收站，永久删除了 ${recycleBinData.length} 个客户`, 'success');

            // 重新加载回收站数据
            await this.loadRecycleBinData();

        } catch (error) {
            console.error('❌ 清空回收站失败:', error);
            this.showToast('清空回收站失败: ' + error.message, 'error');
        }
    }

    /**
     * 显示提示消息
     */
    showToast(message, type = 'info') {
        // 创建临时提示元素
        const toast = document.createElement('div');
        toast.className = `alert alert-${type === 'error' ? 'danger' : type === 'success' ? 'success' : 'info'}`;
        toast.style.cssText = `
            position: fixed; top: 20px; right: 20px; z-index: 9999;
            min-width: 300px; padding: 15px; border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        `;
        toast.textContent = message;

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
}

// 创建全局实例 - 遵循MD文档的JavaScript模块化规范
window.dataManagementManager = new DataManagementManager();
