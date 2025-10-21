/**
 * 利息计算批量导入管理器
 * 创建时间: 2025-08-29
 * 功能: 提供利息计算批量导入的前端界面和交互逻辑
 * 遵循MD文档的前端开发标准指南，复用现有批量导入架构
 */

class InterestBatchManager {
    constructor() {
        this.moduleContainer = null;
        this.currentUploadFile = null;
        this.bindEvents();
        console.log('✅ 利息计算批量导入管理器已初始化');
    }

    /**
     * 绑定事件监听器 - 遵循MD文档的事件委托规范
     */
    bindEvents() {
        // 文件选择事件
        document.addEventListener('change', (e) => {
            if (e.target.id === 'interest-batch-file-input') {
                this.handleFileSelection(e.target.files[0]);
            }
        });

        // 为统一驾驶舱管理器提供的内部事件处理
        document.addEventListener('click', (e) => {
            const actionElement = e.target.closest('[data-action]');
            if (!actionElement) return;

            const action = actionElement.dataset.action;
            
            // 处理利息批量导入相关事件 - 检查是否在相关模态框内
            const isInBatchModal = document.getElementById('interest-batch-modal')?.contains(actionElement);
            const isInHistoryModal = document.getElementById('interest-history-modal')?.contains(actionElement);
            
            if (isInBatchModal || isInHistoryModal || (this.moduleContainer && this.moduleContainer.contains(actionElement))) {
                switch (action) {
                    case 'upload-interest-file':
                        e.preventDefault();
                        this.triggerFileUpload();
                        break;
                    case 'start-batch-calculation':
                        e.preventDefault();
                        this.startBatchCalculation();
                        break;
                    case 'close-interest-batch':
                        e.preventDefault();
                        this.closeInterestBatchInterface();
                        break;
                    case 'close-interest-batch-modal':
                        e.preventDefault();
                        this.closeInterestBatchInterface();
                        break;
                    case 'close-interest-history-modal':
                        e.preventDefault();
                        this.closeInterestHistoryInterface();
                        break;
                }
            }
        });
    }

    /**
     * 显示批量计算模态框
     */
    showBatchCalculationInterface() {
        console.log('🔍 显示利息批量计算模态框');

        // 获取模态框容器
        const modal = document.getElementById('interest-batch-modal');
        const contentContainer = document.getElementById('interest-batch-content');

        if (!modal || !contentContainer) {
            console.error('❌ 未找到利息批量计算模态框容器');
            return;
        }

        // 设置模块容器引用
        this.moduleContainer = contentContainer;

        // 渲染批量计算界面内容
        this.renderBatchCalculationInterface();

        // 显示模态框
        modal.style.display = 'block';

        // 添加淡入动画
        setTimeout(() => {
            modal.classList.add('show');
        }, 10);

        console.log('✅ 利息批量计算模态框已显示');
    }

    /**
     * 渲染批量计算模态框内容
     */
    renderBatchCalculationInterface() {
        const interfaceHTML = `
            <!-- 使用说明区域 -->
            <div class="info-card" style="background: #e8f4fd; border-left: 4px solid #2196f3; margin-bottom: 20px; padding: 15px; border-radius: 8px;">
                <h4 style="color: #1976d2; margin-bottom: 10px;">📊 批量计息说明</h4>
                <p style="margin: 0; color: #455a64; line-height: 1.6;">
                    上传Excel文件进行批量利息计算。支持单客户多笔放款、多客户分别计算等多种场景。
                    系统将自动验证数据格式并生成计算结果。
                </p>
            </div>

            <!-- 文件上传区域 -->
            <div class="card" style="margin-bottom: 20px;">
                <div style="border: 2px dashed #dee2e6; border-radius: 8px; padding: 25px; text-align: center; background: rgba(33, 150, 243, 0.05);">
                    <div id="file-upload-area">
                        <div style="font-size: 32px; color: #2196f3; margin-bottom: 12px;">📊</div>
                        <p style="color: #455a64; margin-bottom: 15px; font-weight: 500;">选择Excel文件进行批量计息</p>
                        <button class="btn btn-primary" data-action="upload-interest-file">
                            📂 选择文件
                        </button>
                        <input type="file" id="interest-batch-file-input" accept=".xlsx,.xls" style="display: none;">
                        <p style="font-size: 12px; color: #6c757d; margin-top: 8px;">支持格式：.xlsx, .xls（最大10MB）</p>
                    </div>

                    <div id="file-selected-info" style="display: none;">
                        <div style="font-size: 32px; color: #4caf50; margin-bottom: 12px;">✅</div>
                        <p id="selected-file-name" style="color: #2e7d32; font-weight: 600; margin-bottom: 15px;"></p>
                        <div>
                            <button class="btn btn-success" data-action="start-batch-calculation" style="margin-right: 10px;">
                                🚀 开始批量计算
                            </button>
                            <button class="btn btn-outline-secondary" data-action="upload-interest-file">
                                重新选择
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 计算结果区域 -->
            <div id="calculation-result-area" style="display: none; margin-top: 20px;">
                <h4 style="color: #455a64; margin-bottom: 15px;">📈 计算结果</h4>
                <div id="calculation-result-content">
                    <!-- 动态生成的计算结果将在这里显示 -->
                </div>
            </div>

            <!-- 数据格式说明 -->
            <div class="info-card" style="background: #fff8e1; border-left: 4px solid #ff9800; margin-top: 20px; padding: 15px; border-radius: 8px;">
                <h5 style="color: #e65100; margin-bottom: 10px;">⚠️ Excel模板字段说明</h5>
                <div style="margin: 0; color: #e65100; font-size: 13px; line-height: 1.6;">
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px;">
                        <div>
                            <strong>基础字段（必填）：</strong><br>
                            • 客户名称 (customer_name)<br>
                            • 起息日 (start_date)<br>
                            • 结息日 (end_date)<br>
                            • 本金 (principal)<br>
                            • 利率模式 (rate_mode)
                        </div>
                        <div>
                            <strong>利率字段（按模式）：</strong><br>
                            • 固定利率 (fixed_rate)<br>
                            • LPR期限 (lpr_term)<br>
                            • 点差 (spread_bps)<br>
                            • 放款日期 (disbursement_date)
                        </div>
                    </div>
                    <p style="margin-top: 12px; font-style: italic;">
                        💡 提示：还本和新增提款数据采用JSON格式，详见模板示例
                    </p>
                </div>
            </div>
        `;

        this.moduleContainer.innerHTML = interfaceHTML;
        console.log('✅ 利息批量计算模态框内容渲染完成');
    }

    /**
     * 下载计息模板
     */
    async downloadCalculationTemplate() {
        try {
            console.log('📥 开始下载利息计算模板...');
            
            const response = await fetch('/api/interest/download-template', {
                method: 'GET'
            });

            if (!response.ok) {
                throw new Error(`下载失败: ${response.status}`);
            }

            // 创建下载链接
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '利息计算批量导入模板.xlsx';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log('✅ 计息模板下载成功');
            this.showMessage('✅ 计息模板下载成功！请填写数据后上传计算。', 'success');

        } catch (error) {
            console.error('❌ 下载计息模板失败:', error);
            this.showMessage(`❌ 下载计息模板失败: ${error.message}`, 'error');
        }
    }

    /**
     * 触发文件选择
     */
    triggerFileUpload() {
        const fileInput = document.getElementById('interest-batch-file-input');
        if (fileInput) {
            fileInput.click();
        }
    }

    /**
     * 处理文件选择
     */
    handleFileSelection(file) {
        if (!file) return;

        // 验证文件类型
        if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
            this.showMessage('❌ 请选择Excel文件格式(.xlsx或.xls)', 'error');
            return;
        }

        // 验证文件大小（限制10MB）
        if (file.size > 10 * 1024 * 1024) {
            this.showMessage('❌ 文件大小不能超过10MB', 'error');
            return;
        }

        this.currentUploadFile = file;
        
        // 更新界面显示
        const uploadArea = document.getElementById('file-upload-area');
        const selectedInfo = document.getElementById('file-selected-info');
        const fileName = document.getElementById('selected-file-name');

        if (uploadArea && selectedInfo && fileName) {
            uploadArea.style.display = 'none';
            selectedInfo.style.display = 'block';
            fileName.textContent = `已选择文件: ${file.name} (${this.formatFileSize(file.size)})`;
        }

        console.log(`✅ 文件选择成功: ${file.name}`);
    }

    /**
     * 开始批量计算
     */
    async startBatchCalculation() {
        if (!this.currentUploadFile) {
            this.showMessage('❌ 请先选择要计算的Excel文件', 'error');
            return;
        }

        try {
            console.log('🚀 开始批量利息计算...');
            this.showCalculationProgress('正在上传文件并解析数据...');

            // 创建FormData
            const formData = new FormData();
            formData.append('file', this.currentUploadFile);

            // 发送计算请求
            const response = await fetch('/api/interest/batch-calculate', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.showCalculationResult(result);
                console.log('✅ 批量利息计算成功');
            } else {
                this.showCalculationError(result);
                console.error('❌ 批量利息计算失败:', result.message);
            }

        } catch (error) {
            console.error('❌ 批量利息计算错误:', error);
            this.showMessage(`❌ 计算失败: ${error.message}`, 'error');
        }
    }

    /**
     * 显示计算进度
     */
    showCalculationProgress(message) {
        const resultArea = document.getElementById('calculation-result-area');
        const resultContent = document.getElementById('calculation-result-content');
        
        if (resultArea && resultContent) {
            resultArea.style.display = 'block';
            resultContent.innerHTML = `
                <div style="text-align: center; padding: 30px;">
                    <div style="font-size: 32px; margin-bottom: 15px; color: #2196f3;">⏳</div>
                    <p style="color: #2196f3; font-size: 16px; font-weight: 500;">${message}</p>
                    <div class="progress-spinner" style="margin: 20px auto; width: 40px; height: 40px; border: 4px solid #e3f2fd; border-top: 4px solid #2196f3; border-radius: 50%; animation: spin 1s linear infinite;"></div>
                </div>
            `;
        }
    }

    /**
     * 显示计算结果
     */
    showCalculationResult(result) {
        const resultArea = document.getElementById('calculation-result-area');
        const resultContent = document.getElementById('calculation-result-content');

        if (resultArea && resultContent) {
            resultArea.style.display = 'block';

            const data = result.data || {};
            const successCount = data.success_count || 0;
            const errorCount = data.error_count || 0;
            const totalCalculations = data.total_calculations || (successCount + errorCount);
            const totalInterest = data.total_interest || 0;

            const successList = data.success_list || [];
            const errorList = data.error_list || [];

            let resultHTML = `
                <!-- 统计概览 -->
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; margin-bottom: 20px;">
                    <div style="background: #e8f5e8; border-radius: 8px; padding: 15px; text-align: center; border: 1px solid #c8e6c8;">
                        <div style="font-size: 24px; font-weight: bold; color: #2e7d32;">${successCount}</div>
                        <div style="color: #2e7d32; font-size: 12px;">成功计算</div>
                    </div>
                    <div style="background: #ffebee; border-radius: 8px; padding: 15px; text-align: center; border: 1px solid #ffcdd2;">
                        <div style="font-size: 24px; font-weight: bold; color: #d32f2f;">${errorCount}</div>
                        <div style="color: #d32f2f; font-size: 12px;">计算失败</div>
                    </div>
                    <div style="background: #e3f2fd; border-radius: 8px; padding: 15px; text-align: center; border: 1px solid #bbdefb;">
                        <div style="font-size: 18px; font-weight: bold; color: #1976d2;">${this.formatCurrency(totalInterest)}</div>
                        <div style="color: #1976d2; font-size: 12px;">合计利息</div>
                    </div>
                </div>
            `;

            // 成功记录详情
            if (successCount > 0 && successList.length > 0) {
                resultHTML += `
                    <div style="background: #e8f5e8; border-radius: 8px; padding: 15px; margin-bottom: 15px; border: 1px solid #c8e6c8;">
                        <h6 style="color: #2e7d32; margin-bottom: 10px;">✅ 计算成功 (${successCount}条)</h6>
                        <div style="max-height: 200px; overflow-y: auto; font-size: 13px;">
                            ${successList.map((item, index) => `
                                <div style="color: #2e7d32; padding: 8px; margin-bottom: 5px; background: rgba(255,255,255,0.7); border-radius: 4px;">
                                    <strong>${index + 1}. ${item.customer_name || '未知客户'}</strong><br>
                                    <span style="font-size: 12px; opacity: 0.8;">
                                        计算区间: ${item.start_date} ~ ${item.end_date} | 
                                        利息: ${this.formatCurrency(item.interest)} | 
                                        本金: ${this.formatCurrency(item.principal)}
                                    </span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }

            // 错误记录详情
            if (errorCount > 0 && errorList.length > 0) {
                resultHTML += `
                    <div style="background: #ffebee; border-radius: 8px; padding: 15px; margin-bottom: 15px; border: 1px solid #ffcdd2;">
                        <h6 style="color: #d32f2f; margin-bottom: 10px;">❌ 计算失败 (${errorCount}条)</h6>
                        <div style="max-height: 200px; overflow-y: auto; font-size: 13px;">
                            ${errorList.map((item, index) => `
                                <div style="color: #d32f2f; padding: 8px; margin-bottom: 5px; background: rgba(255,255,255,0.7); border-radius: 4px;">
                                    <strong>${index + 1}. 第${item.row_number || '?'}行</strong><br>
                                    <span style="font-size: 12px;">${item.error || '未知错误'}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }

            // 操作按钮
            resultHTML += `
                <div style="text-align: center; padding-top: 15px; border-top: 1px solid #e0e0e0;">
                    <button class="btn btn-primary" onclick="interestBatchManager.exportCalculationResults()" style="margin-right: 10px;">
                        📊 导出计算结果
                    </button>
                    <button class="btn btn-outline-secondary" onclick="interestBatchManager.resetUpload()">
                        🔄 重新计算
                    </button>
                </div>
            `;

            resultContent.innerHTML = resultHTML;
        }
    }

    /**
     * 显示计算错误
     */
    showCalculationError(result) {
        const resultContent = document.getElementById('calculation-result-content');
        if (!resultContent) return;

        const errors = result.data?.errors || [result.message];

        const errorHTML = `
            <div style="background: #ffebee; border: 1px solid #ffcdd2; border-radius: 8px; padding: 20px;">
                <h4 style="color: #d32f2f; margin-bottom: 15px; display: flex; align-items: center;">
                    <span style="margin-right: 10px;">❌</span>批量计算失败
                </h4>
                <ul style="margin: 0; padding-left: 20px; color: #d32f2f; line-height: 1.6;">
                    ${errors.map(error => `<li>${error}</li>`).join('')}
                </ul>
            </div>
        `;

        resultContent.innerHTML = errorHTML;
    }

    /**
     * 重置上传状态
     */
    resetUpload() {
        this.currentUploadFile = null;
        
        const uploadArea = document.getElementById('file-upload-area');
        const selectedInfo = document.getElementById('file-selected-info');
        const resultArea = document.getElementById('calculation-result-area');

        if (uploadArea) uploadArea.style.display = 'block';
        if (selectedInfo) selectedInfo.style.display = 'none';
        if (resultArea) resultArea.style.display = 'none';

        // 清空文件输入
        const fileInput = document.getElementById('interest-batch-file-input');
        if (fileInput) fileInput.value = '';
    }

    /**
     * 导出计算结果
     */
    async exportCalculationResults() {
        try {
            console.log('📊 开始导出计算结果...');
            // TODO: 实现结果导出功能
            this.showMessage('✅ 结果导出功能开发中...', 'info');
        } catch (error) {
            console.error('❌ 导出计算结果失败:', error);
            this.showMessage(`❌ 导出失败: ${error.message}`, 'error');
        }
    }

    /**
     * 关闭批量计算模态框
     */
    closeInterestBatchInterface() {
        const modal = document.getElementById('interest-batch-modal');

        if (modal) {
            // 添加淡出动画
            modal.classList.remove('show');

            // 延迟隐藏模态框
            setTimeout(() => {
                modal.style.display = 'none';
            }, 300);
        }

        // 清理容器内容
        if (this.moduleContainer) {
            this.moduleContainer.innerHTML = '';
        }

        // 重置状态
        this.currentUploadFile = null;
        console.log('✅ 利息批量计算模态框已关闭');
    }

    /**
     * 关闭计算历史模态框
     */
    closeInterestHistoryInterface() {
        const modal = document.getElementById('interest-history-modal');

        if (modal) {
            // 添加淡出动画
            modal.classList.remove('show');

            // 延迟隐藏模态框
            setTimeout(() => {
                modal.style.display = 'none';
            }, 300);
        }

        console.log('✅ 利息计算历史模态框已关闭');
    }

    /**
     * 显示消息提示
     */
    showMessage(message, type = 'info') {
        // 创建消息提示元素
        const messageDiv = document.createElement('div');
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 9999;
            max-width: 400px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        `;

        // 根据类型设置样式
        switch (type) {
            case 'success':
                messageDiv.style.background = '#4caf50';
                break;
            case 'error':
                messageDiv.style.background = '#f44336';
                break;
            case 'warning':
                messageDiv.style.background = '#ff9800';
                messageDiv.style.color = '#212529';
                break;
            default:
                messageDiv.style.background = '#2196f3';
        }

        messageDiv.textContent = message;
        document.body.appendChild(messageDiv);

        // 3秒后自动移除
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 3000);
    }

    /**
     * 格式化文件大小
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 格式化货币显示
     */
    formatCurrency(amount) {
        return new Intl.NumberFormat('zh-CN', {
            style: 'currency',
            currency: 'CNY',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount || 0);
    }
}

// 创建全局实例
window.interestBatchManager = new InterestBatchManager();

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}
`;
document.head.appendChild(style);