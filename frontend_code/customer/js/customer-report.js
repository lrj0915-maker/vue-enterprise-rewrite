// 客户填写界面JavaScript逻辑
// 遵循项目规范和最重要MD标准

class CustomerReportManager {
    constructor() {
        this.token = null;
        this.companyName = null;
        this.reportPeriod = null;
        this.reportType = 'monthly'; // monthly 或 quarterly
        this.formData = {};
        this.bankLoans = [];
        this.receivablesTop5 = [];
        this.payablesTop5 = [];
        
        console.log('✅ 客户填写管理器初始化');
        this.init();
    }

    /**
     * 初始化
     */
    init() {
        // 从URL获取token信息
        this.extractTokenFromUrl();
        
        // 绑定事件
        this.bindEvents();
        
        // 检测报告类型（月度/季度）
        this.detectReportType();
        
        // 初始化Top5表格
        this.initializeTop5Tables();
        
        // 加载已有数据（如果有）
        this.loadExistingData();
        
        // 设置自动保存
        this.setupAutoSave();
    }

    /**
     * 从URL提取token和company_id
     */
    extractTokenFromUrl() {
        const pathParts = window.location.pathname.split('/');
        // URL格式: /customer/{company_id}/{token}
        
        if (pathParts.length >= 4 && pathParts[1] === 'customer') {
            this.companyId = pathParts[2];
            this.token = pathParts[3];
            console.log('🔑 Token提取成功:', this.token, '公司ID:', this.companyId);
        } else {
            console.error('❌ 无效的访问链接');
            this.showError('无效的访问链接，请联系您的客户经理');
            return;
        }
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 表单提交
        const form = document.getElementById('customer-report-form');
        if (form) {
            form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }

        // 保存草稿按钮
        const saveDraftBtn = document.getElementById('save-draft-btn');
        if (saveDraftBtn) {
            saveDraftBtn.addEventListener('click', () => this.saveDraft());
        }

        // 新增银行按钮
        const addBankBtn = document.getElementById('add-bank-btn');
        if (addBankBtn) {
            addBankBtn.addEventListener('click', () => this.addBankLoan());
        }

        // 新增应收/应付按钮
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('add-receivable-btn')) {
                this.addReceivableItem();
            } else if (e.target.classList.contains('add-payable-btn')) {
                this.addPayableItem();
            } else if (e.target.classList.contains('remove-bank-btn')) {
                const index = parseInt(e.target.dataset.index);
                this.removeBankLoan(index);
            }
        });

        // 输入框变化监听（自动保存草稿）
        document.addEventListener('input', (e) => {
            if (e.target.matches('.form-input, .top5-table input, .top5-table select')) {
                this.debouncedAutoSave();
            }
        });
    }

    /**
     * 更新报告类型显示
     */
    updateReportType() {
        if (this.reportType === 'quarterly') {
            this.showQuarterlyFields();
        } else {
            this.hideQuarterlyFields();
        }
        
        // 更新页面标题
        const reportTypeText = this.reportType === 'quarterly' ? '季度' : '月度';
        document.getElementById('period-subtitle').textContent = `${this.reportPeriod}${reportTypeText}监测报告`;
        
        console.log('📊 报告类型:', this.reportType);
    }

    /**
     * 检测报告类型（备用方法，如果后端没有返回类型）
     */
    detectReportType() {
        const currentDate = new Date();
        const currentMonth = currentDate.getMonth() + 1; // JavaScript月份从0开始
        
        // 判断是否为季度末月份
        if ([3, 6, 9, 12].includes(currentMonth)) {
            this.reportType = 'quarterly';
            this.showQuarterlyFields();
        } else {
            this.reportType = 'monthly';
            this.hideQuarterlyFields();
        }
        
        // 更新页面标题
        const currentPeriod = `${currentDate.getFullYear()}年${currentMonth}月`;
        document.getElementById('period-subtitle').textContent = 
            `${currentPeriod}${this.reportType === 'quarterly' ? '季度' : '月度'}监测报告`;
        
        console.log('📊 报告类型:', this.reportType);
    }

    /**
     * 显示季度字段
     */
    showQuarterlyFields() {
        const quarterlySection = document.getElementById('quarterly-section');
        const supplyChainSection = document.getElementById('supply-chain-section');
        
        if (quarterlySection) quarterlySection.style.display = 'block';
        if (supplyChainSection) supplyChainSection.style.display = 'block';
    }

    /**
     * 隐藏季度字段
     */
    hideQuarterlyFields() {
        const quarterlySection = document.getElementById('quarterly-section');
        const supplyChainSection = document.getElementById('supply-chain-section');
        
        if (quarterlySection) quarterlySection.style.display = 'none';
        if (supplyChainSection) supplyChainSection.style.display = 'none';
    }

    /**
     * 初始化Top5表格
     */
    initializeTop5Tables() {
        // 初始化应收Top5
        for (let i = 0; i < 5; i++) {
            this.receivablesTop5.push({
                customer_name: '',
                amount: '',
                is_related: false,
                aging_category: '30天以内'
            });
        }

        // 初始化应付Top5
        for (let i = 0; i < 5; i++) {
            this.payablesTop5.push({
                supplier_name: '',
                amount: '',
                is_related: false,
                payment_terms: '月结30天'
            });
        }

        this.renderTop5Tables();
    }

    /**
     * 渲染Top5表格
     */
    renderTop5Tables() {
        this.renderReceivablesTop5();
        this.renderPayablesTop5();
    }

    /**
     * 渲染应收Top5表格
     */
    renderReceivablesTop5() {
        const tbody = document.querySelector('#receivables-top5-table tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        
        this.receivablesTop5.forEach((item, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>
                    <input type="text" value="${item.customer_name}" 
                           onchange="customerReportManager.updateReceivable(${index}, 'customer_name', this.value)"
                           placeholder="客户名称">
                </td>
                <td>
                    <input type="number" value="${item.amount}" step="0.01" min="0"
                           onchange="customerReportManager.updateReceivable(${index}, 'amount', this.value)"
                           placeholder="0">
                </td>
                <td>
                    <select onchange="customerReportManager.updateReceivable(${index}, 'is_related', this.value === 'true')">
                        <option value="false" ${!item.is_related ? 'selected' : ''}>否</option>
                        <option value="true" ${item.is_related ? 'selected' : ''}>是</option>
                    </select>
                </td>
                <td>
                    <select onchange="customerReportManager.updateReceivable(${index}, 'aging_category', this.value)">
                        <option value="30天以内" ${item.aging_category === '30天以内' ? 'selected' : ''}>30天以内</option>
                        <option value="30-90天" ${item.aging_category === '30-90天' ? 'selected' : ''}>30-90天</option>
                        <option value="90-180天" ${item.aging_category === '90-180天' ? 'selected' : ''}>90-180天</option>
                        <option value="180天以上" ${item.aging_category === '180天以上' ? 'selected' : ''}>180天以上</option>
                    </select>
                </td>
                <td>
                    <button type="button" class="btn btn-outline" onclick="customerReportManager.clearReceivable(${index})" 
                            style="padding: 4px 8px; font-size: 12px;">删除</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    /**
     * 渲染应付Top5表格
     */
    renderPayablesTop5() {
        const tbody = document.querySelector('#payables-top5-table tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        
        this.payablesTop5.forEach((item, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>
                    <input type="text" value="${item.supplier_name}" 
                           onchange="customerReportManager.updatePayable(${index}, 'supplier_name', this.value)"
                           placeholder="供应商名称">
                </td>
                <td>
                    <input type="number" value="${item.amount}" step="0.01" min="0"
                           onchange="customerReportManager.updatePayable(${index}, 'amount', this.value)"
                           placeholder="0">
                </td>
                <td>
                    <select onchange="customerReportManager.updatePayable(${index}, 'is_related', this.value === 'true')">
                        <option value="false" ${!item.is_related ? 'selected' : ''}>否</option>
                        <option value="true" ${item.is_related ? 'selected' : ''}>是</option>
                    </select>
                </td>
                <td>
                    <select onchange="customerReportManager.updatePayable(${index}, 'payment_terms', this.value)">
                        <option value="月结30天" ${item.payment_terms === '月结30天' ? 'selected' : ''}>月结30天</option>
                        <option value="月结60天" ${item.payment_terms === '月结60天' ? 'selected' : ''}>月结60天</option>
                        <option value="月结90天" ${item.payment_terms === '月结90天' ? 'selected' : ''}>月结90天</option>
                        <option value="现金结算" ${item.payment_terms === '现金结算' ? 'selected' : ''}>现金结算</option>
                    </select>
                </td>
                <td>
                    <button type="button" class="btn btn-outline" onclick="customerReportManager.clearPayable(${index})" 
                            style="padding: 4px 8px; font-size: 12px;">删除</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    /**
     * 更新应收项目
     */
    updateReceivable(index, field, value) {
        if (this.receivablesTop5[index]) {
            this.receivablesTop5[index][field] = value;
            this.debouncedAutoSave();
        }
    }

    /**
     * 更新应付项目
     */
    updatePayable(index, field, value) {
        if (this.payablesTop5[index]) {
            this.payablesTop5[index][field] = value;
            this.debouncedAutoSave();
        }
    }

    /**
     * 清空应收项目
     */
    clearReceivable(index) {
        if (this.receivablesTop5[index]) {
            this.receivablesTop5[index] = {
                customer_name: '',
                amount: '',
                is_related: false,
                aging_category: '30天以内'
            };
            this.renderReceivablesTop5();
            this.debouncedAutoSave();
        }
    }

    /**
     * 清空应付项目
     */
    clearPayable(index) {
        if (this.payablesTop5[index]) {
            this.payablesTop5[index] = {
                supplier_name: '',
                amount: '',
                is_related: false,
                payment_terms: '月结30天'
            };
            this.renderPayablesTop5();
            this.debouncedAutoSave();
        }
    }

    /**
     * 新增银行贷款
     */
    addBankLoan() {
        const newLoan = {
            bank_name: '',
            credit_limit: '',
            loan_balance: '',
            start_date: '',
            end_date: ''
        };
        
        this.bankLoans.push(newLoan);
        this.renderBankLoans();
        this.updateBankCount();
    }

    /**
     * 删除银行贷款
     */
    removeBankLoan(index) {
        this.bankLoans.splice(index, 1);
        this.renderBankLoans();
        this.updateBankCount();
        this.debouncedAutoSave();
    }

    /**
     * 渲染银行贷款列表
     */
    renderBankLoans() {
        const container = document.getElementById('bank-loans-list');
        const emptyState = document.getElementById('bank-empty-state');
        
        if (this.bankLoans.length === 0) {
            container.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }
        
        emptyState.style.display = 'none';
        
        // 添加表格头部
        const headerHtml = `
            <div class="bank-loans-header">
                <div class="bank-header-cell">银行名称</div>
                <div class="bank-header-cell">授信额度</div>
                <div class="bank-header-cell">贷款余额</div>
                <div class="bank-header-cell">起始日期</div>
                <div class="bank-header-cell">到期日期</div>
                <div class="bank-header-cell">操作</div>
            </div>
        `;
        
        const loansHtml = this.bankLoans.map((loan, index) => `
            <div class="bank-loan-row">
                <div class="bank-row-fields">
                    <div class="bank-field" data-label="银行名称">
                        <input type="text" class="bank-input" value="${loan.bank_name}" 
                               onchange="customerReportManager.updateBankLoan(${index}, 'bank_name', this.value)" 
                               placeholder="银行名称">
                    </div>
                    <div class="bank-field" data-label="授信额度">
                        <input type="number" class="bank-input" value="${loan.credit_limit}" step="0.01" min="0"
                               onchange="customerReportManager.updateBankLoan(${index}, 'credit_limit', this.value)" 
                               placeholder="授信额度">
                        <span class="bank-unit">万元</span>
                    </div>
                    <div class="bank-field" data-label="贷款余额">
                        <input type="number" class="bank-input" value="${loan.loan_balance}" step="0.01" min="0"
                               onchange="customerReportManager.updateBankLoan(${index}, 'loan_balance', this.value)" 
                               placeholder="贷款余额">
                        <span class="bank-unit">万元</span>
                    </div>
                    <div class="bank-field" data-label="起始日期">
                        <input type="date" class="bank-input" value="${loan.start_date}" 
                               onchange="customerReportManager.updateBankLoan(${index}, 'start_date', this.value)">
                    </div>
                    <div class="bank-field" data-label="到期日期">
                        <input type="date" class="bank-input" value="${loan.end_date}" 
                               onchange="customerReportManager.updateBankLoan(${index}, 'end_date', this.value)">
                    </div>
                    <div class="bank-field" data-label="操作">
                        <button type="button" class="remove-bank-btn" data-index="${index}">删除</button>
                    </div>
                </div>
            </div>
        `).join('');
        
        container.innerHTML = headerHtml + loansHtml;
    }

    /**
     * 更新银行贷款数据
     */
    updateBankLoan(index, field, value) {
        if (this.bankLoans[index]) {
            this.bankLoans[index][field] = value;
            this.debouncedAutoSave();
        }
    }

    /**
     * 更新银行数量显示
     */
    updateBankCount() {
        const bankCountElement = document.getElementById('bank-count');
        if (bankCountElement) {
            bankCountElement.textContent = `当前 ${this.bankLoans.length} 笔`;
        }
    }

    /**
     * 设置自动保存
     */
    setupAutoSave() {
        // 创建防抖函数
        let autoSaveTimer;
        this.debouncedAutoSave = () => {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = setTimeout(() => {
                this.saveDraft(false); // 静默保存
            }, 2000); // 2秒后保存
        };
    }

    /**
     * 收集表单数据
     */
    collectFormData() {
        // 确保关联方字段的数据类型正确
        const cleanReceivables = (this.receivablesTop5 || []).map(item => ({
            ...item,
            is_related: Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1),
            amount: parseFloat(item.amount) || 0
        }));
        
        const cleanPayables = (this.payablesTop5 || []).map(item => ({
            ...item,
            is_related: Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1),
            amount: parseFloat(item.amount) || 0
        }));

        const formData = {
            monthly_data: {},
            quarterly_data: {},
            bank_loans: this.bankLoans || [],
            receivables_top5: cleanReceivables,
            payables_top5: cleanPayables
        };
        
        // 收集月度数据
        const monthlyFields = [
            'sales_revenue', 'actual_collection', 'order_backlog', 'bank_cash',
            'accounts_receivable', 'accounts_payable', 'inventory', 'electricity_usage'
        ];
        
        monthlyFields.forEach(field => {
            const element = document.getElementById(field);
            if (element) {
                formData.monthly_data[field] = element.value || null;
            }
        });
        
        // 收集季度数据（如果显示）
        if (this.reportType === 'quarterly') {
            const quarterlyFields = [
                'quarterly_revenue', 'quarterly_cost', 'quarterly_profit',
                'total_assets', 'net_assets', 'operating_cash_flow'
            ];
            
            quarterlyFields.forEach(field => {
                const element = document.getElementById(field);
                if (element) {
                    formData.quarterly_data[field] = element.value || null;
                }
            });
        }
        
        return formData;
    }

    /**
     * 表单验证
     */
    validateForm() {
        const errors = [];
        
        // 验证必填的月度数据
        const requiredFields = [
            { id: 'sales_revenue', name: '本月新签订单' },
            { id: 'actual_collection', name: '本月实际回款' },
            { id: 'order_backlog', name: '月末在手订单' },
            { id: 'bank_cash', name: '月末货币资金' },
            { id: 'accounts_receivable', name: '月末应收账款' },
            { id: 'accounts_payable', name: '月末应付账款' },
            { id: 'inventory', name: '月末存货' },
            { id: 'electricity_usage', name: '本月用电量' }
        ];
        
        requiredFields.forEach(field => {
            const element = document.getElementById(field.id);
            if (!element || !element.value.trim()) {
                errors.push(`请填写 ${field.name}`);
            }
        });
        
        return errors;
    }

    /**
     * 保存草稿
     */
    async saveDraft(showMessage = true) {
        try {
            const formData = this.collectFormData();
            
            const response = await fetch('/api/customer/save-draft', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    token: this.token,
                    report_type: this.reportType,
                    form_data: formData
                })
            });
            
            const result = await response.json();
            
            if (result.status === 'success') {
                if (showMessage) {
                    this.showMessage('草稿保存成功', 'success');
                }
            } else {
                if (showMessage) {
                    this.showMessage('草稿保存失败: ' + result.message, 'error');
                }
            }
        } catch (error) {
            console.error('保存草稿失败:', error);
            if (showMessage) {
                this.showMessage('网络错误，请检查网络连接', 'error');
            }
        }
    }

    /**
     * 表单提交
     */
    async handleFormSubmit(event) {
        event.preventDefault();
        
        // 表单验证
        const errors = this.validateForm();
        if (errors.length > 0) {
            this.showMessage('请完成以下必填项：\n' + errors.join('\n'), 'error');
            return;
        }
        
        // 直接提交，无需确认
        
        this.showLoading();
        
        try {
            const formData = this.collectFormData();
            
            const response = await fetch('/api/customer-form/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    company_id: this.companyId,
                    token: this.token,
                    form_data: formData
                })
            });
            
            const result = await response.json();
            
            if (result.status === 'success') {
                this.showSuccess('报告提交成功！我们将及时审核处理。');
                // 禁用表单
                this.disableForm();
            } else {
                this.showMessage('提交失败: ' + result.message, 'error');
            }
        } catch (error) {
            console.error('提交失败:', error);
            this.showMessage('网络错误，请检查网络连接', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * 加载已有数据
     */
    async loadExistingData() {
        if (!this.token || !this.companyId) return;
        
        try {
            const response = await fetch(`/api/customer-form/${this.companyId}/${this.token}`);
            const result = await response.json();
            
            if (result.status === 'success' && result.data) {
                // 设置基本信息
                this.companyName = result.data.company_name;
                this.reportPeriod = result.data.period_ym;
                this.reportType = result.data.report_type;
                
                // 更新页面标题
                document.getElementById('company-title').textContent = `${this.companyName} - 贷后信息填写`;
                document.getElementById('period-subtitle').textContent = `${this.reportPeriod}月度监测报告`;
                
                // 根据后端返回的报告类型显示对应区块
                this.updateReportType();
                
                // 如果有已存在的数据，填充表单
                if (result.data.existing_data) {
                    this.populateForm(result.data.existing_data);
                    console.log('✅ 已有数据加载成功');
                }
            }
        } catch (error) {
            console.error('❌ 加载数据失败:', error);
            this.showError('加载数据失败，请刷新页面重试');
        }
    }

    /**
     * 填充表单数据
     */
    populateForm(data) {
        // 填充月度数据
        if (data.monthly_data) {
            Object.keys(data.monthly_data).forEach(key => {
                const element = document.getElementById(key);
                if (element && data.monthly_data[key] !== null && data.monthly_data[key] !== undefined) {
                    element.value = data.monthly_data[key];
                }
            });
        }
        
        // 填充季度数据
        if (data.quarterly_data) {
            Object.keys(data.quarterly_data).forEach(key => {
                const element = document.getElementById(key);
                if (element && data.quarterly_data[key] !== null && data.quarterly_data[key] !== undefined) {
                    element.value = data.quarterly_data[key];
                }
            });
        }
        
        // 填充银行贷款数据
        if (data.bank_loans_data && Array.isArray(data.bank_loans_data)) {
            this.bankLoans = data.bank_loans_data;
            this.renderBankLoans();
            this.updateBankCount();
        }
        
        // 填充Top5数据并进行字段兼容性处理
        if (data.receivables_top5) {
            this.receivablesTop5 = data.receivables_top5.map(item => ({
                customer_name: item.customer_name || '',
                amount: item.amount || '',
                // 兼容旧字段名和新字段名
                is_related: item.is_related !== undefined ? 
                    Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1) :
                    (item.related_party === '是' || item.related_party === true),
                aging_category: item.aging_category || item.aging || '30天以内'
            }));
        }
        if (data.payables_top5) {
            this.payablesTop5 = data.payables_top5.map(item => ({
                supplier_name: item.supplier_name || '',
                amount: item.amount || '',
                // 兼容旧字段名和新字段名
                is_related: item.is_related !== undefined ? 
                    Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1) :
                    (item.related_party === '是' || item.related_party === true),
                payment_terms: item.payment_terms || '月结30天'
            }));
        }
        this.renderTop5Tables();
        
        // 显示审核状态
        if (data.review_status) {
            this.showReviewStatus(data.review_status);
        }
    }

    /**
     * 显示审核状态
     */
    showReviewStatus(status) {
        const statusMessages = {
            'pending': '📋 数据已提交，等待审核...',
            'approved': '✅ 数据已审核通过',
            'rejected': '❌ 数据被拒绝，请联系客户经理'
        };
        
        const message = statusMessages[status] || status;
        const statusElement = document.createElement('div');
        statusElement.className = `status-notice status-${status}`;
        statusElement.innerHTML = `
            <div style="background: ${status === 'approved' ? '#d4edda' : status === 'rejected' ? '#f8d7da' : '#fff3cd'}; 
                        border: 1px solid ${status === 'approved' ? '#c3e6cb' : status === 'rejected' ? '#f5c6cb' : '#ffeaa7'};
                        color: ${status === 'approved' ? '#155724' : status === 'rejected' ? '#721c24' : '#856404'};
                        padding: 15px; margin: 20px 0; border-radius: 8px; text-align: center;">
                ${message}
            </div>
        `;
        
        const formContainer = document.querySelector('.form-container');
        formContainer.insertBefore(statusElement, formContainer.firstChild);
        
        if (status === 'approved' || status === 'rejected') {
            this.disableForm();
        }
    }

    /**
     * 禁用表单
     */
    disableForm() {
        const form = document.getElementById('customer-report-form');
        const inputs = form.querySelectorAll('input, select, button');
        inputs.forEach(input => {
            if (input.type !== 'button' || input.id === 'submit-report-btn') {
                input.disabled = true;
            }
        });
    }

    /**
     * 显示加载状态
     */
    showLoading() {
        document.getElementById('loading-overlay').style.display = 'flex';
    }

    /**
     * 隐藏加载状态
     */
    hideLoading() {
        document.getElementById('loading-overlay').style.display = 'none';
    }

    /**
     * 显示消息
     */
    showMessage(message, type = 'info') {
        // 创建消息提示
        const messageDiv = document.createElement('div');
        messageDiv.className = `message-toast message-${type}`;
        messageDiv.innerHTML = `
            <div class="message-content">
                ${type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️'} 
                ${message.replace(/\n/g, '<br>')}
            </div>
        `;
        
        // 添加样式
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#fed7d7' : type === 'success' ? '#c6f6d5' : '#bee3f8'};
            color: ${type === 'error' ? '#c53030' : type === 'success' ? '#2f855a' : '#2b6cb0'};
            padding: 15px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            z-index: 10000;
            max-width: 400px;
            word-wrap: break-word;
        `;
        
        document.body.appendChild(messageDiv);
        
        // 3秒后自动删除
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 3000);
    }

    /**
     * 显示成功消息
     */
    showSuccess(message) {
        this.showMessage(message, 'success');
    }

    /**
     * 显示错误消息
     */
    showError(message) {
        this.showMessage(message, 'error');
    }

    /**
     * 添加应收账款项目
     */
    addReceivableItem() {
        const tableBody = document.querySelector('#receivables-top5-table tbody');
        if (!tableBody) return;

        const index = this.receivablesTop5.length;
        const newItem = {
            customer_name: '',
            amount: 0,
            is_related: false,
            aging_category: '30天以内'
        };
        
        this.receivablesTop5.push(newItem);
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="form-control" value="${newItem.customer_name}" onchange="customerReportManager.updateReceivable(${index}, 'customer_name', this.value)" placeholder="客户名称"></td>
            <td><input type="number" class="form-control" value="${newItem.amount}" step="0.01" min="0" onchange="customerReportManager.updateReceivable(${index}, 'amount', this.value)" placeholder="金额"></td>
            <td>
                <select class="form-control" onchange="customerReportManager.updateReceivable(${index}, 'is_related', this.value === 'true')">
                    <option value="false" ${!newItem.is_related ? 'selected' : ''}>否</option>
                    <option value="true" ${newItem.is_related ? 'selected' : ''}>是</option>
                </select>
            </td>
            <td>
                <select class="form-control" onchange="customerReportManager.updateReceivable(${index}, 'aging_category', this.value)">
                    <option value="30天以内" ${newItem.aging_category === '30天以内' ? 'selected' : ''}>30天以内</option>
                    <option value="31-60天" ${newItem.aging_category === '31-60天' ? 'selected' : ''}>31-60天</option>
                    <option value="61-90天" ${newItem.aging_category === '61-90天' ? 'selected' : ''}>61-90天</option>
                    <option value="90天以上" ${newItem.aging_category === '90天以上' ? 'selected' : ''}>90天以上</option>
                </select>
            </td>
            <td><button type="button" class="btn btn-danger btn-sm" onclick="customerReportManager.removeReceivable(${index})">删除</button></td>
        `;
        
        tableBody.appendChild(row);
        console.log('✅ 添加应收账款项目:', newItem);
    }

    /**
     * 添加应付账款项目
     */
    addPayableItem() {
        const tableBody = document.querySelector('#payables-top5-table tbody');
        if (!tableBody) return;

        const index = this.payablesTop5.length;
        const newItem = {
            supplier_name: '',
            amount: 0,
            is_related: false,
            payment_terms: '月结30天'
        };
        
        this.payablesTop5.push(newItem);
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><input type="text" class="form-control" value="${newItem.supplier_name}" onchange="customerReportManager.updatePayable(${index}, 'supplier_name', this.value)" placeholder="供应商名称"></td>
            <td><input type="number" class="form-control" value="${newItem.amount}" step="0.01" min="0" onchange="customerReportManager.updatePayable(${index}, 'amount', this.value)" placeholder="金额"></td>
            <td>
                <select class="form-control" onchange="customerReportManager.updatePayable(${index}, 'is_related', this.value === 'true')">
                    <option value="false" ${!newItem.is_related ? 'selected' : ''}>否</option>
                    <option value="true" ${newItem.is_related ? 'selected' : ''}>是</option>
                </select>
            </td>
            <td>
                <select class="form-control" onchange="customerReportManager.updatePayable(${index}, 'payment_terms', this.value)">
                    <option value="月结30天" ${newItem.payment_terms === '月结30天' ? 'selected' : ''}>月结30天</option>
                    <option value="月结60天" ${newItem.payment_terms === '月结60天' ? 'selected' : ''}>月结60天</option>
                    <option value="月结90天" ${newItem.payment_terms === '月结90天' ? 'selected' : ''}>月结90天</option>
                    <option value="预付款" ${newItem.payment_terms === '预付款' ? 'selected' : ''}>预付款</option>
                </select>
            </td>
            <td><button type="button" class="btn btn-danger btn-sm" onclick="customerReportManager.removePayable(${index})">删除</button></td>
        `;
        
        tableBody.appendChild(row);
        console.log('✅ 添加应付账款项目:', newItem);
    }

    /**
     * 更新应收账款数据
     */
    updateReceivable(index, field, value) {
        if (this.receivablesTop5[index]) {
            this.receivablesTop5[index][field] = value;
            this.debouncedAutoSave();
            console.log('📝 更新应收账款:', index, field, value);
        }
    }

    /**
     * 更新应付账款数据
     */
    updatePayable(index, field, value) {
        if (this.payablesTop5[index]) {
            this.payablesTop5[index][field] = value;
            this.debouncedAutoSave();
            console.log('📝 更新应付账款:', index, field, value);
        }
    }

    /**
     * 删除应收账款项目
     */
    removeReceivable(index) {
        this.receivablesTop5.splice(index, 1);
        this.refreshReceivablesTable();
        this.debouncedAutoSave();
    }

    /**
     * 删除应付账款项目
     */
    removePayable(index) {
        this.payablesTop5.splice(index, 1);
        this.refreshPayablesTable();
        this.debouncedAutoSave();
    }

    /**
     * 刷新应收账款表格
     */
    refreshReceivablesTable() {
        const tableBody = document.querySelector('#receivables-top5-table tbody');
        if (!tableBody) return;
        
        tableBody.innerHTML = '';
        this.receivablesTop5.forEach((item, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><input type="text" class="form-control" value="${item.customer_name || ''}" onchange="customerReportManager.updateReceivable(${index}, 'customer_name', this.value)" placeholder="客户名称"></td>
                <td><input type="number" class="form-control" value="${item.amount || 0}" step="0.01" min="0" onchange="customerReportManager.updateReceivable(${index}, 'amount', this.value)" placeholder="金额"></td>
                <td>
                    <select class="form-control" onchange="customerReportManager.updateReceivable(${index}, 'is_related', this.value === 'true')">
                        <option value="false" ${!item.is_related ? 'selected' : ''}>否</option>
                        <option value="true" ${item.is_related ? 'selected' : ''}>是</option>
                    </select>
                </td>
                <td>
                    <select class="form-control" onchange="customerReportManager.updateReceivable(${index}, 'aging_category', this.value)">
                        <option value="30天以内" ${item.aging_category === '30天以内' ? 'selected' : ''}>30天以内</option>
                        <option value="31-60天" ${item.aging_category === '31-60天' ? 'selected' : ''}>31-60天</option>
                        <option value="61-90天" ${item.aging_category === '61-90天' ? 'selected' : ''}>61-90天</option>
                        <option value="90天以上" ${item.aging_category === '90天以上' ? 'selected' : ''}>90天以上</option>
                    </select>
                </td>
                <td><button type="button" class="btn btn-danger btn-sm" onclick="customerReportManager.removeReceivable(${index})">删除</button></td>
            `;
            tableBody.appendChild(row);
        });
    }

    /**
     * 刷新应付账款表格
     */
    refreshPayablesTable() {
        const tableBody = document.querySelector('#payables-top5-table tbody');
        if (!tableBody) return;
        
        tableBody.innerHTML = '';
        this.payablesTop5.forEach((item, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><input type="text" class="form-control" value="${item.supplier_name || ''}" onchange="customerReportManager.updatePayable(${index}, 'supplier_name', this.value)" placeholder="供应商名称"></td>
                <td><input type="number" class="form-control" value="${item.amount || 0}" step="0.01" min="0" onchange="customerReportManager.updatePayable(${index}, 'amount', this.value)" placeholder="金额"></td>
                <td>
                    <select class="form-control" onchange="customerReportManager.updatePayable(${index}, 'is_related', this.value === 'true')">
                        <option value="false" ${!item.is_related ? 'selected' : ''}>否</option>
                        <option value="true" ${item.is_related ? 'selected' : ''}>是</option>
                    </select>
                </td>
                <td>
                    <select class="form-control" onchange="customerReportManager.updatePayable(${index}, 'payment_terms', this.value)">
                        <option value="月结30天" ${item.payment_terms === '月结30天' ? 'selected' : ''}>月结30天</option>
                        <option value="月结60天" ${item.payment_terms === '月结60天' ? 'selected' : ''}>月结60天</option>
                        <option value="月结90天" ${item.payment_terms === '月结90天' ? 'selected' : ''}>月结90天</option>
                        <option value="预付款" ${item.payment_terms === '预付款' ? 'selected' : ''}>预付款</option>
                    </select>
                </td>
                <td><button type="button" class="btn btn-danger btn-sm" onclick="customerReportManager.removePayable(${index})">删除</button></td>
            `;
            tableBody.appendChild(row);
        });
    }
}

// 全局实例
let customerReportManager;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    customerReportManager = new CustomerReportManager();
});