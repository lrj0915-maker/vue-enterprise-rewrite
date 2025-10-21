// 贷后监测报告 JavaScript 交互逻辑 - 简洁版本

class PostLoanMonitoring {
    constructor() {
        this.currentCompanyId = null;
        this.currentCompanyName = '';
        this.currentPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM
        this.currentData = null;
        this.init();
    }

    init() {
        console.log('🔧 初始化贷后监测报告系统');
        this.loadInitialData();
        this.bindEvents();
    }

    async loadInitialData() {
        try {
            // 获取当前选中的公司信息
            const selectedCustomer = document.getElementById('selected-customer');
            if (selectedCustomer) {
                this.currentCompanyId = selectedCustomer.dataset.companyId;
                this.currentCompanyName = selectedCustomer.textContent;
            } else {
                // 如果没有选中客户，使用演示数据
                this.currentCompanyId = 'demo-company-id';
                this.currentCompanyName = '四川科尔威光电科技有限公司';
            }

            console.log(`📋 加载公司数据: ${this.currentCompanyName} (${this.currentCompanyId})`);
            
            // 更新页面基础信息
            this.updateBasicInfo();
            
            // 加载当前期间数据
            await this.loadCurrentPeriodData();
            
            // 更新界面显示
            this.updateDisplay();
            
        } catch (error) {
            console.error('❌ 加载初始数据失败:', error);
        }
    }

    updateBasicInfo() {
        // 更新企业名称
        const companyNameEl = document.getElementById('company-name');
        if (companyNameEl) {
            companyNameEl.textContent = this.currentCompanyName;
        }

        // 更新监测期间
        const periodEl = document.getElementById('monitoring-period');
        if (periodEl) {
            periodEl.textContent = this.currentPeriod;
        }
    }

    async loadCurrentPeriodData() {
        try {
            // 确保使用正确的period格式 - 转换为YYYYMM格式
            const periodForApi = this.currentPeriod.replace('-', '');
            const response = await fetch(`/api/post-loan-monitoring/data?company_id=${this.currentCompanyId}&period=${periodForApi}`);
            
            if (response.status === 404) {
                console.log('ℹ️ 当前期间暂无数据');
                this.currentData = null;
                return;
            }
            
            if (!response.ok) {
                throw new Error(`获取当前数据失败: ${response.status}`);
            }
            
            const result = await response.json();
            this.currentData = result.status === 'success' ? result.data : null;
            console.log('✅ 当前期间数据加载完成:', this.currentData);
            
        } catch (error) {
            console.error('❌ 加载当前期间数据失败:', error);
            this.currentData = null;
        }
    }

    updateDisplay() {
        // 更新数据状态
        const statusEl = document.getElementById('data-status');
        if (statusEl) {
            statusEl.textContent = this.currentData ? '已录入' : '暂无数据';
        }

        if (this.currentData) {
            this.updateDataCards();
            this.updateReceivablesPayables();
            this.updateBankInfo();
            this.updateAnalysisModule();
        } else {
            this.clearDisplay();
        }
    }

    updateDataCards() {
        const data = this.currentData;
        
        // 核心经营数据
        this.setCardValue('new-orders', data.new_orders, '万元');
        this.setCardValue('cash-balance', data.cash_end, '万元');
        this.setCardValue('operating-cash-flow', data.operating_cash_flow || 0, '万元');
        this.setCardValue('ar-total', data.ar_end, '万元');

        // 季度补充数据
        this.setCardValue('total-assets', data.total_assets, '万元');
        this.setCardValue('net-assets', data.net_assets, '万元');
        this.setCardValue('operating-revenue', data.operating_revenue, '万元');
        this.setCardValue('net-profit', data.net_profit, '万元');
    }

    updateReceivablesPayables() {
        const data = this.currentData;
        
        // 应收账款概览
        this.setTextValue('ar-amount', data.ar_end, '万元');
        this.setTextValue('ar-days', '65天'); // 这里需要计算平均账期，暂时写死
        
        // 应付账款概览
        this.setTextValue('ap-amount', data.ap_end, '万元');
        this.setTextValue('ap-days', '35天'); // 这里需要计算平均账期，暂时写死
        
        // 填充应收应付明细表
        if (data.top5_receivables || data.top5_payables) {
            this.populateReceivablesTable(data.top5_receivables || [], data.top5_payables || []);
        }
    }

    updateBankInfo() {
        const data = this.currentData;
        if (!data || !data.bank_loans || data.bank_loans.length === 0) {
            this.setCardValue('total-credit', null, '万元');
            this.setCardValue('loan-balance', null, '万元');
            this.setCardValue('credit-usage', null, '%');
            return;
        }

        // 计算银行授信汇总数据
        let totalCredit = 0;
        let totalLoanBalance = 0;
        
        data.bank_loans.forEach(loan => {
            totalCredit += parseFloat(loan.credit_limit || 0);
            totalLoanBalance += parseFloat(loan.loan_balance || 0);
        });
        
        const creditUsage = totalCredit > 0 ? ((totalLoanBalance / totalCredit) * 100).toFixed(1) : 0;
        
        this.setCardValue('total-credit', totalCredit.toFixed(1), '万元');
        this.setCardValue('loan-balance', totalLoanBalance.toFixed(1), '万元');
        this.setCardValue('credit-usage', creditUsage, '%');
        
        // 填充银行详细表
        this.populateBankTable(data.bank_loans);
    }

    setCardValue(elementId, value, unit = '') {
        const element = document.getElementById(elementId);
        if (element) {
            if (value === null || value === undefined || value === '') {
                element.textContent = '暂无数据';
                element.classList.add('no-data');
            } else {
                element.textContent = this.formatNumber(value) + unit;
                element.classList.remove('no-data');
            }
        }
    }

    setTextValue(elementId, value, unit = '') {
        const element = document.getElementById(elementId);
        if (element) {
            if (value === null || value === undefined || value === '') {
                element.textContent = '暂无数据';
            } else {
                element.textContent = this.formatNumber(value) + unit;
            }
        }
    }

    formatNumber(value) {
        if (typeof value === 'number') {
            // 格式化数字，添加千位分隔符
            return value.toLocaleString('zh-CN', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 1
            });
        }
        return value;
    }

    clearDisplay() {
        // 清空所有显示内容，显示"暂无数据"
        const cardValues = document.querySelectorAll('.card-value, .summary-value');
        cardValues.forEach(el => {
            el.textContent = '暂无数据';
            el.classList.add('no-data');
        });
        
        // 隐藏分析模块
        this.hideAnalysisModule();
    }

    bindEvents() {
        // 这里可以绑定其他事件监听器
        console.log('📎 绑定事件监听器');
    }

    // 综合分析模块管理
    updateAnalysisModule() {
        const data = this.currentData;
        if (!data) {
            this.hideAnalysisModule();
            return;
        }

        // 检查数据完整性
        const analysis = this.calculateAnalysisData(data);
        
        if (analysis.hasEnoughData) {
            this.showAnalysisModule(analysis);
        } else {
            this.hideAnalysisModule();
        }
    }

    calculateAnalysisData(data) {
        const indicators = [];
        const calculations = [];
        let hasEnoughData = false;

        // 1. 现金转换效率 (需要：应收账款、存货、应付账款)
        if (data.ar_end && data.inventory_end && data.ap_end && data.operating_revenue) {
            const arDays = (data.ar_end / (data.operating_revenue / 4)) * 90; // 季度收入转换为日均
            const inventoryDays = (data.inventory_end / (data.operating_revenue / 4)) * 90;
            const apDays = (data.ap_end / (data.operating_revenue / 4)) * 90;
            const cashCycle = arDays + inventoryDays - apDays;
            const score = Math.max(0, Math.min(100, 100 - (cashCycle - 30) * 1.5)); // 30天为理想周期
            
            indicators.push({
                label: '现金转换效率',
                value: Math.round(score)
            });
            
            calculations.push({
                icon: '💰',
                title: '现金转换效率',
                score: Math.round(score) + '分',
                formula: `应收周转${Math.round(arDays)}天 + 存货周转${Math.round(inventoryDays)}天 - 应付周转${Math.round(apDays)}天 = ${Math.round(cashCycle)}天`
            });
            hasEnoughData = true;
        }

        // 2. 营运资金管理 (需要：应收、存货、应付、季度收入)
        if (data.ar_end && data.inventory_end && data.ap_end && data.operating_revenue) {
            const workingCapital = data.ar_end + data.inventory_end - data.ap_end;
            const ratio = (workingCapital / data.operating_revenue) * 100;
            const score = Math.max(0, Math.min(100, 100 - Math.abs(ratio - 25) * 2)); // 25%为理想比例
            
            indicators.push({
                label: '营运资金管理',
                value: Math.round(score)
            });
            
            calculations.push({
                icon: '🔄',
                title: '营运资金管理',
                score: Math.round(score) + '分',
                formula: `营运资金${this.formatNumber(workingCapital)}万 / 季度收入${this.formatNumber(data.operating_revenue)}万 = ${ratio.toFixed(1)}%`
            });
            hasEnoughData = true;
        }

        // 3. 利润质量 (需要：经营现金流、净利润)
        if (data.operating_cash_flow && data.net_profit && data.net_profit > 0) {
            const ratio = data.operating_cash_flow / data.net_profit;
            const score = Math.max(0, Math.min(100, ratio * 80)); // 1.25倍为满分
            
            indicators.push({
                label: '利润质量',
                value: Math.round(score)
            });
            
            calculations.push({
                icon: '💎',
                title: '利润质量',
                score: Math.round(score) + '分',
                formula: `经营现金流${this.formatNumber(data.operating_cash_flow)}万 / 净利润${this.formatNumber(data.net_profit)}万 = ${ratio.toFixed(2)}倍`
            });
            hasEnoughData = true;
        }

        // 4. 生产经营饱和度 (需要：在手订单、月产能估算)
        if (data.backlog_orders && data.operating_revenue) {
            const monthlyCapacity = data.operating_revenue / 3; // 季度收入推算月产能
            const saturation = (data.backlog_orders / monthlyCapacity) * 100;
            const score = Math.max(0, Math.min(100, saturation * 1.2)); // 83%为满分
            
            indicators.push({
                label: '生产经营饱和度',
                value: Math.round(score)
            });
            
            calculations.push({
                icon: '⚡',
                title: '生产经营饱和度',
                score: Math.round(score) + '分',
                formula: `在手订单${this.formatNumber(data.backlog_orders)}万 / 月产能${this.formatNumber(monthlyCapacity)}万 = ${saturation.toFixed(1)}%`
            });
            hasEnoughData = true;
        }

        // 5. 供应链风险 (需要：前五大客户、供应商数据) - 这里用简化计算
        if (data.ar_end && data.ap_end) {
            // 简化计算：假设集中度基于应收应付规模推算
            const arConcentration = Math.min(80, (data.ar_end / 100) * 15 + 35); // 模拟集中度
            const apConcentration = Math.min(60, (data.ap_end / 100) * 10 + 30);
            const riskLevel = (arConcentration + apConcentration) / 2;
            const score = Math.max(0, Math.min(100, 100 - (riskLevel - 40) * 1.5)); // 40%为理想水平
            
            indicators.push({
                label: '供应链风险',
                value: Math.round(score)
            });
            
            calculations.push({
                icon: '🔗',
                title: '供应链风险',
                score: Math.round(score) + '分',
                formula: `客户集中度${arConcentration.toFixed(1)}% + 供应商集中度${apConcentration.toFixed(1)}% = 综合风险${riskLevel.toFixed(1)}%`
            });
            hasEnoughData = true;
        }

        // 计算综合评分
        let totalScore = 0;
        if (indicators.length > 0) {
            totalScore = indicators.reduce((sum, ind) => sum + ind.value, 0) / indicators.length;
        }

        return {
            hasEnoughData,
            indicators,
            calculations,
            totalScore: Math.round(totalScore),
            companyName: this.currentCompanyName
        };
    }

    showAnalysisModule(analysis) {
        const moduleEl = document.getElementById('analysis-module');
        if (!moduleEl) return;

        // 显示模块
        moduleEl.style.display = 'block';

        // 更新公司名称
        const companyLabelEl = document.getElementById('company-radar-label');
        if (companyLabelEl) {
            companyLabelEl.textContent = analysis.companyName || '企业数据';
        }

        // 更新评分显示
        const scoreEl = document.getElementById('healthScore');
        if (scoreEl) {
            scoreEl.textContent = analysis.totalScore;
            
            // 设置评分颜色
            if (analysis.totalScore >= 85) {
                scoreEl.style.color = '#48bb78'; // 绿色：优秀
            } else if (analysis.totalScore >= 70) {
                scoreEl.style.color = '#ed8936'; // 橙色：良好
            } else if (analysis.totalScore >= 55) {
                scoreEl.style.color = '#f56565'; // 红色：警戒
            } else {
                scoreEl.style.color = '#e53e3e'; // 深红：风险
            }
        }

        // 更新状态指示器
        this.updateStatusIndicators(analysis.indicators);

        // 更新计算过程列表
        this.updateCalculationList(analysis.calculations);

        // 绘制图表
        this.drawAnalysisCharts(analysis);
    }

    updateStatusIndicators(indicators) {
        const indicatorMap = {
            '营运资金管理': 'status-working-capital',
            '利润质量': 'status-profit-quality',
            '生产经营饱和度': 'status-operating-level'
        };

        // 重置所有状态
        Object.values(indicatorMap).forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.className = 'status-dot';
            }
        });

        // 设置有数据的指标状态
        indicators.forEach(indicator => {
            const elementId = indicatorMap[indicator.label];
            if (elementId) {
                const el = document.getElementById(elementId);
                if (el) {
                    if (indicator.value >= 80) {
                        el.classList.add('green');
                    } else if (indicator.value >= 60) {
                        el.classList.add('yellow');
                    } else {
                        el.classList.add('red');
                    }
                }
            }
        });
    }

    updateCalculationList(calculations) {
        const listEl = document.getElementById('calculation-list');
        if (!listEl) return;

        listEl.innerHTML = calculations.map(calc => `
            <div class="calculation-item">
                <div class="calculation-header">
                    <span class="calculation-icon">${calc.icon}</span>
                    <h4 class="calculation-title">${calc.title}</h4>
                    <span class="calculation-score">${calc.score}</span>
                </div>
                <div class="calculation-formula">${calc.formula}</div>
            </div>
        `).join('');
    }

    drawAnalysisCharts(analysis) {
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js 未加载，跳过图表绘制');
            return;
        }

        this.drawRadarChart(analysis.indicators);
        this.drawGaugeChart(analysis.totalScore);
    }

    drawRadarChart(indicators) {
        const canvas = document.getElementById('radarChart');
        if (!canvas) return;

        // 销毁已存在的图表
        if (this.radarChart) {
            this.radarChart.destroy();
        }

        const ctx = canvas.getContext('2d');
        
        // 准备数据
        const labels = indicators.map(ind => ind.label);
        const values = indicators.map(ind => ind.value);
        const benchmarkValues = indicators.map(() => 75); // 行业基准固定为75

        this.radarChart = new Chart(ctx, {
            type: 'radar',
            data: {
                labels: labels,
                datasets: [{
                    label: this.currentCompanyName || '企业数据',
                    data: values,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.2)',
                    pointBackgroundColor: '#667eea',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 3,
                    tension: 0.1
                }, {
                    label: '行业基准',
                    data: benchmarkValues,
                    borderColor: '#f093fb',
                    backgroundColor: 'rgba(240, 147, 251, 0.1)',
                    pointBackgroundColor: '#f093fb',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    r: {
                        beginAtZero: true,
                        max: 100,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        pointLabels: {
                            font: {
                                size: 10
                            },
                            color: '#4a5568'
                        },
                        ticks: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    drawGaugeChart(score) {
        const canvas = document.getElementById('gaugeChart');
        if (!canvas) return;

        // 销毁已存在的图表
        if (this.gaugeChart) {
            this.gaugeChart.destroy();
        }

        const ctx = canvas.getContext('2d');
        
        // 根据评分设置颜色
        let scoreColor;
        if (score >= 85) scoreColor = '#48bb78';      // 绿色：优秀
        else if (score >= 70) scoreColor = '#ed8936'; // 橙色：良好  
        else if (score >= 55) scoreColor = '#f56565'; // 红色：警戒
        else scoreColor = '#e53e3e';                  // 深红：风险
        
        this.gaugeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                datasets: [{
                    data: [score, 100 - score],
                    backgroundColor: [
                        scoreColor,
                        '#e5e7eb'
                    ],
                    borderWidth: 0,
                    cutout: '75%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        enabled: false
                    }
                },
                rotation: 270,
                circumference: 180
            }
        });
    }

    hideAnalysisModule() {
        const moduleEl = document.getElementById('analysis-module');
        if (moduleEl) {
            moduleEl.style.display = 'none';
        }
        
        // 销毁图表实例
        if (this.radarChart) {
            this.radarChart.destroy();
            this.radarChart = null;
        }
        if (this.gaugeChart) {
            this.gaugeChart.destroy();
            this.gaugeChart = null;
        }
    }

    // 加载应收应付详细数据
    async loadReceivablesDetail() {
        try {
            if (!this.currentData || !this.currentData.id) return;

            const [arResponse, apResponse] = await Promise.all([
                fetch(`/api/post-loan-monitoring/ar-detail/${this.currentData.id}`),
                fetch(`/api/post-loan-monitoring/ap-detail/${this.currentData.id}`)
            ]);

            const arData = arResponse.ok ? await arResponse.json() : { data: [] };
            const apData = apResponse.ok ? await apResponse.json() : { data: [] };

            this.populateReceivablesTable(arData.data || [], apData.data || []);

        } catch (error) {
            console.error('❌ 加载应收应付详细数据失败:', error);
        }
    }

    populateReceivablesTable(arList, apList) {
        // 填充应收账款明细表
        const arTbody = document.getElementById('ar-detail-tbody');
        if (arTbody) {
            if (arList.length === 0) {
                arTbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #a0aec0;">暂无数据</td></tr>';
            } else {
                arTbody.innerHTML = arList.map(item => `
                    <tr>
                        <td>${item.customer_name || '未知客户'}</td>
                        <td>${item.product_name || '未知商品'}</td>
                        <td>${this.formatNumber(item.amount)}</td>
                        <td>${item.aging_days || '-'}</td>
                    </tr>
                `).join('');
            }
        }

        // 填充应付账款明细表
        const apTbody = document.getElementById('ap-detail-tbody');
        if (apTbody) {
            if (apList.length === 0) {
                apTbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #a0aec0;">暂无数据</td></tr>';
            } else {
                apTbody.innerHTML = apList.map(item => `
                    <tr>
                        <td>${item.supplier_name || '未知供应商'}</td>
                        <td>${item.product_name || item.payment_terms || '-'}</td>
                        <td>${this.formatNumber(item.amount)}</td>
                        <td>${item.due_date || item.aging_days || '-'}</td>
                    </tr>
                `).join('');
            }
        }
    }

    // 加载银行详细数据
    async loadBankDetail() {
        try {
            if (!this.currentData || !this.currentData.id) return;

            const response = await fetch(`/api/post-loan-monitoring/bank-detail/${this.currentData.id}`);
            const result = response.ok ? await response.json() : { data: [] };

            this.populateBankTable(result.data || []);

        } catch (error) {
            console.error('❌ 加载银行详细数据失败:', error);
        }
    }

    populateBankTable(bankList) {
        const tbody = document.getElementById('bank-detail-tbody');
        if (tbody) {
            if (bankList.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #a0aec0;">暂无数据</td></tr>';
            } else {
                tbody.innerHTML = bankList.map(item => `
                    <tr>
                        <td>${item.bank_name || '未知银行'}</td>
                        <td>${this.formatNumber(item.credit_limit)}</td>
                        <td>${this.formatNumber(item.loan_balance)}</td>
                        <td>${item.start_date || '-'}</td>
                        <td>${item.end_date || '-'}</td>
                    </tr>
                `).join('');
            }
        }
    }
}

// 全局函数：展开/折叠应收应付详细
function toggleReceivablesDetail() {
    const panel = document.getElementById('receivables-detail');
    const button = event.target;
    
    if (panel.classList.contains('show')) {
        panel.classList.remove('show');
        button.textContent = '📖 详细';
    } else {
        panel.classList.add('show');
        button.textContent = '📖 收起';
        
        // 加载详细数据
        if (window.postLoanMonitoringModule) {
            window.postLoanMonitoringModule.loadReceivablesDetail();
        }
    }
}

// 全局函数：展开/折叠银行详细
function toggleBankDetail() {
    const panel = document.getElementById('bank-detail');
    const button = event.target;
    
    if (panel.classList.contains('show')) {
        panel.classList.remove('show');
        button.textContent = '📖 详细';
    } else {
        panel.classList.add('show');
        button.textContent = '📖 收起';
        
        // 加载详细数据
        if (window.postLoanMonitoringModule) {
            window.postLoanMonitoringModule.loadBankDetail();
        }
    }
}

// 全局函数：显示编辑模态框 - 重新设计版本
function showEditModal() {
    const modal = document.getElementById('edit-modal');
    if (modal) {
        modal.style.display = 'flex';
        
        // 初始化动态表格（添加默认行）
        setTimeout(() => {
            if (typeof addBankRow === 'function') {
                // 清空现有行
                document.getElementById('bank-tbody').innerHTML = '';
                document.getElementById('receivables-tbody').innerHTML = '';
                document.getElementById('payables-tbody').innerHTML = '';
                
                // 添加默认行
                addBankRow();
                addReceivableRow();
                addPayableRow();
            }
        }, 100);
        
        console.log('✅ 新版数据录入界面已打开');
        
        // 如果有当前数据，预填表单
        if (window.postLoanMonitoringModule && window.postLoanMonitoringModule.currentData) {
            setTimeout(() => {
                populateNewFormWithCurrentData(window.postLoanMonitoringModule.currentData);
            }, 200);
        }
    }
}

// 预填表单数据
function populateFormWithCurrentData(data) {
    // 填充月度经营数据 - 直接使用数据库字段名
    const monthlyFields = {
        'sales_revenue': data.sales_revenue || '',
        'new_orders': data.new_orders || '',
        'backlog_orders': data.backlog_orders || '',
        'repayments': data.repayments || '',
        'cash_end': data.cash_end || '',
        'ar_end': data.ar_end || '',
        'ap_end': data.ap_end || '', 
        'inv_end': data.inv_end || '',
        'elec_kwh': data.elec_kwh || ''
    };
    
    Object.entries(monthlyFields).forEach(([name, value]) => {
        const input = document.querySelector(`input[name="${name}"]`);
        if (input) {
            input.value = value;
            console.log(`📝 预填字段 ${name}: ${value}`);
        }
    });
    
    // 填充季度财务数据
    const quarterlyFields = {
        'quarterly_revenue': data.quarterly_revenue || '',
        'quarterly_cost': data.quarterly_cost || '',
        'quarterly_profit': data.quarterly_profit || '',
        'quarterly_total_assets': data.quarterly_total_assets || '',
        'quarterly_net_assets': data.quarterly_net_assets || '',
        'quarterly_cash_flow': data.quarterly_cash_flow || ''
    };
    
    Object.entries(quarterlyFields).forEach(([name, value]) => {
        const input = document.querySelector(`input[name="${name}"]`);
        if (input) {
            input.value = value;
            console.log(`📝 预填季度字段 ${name}: ${value}`);
        }
    });
    
    // 填充备注字段
    const notesField = document.querySelector('textarea[name="notes"]');
    if (notesField && data.notes) {
        notesField.value = data.notes;
        console.log(`📝 预填备注字段: ${data.notes}`);
    }
    
    console.log('✅ 表单数据预填充完成');
}

// 新版表单数据预填充函数
function populateNewFormWithCurrentData(data) {
    console.log('📝 开始预填充新版表单数据:', data);
    
    // 预填充基础表单字段
    const fields = ['sales_revenue', 'new_orders', 'repayments', 'backlog_orders', 
                   'cash_end', 'ar_end', 'ap_end', 'inv_end', 'elec_kwh',
                   'quarterly_revenue', 'quarterly_cost', 'quarterly_profit',
                   'quarterly_total_assets', 'quarterly_net_assets', 'quarterly_cash_flow', 'notes'];
    
    fields.forEach(fieldName => {
        const input = document.querySelector(`input[name="${fieldName}"], textarea[name="${fieldName}"]`);
        if (input && data[fieldName]) {
            input.value = data[fieldName];
            console.log(`✅ 预填充字段 ${fieldName}: ${data[fieldName]}`);
        }
    });
    
    console.log('✅ 新版表单数据预填充完成');
}

// 全局函数：关闭编辑模态框
function closeEditModal() {
    const modal = document.getElementById('edit-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// 全局函数：保存月度数据 - 贷后监测报告专用
async function saveMonthlyDataForMonitoring() {
    console.log('🎯 [调试] saveMonthlyDataForMonitoring 函数被调用');
    console.log('🎯 [调试] 当前页面URL:', window.location.href);
    
    // 验证当前页面环境
    if (!window.postLoanMonitoringModule) {
        alert('页面未正确初始化，请刷新后重试');
        return;
    }
    
    // 验证必要的DOM元素存在
    if (!document.getElementById('edit-new-orders')) {
        alert('数据输入表单未正确加载，请刷新页面');
        return;
    }
    
    try {
        const data = {
            company_id: window.postLoanMonitoringModule.currentCompanyId,
            period: window.postLoanMonitoringModule.currentPeriod,
            new_orders: parseFloat(document.getElementById('edit-new-orders').value) || null,
            repayments: parseFloat(document.getElementById('edit-repayments').value) || null,
            backlog_orders: parseFloat(document.getElementById('edit-backlog').value) || null,
            cash_end: parseFloat(document.getElementById('edit-cash').value) || null,
            ar_end: parseFloat(document.getElementById('edit-ar').value) || null,
            ap_end: parseFloat(document.getElementById('edit-ap').value) || null,
            inv_end: parseFloat(document.getElementById('edit-inventory').value) || null,
            elec_kwh: parseInt(document.getElementById('edit-electricity').value) || null
        };

        const response = await fetch('/api/post-loan-monitoring/save-data', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.status === 'success') {
            alert('数据保存成功！');
            closeEditModal();
            
            // 重新加载数据并更新显示
            console.log('🔄 重新加载数据...');
            await window.postLoanMonitoringModule.loadCurrentPeriodData();
            window.postLoanMonitoringModule.updateDisplay();
            console.log('✅ 数据更新完成');
        } else {
            alert('保存失败：' + (result.message || '未知错误'));
        }

    } catch (error) {
        console.error('❌ 保存数据失败:', error);
        alert('保存失败：网络错误');
    }
}

// 全局函数：导出报告
function exportReport() {
    if (window.postLoanMonitoringModule && window.postLoanMonitoringModule.currentData) {
        window.open(`/api/post-loan-monitoring/export-report?company_id=${window.postLoanMonitoringModule.currentCompanyId}&period=${window.postLoanMonitoringModule.currentPeriod}`);
    } else {
        alert('暂无数据可导出');
    }
}

// ============================================================
// 客户报告审核功能
// ============================================================

let currentReviewReport = null;

// 加载待审核报告
async function loadPendingReports() {
    try {
        const response = await fetch('/api/admin/pending-reports');
        const result = await response.json();
        
        if (result.status === 'success') {
            displayPendingReports(result.data.reports);
            
            // 如果有待审核报告，显示审核区块
            if (result.data.reports.length > 0) {
                document.getElementById('customer-pending-section').style.display = 'block';
            }
        }
    } catch (error) {
        console.error('❌ 加载待审核报告失败:', error);
    }
}

// 显示待审核报告列表
function displayPendingReports(reports) {
    const container = document.getElementById('pending-reports-list');
    
    if (reports.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: #718096; padding: 20px;">暂无待审核报告</div>';
        return;
    }
    
    const html = reports.map(report => `
        <div class="pending-report-item">
            <div class="pending-report-info">
                <div class="pending-report-company">${report.company_name}</div>
                <div class="pending-report-details">
                    期间：${report.period_ym} | 类型：${report.report_type === 'monthly' ? '月度' : '季度'}报告 | 
                    提交时间：${new Date(report.submitted_at).toLocaleString()}
                </div>
            </div>
            <div class="pending-report-actions">
                <button class="btn-review" onclick="reviewReport(${report.id})">查看详情</button>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

// 查看报告详情
async function reviewReport(reportId) {
    try {
        const response = await fetch(`/api/admin/pending-reports/${reportId}`);
        const result = await response.json();
        
        if (result.status === 'success') {
            currentReviewReport = result.data;
            showReviewModal(result.data);
        } else {
            alert('获取报告详情失败: ' + result.message);
        }
    } catch (error) {
        console.error('❌ 获取报告详情失败:', error);
        alert('网络错误');
    }
}

// 显示审核模态框
function showReviewModal(data) {
    const modal = document.getElementById('review-modal');
    const title = document.getElementById('review-modal-title');
    const body = document.getElementById('review-modal-body');
    
    title.textContent = `审核 ${data.company_name} - ${data.period_ym} 报告`;
    
    let html = '';
    
    // 月度数据
    if (data.monthly_data) {
        html += `
            <div class="review-data-section">
                <h4>📊 月度监测数据</h4>
                <div class="review-data-grid">
                    ${Object.entries(data.monthly_data).map(([key, value]) => {
                        const labels = {
                            'sales_revenue': '本月新签订单',
                            'actual_collection': '本月实际回款',
                            'order_backlog': '月末在手订单',
                            'bank_cash': '月末货币资金',
                            'accounts_receivable': '月末应收账款',
                            'accounts_payable': '月末应付账款',
                            'inventory': '月末存货',
                            'electricity_usage': '本月用电量'
                        };
                        const label = labels[key] || key;
                        const unit = key === 'electricity_usage' ? '度' : '万元';
                        return `
                            <div class="review-data-item">
                                <span class="review-data-label">${label}</span>
                                <span class="review-data-value">${value || 0} ${unit}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }
    
    // 季度数据
    if (data.quarterly_data && Object.keys(data.quarterly_data).length > 0) {
        html += `
            <div class="review-data-section">
                <h4>📈 季度补充数据</h4>
                <div class="review-data-grid">
                    ${Object.entries(data.quarterly_data).map(([key, value]) => {
                        const labels = {
                            'quarterly_revenue': '本季度营业收入',
                            'quarterly_cost': '本季度营业成本',
                            'quarterly_profit': '本季度净利润',
                            'total_assets': '季末总资产',
                            'net_assets': '季末净资产',
                            'operating_cash_flow': '经营性现金流净额'
                        };
                        const label = labels[key] || key;
                        return `
                            <div class="review-data-item">
                                <span class="review-data-label">${label}</span>
                                <span class="review-data-value">${value || 0} 万元</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }
    
    // 银行贷款数据
    if (data.bank_loans_data && data.bank_loans_data.length > 0) {
        html += `
            <div class="review-data-section">
                <h4>🏦 银行贷款信息</h4>
                ${data.bank_loans_data.map(loan => `
                    <div style="background: #f7fafc; padding: 12px; border-radius: 6px; margin-bottom: 8px;">
                        <strong>${loan.bank_name}</strong> - 
                        授信额度: ${loan.credit_amount}万元 | 
                        余额: ${loan.loan_balance}万元 | 
                        期限: ${loan.start_date} 至 ${loan.end_date}
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    body.innerHTML = html;
    modal.style.display = 'block';
}

// 关闭审核模态框
function closeReviewModal() {
    document.getElementById('review-modal').style.display = 'none';
    currentReviewReport = null;
}

// 审核通过
async function approveReport() {
    if (!currentReviewReport) return;
    
    try {
        const response = await fetch(`/api/admin/pending-reports/${currentReviewReport.id}/approve`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                reviewed_by: 'admin',
                review_notes: ''
            })
        });
        
        const result = await response.json();
        
        if (result.status === 'success') {
            alert('报告审核通过！');
            closeReviewModal();
            loadPendingReports(); // 重新加载列表
        } else {
            alert('审核失败: ' + result.message);
        }
    } catch (error) {
        console.error('❌ 审核失败:', error);
        alert('网络错误');
    }
}

// 拒绝报告
async function rejectReport() {
    if (!currentReviewReport) return;
    
    try {
        const response = await fetch(`/api/admin/pending-reports/${currentReviewReport.id}/reject`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                reviewed_by: 'admin',
                review_notes: '数据不符合要求'
            })
        });
        
        const result = await response.json();
        
        if (result.status === 'success') {
            alert('报告已拒绝');
            closeReviewModal();
            loadPendingReports(); // 重新加载列表
        } else {
            alert('操作失败: ' + result.message);
        }
    } catch (error) {
        console.error('❌ 拒绝失败:', error);
        alert('网络错误');
    }
}

/**
 * 生成客户填写链接
 */
async function generateCustomerLink() {
    try {
        const monitoring = window.postLoanMonitoringModule;
        
        if (!monitoring || !monitoring.currentCompanyId) {
            alert('无法获取当前客户信息，请刷新页面后重试');
            return;
        }

        // 显示加载状态
        const button = document.querySelector('.action-btn.generate-link');
        const originalText = button.innerHTML;
        button.innerHTML = '🔄 生成中...';
        button.disabled = true;

        // 调用API生成token
        const response = await fetch(`/api/admin/generate-customer-token/${monitoring.currentCompanyId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                period_ym: monitoring.currentPeriod,
                report_type: 'monthly'
            })
        });

        const result = await response.json();
        
        if (result.status === 'success') {
            const customerLink = `${window.location.origin}/customer/${monitoring.currentCompanyId}/${result.data.token}`;
            
            // 显示链接对话框
            const linkText = `客户「${monitoring.currentCompanyName}」的填写链接：\n\n${customerLink}\n\n点击确定复制到剪贴板`;
            
            if (confirm(linkText)) {
                // 复制到剪贴板
                try {
                    await navigator.clipboard.writeText(customerLink);
                    alert('✅ 链接已复制到剪贴板！\n请发送给客户进行填写。');
                } catch (error) {
                    // 降级方案：显示可选择的文本
                    prompt('请手动复制以下链接：', customerLink);
                }
            }
        } else {
            alert('生成链接失败: ' + (result.message || '未知错误'));
        }
    } catch (error) {
        console.error('❌ 生成客户链接失败:', error);
        alert('生成链接失败: ' + error.message);
    } finally {
        // 恢复按钮状态
        const button = document.querySelector('.action-btn.generate-link');
        if (button) {
            button.innerHTML = '🔗 生成客户链接';
            button.disabled = false;
        }
    }

    // 期间变化处理方法
    async onPeriodChange(newPeriod) {
        console.log(`📅 期间变更: ${this.currentPeriod} -> ${newPeriod}`);
        this.currentPeriod = newPeriod;
        
        // 更新页面显示的期间
        this.updateBasicInfo();
        
        // 重新加载数据
        await this.loadCurrentPeriodData();
        this.updateDisplay();
        
        console.log('✅ 期间数据加载完成');
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    window.postLoanMonitoringModuleModule = new PostLoanMonitoring();
});

// 将函数暴露到全局作用域，供HTML按钮调用
window.saveMonthlyDataForMonitoring = saveMonthlyDataForMonitoring;