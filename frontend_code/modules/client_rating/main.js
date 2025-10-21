/**
 * 客户评级模块 (Client Rating Module)
 * 
 * 功能：生成信用评级申报信息核查表
 * 模板：信用评级申报信息核查表_占位符版本.docx
 * 遵循：最重要的MD.md 全部规范要求
 * 风格：第17章 文档生成按钮风格统一标准
 */

class ClientRatingModule {
    constructor() {
        this.moduleContainer = null;
        this.currentCustomer = null;
        this.currentFullData = null;
        this.documentTemplates = {
            'rating-report': '信用评级申报信息核查表'
        };
        
        // 🔧 精准字段定义：只显示文档生成时实际会被占位符替换的字段
        this.moduleFields = {
            rating_info: [
                'industry_description'  // 对应 {{industry_description}} 占位符
                // rating_trigger_type 通过界面选择，不需要在数据展示中编辑
            ]
        };
    }

    /**
     * 渲染客户评级模块界面
     */
    render() {
        console.log('🎨 [DEBUG] render方法开始执行，即将生成HTML内容');
        return `
            <div class="module-container" id="client-rating-module" style="display: block !important; visibility: visible !important; background: white; padding: 20px; border: 2px solid red; min-height: 300px;">
                <div class="cockpit-main">
                    <!-- 模块标题和描述 -->
                    <div class="card">
                        <h2 style="color: #2d3748; font-size: 24px; font-weight: 700; margin-bottom: 8px;">🎯 客户评级管理</h2>
                        <p style="color: #718096; font-size: 14px; margin: 0 0 20px 0;">
                            客户评级模块帮助您快速生成信用评级申报信息核查表，支持评级触发类型选择和行业信息自动获取。
                        </p>
                    </div>

                    <!-- 客户信息加载区域 -->
                    <div class="card" id="customer-info-section">
                        <h3>👤 当前客户信息</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            当前客户：<strong>${this.currentCustomer ? this.currentCustomer.name : '未选择客户'}</strong>
                        </p>
                        <div style="display: flex; gap: 15px; margin-bottom: 15px; align-items: center;">
                            <button id="load-company-data" class="btn btn-primary" onclick="clientRatingModule.loadCompanyDataDisplay()">
                                🔍 检索公司数据
                            </button>
                            <span id="auto-save-status" style="margin-left: 15px; color: #28a745; display: none;">
                                ✅ 已自动保存
                            </span>
                        </div>
                        <div id="company-data-display" style="display: none;">
                            <!-- 动态生成的公司数据表单将在这里显示 -->
                        </div>
                    </div>

                    <!-- 评级配置区域 -->
                    <div class="card" id="rating-config-section" style="display: none;">
                        <h3>⚙️ 评级配置</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            设置评级触发类型和相关参数
                        </p>
                        
                        <div style="margin-bottom: 20px;">
                            <label style="display: block; font-weight: 600; margin-bottom: 8px;">评级触发类型：</label>
                            <div style="display: flex; gap: 20px;">
                                <label style="display: flex; align-items: center; cursor: pointer;">
                                    <input type="radio" name="ratingTriggerType" value="1" style="margin-right: 8px;">
                                    <span>1. 触发重检更新</span>
                                </label>
                                <label style="display: flex; align-items: center; cursor: pointer;">
                                    <input type="radio" name="ratingTriggerType" value="2" style="margin-right: 8px;">
                                    <span>2. 到期重检更新</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- 文档生成区域 - 遵循第17章标准 -->
                    <div class="card" id="document-generation-section" style="display: none;">
                        <h3>📤 文档生成功能</h3>
                        <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                            以下客户评级文档可一键生成
                        </p>

                        <div style="text-align: center; margin-bottom: 20px;">
                            <button id="generate-all-documents" class="btn btn-primary" onclick="clientRatingModule.generateDocuments()" style="padding: 12px 24px; font-size: 16px;">
                                ✨ 一键生成全部文档
                            </button>
                        </div>

                        <div style="display: grid; gap: 10px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8f9fa; border-radius: 6px;">
                                <div>
                                    <span style="font-weight: 600;">📄 信用评级申报信息核查表</span>
                                    <small style="display: block; color: #6c757d;">客户评级申报核查文档</small>
                                </div>
                                <button class="btn btn-outline-primary btn-sm" onclick="clientRatingModule.generateSingleDocument('rating-report')">
                                    生成
                                </button>
                            </div>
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
    }

    /**
     * 初始化模块
     */
    init(container) {
        console.log('🔥 [DEBUG] 客户评级模块init方法被调用，容器:', container);
        this.moduleContainer = container;
        
        // 🔧 修复：从统一驾驶舱获取当前客户信息
        const cockpitManager = window.unifiedCockpitManager;
        if (cockpitManager && cockpitManager.currentCustomer) {
            this.currentCustomer = cockpitManager.currentCustomer;
            console.log('✅ 从统一驾驶舱获取客户信息:', this.currentCustomer.name);
        } else {
            console.error('❌ 无法获取客户上下文信息');
        }
        const renderedHTML = this.render();
        console.log('🔥 [DEBUG] 生成的HTML长度:', renderedHTML.length);
        console.log('🔥 [DEBUG] HTML内容预览:', renderedHTML.substring(0, 200) + '...');
        
        container.innerHTML = renderedHTML;
        console.log('🔥 [DEBUG] HTML内容已插入容器');
        
        // 🔧 修复：确保容器保持active类以正确显示
        if (!container.classList.contains('active')) {
            container.classList.add('active');
            console.log('🔥 [DEBUG] 重新添加active类以确保模块内容显示');
        }
        
        // 检查容器的显示状态
        const computedStyle = window.getComputedStyle(container);
        console.log('🔥 [DEBUG] 容器计算样式:', {
            display: computedStyle.display,
            visibility: computedStyle.visibility,
            opacity: computedStyle.opacity,
            height: computedStyle.height
        });
        
        // 检查模块容器
        setTimeout(() => {
            const moduleContainer = document.getElementById('client-rating-module');
            if (moduleContainer) {
                const moduleStyle = window.getComputedStyle(moduleContainer);
                console.log('🔥 [DEBUG] 模块容器计算样式:', {
                    display: moduleStyle.display,
                    visibility: moduleStyle.visibility,
                    opacity: moduleStyle.opacity,
                    height: moduleStyle.height
                });
            } else {
                console.log('🔥 [DEBUG] 未找到模块容器元素');
            }
        }, 100);
        
        console.log('🎯 客户评级模块初始化完成');
        
        // 绑定事件
        this.bindEvents();
        
        // 🔧 修复：自动加载客户信息，无需用户手动点击
        if (this.currentCustomer) {
            setTimeout(() => {
                console.log('🔄 自动加载客户信息...');
                this.loadCompanyDataDisplay();
            }, 500);
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 监听评级触发类型选择
        const radioButtons = document.querySelectorAll('input[name="ratingTriggerType"]');
        radioButtons.forEach(radio => {
            radio.addEventListener('change', () => {
                this.updateDocumentGeneration();
            });
        });
    }

    /**
     * 加载客户信息显示
     */
    async loadCompanyDataDisplay() {
        try {
            console.log('🔍 [数据展示] 开始加载公司数据...');

            if (!this.currentCustomer) {
                alert('客户信息丢失，请返回首页重新选择客户');
                return;
            }

            // 显示加载状态
            const loadButton = document.getElementById('load-company-data');
            const container = document.getElementById('company-data-display');

            if (loadButton) {
                loadButton.disabled = true;
                loadButton.innerHTML = '🔄 加载中...';
            }

            // 获取完整客户数据
            const response = await fetch(`/api/companies/${this.currentCustomer.id}`);
            
            if (!response.ok) {
                throw new Error(`API请求失败: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.status !== 'success') {
                throw new Error(result.message || 'API返回错误状态');
            }

            this.currentFullData = result.data;
            console.log('✅ [数据展示] 完整数据加载成功:', this.currentFullData);

            // 渲染分组数据界面
            this.renderGroupedDataInterface();

            // 显示数据容器
            if (container) {
                container.style.display = 'block';
            }
            
            // 显示配置和生成区域
            document.getElementById('rating-config-section').style.display = 'block';
            document.getElementById('document-generation-section').style.display = 'block';

        } catch (error) {
            console.error('❌ [数据展示] 加载失败:', error);
            alert('加载公司数据失败: ' + error.message);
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
     * 显示客户信息
     */
    displayCompanyInfo(companyData) {
        const displayDiv = document.getElementById('company-data-display');
        
        // 🔧 重新实现：按照第15章标准实现分组数据展示
        this.currentFullData = companyData;
        this.renderGroupedDataInterface();
        
        displayDiv.style.display = 'block';
    }

    /**
     * 获取字段显示名称
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            'industry_description': '所属行业'  // 对应 {{industry_description}} 占位符
        };
        return displayNames[fieldName] || fieldName;
    }

    /**
     * 获取字段类型
     */
    getFieldType(fieldName) {
        // 客户评级模块只有一个文本类型字段
        return 'text';
    }

    /**
     * 判断是否为只读字段
     */
    isReadonlyField(fieldName) {
        // 所属行业字段可编辑
        return false;
    }

    /**
     * 渲染分组数据界面
     */
    renderGroupedDataInterface() {
        const displayDiv = document.getElementById('company-data-display');
        
        const groupDisplayNames = {
            'rating_info': '⭐ 评级相关信息'
        };

        let html = '<div style="margin-top: 15px;">';
        
        Object.keys(this.moduleFields).forEach(groupKey => {
            const fields = this.moduleFields[groupKey];
            const groupName = groupDisplayNames[groupKey] || groupKey;
            
            html += `
                <div class="data-group" style="margin-bottom: 25px; background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    <h4 style="margin: 0 0 15px 0; color: #495057; font-size: 16px; font-weight: 600;">${groupName}</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 15px;">
            `;
            
            fields.forEach(fieldName => {
                const displayName = this.getFieldDisplayName(fieldName);
                const fieldType = this.getFieldType(fieldName);
                const isReadonly = this.isReadonlyField(fieldName);
                const value = this.currentFullData[fieldName] || '';
                
                html += `
                    <div class="form-group">
                        <label style="display: block; font-weight: 600; margin-bottom: 5px; color: #495057;">
                            ${displayName}${isReadonly ? ' (只读)' : ''}:
                        </label>
                        <input type="${fieldType}" 
                               class="form-control ${isReadonly ? '' : 'editable-field'}"
                               data-field-name="${fieldName}"
                               data-auto-save="true"
                               value="${value}"
                               ${isReadonly ? 'readonly' : ''}
                               style="width: 100%; padding: 8px 12px; border: 1px solid ${isReadonly ? '#e9ecef' : '#ced4da'}; border-radius: 4px; background: ${isReadonly ? '#f8f9fa' : 'white'};">
                    </div>
                `;
            });
            
            html += `
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        displayDiv.innerHTML = html;
        
        // 绑定自动保存事件
        this.bindAutoSaveEvents();
    }

    /**
     * 更新文档生成状态
     */
    updateDocumentGeneration() {
        const selectedTriggerType = document.querySelector('input[name="ratingTriggerType"]:checked');
        
        if (selectedTriggerType) {
            console.log('📋 评级触发类型已选择:', selectedTriggerType.value);
        }
    }

    /**
     * 生成单个文档
     */
    async generateSingleDocument(docType) {
        try {
            console.log('📄 生成单个文档:', docType);
            
            if (!this.currentCustomer) {
                alert('请先加载客户信息');
                return;
            }

            // 检查评级触发类型是否已选择
            const selectedTriggerType = document.querySelector('input[name="ratingTriggerType"]:checked');
            if (!selectedTriggerType) {
                alert('请先选择评级触发类型');
                return;
            }

            const generateButton = document.querySelector(`[onclick*="'${docType}'"]`);
            const originalText = generateButton?.innerHTML;
            
            if (generateButton) {
                generateButton.innerHTML = '⏳ 生成中...';
                generateButton.disabled = true;
            }

            // 准备生成数据
            const generateData = {
                customer_id: this.currentCustomer.id,
                rating_trigger_type: selectedTriggerType.value,
                template_type: docType
            };

            console.log('📤 发送生成请求:', generateData);

            // 发送生成请求
            const response = await fetch('/api/client-rating/generate-document', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(generateData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || '文档生成失败');
            }

            console.log('✅ 文档生成成功:', result);

            // 🔧 修复：处理API返回的标准格式 {status, message, data}
            if (result.status === 'success' && result.data) {
                this.showGenerationResult(result.data);
            } else {
                throw new Error(result.message || '文档生成返回格式错误');
            }

            // 恢复按钮状态
            if (generateButton) {
                generateButton.innerHTML = originalText;
                generateButton.disabled = false;
            }

        } catch (error) {
            console.error('❌ 文档生成失败:', error);
            alert(`文档生成失败: ${error.message}`);
            
            // 恢复按钮状态
            const generateButton = document.querySelector(`[onclick*="'${docType}'"]`);
            if (generateButton) {
                generateButton.innerHTML = '生成';
                generateButton.disabled = false;
            }
        }
    }

    /**
     * 生成全部文档
     */
    async generateDocuments() {
        try {
            console.log('📄 开始生成全部评级文档');
            
            if (!this.currentCustomer) {
                alert('请先加载客户信息');
                return;
            }

            // 检查评级触发类型
            const selectedTriggerType = document.querySelector('input[name="ratingTriggerType"]:checked');
            if (!selectedTriggerType) {
                alert('请先选择评级触发类型');
                return;
            }

            const generateButton = document.getElementById('generate-all-documents');
            generateButton.innerHTML = '⏳ 生成中...';
            generateButton.disabled = true;

            // 生成主要文档
            await this.generateSingleDocument('rating-report');

        } catch (error) {
            console.error('❌ 批量生成失败:', error);
            alert(`批量生成失败: ${error.message}`);
        } finally {
            // 恢复按钮状态
            const generateButton = document.getElementById('generate-all-documents');
            generateButton.innerHTML = '✨ 一键生成全部文档';
            generateButton.disabled = false;
        }
    }

    /**
     * 显示生成结果
     */
    showGenerationResult(result) {
        console.log('🎯 显示生成结果:', result);
        
        const resultDiv = document.getElementById('generation-result');
        const contentDiv = document.getElementById('result-content');
        
        // 🔧 修复：增加容错处理和数据验证
        const documentName = result.document_name || '信用评级申报信息核查表';
        const generatedAt = result.generated_at ? new Date(result.generated_at).toLocaleString() : '刚才';
        const outputPath = result.output_path || '文件路径获取失败';
        const fileSize = result.file_size ? (result.file_size / 1024).toFixed(2) : '0.00';
        
        contentDiv.innerHTML = `
            <div style="background: #f0fff4; padding: 15px; border-radius: 6px; border-left: 4px solid #48bb78;">
                <h4 style="color: #2d3748; margin: 0 0 10px 0;">📄 ${documentName}</h4>
                <p style="margin: 5px 0;"><strong>生成时间:</strong> ${generatedAt}</p>
                <p style="margin: 5px 0;"><strong>文件路径:</strong> <code>${outputPath}</code></p>
                <p style="margin: 5px 0;"><strong>文件大小:</strong> ${fileSize} KB</p>
                
                <div style="margin-top: 15px;">
                    <button class="btn btn-success btn-sm" onclick="alert('文件已保存到: ${outputPath}')">
                        📁 查看文件位置
                    </button>
                </div>
            </div>
        `;
        
        resultDiv.style.display = 'block';
        
        // 滚动到结果区域
        resultDiv.scrollIntoView({ behavior: 'smooth' });
    }

    /**
     * 绑定自动保存事件
     */
    bindAutoSaveEvents() {
        const autoSaveInputs = this.moduleContainer.querySelectorAll('input[data-auto-save="true"]');

        autoSaveInputs.forEach(input => {
            let saveTimeout;

            // 防抖保存 - 用户停止输入1秒后自动保存
            input.addEventListener('input', () => {
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => {
                    this.autoSaveField(input);
                }, 1000);
            });

            // 失焦保存 - 字段失去焦点时立即保存
            input.addEventListener('blur', () => {
                clearTimeout(saveTimeout);
                this.autoSaveField(input);
            });
        });

        console.log(`✅ 已绑定${autoSaveInputs.length}个字段的自动保存事件`);
    }

    /**
     * 自动保存单个字段
     */
    async autoSaveField(inputElement) {
        try {
            const fieldName = inputElement.dataset.fieldName;
            const fieldValue = inputElement.value;

            console.log(`💾 [自动保存] 保存字段: ${fieldName} = ${fieldValue}`);

            const response = await fetch(`/api/companies/${this.currentCustomer.id}/auto-save`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    field_name: fieldName,
                    field_value: fieldValue
                })
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.showAutoSaveStatus('✅ 已自动保存');
                console.log(`✅ [自动保存] 字段 ${fieldName} 保存成功`);
            } else {
                console.error(`❌ [自动保存] 字段 ${fieldName} 保存失败:`, result.message);
                this.showAutoSaveStatus('❌ 保存失败', 'error');
            }

        } catch (error) {
            console.error('❌ [自动保存] 保存错误:', error);
            this.showAutoSaveStatus('❌ 保存错误', 'error');
        }
    }

    /**
     * 显示自动保存状态
     */
    showAutoSaveStatus(message, type = 'success') {
        const statusElement = document.getElementById('auto-save-status');
        if (!statusElement) return;

        statusElement.style.display = 'inline-block';
        statusElement.textContent = message;
        statusElement.style.color = type === 'success' ? '#28a745' : '#dc3545';

        // 3秒后隐藏状态提示
        setTimeout(() => {
            statusElement.style.display = 'none';
        }, 3000);
    }

    /**
     * 清理模块
     */
    cleanup() {
        if (this.moduleContainer) {
            this.moduleContainer.innerHTML = '';
        }
        this.currentCustomer = null;
        console.log('🧹 客户评级模块已清理');
    }
}

// 创建全局实例
const clientRatingModule = new ClientRatingModule();
window.clientRatingModule = clientRatingModule;

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ClientRatingModule;
}