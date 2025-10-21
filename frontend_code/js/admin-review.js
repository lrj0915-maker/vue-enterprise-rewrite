/**
 * 审查管理模块
 * 负责待审核报告的列表展示和详细审查功能
 */
class AdminReviewModule {
    constructor() {
        this.currentReportId = null;
        this.currentReportData = null;
        this.init();
    }

    init() {
        console.log('🔍 初始化审查管理模块');
        
        // 如果在列表页面，加载待审核列表
        if (document.getElementById('pending-reports-list')) {
            this.loadPendingReportsList();
        }
    }

    /**
     * 加载待审核报告列表
     */
    async loadPendingReportsList() {
        console.log('📋 加载待审核报告列表');
        
        const loadingState = document.getElementById('loading-state');
        const emptyState = document.getElementById('empty-state');
        const listContainer = document.getElementById('pending-reports-list');
        
        try {
            loadingState.style.display = 'block';
            emptyState.style.display = 'none';

            const response = await fetch('/api/admin/pending-reports-list');
            const result = await response.json();

            if (result.status === 'success' && result.data && result.data.length > 0) {
                this.renderReportsList(result.data);
                this.updateStats(result.data);
            } else {
                emptyState.style.display = 'block';
                listContainer.innerHTML = '';
            }

        } catch (error) {
            console.error('❌ 加载待审核列表失败:', error);
            listContainer.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; color: #dc3545; padding: 20px;">
                        加载失败: ${error.message}
                    </td>
                </tr>
            `;
        } finally {
            loadingState.style.display = 'none';
        }
    }

    /**
     * 渲染报告列表
     */
    renderReportsList(reports) {
        const listContainer = document.getElementById('pending-reports-list');
        
        const html = reports.map(report => `
            <tr>
                <td>
                    <div style="font-weight: 500;">${report.company_name}</div>
                </td>
                <td>
                    <span style="font-family: monospace;">${report.period_ym}</span>
                </td>
                <td>
                    <span style="font-size: 12px; color: #666;">
                        ${new Date(report.submitted_at).toLocaleDateString('zh-CN', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}
                    </span>
                </td>
                <td>
                    <span>${report.report_type === 'monthly' ? '月报' : '季报'}</span>
                </td>
                <td>
                    <span class="status-pending">待审核</span>
                </td>
                <td>
                    <div class="action-buttons-inline">
                        <button class="btn btn-primary btn-sm" onclick="adminReviewModule.viewDetail(${report.id})">
                            查看详情
                        </button>
                        <button class="btn btn-success btn-sm" onclick="adminReviewModule.quickApprove(${report.id})">
                            快速通过
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');

        listContainer.innerHTML = html;
    }

    /**
     * 更新统计信息
     */
    updateStats(reports) {
        const countElement = document.getElementById('pending-count');
        const latestElement = document.getElementById('latest-submit');

        if (countElement) {
            countElement.textContent = reports.length;
        }

        if (latestElement && reports.length > 0) {
            const latest = reports.reduce((latest, current) => 
                new Date(current.submitted_at) > new Date(latest.submitted_at) ? current : latest
            );
            latestElement.textContent = new Date(latest.submitted_at).toLocaleString('zh-CN');
        }
    }

    /**
     * 查看详情
     */
    viewDetail(reportId) {
        window.location.href = `/admin-review-detail.html?id=${reportId}`;
    }

    /**
     * 快速审核通过
     */
    async quickApprove(reportId) {
        if (!confirm('确认快速审核通过该报告吗？')) {
            return;
        }

        try {
            const response = await fetch(`/api/admin/approve-report/${reportId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ reason: '快速审核通过' })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                alert('审核通过成功！');
                this.refreshList();
            } else {
                alert('审核失败: ' + (result.message || '未知错误'));
            }

        } catch (error) {
            console.error('❌ 快速审核失败:', error);
            alert('审核失败: ' + error.message);
        }
    }

    /**
     * 刷新列表
     */
    refreshList() {
        this.loadPendingReportsList();
    }

    /**
     * 加载报告详情
     */
    async loadReportDetail(reportId) {
        console.log('📄 加载报告详情:', reportId);
        
        this.currentReportId = reportId;
        const loadingElement = document.getElementById('loading-detail');
        const errorElement = document.getElementById('error-state');
        
        try {
            loadingElement.style.display = 'block';
            errorElement.style.display = 'none';

            const response = await fetch(`/api/admin/pending-reports/${reportId}`);
            const result = await response.json();

            if (result.status === 'success' && result.data) {
                this.currentReportData = result.data;
                this.renderReportDetail(result.data);
            } else {
                throw new Error(result.message || '报告不存在');
            }

        } catch (error) {
            console.error('❌ 加载报告详情失败:', error);
            errorElement.style.display = 'block';
            errorElement.querySelector('.error-desc').textContent = error.message;
        } finally {
            loadingElement.style.display = 'none';
        }
    }

    /**
     * 渲染报告详情
     */
    renderReportDetail(data) {
        console.log('🎨 渲染报告详情:', data);

        // 更新基本信息
        document.getElementById('company-name').textContent = data.company_name || '-';
        document.getElementById('company-name-breadcrumb').textContent = data.company_name || '详细审查';
        document.getElementById('report-period').textContent = data.period_ym || '-';
        document.getElementById('submit-time').textContent = data.submitted_at ? 
            new Date(data.submitted_at).toLocaleString('zh-CN') : '-';
        document.getElementById('report-type').textContent = 
            data.report_type === 'monthly' ? '月度报告' : '季度报告';
        document.getElementById('report-title').textContent = 
            `${data.company_name} - ${data.period_ym} 期间监测数据审查`;

        // 解析各类数据
        let monthlyData = {};
        let quarterlyData = {};
        let bankLoans = [];
        let receivables = [];
        let payables = [];

        // 数据已在后端解析，直接使用并清理类型
        monthlyData = data.monthly_data || {};
        quarterlyData = data.quarterly_data || {};
        bankLoans = data.bank_loans_data || [];
        
        // 清理应收账款数据类型
        receivables = (data.receivables_top5 || []).map(item => ({
            ...item,
            is_related: Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1),
            amount: parseFloat(item.amount) || 0
        }));
        
        // 清理应付账款数据类型  
        payables = (data.payables_top5 || []).map(item => ({
            ...item,
            is_related: Boolean(item.is_related === true || item.is_related === 'true' || item.is_related === 1),
            amount: parseFloat(item.amount) || 0
        }));
        
        // 调试输出
        console.log('🏦 银行贷款数据:', bankLoans);
        console.log('📊 应收账款数据 (已处理):', receivables);
        console.log('📊 应付账款数据 (已处理):', payables);

        // 渲染数据区块
        const sectionsContainer = document.getElementById('data-sections');
        sectionsContainer.innerHTML = this.generateDataSections({
            monthlyData,
            quarterlyData,
            bankLoans,
            receivables,
            payables
        });
    }

    /**
     * 生成数据展示区块
     */
    generateDataSections(data) {
        let html = '';

        // 月度经营数据
        html += this.generateMonthlySection(data.monthlyData);
        
        // 季度财务数据  
        if (Object.keys(data.quarterlyData).length > 0) {
            html += this.generateQuarterlySection(data.quarterlyData);
        }

        // 银行贷款明细
        html += this.generateBankLoansSection(data.bankLoans);

        // 应收账款Top5
        html += this.generateReceivablesSection(data.receivables);

        // 应付账款Top5  
        html += this.generatePayablesSection(data.payables);

        return html;
    }

    /**
     * 生成月度数据区块
     */
    generateMonthlySection(data) {
        const fields = [
            { label: '新增订单', field: 'sales_revenue', unit: '万元' },
            { label: '实际回款', field: 'actual_collection', unit: '万元' },
            { label: '在手订单', field: 'order_backlog', unit: '万元' },
            { label: '货币资金', field: 'bank_cash', unit: '万元' },
            { label: '应收账款', field: 'accounts_receivable', unit: '万元' },
            { label: '应付账款', field: 'accounts_payable', unit: '万元' },
            { label: '存货余额', field: 'inventory', unit: '万元' },
            { label: '用电量', field: 'electricity_usage', unit: '度' }
        ];

        const fieldsHtml = fields.map(field => `
            <div class="field-row">
                <div class="field-label">${field.label}：</div>
                <div class="field-value ${data[field.field] ? 'highlight' : ''}">
                    ${data[field.field] || 0} ${field.unit}
                </div>
            </div>
        `).join('');

        return `
            <div class="data-section">
                <h3 class="section-title">月度经营数据</h3>
                <div class="section-content">
                    ${fieldsHtml}
                </div>
            </div>
        `;
    }

    /**
     * 生成季度数据区块
     */
    generateQuarterlySection(data) {
        const fields = [
            { label: '营业收入', field: 'quarterly_revenue', unit: '万元' },
            { label: '营业成本', field: 'quarterly_cost', unit: '万元' },
            { label: '净利润', field: 'quarterly_profit', unit: '万元' },
            { label: '总资产', field: 'total_assets', unit: '万元' },
            { label: '净资产', field: 'net_assets', unit: '万元' },
            { label: '经营现金流', field: 'operating_cash_flow', unit: '万元' }
        ];

        const fieldsHtml = fields.map(field => `
            <div class="field-row">
                <div class="field-label">${field.label}：</div>
                <div class="field-value ${data[field.field] ? 'highlight' : ''}">
                    ${data[field.field] || 0} ${field.unit}
                </div>
            </div>
        `).join('');

        return `
            <div class="data-section">
                <h3 class="section-title">季度财务数据</h3>
                <div class="section-content">
                    ${fieldsHtml}
                </div>
            </div>
        `;
    }

    /**
     * 生成银行贷款区块
     */
    generateBankLoansSection(bankLoans) {
        let contentHtml = '';
        
        if (bankLoans && bankLoans.length > 0) {
            const tableHtml = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>银行名称</th>
                            <th>授信额度</th>
                            <th>贷款余额</th>
                            <th>利率</th>
                            <th>担保方式</th>
                            <th>期限</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${bankLoans.map(bank => `
                            <tr>
                                <td>${bank.bank_name || '-'}</td>
                                <td>${bank.credit_limit || 0}万元</td>
                                <td>${bank.loan_balance || 0}万元</td>
                                <td>${bank.interest_rate || '-'}%</td>
                                <td>${bank.guarantee_type || '-'}</td>
                                <td>${bank.start_date || '-'} 至 ${bank.end_date || '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
            
            const totalCredit = bankLoans.reduce((sum, bank) => {
                const creditLimit = parseFloat(bank.credit_limit) || 0;
                return sum + creditLimit;
            }, 0);
            const totalBalance = bankLoans.reduce((sum, bank) => {
                const loanBalance = parseFloat(bank.loan_balance) || 0;
                return sum + loanBalance;
            }, 0);
            
            contentHtml = `
                <div class="field-row">
                    <div class="field-label">银行家数：</div>
                    <div class="field-value highlight">${bankLoans.length} 家</div>
                </div>
                <div class="field-row">
                    <div class="field-label">总授信额度：</div>
                    <div class="field-value highlight">${totalCredit} 万元</div>
                </div>
                <div class="field-row">
                    <div class="field-label">贷款余额：</div>
                    <div class="field-value highlight">${totalBalance} 万元</div>
                </div>
                ${tableHtml}
            `;
        } else {
            contentHtml = '<div style="color: #666; text-align: center; padding: 20px;">暂无银行贷款数据</div>';
        }

        return `
            <div class="data-section">
                <h3 class="section-title">银行贷款明细 ${bankLoans.length > 0 ? `(${bankLoans.length}笔)` : ''}</h3>
                <div class="section-content">
                    ${contentHtml}
                </div>
            </div>
        `;
    }

    /**
     * 生成应收账款区块
     */
    generateReceivablesSection(receivables) {
        let contentHtml = '';
        
        if (receivables && receivables.length > 0) {
            const totalAmount = receivables.reduce((sum, item) => {
                const amount = parseFloat(item.amount) || 0;
                return sum + amount;
            }, 0);
            const relatedCount = receivables.filter(item => item.is_related === true).length;
            console.log('📊 应收账款关联方统计:', relatedCount, '/', receivables.length);
            
            const tableHtml = `
                <div class="field-row">
                    <div class="field-label">总金额：</div>
                    <div class="field-value highlight">${totalAmount} 万元</div>
                </div>
                <div class="field-row">
                    <div class="field-label">关联方交易：</div>
                    <div class="field-value">${relatedCount} 笔</div>
                </div>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>客户名称</th>
                            <th>金额(万元)</th>
                            <th>账龄</th>
                            <th>关联关系</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${receivables.map(item => `
                            <tr>
                                <td>${item.customer_name || '-'}</td>
                                <td>${item.amount || 0}</td>
                                <td>${item.aging_category || item.aging || '-'}</td>
                                <td>
                                    ${item.is_related === true ? '<span class="related-tag">关联方</span>' : '非关联方'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
            contentHtml = tableHtml;
        } else {
            contentHtml = '<div style="color: #666; text-align: center; padding: 20px;">暂无应收账款数据</div>';
        }

        return `
            <div class="data-section">
                <h3 class="section-title">应收账款Top5</h3>
                <div class="section-content">
                    ${contentHtml}
                </div>
            </div>
        `;
    }

    /**
     * 生成应付账款区块
     */
    generatePayablesSection(payables) {
        let contentHtml = '';
        
        if (payables && payables.length > 0) {
            const totalAmount = payables.reduce((sum, item) => {
                const amount = parseFloat(item.amount) || 0;
                return sum + amount;
            }, 0);
            const relatedCount = payables.filter(item => item.is_related === true).length;
            console.log('📊 应付账款关联方统计:', relatedCount, '/', payables.length);
            
            const tableHtml = `
                <div class="field-row">
                    <div class="field-label">总金额：</div>
                    <div class="field-value highlight">${totalAmount} 万元</div>
                </div>
                <div class="field-row">
                    <div class="field-label">关联方交易：</div>
                    <div class="field-value">${relatedCount} 笔</div>
                </div>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>供应商名称</th>
                            <th>金额(万元)</th>
                            <th>付款条款</th>
                            <th>关联关系</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${payables.map(item => `
                            <tr>
                                <td>${item.supplier_name || '-'}</td>
                                <td>${item.amount || 0}</td>
                                <td>${item.payment_terms || '-'}</td>
                                <td>
                                    ${item.is_related === true ? '<span class="related-tag">关联方</span>' : '非关联方'}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
            contentHtml = tableHtml;
        } else {
            contentHtml = '<div style="color: #666; text-align: center; padding: 20px;">暂无应付账款数据</div>';
        }

        return `
            <div class="data-section">
                <h3 class="section-title">应付账款Top5</h3>
                <div class="section-content">
                    ${contentHtml}
                </div>
            </div>
        `;
    }

    /**
     * 数据一致性检查
     */
    validateDataConsistency(data) {
        const issues = [];
        
        try {
            // 解析数据
            const monthlyData = data.monthly_data ? JSON.parse(data.monthly_data) : {};
            const quarterlyData = data.quarterly_data ? JSON.parse(data.quarterly_data) : {};
            const receivables = data.receivables_top5 ? JSON.parse(data.receivables_top5) : [];
            const payables = data.payables_top5 ? JSON.parse(data.payables_top5) : [];
            
            // 1. 应收账款一致性检查
            const arTotal = parseFloat(monthlyData.accounts_receivable) || 0;
            const arTop5Total = receivables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
            if (arTop5Total > arTotal && arTotal > 0) {
                issues.push(`❌ 应收账款异常：Top5合计(${arTop5Total}万) > 月末总额(${arTotal}万)`);
            } else if (arTotal > 0 && arTop5Total === 0) {
                issues.push(`⚠️ 应收账款提醒：月末有${arTotal}万应收，但Top5为空`);
            }
            
            // 2. 应付账款一致性检查  
            const apTotal = parseFloat(monthlyData.accounts_payable) || 0;
            const apTop5Total = payables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
            if (apTop5Total > apTotal && apTotal > 0) {
                issues.push(`❌ 应付账款异常：Top5合计(${apTop5Total}万) > 月末总额(${apTotal}万)`);
            } else if (apTotal > 0 && apTop5Total === 0) {
                issues.push(`⚠️ 应付账款提醒：月末有${apTotal}万应付，但Top5为空`);
            }
            
            // 3. 财务数据合理性检查
            if (quarterlyData.quarterly_revenue && quarterlyData.quarterly_cost) {
                const revenue = parseFloat(quarterlyData.quarterly_revenue) || 0;
                const cost = parseFloat(quarterlyData.quarterly_cost) || 0;
                if (cost > revenue) {
                    issues.push(`❌ 财务异常：营业成本(${cost}万) > 营业收入(${revenue}万)`);
                } else if (cost === revenue && revenue > 0) {
                    issues.push(`⚠️ 财务提醒：营业成本等于营业收入，毛利率为0%`);
                }
            }
            
            // 4. 数据完整性检查
            const requiredMonthly = ['sales_revenue', 'actual_collection', 'order_backlog', 'bank_cash', 'accounts_receivable', 'accounts_payable', 'inventory', 'electricity_usage'];
            const missingMonthly = requiredMonthly.filter(field => !monthlyData[field] || monthlyData[field] === '');
            if (missingMonthly.length > 0) {
                issues.push(`❌ 月度数据缺失：${missingMonthly.join('、')}`);
            }
            
            if (data.report_type === 'quarterly') {
                const requiredQuarterly = ['quarterly_revenue', 'quarterly_cost', 'quarterly_profit', 'total_assets', 'net_assets', 'operating_cash_flow'];
                const missingQuarterly = requiredQuarterly.filter(field => !quarterlyData[field] || quarterlyData[field] === '');
                if (missingQuarterly.length > 0) {
                    issues.push(`❌ 季度数据缺失：${missingQuarterly.join('、')}`);
                }
            }
            
        } catch (error) {
            issues.push(`❌ 数据解析错误：${error.message}`);
        }
        
        return issues;
    }

    /**
     * 审核通过
     */
    async approveReport() {
        // 1. 先显示数据变化对比
        await this.compareDataChanges(this.currentReportData);
        
        // 2. 显示智能风险提醒
        const alerts = this.generateSmartAlerts(this.currentReportData);
        if (alerts.length > 0) {
            const proceed = await this.showApprovalAlerts(alerts);
            if (!proceed) {
                return;
            }
        }
        
        // 3. 再进行数据一致性检查
        const issues = this.validateDataConsistency(this.currentReportData);
        
        if (issues.length > 0) {
            const issueText = issues.join('\n');
            const userConfirm = confirm(`发现数据问题：\n\n${issueText}\n\n仍要继续审核通过吗？\n\n建议：点击"取消"退回客户修正数据`);
            if (!userConfirm) {
                return;
            }
        }
        
        if (!confirm('确认审核通过该报告吗？')) {
            return;
        }

        try {
            const response = await fetch(`/api/admin/approve-report/${this.currentReportId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ reason: '审核通过' })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                alert('审核通过成功！');
                window.location.href = '/admin-review.html';
            } else {
                alert('审核失败: ' + (result.message || '未知错误'));
            }

        } catch (error) {
            console.error('❌ 审核通过失败:', error);
            alert('审核失败: ' + error.message);
        }
    }

    /**
     * 审核拒绝
     */
    rejectReport() {
        const rejectSection = document.getElementById('reject-reason-section');
        rejectSection.style.display = 'block';
        document.getElementById('reject-reason').focus();
    }

    /**
     * 取消拒绝
     */
    cancelReject() {
        const rejectSection = document.getElementById('reject-reason-section');
        rejectSection.style.display = 'none';
        document.getElementById('reject-reason').value = '';
    }

    /**
     * 确认拒绝
     */
    async confirmReject() {
        const reason = document.getElementById('reject-reason').value.trim();
        
        if (!reason) {
            alert('请输入拒绝原因');
            return;
        }

        try {
            const response = await fetch(`/api/admin/reject-report/${this.currentReportId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ reason })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                alert('审核拒绝成功！');
                window.location.href = '/admin-review.html';
            } else {
                alert('审核失败: ' + (result.message || '未知错误'));
            }

        } catch (error) {
            console.error('❌ 审核拒绝失败:', error);
            alert('审核失败: ' + error.message);
        }
    }

    /**
     * 审核差异对比功能
     */
    async compareDataChanges(currentData) {
        try {
            const response = await fetch(`/api/admin/get-previous-data/${this.currentCompanyId}`);
            const result = await response.json();
            
            if (result.status === 'success' && result.data) {
                const previousData = result.data;
                this.showDataComparison(previousData, currentData);
            } else {
                console.log('⚠️ 无历史数据进行对比');
                this.showFirstTimeDataNotice();
            }
        } catch (error) {
            console.error('❌ 获取历史数据失败:', error);
            this.showComparisonError();
        }
    }

    /**
     * 显示数据对比界面
     */
    showDataComparison(previousData, currentData) {
        const comparisonHtml = this.generateComparisonHtml(previousData, currentData);
        
        // 创建对比弹窗
        const modal = document.createElement('div');
        modal.className = 'comparison-modal';
        modal.innerHTML = `
            <div class="comparison-modal-content">
                <div class="comparison-header">
                    <h3>📊 数据变化对比分析</h3>
                    <button class="close-comparison" onclick="this.closest('.comparison-modal').remove()">×</button>
                </div>
                <div class="comparison-body">
                    ${comparisonHtml}
                </div>
                <div class="comparison-footer">
                    <button class="btn btn-secondary" onclick="this.closest('.comparison-modal').remove()">关闭对比</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // 添加样式
        this.addComparisonStyles();
    }

    /**
     * 生成对比HTML
     */
    generateComparisonHtml(previousData, currentData) {
        const changes = this.detectChanges(previousData, currentData);
        
        let html = '<div class="comparison-sections">';
        
        // 月度数据对比
        if (changes.monthly.length > 0) {
            html += `
                <div class="comparison-section">
                    <h4>📈 月度数据变化</h4>
                    <div class="changes-list">
                        ${changes.monthly.map(change => `
                            <div class="change-item ${change.type}">
                                <span class="field-name">${change.fieldName}</span>
                                <div class="value-comparison">
                                    <span class="old-value">${change.oldValue || '无'}</span>
                                    <span class="arrow">→</span>
                                    <span class="new-value">${change.newValue || '无'}</span>
                                    <span class="change-indicator">${change.changeText}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        // 季度数据对比
        if (changes.quarterly.length > 0) {
            html += `
                <div class="comparison-section">
                    <h4>📊 季度数据变化</h4>
                    <div class="changes-list">
                        ${changes.quarterly.map(change => `
                            <div class="change-item ${change.type}">
                                <span class="field-name">${change.fieldName}</span>
                                <div class="value-comparison">
                                    <span class="old-value">${change.oldValue || '无'}</span>
                                    <span class="arrow">→</span>
                                    <span class="new-value">${change.newValue || '无'}</span>
                                    <span class="change-indicator">${change.changeText}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        // 银行贷款变化
        if (changes.bankLoans.length > 0) {
            html += `
                <div class="comparison-section">
                    <h4>🏦 银行贷款变化</h4>
                    <div class="changes-list">
                        ${changes.bankLoans.map(change => `
                            <div class="change-item ${change.type}">
                                <span class="field-name">${change.description}</span>
                                <div class="value-comparison">
                                    ${change.details}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        // Top5变化
        if (changes.top5.length > 0) {
            html += `
                <div class="comparison-section">
                    <h4>🔗 Top5数据变化</h4>
                    <div class="changes-list">
                        ${changes.top5.map(change => `
                            <div class="change-item ${change.type}">
                                <span class="field-name">${change.description}</span>
                                <div class="value-comparison">
                                    ${change.details}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        if (changes.monthly.length === 0 && changes.quarterly.length === 0 && 
            changes.bankLoans.length === 0 && changes.top5.length === 0) {
            html += `
                <div class="no-changes">
                    <div class="no-changes-icon">✅</div>
                    <p>未检测到数据变化</p>
                    <small>本次提交的数据与上次审核通过的数据一致</small>
                </div>
            `;
        }
        
        html += '</div>';
        return html;
    }

    /**
     * 检测数据变化
     */
    detectChanges(previousData, currentData) {
        const changes = {
            monthly: [],
            quarterly: [],
            bankLoans: [],
            top5: []
        };
        
        // 月度数据字段映射
        const monthlyFieldMap = {
            'sales_revenue': '本月新签订单',
            'actual_collection': '本月实际回款',
            'order_backlog': '月末在手订单',
            'bank_cash': '月末货币资金',
            'accounts_receivable': '月末应收账款',
            'accounts_payable': '月末应付账款',
            'inventory': '月末存货',
            'electricity_usage': '本月用电量'
        };
        
        // 检测月度数据变化
        const prevMonthly = previousData.monthly_data || {};
        const currMonthly = currentData.monthly_data || {};
        
        Object.keys(monthlyFieldMap).forEach(field => {
            const prevVal = parseFloat(prevMonthly[field]) || 0;
            const currVal = parseFloat(currMonthly[field]) || 0;
            
            if (Math.abs(prevVal - currVal) > 0.001) {
                const change = currVal - prevVal;
                const changePercent = prevVal ? ((change / prevVal) * 100).toFixed(1) : '新增';
                
                changes.monthly.push({
                    fieldName: monthlyFieldMap[field],
                    oldValue: prevVal ? `${prevVal}万元` : '0',
                    newValue: currVal ? `${currVal}万元` : '0',
                    changeText: typeof changePercent === 'number' ? 
                        `${change > 0 ? '+' : ''}${change.toFixed(2)}万元 (${changePercent > 0 ? '+' : ''}${changePercent}%)` :
                        changePercent,
                    type: change > 0 ? 'increase' : 'decrease'
                });
            }
        });
        
        // 检测季度数据变化
        const quarterlyFieldMap = {
            'quarterly_revenue': '本季度营业收入',
            'quarterly_cost': '本季度营业成本',
            'quarterly_profit': '本季度净利润',
            'total_assets': '季末总资产',
            'net_assets': '季末净资产',
            'operating_cash_flow': '经营性现金流净额'
        };
        
        const prevQuarterly = previousData.quarterly_data || {};
        const currQuarterly = currentData.quarterly_data || {};
        
        Object.keys(quarterlyFieldMap).forEach(field => {
            const prevVal = parseFloat(prevQuarterly[field]) || 0;
            const currVal = parseFloat(currQuarterly[field]) || 0;
            
            if (Math.abs(prevVal - currVal) > 0.001) {
                const change = currVal - prevVal;
                const changePercent = prevVal ? ((change / prevVal) * 100).toFixed(1) : '新增';
                
                changes.quarterly.push({
                    fieldName: quarterlyFieldMap[field],
                    oldValue: prevVal ? `${prevVal}万元` : '0',
                    newValue: currVal ? `${currVal}万元` : '0',
                    changeText: typeof changePercent === 'number' ? 
                        `${change > 0 ? '+' : ''}${change.toFixed(2)}万元 (${changePercent > 0 ? '+' : ''}${changePercent}%)` :
                        changePercent,
                    type: change > 0 ? 'increase' : 'decrease'
                });
            }
        });
        
        // 检测银行贷款变化
        const prevLoans = previousData.bank_loans || [];
        const currLoans = currentData.bank_loans || [];
        
        if (prevLoans.length !== currLoans.length) {
            changes.bankLoans.push({
                description: '银行贷款笔数变化',
                details: `${prevLoans.length}笔 → ${currLoans.length}笔`,
                type: currLoans.length > prevLoans.length ? 'increase' : 'decrease'
            });
        }
        
        // 检测Top5变化
        const prevReceivables = previousData.receivables_top5 || [];
        const currReceivables = currentData.receivables_top5 || [];
        const prevPayables = previousData.payables_top5 || [];
        const currPayables = currentData.payables_top5 || [];
        
        const prevReceivablesTotal = prevReceivables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
        const currReceivablesTotal = currReceivables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
        const prevPayablesTotal = prevPayables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
        const currPayablesTotal = currPayables.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
        
        if (Math.abs(prevReceivablesTotal - currReceivablesTotal) > 0.001) {
            changes.top5.push({
                description: '应收Top5总额变化',
                details: `${prevReceivablesTotal.toFixed(2)}万元 → ${currReceivablesTotal.toFixed(2)}万元`,
                type: currReceivablesTotal > prevReceivablesTotal ? 'increase' : 'decrease'
            });
        }
        
        if (Math.abs(prevPayablesTotal - currPayablesTotal) > 0.001) {
            changes.top5.push({
                description: '应付Top5总额变化',
                details: `${prevPayablesTotal.toFixed(2)}万元 → ${currPayablesTotal.toFixed(2)}万元`,
                type: currPayablesTotal > prevPayablesTotal ? 'increase' : 'decrease'
            });
        }
        
        return changes;
    }

    /**
     * 添加对比样式
     */
    addComparisonStyles() {
        if (document.getElementById('comparison-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'comparison-styles';
        style.textContent = `
            .comparison-modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 10000;
            }
            
            .comparison-modal-content {
                background: white;
                border-radius: 12px;
                max-width: 800px;
                max-height: 80vh;
                overflow: hidden;
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
            }
            
            .comparison-header {
                background: #f8f9fa;
                padding: 20px;
                border-bottom: 1px solid #e9ecef;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            
            .comparison-header h3 {
                margin: 0;
                color: #495057;
            }
            
            .close-comparison {
                background: none;
                border: none;
                font-size: 24px;
                cursor: pointer;
                color: #6c757d;
                width: 30px;
                height: 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
            }
            
            .close-comparison:hover {
                background: #e9ecef;
            }
            
            .comparison-body {
                padding: 20px;
                max-height: 60vh;
                overflow-y: auto;
            }
            
            .comparison-section {
                margin-bottom: 25px;
            }
            
            .comparison-section h4 {
                color: #495057;
                border-bottom: 2px solid #007bff;
                padding-bottom: 8px;
                margin-bottom: 15px;
            }
            
            .change-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px;
                margin-bottom: 8px;
                border-radius: 6px;
                border-left: 4px solid;
            }
            
            .change-item.increase {
                background: #d4edda;
                border-left-color: #28a745;
            }
            
            .change-item.decrease {
                background: #f8d7da;
                border-left-color: #dc3545;
            }
            
            .field-name {
                font-weight: 600;
                color: #495057;
                flex: 1;
            }
            
            .value-comparison {
                display: flex;
                align-items: center;
                gap: 8px;
            }
            
            .old-value {
                color: #6c757d;
            }
            
            .arrow {
                color: #007bff;
                font-weight: bold;
            }
            
            .new-value {
                font-weight: 600;
                color: #495057;
            }
            
            .change-indicator {
                font-size: 12px;
                color: #6c757d;
            }
            
            .no-changes {
                text-align: center;
                padding: 40px;
                color: #6c757d;
            }
            
            .no-changes-icon {
                font-size: 48px;
                margin-bottom: 10px;
            }
            
            .comparison-footer {
                background: #f8f9fa;
                padding: 15px 20px;
                border-top: 1px solid #e9ecef;
                text-align: right;
            }
        `;
        
        document.head.appendChild(style);
    }

    /**
     * 显示首次数据提示
     */
    showFirstTimeDataNotice() {
        alert('✨ 这是该企业首次提交数据，无历史数据可供对比。');
    }

    /**
     * 显示对比错误
     */
    showComparisonError() {
        alert('❌ 无法加载历史数据进行对比，请稍后重试。');
    }

    /**
     * 智能提醒系统
     */
    generateSmartAlerts(reportData) {
        const alerts = [];
        
        try {
            // 1. 现金流异常提醒
            const cashFlowAlerts = this.checkCashFlowAnomalies(reportData);
            alerts.push(...cashFlowAlerts);
            
            // 2. 应收应付异常提醒  
            const arApAlerts = this.checkAccountsAnomalies(reportData);
            alerts.push(...arApAlerts);
            
            // 3. 经营指标异常提醒
            const operationAlerts = this.checkOperationalAnomalies(reportData);
            alerts.push(...operationAlerts);
            
            // 4. 银行贷款风险提醒
            const loanAlerts = this.checkLoanRisks(reportData);
            alerts.push(...loanAlerts);
            
            // 5. 关联方交易提醒
            const relatedPartyAlerts = this.checkRelatedPartyRisks(reportData);
            alerts.push(...relatedPartyAlerts);
            
            return alerts;
            
        } catch (error) {
            console.error('❌ 生成智能提醒失败:', error);
            return [];
        }
    }

    /**
     * 检查现金流异常
     */
    checkCashFlowAnomalies(data) {
        const alerts = [];
        const monthly = data.monthly_data || {};
        const quarterly = data.quarterly_data || {};
        
        // 现金流短缺警告
        const bankCash = parseFloat(monthly.bank_cash) || 0;
        const accountsPayable = parseFloat(monthly.accounts_payable) || 0;
        
        if (bankCash > 0 && accountsPayable > 0) {
            const cashRatio = bankCash / accountsPayable;
            if (cashRatio < 0.2) {
                alerts.push({
                    type: 'warning',
                    category: '现金流风险',
                    title: '现金流紧张警告',
                    description: `货币资金${bankCash}万元，应付账款${accountsPayable}万元，现金比率${(cashRatio * 100).toFixed(1)}%，低于20%安全线`,
                    suggestion: '建议关注企业短期偿债能力，询问应付账款支付计划',
                    riskLevel: 'high'
                });
            } else if (cashRatio < 0.5) {
                alerts.push({
                    type: 'info',
                    category: '现金流监控',
                    title: '现金流需关注',
                    description: `现金比率${(cashRatio * 100).toFixed(1)}%，建议持续关注`,
                    suggestion: '监控后续月份现金流变化趋势',
                    riskLevel: 'medium'
                });
            }
        }
        
        // 季度经营性现金流检查
        if (quarterly.operating_cash_flow !== undefined) {
            const operatingCashFlow = parseFloat(quarterly.operating_cash_flow) || 0;
            const quarterlyRevenue = parseFloat(quarterly.quarterly_revenue) || 0;
            
            if (operatingCashFlow < 0 && quarterlyRevenue > 0) {
                alerts.push({
                    type: 'warning',
                    category: '经营现金流',
                    title: '经营现金流为负',
                    description: `本季度经营性现金流净额${operatingCashFlow}万元为负值，但营业收入${quarterlyRevenue}万元`,
                    suggestion: '询问现金流为负的原因，关注回款情况和经营质量',
                    riskLevel: 'high'
                });
            }
        }
        
        return alerts;
    }

    /**
     * 检查应收应付异常
     */
    checkAccountsAnomalies(data) {
        const alerts = [];
        const monthly = data.monthly_data || {};
        
        const accountsReceivable = parseFloat(monthly.accounts_receivable) || 0;
        const salesRevenue = parseFloat(monthly.sales_revenue) || 0;
        const actualCollection = parseFloat(monthly.actual_collection) || 0;
        
        // 应收账款周转异常
        if (accountsReceivable > 0 && salesRevenue > 0) {
            const receivableRatio = accountsReceivable / salesRevenue;
            if (receivableRatio > 6) { // 应收账款超过6个月销售额
                alerts.push({
                    type: 'warning',
                    category: '应收账款风险',
                    title: '应收账款过高预警',
                    description: `应收账款${accountsReceivable}万元，相当于${receivableRatio.toFixed(1)}个月销售额`,
                    suggestion: '重点关注应收账款回收情况和客户信用状况',
                    riskLevel: 'high'
                });
            }
        }
        
        // 回款效率检查
        if (salesRevenue > 0 && actualCollection >= 0) {
            const collectionRatio = actualCollection / salesRevenue;
            if (collectionRatio < 0.5 && salesRevenue > 100) { // 大额销售但回款率低
                alerts.push({
                    type: 'info',
                    category: '回款监控',
                    title: '回款比例偏低提醒',
                    description: `本月销售${salesRevenue}万元，回款${actualCollection}万元，回款率${(collectionRatio * 100).toFixed(1)}%`,
                    suggestion: '询问主要客户付款周期和回款计划',
                    riskLevel: 'medium'
                });
            }
        }
        
        return alerts;
    }

    /**
     * 检查经营指标异常
     */
    checkOperationalAnomalies(data) {
        const alerts = [];
        const monthly = data.monthly_data || {};
        const quarterly = data.quarterly_data || {};
        
        // 存货积压检查
        const inventory = parseFloat(monthly.inventory) || 0;
        const salesRevenue = parseFloat(monthly.sales_revenue) || 0;
        
        if (inventory > 0 && salesRevenue > 0) {
            const inventoryRatio = inventory / salesRevenue;
            if (inventoryRatio > 3) { // 存货超过3个月销售额
                alerts.push({
                    type: 'warning',
                    category: '存货风险',
                    title: '存货积压预警',
                    description: `存货${inventory}万元，相当于${inventoryRatio.toFixed(1)}个月销售额`,
                    suggestion: '关注存货结构和流动性，询问是否存在呆滞库存',
                    riskLevel: 'medium'
                });
            }
        }
        
        // 盈利能力检查
        if (quarterly.quarterly_revenue && quarterly.quarterly_cost) {
            const revenue = parseFloat(quarterly.quarterly_revenue) || 0;
            const cost = parseFloat(quarterly.quarterly_cost) || 0;
            
            if (cost > revenue) {
                alerts.push({
                    type: 'warning',
                    category: '盈利能力',
                    title: '毛利为负预警',
                    description: `本季度营业成本${cost}万元超过营业收入${revenue}万元`,
                    suggestion: '重点关注成本控制和盈利能力，询问成本上升原因',
                    riskLevel: 'high'
                });
            } else if (revenue > 0) {
                const grossMargin = ((revenue - cost) / revenue) * 100;
                if (grossMargin < 10) {
                    alerts.push({
                        type: 'info',
                        category: '盈利监控',
                        title: '毛利率偏低提醒',
                        description: `本季度毛利率${grossMargin.toFixed(1)}%，低于10%`,
                        suggestion: '关注行业毛利率水平和成本变化趋势',
                        riskLevel: 'medium'
                    });
                }
            }
        }
        
        return alerts;
    }

    /**
     * 检查银行贷款风险
     */
    checkLoanRisks(data) {
        const alerts = [];
        const bankLoans = data.bank_loans || [];
        const monthly = data.monthly_data || {};
        
        if (bankLoans.length === 0) {
            return alerts;
        }
        
        // 计算总贷款余额
        const totalLoanBalance = bankLoans.reduce((sum, loan) => {
            return sum + (parseFloat(loan.loan_balance) || 0);
        }, 0);
        
        // 贷款集中度检查
        const bankCount = new Set(bankLoans.map(loan => loan.bank_name.trim())).size;
        if (bankCount <= 1 && bankLoans.length > 1) {
            alerts.push({
                type: 'info',
                category: '银行集中度',
                title: '银行集中度风险提醒',
                description: `全部${bankLoans.length}笔贷款集中在${bankCount}家银行`,
                suggestion: '建议关注银行集中度风险，考虑贷款银行分散化',
                riskLevel: 'medium'
            });
        }
        
        // 即将到期贷款检查
        const today = new Date();
        const threeMonthsLater = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);
        
        const nearMaturityLoans = bankLoans.filter(loan => {
            if (!loan.end_date) return false;
            const maturityDate = new Date(loan.end_date);
            return maturityDate <= threeMonthsLater && maturityDate > today;
        });
        
        if (nearMaturityLoans.length > 0) {
            const nearMaturityAmount = nearMaturityLoans.reduce((sum, loan) => 
                sum + (parseFloat(loan.loan_balance) || 0), 0);
                
            alerts.push({
                type: 'warning',
                category: '贷款到期',
                title: '贷款即将到期预警',
                description: `3个月内有${nearMaturityLoans.length}笔贷款到期，金额${nearMaturityAmount}万元`,
                suggestion: '提前了解续贷安排和还款计划',
                riskLevel: 'high'
            });
        }
        
        // 贷款规模与收入匹配度
        const salesRevenue = parseFloat(monthly.sales_revenue) || 0;
        if (totalLoanBalance > 0 && salesRevenue > 0) {
            const loanToSalesRatio = totalLoanBalance / (salesRevenue * 12); // 年化比较
            if (loanToSalesRatio > 2) {
                alerts.push({
                    type: 'warning',
                    category: '贷款规模',
                    title: '贷款规模过大预警',
                    description: `贷款余额${totalLoanBalance}万元，超过年化销售收入${salesRevenue * 12}万元的${(loanToSalesRatio * 100).toFixed(0)}%`,
                    suggestion: '关注企业偿债能力和贷款用途合理性',
                    riskLevel: 'high'
                });
            }
        }
        
        return alerts;
    }

    /**
     * 检查关联方交易风险
     */
    checkRelatedPartyRisks(data) {
        const alerts = [];
        const receivables = data.receivables_top5 || [];
        const payables = data.payables_top5 || [];
        
        // 计算关联方应收
        const relatedReceivables = receivables.filter(item => 
            item.is_related === true || item.is_related === 'true' || item.is_related === 1
        );
        
        const relatedReceivablesAmount = relatedReceivables.reduce((sum, item) => 
            sum + (parseFloat(item.amount) || 0), 0);
            
        const totalReceivables = receivables.reduce((sum, item) => 
            sum + (parseFloat(item.amount) || 0), 0);
        
        // 计算关联方应付
        const relatedPayables = payables.filter(item => 
            item.is_related === true || item.is_related === 'true' || item.is_related === 1
        );
        
        const relatedPayablesAmount = relatedPayables.reduce((sum, item) => 
            sum + (parseFloat(item.amount) || 0), 0);
            
        const totalPayables = payables.reduce((sum, item) => 
            sum + (parseFloat(item.amount) || 0), 0);
        
        // 关联方应收风险
        if (totalReceivables > 0) {
            const relatedReceivableRatio = relatedReceivablesAmount / totalReceivables;
            if (relatedReceivableRatio > 0.5) {
                alerts.push({
                    type: 'warning',
                    category: '关联方风险',
                    title: '关联方应收占比过高',
                    description: `关联方应收${relatedReceivablesAmount}万元，占总应收的${(relatedReceivableRatio * 100).toFixed(1)}%`,
                    suggestion: '重点关注关联方资金实力和还款能力，评估关联交易合理性',
                    riskLevel: 'high'
                });
            } else if (relatedReceivableRatio > 0.3) {
                alerts.push({
                    type: 'info',
                    category: '关联方监控',
                    title: '关联方应收需关注',
                    description: `关联方应收占比${(relatedReceivableRatio * 100).toFixed(1)}%，建议持续关注`,
                    suggestion: '了解关联方交易背景和定价公允性',
                    riskLevel: 'medium'
                });
            }
        }
        
        // 长账龄关联方应收
        const oldRelatedReceivables = relatedReceivables.filter(item => 
            item.aging_category && (item.aging_category.includes('90') || item.aging_category.includes('180'))
        );
        
        if (oldRelatedReceivables.length > 0) {
            const oldAmount = oldRelatedReceivables.reduce((sum, item) => 
                sum + (parseFloat(item.amount) || 0), 0);
                
            alerts.push({
                type: 'warning',
                category: '关联方账龄',
                title: '关联方长账龄应收预警',
                description: `存在${oldAmount}万元90天以上关联方应收账款`,
                suggestion: '重点关注关联方长期应收的回收风险',
                riskLevel: 'high'
            });
        }
        
        return alerts;
    }

    /**
     * 显示智能提醒
     */
    displaySmartAlerts(alerts) {
        if (alerts.length === 0) {
            this.showNoAlertsMessage();
            return;
        }
        
        // 按风险等级排序
        const sortedAlerts = alerts.sort((a, b) => {
            const priority = { high: 3, medium: 2, low: 1 };
            return priority[b.riskLevel] - priority[a.riskLevel];
        });
        
        const alertsHtml = this.generateAlertsHtml(sortedAlerts);
        this.showAlertsModal(alertsHtml);
    }

    /**
     * 生成提醒HTML
     */
    generateAlertsHtml(alerts) {
        const riskIcons = {
            high: '🔴',
            medium: '🟡', 
            low: '🟢'
        };
        
        return alerts.map(alert => `
            <div class="alert-item alert-${alert.riskLevel}">
                <div class="alert-header">
                    <span class="alert-icon">${riskIcons[alert.riskLevel]}</span>
                    <span class="alert-category">${alert.category}</span>
                    <span class="alert-title">${alert.title}</span>
                </div>
                <div class="alert-description">${alert.description}</div>
                <div class="alert-suggestion">
                    <strong>建议：</strong>${alert.suggestion}
                </div>
            </div>
        `).join('');
    }

    /**
     * 显示提醒弹窗
     */
    showAlertsModal(alertsHtml) {
        const modal = document.createElement('div');
        modal.className = 'smart-alerts-modal';
        modal.innerHTML = `
            <div class="smart-alerts-modal-content">
                <div class="smart-alerts-header">
                    <h3>🧠 智能风险提醒</h3>
                    <button class="close-alerts" onclick="this.closest('.smart-alerts-modal').remove()">×</button>
                </div>
                <div class="smart-alerts-body">
                    ${alertsHtml}
                </div>
                <div class="smart-alerts-footer">
                    <button class="btn btn-secondary" onclick="this.closest('.smart-alerts-modal').remove()">已了解</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.addSmartAlertsStyles();
    }

    /**
     * 显示无提醒消息
     */
    showNoAlertsMessage() {
        const modal = document.createElement('div');
        modal.className = 'smart-alerts-modal';
        modal.innerHTML = `
            <div class="smart-alerts-modal-content">
                <div class="smart-alerts-header">
                    <h3>🧠 智能风险提醒</h3>
                    <button class="close-alerts" onclick="this.closest('.smart-alerts-modal').remove()">×</button>
                </div>
                <div class="smart-alerts-body">
                    <div class="no-alerts">
                        <div class="no-alerts-icon">✅</div>
                        <p>未发现明显风险点</p>
                        <small>数据指标总体正常，建议继续保持关注</small>
                    </div>
                </div>
                <div class="smart-alerts-footer">
                    <button class="btn btn-secondary" onclick="this.closest('.smart-alerts-modal').remove()">确定</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.addSmartAlertsStyles();
    }

    /**
     * 添加智能提醒样式
     */
    addSmartAlertsStyles() {
        if (document.getElementById('smart-alerts-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'smart-alerts-styles';
        style.textContent = `
            .smart-alerts-modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 10001;
            }
            
            .smart-alerts-modal-content {
                background: white;
                border-radius: 12px;
                max-width: 900px;
                max-height: 85vh;
                overflow: hidden;
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
            }
            
            .smart-alerts-header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 20px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            
            .smart-alerts-header h3 {
                margin: 0;
            }
            
            .close-alerts {
                background: rgba(255, 255, 255, 0.2);
                border: none;
                color: white;
                font-size: 24px;
                cursor: pointer;
                width: 30px;
                height: 30px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            
            .close-alerts:hover {
                background: rgba(255, 255, 255, 0.3);
            }
            
            .smart-alerts-body {
                padding: 20px;
                max-height: 60vh;
                overflow-y: auto;
            }
            
            .alert-item {
                background: white;
                border-left: 4px solid;
                padding: 15px;
                margin-bottom: 15px;
                border-radius: 6px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
            }
            
            .alert-item.alert-high {
                border-left-color: #dc3545;
                background: #fff5f5;
            }
            
            .alert-item.alert-medium {
                border-left-color: #ffc107;
                background: #fffbf0;
            }
            
            .alert-item.alert-low {
                border-left-color: #28a745;
                background: #f8fff8;
            }
            
            .alert-header {
                display: flex;
                align-items: center;
                margin-bottom: 10px;
            }
            
            .alert-icon {
                font-size: 16px;
                margin-right: 8px;
            }
            
            .alert-category {
                background: #6c757d;
                color: white;
                font-size: 12px;
                padding: 2px 8px;
                border-radius: 12px;
                margin-right: 10px;
            }
            
            .alert-title {
                font-weight: 600;
                color: #495057;
                flex: 1;
            }
            
            .alert-description {
                color: #6c757d;
                margin-bottom: 10px;
                line-height: 1.4;
            }
            
            .alert-suggestion {
                color: #495057;
                font-size: 14px;
                line-height: 1.4;
            }
            
            .alert-suggestion strong {
                color: #007bff;
            }
            
            .no-alerts {
                text-align: center;
                padding: 40px;
                color: #6c757d;
            }
            
            .no-alerts-icon {
                font-size: 48px;
                margin-bottom: 10px;
            }
            
            .smart-alerts-footer {
                background: #f8f9fa;
                padding: 15px 20px;
                border-top: 1px solid #e9ecef;
                text-align: right;
            }
        `;
        
        document.head.appendChild(style);
    }

    /**
     * 显示审核流程中的智能提醒
     */
    showApprovalAlerts(alerts) {
        return new Promise((resolve) => {
            if (alerts.length === 0) {
                resolve(true);
                return;
            }
            
            // 按风险等级排序
            const sortedAlerts = alerts.sort((a, b) => {
                const priority = { high: 3, medium: 2, low: 1 };
                return priority[b.riskLevel] - priority[a.riskLevel];
            });
            
            const alertsHtml = this.generateAlertsHtml(sortedAlerts);
            
            const modal = document.createElement('div');
            modal.className = 'smart-alerts-modal approval-alerts';
            modal.innerHTML = `
                <div class="smart-alerts-modal-content">
                    <div class="smart-alerts-header">
                        <h3>⚠️ 审核风险提醒</h3>
                    </div>
                    <div class="smart-alerts-body">
                        <div class="approval-notice">
                            <p><strong>检测到 ${alerts.length} 项风险提醒，建议仔细审查：</strong></p>
                        </div>
                        ${alertsHtml}
                    </div>
                    <div class="smart-alerts-footer approval-footer">
                        <button class="btn btn-secondary" onclick="this.closest('.smart-alerts-modal').remove(); window.approvalResolve(false)">
                            取消审核
                        </button>
                        <button class="btn btn-warning" onclick="this.closest('.smart-alerts-modal').remove(); window.approvalResolve(true)">
                            了解风险，继续审核
                        </button>
                    </div>
                </div>
            `;
            
            // 设置全局回调
            window.approvalResolve = resolve;
            
            document.body.appendChild(modal);
            this.addSmartAlertsStyles();
            this.addApprovalAlertStyles();
        });
    }

    /**
     * 添加审核流程提醒的特殊样式
     */
    addApprovalAlertStyles() {
        if (document.getElementById('approval-alert-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'approval-alert-styles';
        style.textContent = `
            .approval-alerts .smart-alerts-header {
                background: linear-gradient(135deg, #dc3545 0%, #c82333 100%);
            }
            
            .approval-notice {
                background: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 6px;
                padding: 15px;
                margin-bottom: 20px;
                text-align: center;
                color: #856404;
            }
            
            .approval-footer {
                display: flex;
                justify-content: space-between;
                gap: 10px;
            }
            
            .approval-footer button {
                flex: 1;
            }
        `;
        
        document.head.appendChild(style);
    }

    /**
     * 重试加载
     */
    retryLoad() {
        const urlParams = new URLSearchParams(window.location.search);
        const reportId = urlParams.get('id');
        if (reportId) {
            this.loadReportDetail(reportId);
        }
    }
}

// 初始化模块
const adminReviewModule = new AdminReviewModule();