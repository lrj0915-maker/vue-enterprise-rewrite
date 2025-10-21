// 更新监控数据 - 简洁版 JavaScript
class SimpleUpdateModule {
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
                this.populateForm(data);
                document.getElementById('company-name').textContent = data.company_name || '未知公司';
            }
        } catch (error) {
            console.error('加载数据失败:', error);
        }
    }

    populateForm(data) {
        // 填充基础数据
        const fields = [
            'sales_revenue', 'new_orders', 'elec_kwh', 'water_usage', 
            'gas_usage', 'employee_count', 'cash_end', 'inv_end',
            'ar_end', 'ap_end', 'quarterly_total_assets', 'quarterly_net_assets'
        ];

        fields.forEach(field => {
            const element = document.getElementById(field);
            if (element && data[field] !== undefined) {
                element.value = data[field];
            }
        });

        // 填充银行贷款数据
        if (data.bank_loans && data.bank_loans.length > 0) {
            const tbody = document.getElementById('bank-loans-tbody');
            tbody.innerHTML = '';
            data.bank_loans.forEach(loan => {
                this.addBankLoanRow(loan);
            });
        }

        // 填充应收账款数据
        if (data.receivables && data.receivables.length > 0) {
            const tbody = document.getElementById('receivables-tbody');
            tbody.innerHTML = '';
            data.receivables.forEach(item => {
                this.addReceivableRow(item);
            });
        }

        // 填充应付账款数据
        if (data.payables && data.payables.length > 0) {
            const tbody = document.getElementById('payables-tbody');
            tbody.innerHTML = '';
            data.payables.forEach(item => {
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
            <td><input type="text" placeholder="银行名称" value="${data.bank_name || ''}"></td>
            <td><input type="text" placeholder="贷款类型" value="${data.loan_type || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.credit_limit || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.used_amount || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.interest_rate || ''}"></td>
            <td><input type="date" value="${data.maturity_date || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="simpleUpdateModule.removeRow('${rowId}')">删除</button></td>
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
            <td><input type="text" placeholder="客户名称" value="${data.customer_name || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.amount || ''}"></td>
            <td><input type="date" value="${data.due_date || ''}"></td>
            <td><input type="number" step="1" placeholder="0" value="${data.aging_days || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="simpleUpdateModule.removeRow('${rowId}')">删除</button></td>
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
            <td><input type="text" placeholder="供应商名称" value="${data.supplier_name || ''}"></td>
            <td><input type="number" step="0.01" placeholder="0.00" value="${data.amount || ''}"></td>
            <td><input type="date" value="${data.due_date || ''}"></td>
            <td><input type="number" step="1" placeholder="0" value="${data.aging_days || ''}"></td>
            <td><button type="button" class="btn btn-danger" onclick="simpleUpdateModule.removeRow('${rowId}')">删除</button></td>
        `;
        
        tbody.appendChild(row);
    }

    removeRow(rowId) {
        const row = document.getElementById(rowId);
        if (row) {
            row.remove();
        }
    }

    collectFormData() {
        const formData = {
            company_id: this.currentCompanyId,
            
            // 基础数据
            sales_revenue: this.getFieldValue('sales_revenue'),
            new_orders: this.getFieldValue('new_orders'),
            elec_kwh: this.getFieldValue('elec_kwh'),
            water_usage: this.getFieldValue('water_usage'),
            gas_usage: this.getFieldValue('gas_usage'),
            employee_count: this.getFieldValue('employee_count'),
            cash_end: this.getFieldValue('cash_end'),
            inv_end: this.getFieldValue('inv_end'),
            ar_end: this.getFieldValue('ar_end'),
            ap_end: this.getFieldValue('ap_end'),
            quarterly_total_assets: this.getFieldValue('quarterly_total_assets'),
            quarterly_net_assets: this.getFieldValue('quarterly_net_assets'),
            
            // 银行贷款
            bank_loans: this.collectTableData('bank-loans-tbody', [
                'bank_name', 'loan_type', 'credit_limit', 'used_amount', 'interest_rate', 'maturity_date'
            ]),
            
            // 应收账款
            receivables: this.collectTableData('receivables-tbody', [
                'customer_name', 'amount', 'due_date', 'aging_days'
            ]),
            
            // 应付账款
            payables: this.collectTableData('payables-tbody', [
                'supplier_name', 'amount', 'due_date', 'aging_days'
            ])
        };

        return formData;
    }

    getFieldValue(fieldId) {
        const field = document.getElementById(fieldId);
        if (!field || !field.value) return null;
        return field.type === 'number' ? parseFloat(field.value) : field.value;
    }

    collectTableData(tbodyId, columns) {
        const tbody = document.getElementById(tbodyId);
        const rows = tbody.querySelectorAll('tr');
        const data = [];

        rows.forEach(row => {
            const inputs = row.querySelectorAll('input');
            const rowData = {};
            let hasData = false;

            columns.forEach((column, index) => {
                if (inputs[index]) {
                    const value = inputs[index].value;
                    if (value) {
                        hasData = true;
                        rowData[column] = inputs[index].type === 'number' ? parseFloat(value) : value;
                    }
                }
            });

            if (hasData) {
                data.push(rowData);
            }
        });

        return data;
    }

    async saveData() {
        try {
            this.showMessage('正在保存数据...', 'info');
            
            const formData = this.collectFormData();
            
            const response = await fetch(`/api/monitoring_update/${this.currentCompanyId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                this.showMessage('数据保存成功！', 'success');
                setTimeout(() => {
                    this.returnToMain();
                }, 2000);
            } else {
                throw new Error('保存失败');
            }
        } catch (error) {
            console.error('保存数据失败:', error);
            this.showMessage('数据保存失败，请重试！', 'error');
        }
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
        window.history.back();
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
    window.simpleUpdateModule = new SimpleUpdateModule();
});

// 全局函数（供HTML调用）
function addBankLoan() {
    window.simpleUpdateModule.addBankLoan();
}

function addReceivable() {
    window.simpleUpdateModule.addReceivable();
}

function addPayable() {
    window.simpleUpdateModule.addPayable();
}

function saveData() {
    window.simpleUpdateModule.saveData();
}

function resetForm() {
    window.simpleUpdateModule.resetForm();
}

function returnToMain() {
    window.simpleUpdateModule.returnToMain();
}