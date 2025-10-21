/**
 * 企业服务系统 - 批量导入管理器
 * 创建时间: 2025-08-21
 * 功能: 提供批量导入客户信息的前端界面和交互逻辑
 * 遵循MD文档的前端开发标准指南
 */

class BatchImportManager {
    constructor() {
        this.moduleContainer = null;
        this.currentUploadFile = null;
        this.bindEvents();
        console.log('✅ 批量导入管理器已初始化');
    }

    /**
     * 绑定事件监听器 - 遵循MD文档的事件委托规范
     * 注意：主要的点击事件由统一驾驶舱管理器处理，这里只处理文件选择等特殊事件
     */
    bindEvents() {
        // 文件选择事件 - 这个事件需要在批量导入管理器中处理
        document.addEventListener('change', (e) => {
            if (e.target.id === 'batch-import-file-input') {
                this.handleFileSelection(e.target.files[0]);
            }
        });

        // 为统一驾驶舱管理器提供的内部事件处理
        document.addEventListener('click', (e) => {
            const actionElement = e.target.closest('[data-action]');
            if (!actionElement) return;

            const action = actionElement.dataset.action;
            // 只处理批量导入界面内部的事件，外部事件由统一驾驶舱管理器处理
            if (this.moduleContainer && this.moduleContainer.contains(actionElement)) {
                switch (action) {
                    case 'upload-import-file':
                        e.preventDefault();
                        this.triggerFileUpload();
                        break;
                    case 'start-batch-import':
                        e.preventDefault();
                        this.startBatchImport();
                        break;
                    case 'close-batch-import':
                        e.preventDefault();
                        this.closeBatchImportInterface();
                        break;
                }
            }
        });
    }

    /**
     * 显示批量导入模态框 - 遵循MD文档的模态框标准
     */
    showBatchImportInterface() {
        console.log('🔍 显示批量导入模态框');

        // 获取模态框容器
        const modal = document.getElementById('batch-import-modal');
        const contentContainer = document.getElementById('batch-import-content');

        if (!modal || !contentContainer) {
            console.error('❌ 未找到批量导入模态框容器');
            return;
        }

        // 设置模块容器引用
        this.moduleContainer = contentContainer;

        // 渲染批量导入界面内容
        this.renderBatchImportInterface();

        // 显示模态框
        modal.style.display = 'block';

        // 添加淡入动画
        setTimeout(() => {
            modal.classList.add('show');
        }, 10);

        console.log('✅ 批量导入模态框已显示');
    }

    /**
     * 渲染批量导入模态框内容 - 遵循MD文档的UI组件标准化
     */
    renderBatchImportInterface() {
        const interfaceHTML = `
            <!-- 使用说明区域 - 简化版 -->
            <div class="info-card" style="background: #f8f9fa; border-left: 4px solid #007bff; margin-bottom: 20px; padding: 15px; border-radius: 8px;">
                <h4 style="color: #007bff; margin-bottom: 10px;">📋 使用说明</h4>
                <p style="margin: 0; color: #495057;">
                    选择填写完成的Excel文件进行上传。系统将自动验证数据格式并导入数据库。
                </p>
            </div>

            <!-- 文件上传区域 - 遵循MD文档的UI组件标准 -->
            <div class="card" style="margin-bottom: 20px;">
                <div style="border: 2px dashed #dee2e6; border-radius: 8px; padding: 25px; text-align: center; background: rgba(248, 249, 250, 0.8);">
                    <div id="file-upload-area">
                        <div style="font-size: 32px; color: #6c757d; margin-bottom: 12px;">📁</div>
                        <p style="color: #495057; margin-bottom: 15px; font-weight: 500;">选择Excel文件进行批量导入</p>
                        <button class="btn btn-primary" data-action="upload-import-file">
                            📂 选择文件
                        </button>
                        <input type="file" id="batch-import-file-input" accept=".xlsx,.xls" style="display: none;">
                        <p style="font-size: 12px; color: #6c757d; margin-top: 8px;">支持格式：.xlsx, .xls</p>
                    </div>

                    <div id="file-selected-info" style="display: none;">
                        <div style="font-size: 32px; color: #28a745; margin-bottom: 12px;">✅</div>
                        <p id="selected-file-name" style="color: #28a745; font-weight: 600; margin-bottom: 15px;"></p>
                        <div>
                            <button class="btn btn-success" data-action="start-batch-import" style="margin-right: 10px;">
                                🚀 开始导入
                            </button>
                            <button class="btn btn-outline-secondary" data-action="upload-import-file">
                                重新选择
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 导入结果区域 -->
            <div id="import-result-area" style="display: none; margin-top: 20px;">
                <h4 style="color: #495057; margin-bottom: 15px;">📊 导入结果</h4>
                <div id="import-result-content">
                    <!-- 动态生成的导入结果将在这里显示 -->
                </div>
            </div>

            <!-- 数据验证规则说明 -->
            <div class="info-card" style="background: #fff3cd; border-left: 4px solid #ffc107; margin-top: 20px; padding: 15px; border-radius: 8px;">
                <h5 style="color: #856404; margin-bottom: 10px;">⚠️ 数据验证规则</h5>
                <ul style="margin: 0; padding-left: 20px; color: #856404; font-size: 13px; line-height: 1.4;">
                    <li><strong>必填字段</strong>：企业名称、统一社会信用代码、法定代表人、注册地址</li>
                    <li><strong>重复检测</strong>：相同统一社会信用代码的企业将被跳过</li>
                    <li><strong>文件格式</strong>：仅支持.xlsx和.xls格式的Excel文件</li>
                    <li><strong>数据处理</strong>：采用部分成功提交策略，提供详细的导入报告</li>
                </ul>
            </div>
        `;

        this.moduleContainer.innerHTML = interfaceHTML;
        console.log('✅ 批量导入模态框内容渲染完成');
    }

    /**
     * 下载导入模板
     */
    async downloadTemplate() {
        try {
            console.log('📥 开始下载导入模板...');
            
            const response = await fetch('/api/companies/download-template', {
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
            a.download = '企业信息批量导入模板.xlsx';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log('✅ 模板下载成功');
            this.showMessage('✅ 模板下载成功！请在Excel中填写数据后上传。', 'success');

        } catch (error) {
            console.error('❌ 下载模板失败:', error);
            this.showMessage(`❌ 下载模板失败: ${error.message}`, 'error');
        }
    }

    /**
     * 触发文件选择
     */
    triggerFileUpload() {
        const fileInput = document.getElementById('batch-import-file-input');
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
     * 开始批量导入
     */
    async startBatchImport() {
        if (!this.currentUploadFile) {
            this.showMessage('❌ 请先选择要导入的Excel文件', 'error');
            return;
        }

        try {
            console.log('🚀 开始批量导入...');
            this.showImportProgress('正在上传文件...');

            // 创建FormData
            const formData = new FormData();
            formData.append('file', this.currentUploadFile);

            // 发送导入请求
            const response = await fetch('/api/companies/batch-import', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.showImportResult(result);
                console.log('✅ 批量导入成功');
            } else {
                this.showImportError(result);
                console.error('❌ 批量导入失败:', result.message);
            }

        } catch (error) {
            console.error('❌ 批量导入错误:', error);
            this.showMessage(`❌ 导入失败: ${error.message}`, 'error');
        }
    }

    /**
     * 显示导入进度
     */
    showImportProgress(message) {
        const resultArea = document.getElementById('import-result-area');
        const resultContent = document.getElementById('import-result-content');
        
        if (resultArea && resultContent) {
            resultArea.style.display = 'block';
            resultContent.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <div style="font-size: 24px; margin-bottom: 10px;">⏳</div>
                    <p style="color: #007bff;">${message}</p>
                </div>
            `;
        }
    }

    /**
     * 显示导入结果 - 实现详细的成功/失败/跳过统计报告
     */
    showImportResult(result) {
        const resultArea = document.getElementById('import-result-area');
        const resultContent = document.getElementById('import-result-content');

        if (resultArea && resultContent) {
            resultArea.style.display = 'block';

            const data = result.data || {};
            const successCount = data.success_count || data.imported_count || 0;
            const skipCount = data.skip_count || data.skipped_count || 0;
            const errorCount = data.error_count || 0;
            const totalCount = data.total_count || (successCount + skipCount + errorCount);

            const successList = data.success_list || [];
            const skipList = data.skip_list || [];
            const errorList = data.error_list || data.errors || [];

            let resultHTML = `
                <!-- 统计概览 -->
                <div style="display: flex; gap: 10px; margin-bottom: 20px;">
                    <div style="flex: 1; background: #d4edda; border-radius: 8px; padding: 12px; text-align: center;">
                        <div style="font-size: 20px; font-weight: bold; color: #155724;">${successCount}</div>
                        <div style="color: #155724; font-size: 12px;">成功导入</div>
                    </div>
                    <div style="flex: 1; background: #fff3cd; border-radius: 8px; padding: 12px; text-align: center;">
                        <div style="font-size: 20px; font-weight: bold; color: #856404;">${skipCount}</div>
                        <div style="color: #856404; font-size: 12px;">跳过重复</div>
                    </div>
                    <div style="flex: 1; background: #f8d7da; border-radius: 8px; padding: 12px; text-align: center;">
                        <div style="font-size: 20px; font-weight: bold; color: #721c24;">${errorCount}</div>
                        <div style="color: #721c24; font-size: 12px;">验证失败</div>
                    </div>
                </div>
            `;

            // 成功记录详情
            if (successCount > 0 && successList.length > 0) {
                resultHTML += `
                    <div style="background: #d4edda; border-radius: 8px; padding: 12px; margin-bottom: 12px;">
                        <h6 style="color: #155724; margin-bottom: 8px;">✅ 成功导入 (${successCount}条)</h6>
                        <div style="max-height: 80px; overflow-y: auto; font-size: 12px;">
                            ${successList.map((item, index) => `<div style="color: #155724; padding: 1px 0;">${index + 1}. ${item}</div>`).join('')}
                        </div>
                    </div>
                `;
            }

            // 跳过记录详情
            if (skipCount > 0 && skipList.length > 0) {
                resultHTML += `
                    <div style="background: #fff3cd; border-radius: 8px; padding: 12px; margin-bottom: 12px;">
                        <h6 style="color: #856404; margin-bottom: 8px;">⚠️ 跳过重复 (${skipCount}条)</h6>
                        <div style="max-height: 80px; overflow-y: auto; font-size: 12px;">
                            ${skipList.map((item, index) => `<div style="color: #856404; padding: 1px 0;">${index + 1}. ${item}</div>`).join('')}
                        </div>
                    </div>
                `;
            }

            // 错误记录详情
            if (errorCount > 0 && errorList.length > 0) {
                resultHTML += `
                    <div style="background: #f8d7da; border-radius: 8px; padding: 12px; margin-bottom: 12px;">
                        <h6 style="color: #721c24; margin-bottom: 8px;">❌ 验证失败 (${errorCount}条)</h6>
                        <div style="max-height: 80px; overflow-y: auto; font-size: 12px;">
                            ${errorList.map((item, index) => `<div style="color: #721c24; padding: 1px 0;">${index + 1}. ${item}</div>`).join('')}
                        </div>
                    </div>
                `;
            }

            resultContent.innerHTML = resultHTML;
        }
    }

    /**
     * 显示导入错误
     */
    showImportError(result) {
        const resultContent = document.getElementById('import-result-content');
        if (!resultContent) return;

        const errors = result.data?.errors || [result.message];

        const errorHTML = `
            <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; padding: 20px;">
                <h4 style="color: #721c24; margin-bottom: 15px;">❌ 导入失败</h4>
                <ul style="margin: 0; padding-left: 20px; color: #721c24;">
                    ${errors.map(error => `<li>${error}</li>`).join('')}
                </ul>
            </div>
        `;

        resultContent.innerHTML = errorHTML;
    }

    /**
     * 关闭批量导入模态框
     */
    closeBatchImportInterface() {
        const modal = document.getElementById('batch-import-modal');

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
        console.log('✅ 批量导入模态框已关闭');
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
                messageDiv.style.background = '#28a745';
                break;
            case 'error':
                messageDiv.style.background = '#dc3545';
                break;
            case 'warning':
                messageDiv.style.background = '#ffc107';
                messageDiv.style.color = '#212529';
                break;
            default:
                messageDiv.style.background = '#007bff';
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
}

// 创建全局实例
window.batchImportManager = new BatchImportManager();
