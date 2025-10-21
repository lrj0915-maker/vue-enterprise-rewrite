// 更新监控数据 - 与贷后监测报告完全一致的版本
class CorrectUpdateModule {
    constructor() {
        this.currentCompanyId = null;
        this.bankLoanCounter = 0;
        this.receivableCounter = 0;
        this.payableCounter = 0;
        
        this.init();
    }

    init() {
        this.getCompanyIdFromUrl();
        this.loadCurrentData();
        this.bindEvents();
        this.addInitialRows();
    }

    getCompanyIdFromUrl() {
        const urlParams = new URLSearchParams(window.location.search);
        this.currentCompanyId = urlParams.get('company_id');
        
        if (!this.currentCompanyId) {
            console.warn('未找到公司ID参数');
        }
    }

    bindEvents() {
        const form = document.getElementById('monitoring-data-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveData();
            });
        }
    }

    async loadCurrentData() {
        if (!this.currentCompanyId) return;

        try {
            const response = await fetch(`/api/post_loan_monitoring/${this.currentCompanyId}`);
            if (response.ok) {
                const data = await response.json();
                console.log('加载的数据:', data);
                this.populateForm(data);
                document.getElementById('company-name').textContent = data.company_name || '未知公司';
            }
        } catch (error) {
            console.error('加载数据失败:', error);
        }
    }

    populateForm(data) {
        // 填充核心经营指标 - 使用API返回的精确字段名
        const coreFields = {
            'sales_revenue': data.sales_revenue,           // 营业收入
            'new_orders': data.new_orders,                 // 新订单金额
            'repayments': data.repayments,                 // 实际回款
            'backlog_orders': data.backlog_orders || data.order_backlog, // 在手订单
            'cash_end': data.cash_end || data.bank_cash,   // 现金余额
            'ar_end': data.ar_end,                         // 应收账款总额
            'ap_end': data.ap_end,                         // 应付账款
            'inv_end': data.inv_end,                       // 存货余额
            'elec_kwh': data.elec_kwh                      // 用电量
        };

        // 填充季度补充数据
        const quarterlyFields = {
            'quarterly_total_assets': data.quarterly_total_assets || data.total_assets,
            'quarterly_net_assets': data.quarterly_net_assets || data.net_assets,
            'quarterly_revenue': data.quarterly_revenue || data.operating_revenue,
            'quarterly_profit': data.quarterly_profit || data.net_profit,
            'quarterly_cash_flow': data.quarterly_cash_flow || data.operating_cash_flow,
            'quarterly_cost': data.quarterly_cost || data.operating_cost
        };

        // 填充所有字段
        const allFields = { ...coreFields, ...quarterlyFields };
        
        Object.entries(allFields).forEach(([fieldName, value]) => {
            const element = document.getElementById(fieldName);
            if (element && value !== undefined && value !== null) {
                element.value = value;
            }
        });

        // 填充银行授信数据
        if (data.bank_loans && data.bank_loans.length > 0) {
            const tbody = document.getElementById('bank-loans-tbody');
            tbody.innerHTML = '';
            data.bank_loans.forEach(loan => {
                this.addBankLoanRow(loan);
            });
        }

        // 填充应收账款数据
        const receivables = data.top5_receivables || data.receivables || [];
        if (receivables.length > 0) {
            const tbody = document.getElementById('receivables-tbody');
            tbody.innerHTML = '';
            receivables.forEach(item => {
                this.addReceivableRow(item);
            });
        }

        // 填充应付账款数据
        const payables = data.top5_payables || data.payables || [];
        if (payables.length > 0) {
            const tbody = document.getElementById('payables-tbody');
            tbody.innerHTML = '';
            payables.forEach(item => {
                this.addPayableRow(item);
            });
        }
    }

    addInitialRows() {
        // 如果没有数据，添加空行
        if (document.getElementById('bank-loans-tbody').children.length === 0) {
            this.addBankLoanRow();
        }
        if (document.getElementById('receivables-tbody').children.length === 0) {
            this.addReceivableRow();
        }
        if (document.getElementById('payables-tbody').children.length === 0) {
            this.addPayableRow();
        }
    }

    addBankLoan() {
        this.addBankLoanRow();
    }

    addBankLoanRow(data = {}) {
        const tbody = document.getElementById('bank-loans-tbody');
        const rowId = `bank-${this.bankLoanCounter++}`;
        
        const row = document.createElement('tr');
        row.id = rowId;
        row.innerHTML = `
            <td><input type="text" placeholder="银行名称" value="${data.bank_name || data.bank || ''}"></td>
            <td><input type="text" placeholder="贷款类型" value="${data.loan_type || data.type || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.credit_limit || data.limit || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.used_amount || data.used || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.interest_rate || data.rate || ''}"></td>
            <td><input type="date" value="${data.maturity_date || data.maturity || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="correctUpdateModule.removeRow('${rowId}')">删除</button></td>
        `;
        
        tbody.appendChild(row);
    }

    addReceivable() {
        this.addReceivableRow();
    }

    addReceivableRow(data = {}) {
        const tbody = document.getElementById('receivables-tbody');
        const rowId = `receivable-${this.receivableCounter++}`;
        
        const row = document.createElement('tr');
        row.id = rowId;
        row.innerHTML = `
            <td><input type="text" placeholder="客户名称" value="${data.customer_name || data.customer || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.amount || ''}"></td>
            <td>
                <select>
                    <option value="1年以内" ${(data.aging_category || data.aging) === '1年以内' ? 'selected' : ''}>1年以内</option>
                    <option value="1-2年" ${(data.aging_category || data.aging) === '1-2年' ? 'selected' : ''}>1-2年</option>
                    <option value="2年以上" ${(data.aging_category || data.aging) === '2年以上' ? 'selected' : ''}>2年以上</option>
                </select>
            </td>
            <td>
                <select>
                    <option value="否" ${(data.is_related || data.related) === '否' || (data.is_related || data.related) === false ? 'selected' : ''}>否</option>
                    <option value="是" ${(data.is_related || data.related) === '是' || (data.is_related || data.related) === true ? 'selected' : ''}>是</option>
                </select>
            </td>
            <td><input type="text" placeholder="备注" value="${data.remark || data.note || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="correctUpdateModule.removeRow('${rowId}')">删除</button></td>
        `;
        
        tbody.appendChild(row);
    }

    addPayable() {
        this.addPayableRow();
    }

    addPayableRow(data = {}) {
        const tbody = document.getElementById('payables-tbody');
        const rowId = `payable-${this.payableCounter++}`;
        
        const row = document.createElement('tr');
        row.id = rowId;
        row.innerHTML = `
            <td><input type="text" placeholder="供应商名称" value="${data.supplier_name || data.supplier || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.amount || ''}"></td>
            <td>
                <select>
                    <option value="1年以内" ${(data.aging_category || data.aging) === '1年以内' ? 'selected' : ''}>1年以内</option>
                    <option value="1-2年" ${(data.aging_category || data.aging) === '1-2年' ? 'selected' : ''}>1-2年</option>
                    <option value="2年以上" ${(data.aging_category || data.aging) === '2年以上' ? 'selected' : ''}>2年以上</option>
                </select>
            </td>
            <td>
                <select>
                    <option value="否" ${(data.is_related || data.related) === '否' || (data.is_related || data.related) === false ? 'selected' : ''}>否</option>
                    <option value="是" ${(data.is_related || data.related) === '是' || (data.is_related || data.related) === true ? 'selected' : ''}>是</option>
                </select>
            </td>
            <td><input type="text" placeholder="备注" value="${data.remark || data.note || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="correctUpdateModule.removeRow('${rowId}')">删除</button></td>
        `;
        
        tbody.appendChild(row);
    }

    removeRow(rowId) {
        const row = document.getElementById(rowId);
        if (row && confirm('确定要删除这行数据吗？')) {
            row.remove();
        }
    }

    collectFormData() {
        const formData = {
            company_id: this.currentCompanyId,
            
            // 核心经营指标 - 使用与API完全一致的字段名
            sales_revenue: this.getFieldValue('sales_revenue'),
            new_orders: this.getFieldValue('new_orders'),
            repayments: this.getFieldValue('repayments'),
            order_backlog: this.getFieldValue('backlog_orders'), // 注意这里转换成数据库字段名
            cash_end: this.getFieldValue('cash_end'),
            ar_end: this.getFieldValue('ar_end'),
            ap_end: this.getFieldValue('ap_end'),
            inv_end: this.getFieldValue('inv_end'),
            elec_kwh: this.getFieldValue('elec_kwh'),
            
            // 季度补充数据
            quarterly_total_assets: this.getFieldValue('quarterly_total_assets'),
            quarterly_net_assets: this.getFieldValue('quarterly_net_assets'),
            quarterly_revenue: this.getFieldValue('quarterly_revenue'),
            quarterly_profit: this.getFieldValue('quarterly_profit'),
            quarterly_cash_flow: this.getFieldValue('quarterly_cash_flow'),
            quarterly_cost: this.getFieldValue('quarterly_cost'),
            
            // 银行授信
            bank_loans: this.collectBankLoansData(),
            
            // 应收应付
            top5_receivables: this.collectReceivablesData(),
            top5_payables: this.collectPayablesData()
        };

        console.log('收集的表单数据:', formData);
        return formData;
    }

    getFieldValue(fieldId) {
        const field = document.getElementById(fieldId);
        if (!field || !field.value) return null;
        return field.type === 'number' ? parseFloat(field.value) : field.value;
    }

    collectBankLoansData() {
        const tbody = document.getElementById('bank-loans-tbody');
        const rows = tbody.querySelectorAll('tr');
        const data = [];

        rows.forEach(row => {
            const inputs = row.querySelectorAll('input');
            if (inputs.length >= 6) {
                const bankName = inputs[0].value.trim();
                if (bankName) {
                    data.push({
                        bank_name: bankName,
                        loan_type: inputs[1].value.trim(),
                        credit_limit: parseFloat(inputs[2].value) || 0,
                        used_amount: parseFloat(inputs[3].value) || 0,
                        interest_rate: parseFloat(inputs[4].value) || 0,
                        maturity_date: inputs[5].value
                    });
                }
            }
        });

        return data;
    }

    collectReceivablesData() {
        const tbody = document.getElementById('receivables-tbody');
        const rows = tbody.querySelectorAll('tr');
        const data = [];

        rows.forEach(row => {
            const inputs = row.querySelectorAll('input');
            const selects = row.querySelectorAll('select');
            
            if (inputs.length >= 1) {
                const customerName = inputs[0].value.trim();
                if (customerName) {
                    data.push({
                        customer_name: customerName,
                        amount: parseFloat(inputs[1].value) || 0,
                        aging_category: selects[0] ? selects[0].value : '1年以内',
                        is_related: selects[1] ? selects[1].value : '否',
                        remark: inputs[2] ? inputs[2].value.trim() : ''
                    });
                }
            }
        });

        return data;
    }

    collectPayablesData() {
        const tbody = document.getElementById('payables-tbody');
        const rows = tbody.querySelectorAll('tr');
        const data = [];

        rows.forEach(row => {
            const inputs = row.querySelectorAll('input');
            const selects = row.querySelectorAll('select');
            
            if (inputs.length >= 1) {
                const supplierName = inputs[0].value.trim();
                if (supplierName) {
                    data.push({
                        supplier_name: supplierName,
                        amount: parseFloat(inputs[1].value) || 0,
                        aging_category: selects[0] ? selects[0].value : '1年以内',
                        is_related: selects[1] ? selects[1].value : '否',
                        remark: inputs[2] ? inputs[2].value.trim() : ''
                    });
                }
            }
        });

        return data;
    }

    async saveData() {
        try {
            const formData = this.collectFormData();
            console.log('📤 准备提交数据:', formData);
            
            // 验证必填字段
            const requiredFields = ['sales_revenue', 'new_orders', 'repayments', 'order_backlog', 'cash_end', 'ar_end', 'ap_end', 'inv_end', 'elec_kwh'];
            for (let field of requiredFields) {
                if (!formData[field] && formData[field] !== 0) {
                    this.showMessage(`请填写${this.getFieldDisplayName(field)}`, 'error');
                    return;
                }
            }
            
            const response = await fetch(`/api/update_monitoring_data/${this.currentCompanyId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                const result = await response.json();
                console.log('✅ 保存成功:', result);
                // 不显示成功消息，按用户要求直接返回
                this.returnToMain();
            } else {
                const errorText = await response.text();
                throw new Error(errorText);
            }
        } catch (error) {
            console.error('❌ 保存数据失败:', error);
            this.showMessage(`数据保存失败：${error.message}`, 'error');
        }
    }

    getFieldDisplayName(field) {
        const displayNames = {
            'sales_revenue': '营业收入',
            'new_orders': '新订单金额',
            'repayments': '实际回款',
            'order_backlog': '在手订单',
            'cash_end': '现金余额',
            'ar_end': '应收账款总额',
            'ap_end': '应付账款',
            'inv_end': '存货余额',
            'elec_kwh': '用电量'
        };
        return displayNames[field] || field;
    }

    resetForm() {
        if (confirm('确定要重置表单吗？所有未保存的数据将丢失。')) {
            document.getElementById('monitoring-data-form').reset();
            
            // 清空表格
            document.getElementById('bank-loans-tbody').innerHTML = '';
            document.getElementById('receivables-tbody').innerHTML = '';
            document.getElementById('payables-tbody').innerHTML = '';
            
            // 重新加载数据
            this.loadCurrentData();
            this.addInitialRows();
        }
    }

    returnToMain() {
        // 返回贷后监测报告页面并刷新数据
        const returnUrl = `/post_loan_monitoring.html`;
        console.log('🔄 返回贷后监测报告页面:', returnUrl);
        window.location.href = returnUrl;
    }

    showMessage(text, type) {
        const successMsg = document.getElementById('success-message');
        const errorMsg = document.getElementById('error-message');
        
        // 隐藏所有消息
        successMsg.style.display = 'none';
        errorMsg.style.display = 'none';
        
        // 显示对应消息
        if (type === 'success') {
            successMsg.textContent = text;
            successMsg.style.display = 'block';
        } else if (type === 'error') {
            errorMsg.textContent = text;
            errorMsg.style.display = 'block';
        }
        
        // 3秒后自动隐藏
        setTimeout(() => {
            successMsg.style.display = 'none';
            errorMsg.style.display = 'none';
        }, 3000);
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    window.correctUpdateModule = new CorrectUpdateModule();
});

// 全局函数（供HTML调用）
function addBankLoan() {
    window.correctUpdateModule.addBankLoan();
}

function addReceivable() {
    window.correctUpdateModule.addReceivable();
}

function addPayable() {
    window.correctUpdateModule.addPayable();
}

function saveData() {
    window.correctUpdateModule.saveData();
}

function resetForm() {
    window.correctUpdateModule.resetForm();
}

function returnToMain() {
    window.correctUpdateModule.returnToMain();
}