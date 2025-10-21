/**
 * 协定存款业务模块 - 独立的业务模块实现
 * 严格遵循模块化隔离原则，不修改地基代码
 */

class DepositServicesModule {
    constructor() {
        this.currentCompanyId = null;
        this.currentCompanyData = null;
        this.currentFullData = null;
        this.moduleContainer = null;
    }

    /**
     * 初始化模块 - 绑定事件监听器
     */
    init() {
        console.log('🚀 初始化协定存款业务模块...');
        this.bindModuleEvents();
    }

    /**
     * 绑定模块事件
     */
    bindModuleEvents() {
        // 监听业务模块选择界面上的协定存款业务按钮点击
        document.addEventListener('click', (e) => {
            // 检查是否点击了协定存款业务模块按钮
            if (e.target.closest('[data-action="enter-deposit_services"]') ||
                e.target.closest('.business-module-card[data-module="deposit_services"]')) {
                e.preventDefault();
                this.handleModuleClick();
                return;
            }

            // 检查是否点击了生成协定存款合同按钮
            if (e.target.closest('[data-action="generate-deposit-contract"]')) {
                e.preventDefault();
                this.generateDepositContract();
                return;
            }

            // 检查是否点击了下载模板按钮
            if (e.target.closest('[data-action="download-template"]')) {
                e.preventDefault();
                const filename = e.target.closest('[data-action="download-template"]').getAttribute('data-filename');
                this.downloadTemplate(filename);
                return;
            }

            // 检查是否点击了批量下载按钮
            if (e.target.closest('[data-action="download-all-templates"]')) {
                e.preventDefault();
                this.downloadAllTemplates();
                return;
            }

            // 检查是否点击了检索协议信息按钮
            if (e.target.closest('[data-action="load-deposit-data"]')) {
                e.preventDefault();
                this.loadDepositDataDisplay();
                return;
            }

            // 返回按钮事件完全交给统一驾驶舱管理器处理，不在模块中处理
        });
    }

    /**
     * 处理模块点击事件
     */
    handleModuleClick() {
        console.log('💰 协定存款业务模块被点击');
        
        // 获取当前选中的公司ID
        const customerSelect = document.getElementById('customer-select');
        if (!customerSelect || !customerSelect.value) {
            alert('请先选择一个客户');
            return;
        }

        this.currentCompanyId = customerSelect.value;
        this.loadDepositServicesModule(this.currentCompanyId);
    }

    /**
     * 加载协定存款业务模块界面
     */
    async loadDepositServicesModule(companyId) {
        try {
            console.log(`🔍 加载协定存款业务模块: ${companyId}`);
            
            // 获取模块容器
            this.moduleContainer = this.getOrCreateModuleContainer();
            
            // 显示加载状态
            this.showLoadingState();
            
            // 调用API获取客户详情（修复：使用正确的API端点）
            const response = await fetch(`http://127.0.0.1:5000/api/companies/${companyId}`);
            
            if (!response.ok) {
                throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();

            if (data.status !== 'success') {
                throw new Error(data.message || 'API返回错误状态');
            }

            this.currentCompanyData = data.data;
            
            // 渲染模块界面
            this.renderModuleInterface();
            
            console.log('✅ 协定存款业务模块加载完成');
            
        } catch (error) {
            console.error('❌ 加载协定存款业务模块失败:', error);
            this.showErrorState(error.message);
        }
    }

    /**
     * 获取或创建模块容器（修复：使用统一驾驶舱的容器）
     */
    getOrCreateModuleContainer() {
        // 使用统一驾驶舱的模块内容区域
        const container = document.getElementById('module-content-area');

        if (!container) {
            console.error('❌ 未找到统一驾驶舱的模块容器 #module-content-area');
            return null;
        }

        console.log('✅ 找到统一驾驶舱模块容器');
        return container;
    }

    /**
     * 隐藏所有其他界面（修复：移除直接的style操作，依赖统一驾驶舱管理）
     */
    hideAllOtherStages() {
        // 🔧 修复：不再直接操作style.display，统一驾驶舱管理器会处理舞台切换
        // 这个方法现在主要用于清理，实际的显示控制由统一驾驶舱管理器负责
        console.log('🔄 协定存款模块：依赖统一驾驶舱管理器进行舞台切换');
    }

    /**
     * 显示加载状态（修复：移除style.display设置，依赖统一驾驶舱的CSS类管理）
     */
    showLoadingState() {
        // 隐藏所有其他界面
        this.hideAllOtherStages();

        // 🔧 修复：不再直接设置style.display，依赖统一驾驶舱的active类管理
        // this.moduleContainer.style.display = 'block'; // 已删除
        this.moduleContainer.innerHTML = `
            <div class="module-loading">
                <div class="loading-spinner"></div>
                <h3>💰 正在加载协定存款业务模块...</h3>
                <p>请稍候，正在获取客户信息...</p>
            </div>
        `;
    }

    /**
     * 显示错误状态
     */
    showErrorState(errorMessage) {
        this.moduleContainer.innerHTML = `
            <div class="module-error">
                <h3>❌ 加载失败</h3>
                <p>错误信息: ${errorMessage}</p>
                <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回模块选择</button>
                <button class="btn btn-primary" data-action="retry-deposit-services" data-company-id="${this.currentCompanyId}">重试</button>
            </div>
        `;
    }

    /**
     * 安全获取字段值（实现返显功能）
     */
    getSafeValue(value) {
        // 处理null、undefined、空字符串等情况
        if (value === null || value === undefined || value === 'null' || value === 'undefined') {
            return '';
        }
        return String(value).trim();
    }

    /**
     * 渲染模块界面
     */
    async renderModuleInterface() {
        const companyInfo = this.currentCompanyData.company_info;

        console.log('🔍 渲染协定存款业务界面，公司信息:', companyInfo);
        console.log('📋 银行账户号码返显值:', this.getSafeValue(companyInfo.bank_account_number));
        console.log('📋 公司简称返显值:', this.getSafeValue(companyInfo.company_short_name));

        // 不再加载不相关的业务参数
        
        this.moduleContainer.innerHTML = `
            <!-- 固定资料清单 -->
            <div class="fixed-task-checklist">
                <div class="checklist-title">📋 资料清单</div>
                <div class="checklist-content">
                    <div class="task-item" data-task="agreement">
                        <input type="checkbox" class="task-checkbox" id="check-agreement">
                        <span class="task-text">1. 协定存款协议</span>
                    </div>
                    <div class="task-item" data-task="application">
                        <input type="checkbox" class="task-checkbox" id="check-application">
                        <span class="task-text">2. 一般业务申请书</span>
                    </div>
                    <div class="task-item" data-task="basic-info">
                        <input type="checkbox" class="task-checkbox" id="check-basic-info">
                        <span class="task-text">3. 基础资料</span>
                    </div>
                    <div class="task-item" data-task="authorization">
                        <input type="checkbox" class="task-checkbox" id="check-authorization">
                        <span class="task-text">4. 授权书</span>
                    </div>
                </div>
            </div>

            <div class="card">
                <!-- 模块标题 -->
                <div class="card-header">
                    <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回模块选择</button>
                    <h2 class="card-title">💰 协定存款业务 - ${companyInfo.company_name}</h2>
                </div>

                <!-- 协议信息检索和编辑区域 -->
                <div class="card" id="deposit-info-display-section">
                    <h3>📊 协议信息检索与编辑</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        检索和编辑协定存款相关数据，修改后自动保存
                    </p>

                    <div style="text-align: center; margin: 15px 0;">
                        <button id="load-deposit-data" class="btn btn-primary" data-action="load-deposit-data">
                            🔍 检索协议信息
                        </button>
                        <span id="auto-save-status" style="margin-left: 15px; color: #28a745; display: none;">
                            ✅ 已自动保存
                        </span>
                    </div>

                    <div id="deposit-data-container" style="display: none;">
                        <!-- 动态生成的协议数据表单将在这里显示 -->
                    </div>
                </div>

                <!-- 协定存款合同信息表单 - 仅显示模板占位符相关字段 -->
                <div class="card">
                    <h3 class="card-title">📋 模板需要的信息</h3>
                    <div class="info-grid">
                        <div class="form-group">
                            <label for="company_name_input">公司名称 *:</label>
                            <input type="text" id="company_name_input" class="form-control"
                                   value="${this.getSafeValue(companyInfo.company_name)}"
                                   placeholder="企业全称">
                        </div>
                        <div class="form-group">
                            <label for="company_short_name_input">公司简称 *:</label>
                            <input type="text" id="company_short_name_input" class="form-control"
                                   value="${this.getSafeValue(companyInfo.company_short_name)}"
                                   placeholder="请输入公司简称（如：卓尔、神光）">
                        </div>
                        <div class="form-group">
                            <label for="bank_account_number_input">银行账户号码 *:</label>
                            <input type="text" id="bank_account_number_input" class="form-control"
                                   value="${this.getSafeValue(companyInfo.bank_account_number)}"
                                   placeholder="请输入银行账户号码"
                                   data-field="bank_account_number">
                        </div>
                        <div class="form-group">
                            <label for="rate_adjustment_clause_input">利率调整条款 *:</label>
                            <textarea id="rate_adjustment_clause_input" class="form-control" rows="3"
                                      placeholder="请输入利率调整条款（如：利率根据央行基准利率浮动调整）">${this.getSafeValue(companyInfo.rate_adjustment_clause || '')}</textarea>
                        </div>
                    </div>
                    <div class="required-note">
                        <span class="required">*</span> 仅显示模板文档需要替换的字段
                    </div>
                </div>


                <!-- 操作区 -->
                <div class="card">
                    <button class="btn btn-primary btn-large" data-action="generate-deposit-contract" data-company-id="${this.currentCompanyId}">
                        📄 生成协定存款合同
                    </button>
                </div>



                <!-- 相关文档下载 -->
                <div class="card">
                    <h3 class="card-title">📥 相关文档下载</h3>
                    <div class="download-container">
                        <div class="download-section">
                            <h4 class="download-section-title">模板文件</h4>
                            <div class="download-buttons">
                                <button class="btn btn-secondary btn-download" data-action="download-template" data-filename="协定存款合同_template.docx">
                                    📄 协定存款合同模板
                                </button>
                            </div>
                        </div>
                        <div class="download-section">
                            <h4 class="download-section-title">批量下载</h4>
                            <button class="btn btn-primary btn-download-all" data-action="download-all-templates">
                                📦 一键下载全部(.zip)
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // 不再需要复杂的输入保存事件

        // 绑定资料清单勾选事件
        this.bindChecklistEvents();

        // 隐藏HTML中的固定返回按钮，因为模块有自己的返回按钮
        this.hideFixedBackButton();
    }

    /**
     * 生成协定存款合同
     */
    async generateDepositContract() {
        try {
            console.log('📄 开始生成协定存款合同...');

            // 收集用户输入的数据 - 仅包含模板占位符字段
            const formData = {
                company_id: this.currentCompanyId,
                company_name: document.getElementById('company_name_input').value.trim(),
                company_short_name: document.getElementById('company_short_name_input').value.trim(),
                bank_account_number: document.getElementById('bank_account_number_input').value.trim(),
                rate_adjustment_clause: document.getElementById('rate_adjustment_clause_input').value.trim()
            };

            console.log('📋 收集到的表单数据:', formData);

            // 验证必填字段
            if (!formData.company_name) {
                alert('请填写公司名称');
                return;
            }
            if (!formData.company_short_name) {
                alert('请填写公司简称');
                return;
            }
            if (!formData.bank_account_number) {
                alert('请填写银行账户号码');
                return;
            }
            if (!formData.rate_adjustment_clause) {
                alert('请填写利率调整条款');
                return;
            }

            console.log('✅ 表单验证通过，准备调用后端API...');
            
            // 显示生成中状态
            const generateBtn = document.querySelector('[data-action="generate-deposit-contract"]');
            const originalText = generateBtn.textContent;
            generateBtn.textContent = '⏳ 正在生成...';
            generateBtn.disabled = true;
            
            // 调用生成API（修复网络请求）
            const response = await fetch('/api/modules/deposit-services/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            // 检查HTTP响应状态
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success') {
                console.log('✅ 协定存款合同生成成功:', result.data);

                // 显示详细的成功信息
                const summary = result.data;
                alert(`协定存款合同生成成功！\n\n` +
                      `企业：${summary.company_name}\n` +
                      `金额：${summary.deposit_amount}\n` +
                      `协议编号：${summary.agreement_number}\n` +
                      `替换字段：${summary.total_replacements}个\n` +
                      `文件大小：${Math.round(summary.file_size / 1024)}KB`);

                // 自动触发文件下载
                if (summary.download_url) {
                    console.log('🔗 开始自动下载文件:', summary.download_url);
                    const link = document.createElement('a');
                    link.href = summary.download_url;
                    link.download = summary.filename || '协定存款合同.docx';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }

                // 更新业务办理流程清单中的协定存款协议状态
                const agreementCheckbox = this.moduleContainer.querySelector('#check-agreement');
                if (agreementCheckbox) {
                    agreementCheckbox.checked = true;
                    const statusSpan = agreementCheckbox.parentElement.querySelector('.checklist-status');
                    if (statusSpan) {
                        statusSpan.textContent = '✅ 已生成';
                        statusSpan.style.color = '#4CAF50';
                    }
                }

            } else {
                console.error('❌ 生成失败:', result.message);
                alert(`生成失败: ${result.message}`);
            }
            
        } catch (error) {
            console.error('❌ 生成协定存款合同失败:', error);

            // 详细的错误处理
            let errorMessage = '生成失败';
            if (error.message.includes('HTTP 404')) {
                errorMessage = '模板文件不存在，请联系管理员';
            } else if (error.message.includes('HTTP 500')) {
                errorMessage = '服务器内部错误，请稍后重试';
            } else if (error.message.includes('Failed to fetch')) {
                errorMessage = '网络连接失败，请检查网络连接';
            } else if (error.message.includes('NetworkError')) {
                errorMessage = '网络错误，请重试';
            } else {
                errorMessage = `生成失败: ${error.message}`;
            }

            alert(errorMessage);

            // 更新保存状态显示
            this.updateSaveStatus('error', errorMessage);

        } finally {
            // 恢复按钮状态
            const generateBtn = document.querySelector('[data-action="generate-deposit-contract"]');
            if (generateBtn) {
                generateBtn.textContent = '📄 生成协定存款合同';
                generateBtn.disabled = false;
            }
        }
    }

    /**
     * 处理信息缺失错误
     */
    handleMissingFields(missingFields) {
        const fieldNames = {
            'company_name': '企业名称',
            'bank_account_number': '银行账户号码',
            'company_short_name': '公司简称'
        };
        
        const missingFieldNames = missingFields.map(field => fieldNames[field] || field);
        alert(`生成文档所需的信息不完整，请补充以下字段：\n${missingFieldNames.join('、')}`);
        
        // 高亮显示缺失的字段
        missingFields.forEach(field => {
            const input = document.getElementById(`${field}_input`);
            if (input) {
                input.style.borderColor = '#dc3545';
                input.style.backgroundColor = '#fff5f5';
            }
        });
    }

    // 返回功能由统一驾驶舱管理器统一处理，不需要模块自定义返回方法

    // 返回功能完全交给统一驾驶舱管理器处理，不需要自定义状态清理
    /**
     * 下载单个模板文件
     */
    async downloadTemplate(filename) {
        try {
            console.log(`📥 开始下载模板文件: ${filename}`);

            const response = await fetch(`http://127.0.0.1:5000/api/modules/deposit-services/download-template?filename=${encodeURIComponent(filename)}`);

            if (!response.ok) {
                throw new Error(`下载失败: ${response.status} ${response.statusText}`);
            }

            // 处理文件下载
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log(`✅ 模板文件下载成功: ${filename}`);

        } catch (error) {
            console.error('❌ 下载模板文件失败:', error);
            alert(`下载失败: ${error.message}`);
        }
    }

    /**
     * 下载所有模板文件（zip打包）
     */
    async downloadAllTemplates() {
        try {
            console.log('📦 开始批量下载所有模板文件...');

            const response = await fetch('http://127.0.0.1:5000/api/modules/deposit-services/download-all');

            if (!response.ok) {
                throw new Error(`批量下载失败: ${response.status} ${response.statusText}`);
            }

            // 处理zip文件下载
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '协定存款模板文件.zip';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log('✅ 所有模板文件批量下载成功');

        } catch (error) {
            console.error('❌ 批量下载失败:', error);
            alert(`批量下载失败: ${error.message}`);
        }
    }

    /**
     * 加载业务参数
     */
    async loadBusinessParams(companyId) {
        try {
            console.log('📋 加载协定存款业务参数...', companyId);

            // 显示加载状态
            this.updateSaveStatus('saving', '正在加载数据...');

            const response = await fetch(`/api/modules/deposit-services/business-params/${companyId}`);
            if (response.ok) {
                const result = await response.json();
                if (result.status === 'success') {
                    this.businessParams = result.data;
                    console.log('✅ 业务参数加载成功:', this.businessParams);

                    // 回显数据到界面
                    this.populateBusinessParamsToUI();
                    this.updateSaveStatus('success');
                } else {
                    console.log('📋 未找到业务参数，使用默认值');
                    this.businessParams = {};
                    this.updateSaveStatus('success');
                }
            } else {
                console.warn('⚠️ 业务参数加载失败，使用默认值');
                this.businessParams = {};
                this.updateSaveStatus('success'); // 改为成功状态，因为使用默认值是正常的
            }
        } catch (error) {
            console.warn('⚠️ 加载业务参数失败，使用默认值:', error.message);
            this.businessParams = {};
            this.updateSaveStatus('success'); // 改为成功状态，因为使用默认值是正常的
        }
    }

    /**
     * 将业务参数数据回显到界面
     */
    populateBusinessParamsToUI() {
        if (!this.businessParams) return;

        // 回显各个字段
        const fields = [
            'deposit_amount',
            'deposit_amount_chinese',
            'interest_rate_adjustment',
            'notification_period'
        ];

        fields.forEach(fieldName => {
            const input = this.moduleContainer.querySelector(`#${fieldName}_input`);
            if (input && this.businessParams[fieldName]) {
                input.value = this.businessParams[fieldName];

                // 添加验证状态
                input.classList.add('is-valid');

                console.log(`📋 回显字段 ${fieldName}: ${this.businessParams[fieldName]}`);
            }
        });

        // 特殊处理：如果有存款额度但没有中文大写，自动生成
        if (this.businessParams.deposit_amount && !this.businessParams.deposit_amount_chinese) {
            const chineseAmount = this.convertNumberToChinese(parseFloat(this.businessParams.deposit_amount));
            const chineseInput = this.moduleContainer.querySelector('#deposit_amount_chinese_input');
            if (chineseInput) {
                chineseInput.value = chineseAmount;
                // 自动保存生成的中文大写
                this.saveBusinessParams('deposit_amount_chinese', chineseAmount);
            }
        }
    }

    /**
     * 更新保存状态显示
     */
    updateSaveStatus(status, message) {
        const statusElement = this.moduleContainer.querySelector('#save-status');
        const lastUpdatedElement = this.moduleContainer.querySelector('#last-updated');

        if (statusElement) {
            const iconElement = statusElement.querySelector('.status-icon');
            const textElement = statusElement.querySelector('.status-text');

            switch (status) {
                case 'saving':
                    iconElement.textContent = '⏳';
                    textElement.textContent = '正在保存...';
                    statusElement.className = 'status-indicator saving';
                    break;
                case 'success':
                    iconElement.textContent = '✅';
                    textElement.textContent = '数据已保存';
                    statusElement.className = 'status-indicator success';
                    break;
                case 'error':
                    iconElement.textContent = '❌';
                    textElement.textContent = message || '保存失败';
                    statusElement.className = 'status-indicator error';
                    break;
            }
        }

        if (lastUpdatedElement && status === 'success') {
            lastUpdatedElement.textContent = `最后更新：${new Date().toLocaleString()}`;
        }
    }

    /**
     * 保存业务参数
     */
    async saveBusinessParams(fieldName, fieldValue) {
        try {
            console.log(`💾 保存业务参数: ${fieldName} = ${fieldValue}`);

            // 显示保存状态
            this.updateSaveStatus('saving');

            const response = await fetch('/api/modules/deposit-services/business-params', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_id: this.currentCompanyId,
                    field_name: fieldName,
                    field_value: fieldValue
                })
            });

            if (response.ok) {
                const result = await response.json();
                if (result.status === 'success') {
                    console.log('✅ 业务参数保存成功');
                    // 更新本地缓存
                    if (!this.businessParams) this.businessParams = {};
                    this.businessParams[fieldName] = fieldValue;

                    // 显示成功状态
                    this.updateSaveStatus('success');
                } else {
                    console.warn('⚠️ 业务参数保存失败:', result.message);
                    this.updateSaveStatus('error', result.message);
                }
            } else {
                throw new Error(`HTTP ${response.status}`);
            }
        } catch (error) {
            console.warn('⚠️ 保存业务参数失败:', error.message);
            this.updateSaveStatus('error', '网络错误，请重试');
        }
    }

    /**
     * 数字转中文大写
     */
    convertNumberToChinese(num) {
        if (!num || isNaN(num)) return '';

        const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
        const units = ['', '拾', '佰', '仟', '万', '拾万', '佰万', '仟万'];

        const numStr = num.toString();
        let result = '';

        // 简化版本：处理常见的万元金额
        if (num < 10) {
            result = digits[num] + '万';
        } else if (num < 100) {
            const tens = Math.floor(num / 10);
            const ones = num % 10;
            result = digits[tens] + '拾';
            if (ones > 0) result += digits[ones];
            result += '万';
        } else if (num < 1000) {
            const hundreds = Math.floor(num / 100);
            const remainder = num % 100;
            result = digits[hundreds] + '佰';
            if (remainder > 0) {
                if (remainder < 10) {
                    result += '零' + digits[remainder];
                } else {
                    const tens = Math.floor(remainder / 10);
                    const ones = remainder % 10;
                    result += digits[tens] + '拾';
                    if (ones > 0) result += digits[ones];
                }
            }
            result += '万';
        } else if (num < 10000) {
            const thousands = Math.floor(num / 1000);
            const remainder = num % 1000;
            result = digits[thousands] + '仟';
            if (remainder > 0) {
                if (remainder < 100) {
                    if (remainder < 10) {
                        result += '零零' + digits[remainder];
                    } else {
                        result += '零' + digits[Math.floor(remainder / 10)] + '拾';
                        if (remainder % 10 > 0) result += digits[remainder % 10];
                    }
                } else {
                    const hundreds = Math.floor(remainder / 100);
                    const tens = Math.floor((remainder % 100) / 10);
                    const ones = remainder % 10;
                    result += digits[hundreds] + '佰';
                    if (tens > 0) {
                        result += digits[tens] + '拾';
                        if (ones > 0) result += digits[ones];
                    } else if (ones > 0) {
                        result += '零' + digits[ones];
                    }
                }
            }
            result += '万';
        } else {
            // 超过万的处理
            result = num + '万'; // 简化处理
        }

        return result;
    }

    /**
     * 绑定输入字段的实时保存事件
     */
    bindInputSaveEvents() {
        // 为所有带有data-field属性的输入字段绑定事件
        const inputFields = this.moduleContainer.querySelectorAll('input[data-field]');

        inputFields.forEach(input => {
            // 防抖处理，避免频繁保存
            let saveTimeout;

            // 特殊处理存款额度字段
            if (input.getAttribute('data-field') === 'deposit_amount') {
                input.addEventListener('input', (e) => {
                    const amount = parseFloat(e.target.value);
                    if (!isNaN(amount) && amount > 0) {
                        // 自动生成中文大写
                        const chineseAmount = this.convertNumberToChinese(amount);
                        const chineseInput = this.moduleContainer.querySelector('#deposit_amount_chinese_input');
                        if (chineseInput) {
                            chineseInput.value = chineseAmount;
                            // 同时保存中文大写
                            this.saveBusinessParams('deposit_amount_chinese', chineseAmount);
                        }
                    }

                    // 保存数字金额
                    clearTimeout(saveTimeout);
                    saveTimeout = setTimeout(() => {
                        this.saveBusinessParams('deposit_amount', e.target.value.trim());
                    }, 1000);
                });
            } else {
                // 普通字段的处理
                input.addEventListener('input', (e) => {
                    clearTimeout(saveTimeout);
                    saveTimeout = setTimeout(() => {
                        const fieldName = e.target.getAttribute('data-field');
                        const fieldValue = e.target.value.trim();
                        this.saveBusinessParams(fieldName, fieldValue);
                    }, 1000); // 1秒后保存
                });
            }

            // 失去焦点时立即保存
            input.addEventListener('blur', (e) => {
                clearTimeout(saveTimeout);
                const fieldName = e.target.getAttribute('data-field');
                const fieldValue = e.target.value.trim();
                this.saveBusinessParams(fieldName, fieldValue);
            });
        });
    }

    /**
     * 绑定资料清单勾选事件
     */
    bindChecklistEvents() {
        // 为所有勾选框绑定事件
        const checkboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');

        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskItem = e.target.closest('.task-item');
                const taskId = taskItem.getAttribute('data-task');

                if (e.target.checked) {
                    taskItem.classList.add('completed');
                    console.log(`✅ 资料项目已勾选: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    console.log(`⬜ 资料项目已取消: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, false);
                }

                // 检查是否所有项目都已勾选
                this.checkAllItemsCompleted();
            });
        });

        // 加载之前保存的勾选状态
        this.loadChecklistState();
    }

    /**
     * 保存勾选状态到本地存储
     */
    saveChecklistState(taskId, isChecked) {
        const storageKey = `deposit_checklist_${this.currentCompanyId}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');

        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    /**
     * 从本地存储加载勾选状态 - 修复自动勾选问题
     */
    loadChecklistState() {
        const storageKey = `deposit_checklist_${this.currentCompanyId}`;
        const checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');

        // 首先确保所有复选框都是未勾选状态（修复自动勾选问题）
        const allCheckboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const allTaskItems = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-item');

        allCheckboxes.forEach(checkbox => {
            checkbox.checked = false;
        });

        allTaskItems.forEach(taskItem => {
            taskItem.classList.remove('completed');
        });

        // 然后根据保存的状态设置勾选状态（只有明确保存为true的才勾选）
        Object.keys(checklistState).forEach(taskId => {
            const taskItem = this.moduleContainer.querySelector(`[data-task="${taskId}"]`);
            const checkbox = taskItem?.querySelector('.task-checkbox');

            if (checkbox && taskItem && checklistState[taskId] === true) {
                checkbox.checked = true;
                taskItem.classList.add('completed');
            }
        });

        // 检查是否所有项目都已勾选
        this.checkAllItemsCompleted();
    }

    /**
     * 重置清单状态（清理localStorage中的勾选状态）
     */
    resetChecklistState() {
        const storageKey = `deposit_checklist_${this.currentCompanyId}`;
        localStorage.removeItem(storageKey);

        // 重新加载清单状态（此时会是未勾选状态）
        this.loadChecklistState();

        console.log(`✅ 存款服务模块清单状态已重置`);
    }

    /**
     * 检查是否所有资料项目都已勾选
     */
    checkAllItemsCompleted() {
        const checkboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');

        if (checkboxes.length === checkedBoxes.length && checkboxes.length > 0) {
            console.log('🎉 所有资料项目已准备完成！');

            // 可以在这里添加额外的视觉反馈或功能
            // 例如：高亮生成合同按钮、显示完成提示等
            this.highlightGenerateButton();
        }
    }

    /**
     * 高亮生成合同按钮（所有资料准备完成时）
     */
    highlightGenerateButton() {
        const generateBtn = this.moduleContainer.querySelector('[data-action="generate-deposit-contract"]');
        if (generateBtn) {
            generateBtn.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
            generateBtn.style.boxShadow = '0 4px 20px rgba(103, 126, 234, 0.4)';
            generateBtn.style.transform = 'translateY(-2px)';

            // 添加脉冲动画效果
            generateBtn.style.animation = 'pulse 2s infinite';
        }
    }

    /**
     * 隐藏HTML中的固定返回按钮
     */
    hideFixedBackButton() {
        const fixedBackButton = document.querySelector('#module-content-wrapper .stage-header .back-btn');
        if (fixedBackButton) {
            fixedBackButton.style.display = 'none';
            console.log('✅ 已隐藏固定返回按钮，使用模块自定义返回按钮');
        }
    }

    /**
     * 显示HTML中的固定返回按钮（模块卸载时恢复）
     */
    showFixedBackButton() {
        const fixedBackButton = document.querySelector('#module-content-wrapper .stage-header .back-btn');
        if (fixedBackButton) {
            fixedBackButton.style.display = '';
            console.log('✅ 已恢复固定返回按钮显示');
        }
    }

    /**
     * 加载协定存款数据展示
     */
    async loadDepositDataDisplay() {
        try {
            console.log('🔍 [数据展示] 开始加载协定存款数据...');

            if (!this.currentCompanyId) {
                alert('请先选择一个客户');
                return;
            }

            // 显示加载状态
            const loadButton = document.getElementById('load-deposit-data');
            const container = document.getElementById('deposit-data-container');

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
            console.log('✅ [数据展示] 完整数据加载成功:', this.currentFullData);

            // 渲染数据展示界面
            this.renderDepositDataInterface();

            // 显示数据容器
            if (container) {
                container.style.display = 'block';
            }

            this.updateStatusFeedback('协定存款数据加载成功，可以进行编辑', 'success');

        } catch (error) {
            console.error('❌ [数据展示] 加载失败:', error);
            this.updateStatusFeedback('加载协定存款数据失败: ' + error.message, 'error');
        } finally {
            // 恢复按钮状态
            const loadButton = document.getElementById('load-deposit-data');
            if (loadButton) {
                loadButton.disabled = false;
                loadButton.innerHTML = '🔍 检索协议信息';
            }
        }
    }

    /**
     * 渲染协定存款数据界面 - 按照第15章标准
     */
    renderDepositDataInterface() {
        const container = document.getElementById('deposit-data-container');
        if (!container || !this.currentFullData) {
            return;
        }

        // 从完整数据中提取协定存款相关字段
        const fullData = this.currentFullData.full_data;

        // 按协定存款业务逐个重新组织数据
        const depositData = {
            basic_info: {
                company_name: fullData.company_name,
                unified_social_credit_code: fullData.unified_social_credit_code,
                legal_representative: fullData.legal_representative,
                registered_address: fullData.registered_address
            },
            agreement_info: {
                agreement_number: (fullData.agreement_number === null || fullData.agreement_number === undefined) ? '' : (fullData.agreement_number || fullData.deposit_agreement_number || ''),
                party_a_name: (fullData.party_a_name === null || fullData.party_a_name === undefined) ? '中国建设银行股份有限公司成都武侯支行' : (fullData.party_a_name || fullData.bank_name || '中国建设银行股份有限公司成都武侯支行'),
                party_b_name: (fullData.party_b_name === null || fullData.party_b_name === undefined) ? (fullData.company_name || '') : (fullData.party_b_name || fullData.company_name || ''),
                agreement_date: (fullData.agreement_date === null || fullData.agreement_date === undefined) ? '' : (fullData.agreement_date || fullData.deposit_agreement_date || ''),
                contract_type: (fullData.contract_type === null || fullData.contract_type === undefined) ? '协定存款合同' : (fullData.contract_type || fullData.deposit_contract_type || '协定存款合同')
            },
            contact_info: {
                legal_rep_phone: fullData.legal_rep_phone,
                finance_contact_phone: fullData.finance_contact_phone,
                finance_supervisor_name: fullData.finance_supervisor_name
            },
            account_info: {
                bank_account_number: fullData.bank_account_number,
                organization_code_suffix: fullData.organization_code_suffix
            },
            deposit_info: {
                deposit_amount: fullData.deposit_amount,
                deposit_term_months: fullData.deposit_term_months,
                deposit_interest_rate: fullData.deposit_interest_rate,
                deposit_start_date: fullData.deposit_start_date,
                deposit_end_date: fullData.deposit_end_date,
                deposit_type: fullData.deposit_type
            }
        };

        // 添加详细调试日志
        console.log('🔍 [协定存款] 完整数据对象:', fullData);
        console.log('🔍 [协定存款] 准备渲染数据界面，协议信息:', depositData.agreement_info);
        console.log('🔍 [协定存款] 协议信息字段详情:');
        Object.entries(depositData.agreement_info).forEach(([key, value]) => {
            console.log(`  - ${key}: "${value}" (${typeof value})`);
        });
        
        container.innerHTML = `
            <div style="display: grid; gap: 20px;">
                ${this.renderDataGroup('基础信息', depositData.basic_info, 'basic')}
                ${this.renderDataGroup('协议信息', depositData.agreement_info, 'agreement')}
                ${this.renderDataGroup('联系信息', depositData.contact_info, 'contact')}
                ${this.renderDataGroup('账户信息', depositData.account_info, 'account')}
                ${this.renderDataGroup('存款信息', depositData.deposit_info, 'deposit')}
            </div>
        `;

        // 使用 setTimeout 确保DOM元素完全渲染后再绑定事件
        setTimeout(() => {
            console.log('⏱️ [协定存款] 开始绑定自动保存事件...');
            this.bindAutoSaveEvents();
            
            // 检查协议信息字段是否正确渲染
            const agreementFields = container.querySelectorAll('#field-agreement_number, #field-party_a_name, #field-party_b_name, #field-agreement_date, #field-contract_type');
            console.log(`📊 [协定存款] 协议信息字段检查: 找到 ${agreementFields.length} 个字段`);
            agreementFields.forEach(field => {
                console.log(`  - ${field.id}: readonly=${field.readOnly}, disabled=${field.disabled}, type=${field.type}`);
            });
        }, 100);
    }

    /**
     * 渲染数据组 - 与合同支用模块保持一致的风格
     */
    renderDataGroup(groupTitle, groupData, groupKey) {
        // 对于协议信息，即使值为空也要显示字段供用户编辑
        let fields;
        if (groupKey === 'agreement') {
            // 【关键修复】协议信息字段强制显示所有5个字段，无论值是否为空
            const requiredAgreementFields = ['agreement_number', 'party_a_name', 'party_b_name', 'agreement_date', 'contract_type'];
            
            // 确保所有必需的协议字段都存在
            fields = requiredAgreementFields.map(fieldName => [
                fieldName, 
                groupData[fieldName] || '' // 如果值为空或undefined，使用空字符串
            ]);
            
            console.log('📋 [协定存款] 强制渲染协议信息字段:', fields);
            console.log('📋 [协定存款] 原始协议数据:', groupData);
        } else {
            // 其他分组过滤掉null值
            fields = Object.entries(groupData).filter(([key, value]) => value !== null);
        }

        if (fields.length === 0) {
            return '';
        }

        const fieldsHtml = fields.map(([fieldName, fieldValue]) => {
            const displayName = this.getFieldDisplayName(fieldName);
            const fieldType = this.getFieldType(fieldName);
            const isReadonly = this.isReadonlyField(fieldName);
            
            // 协议信息字段的特殊调试
            if (groupKey === 'agreement') {
                console.log(`📝 [协议字段] ${fieldName}: 值="${fieldValue}", 只读=${isReadonly}, 类型=${fieldType}, 显示名称=${displayName}`);
            }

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

    /**
     * 获取字段显示名称 - 协定存款模块专用
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            // 基础信息（只读）
            'company_name': '公司名称',
            'unified_social_credit_code': '统一社会信用代码',
            'legal_representative': '法定代表人',
            'registered_address': '注册地址',

            // 协议信息（可编辑）
            'agreement_number': '协议编号',
            'party_a_name': '甲方（银行）',
            'party_b_name': '乙方（客户）',
            'agreement_date': '协议签署日期',
            'contract_type': '合同类型',

            // 联系信息（可编辑）
            'legal_rep_phone': '法人联系电话',
            'finance_contact_phone': '财务联系电话',
            'finance_supervisor_name': '财务主管姓名',

            // 账户信息（可编辑）
            'bank_account_number': '银行账号',
            'organization_code_suffix': '组织机构代码后缀',

            // 存款信息（可编辑）
            'deposit_amount': '存款金额',
            'deposit_term_months': '存款期限(月)',
            'deposit_interest_rate': '存款利率(%)',
            'deposit_start_date': '存款起始日期',
            'deposit_end_date': '存款结束日期',
            'deposit_type': '存款类型'
        };

        return displayNames[fieldName] || fieldName;
    }

    /**
     * 获取字段类型 - 协定存款模块专用
     */
    getFieldType(fieldName) {
        const telFields = ['legal_rep_phone', 'finance_contact_phone'];
        const numberFields = ['deposit_amount', 'deposit_term_months', 'deposit_interest_rate'];
        const dateFields = ['deposit_start_date', 'deposit_end_date', 'agreement_date'];
        const textareaFields = ['registered_address'];

        if (telFields.includes(fieldName)) {
            return 'tel';
        } else if (numberFields.includes(fieldName)) {
            return 'number';
        } else if (dateFields.includes(fieldName)) {
            return 'date';
        } else if (textareaFields.includes(fieldName)) {
            return 'textarea';
        } else {
            return 'text';
        }
    }

    /**
     * 判断字段是否只读 - 协定存款模块专用
     */
    isReadonlyField(fieldName) {
        // 核心标识字段保持只读，协议信息和其他业务字段允许编辑
        const readonlyFields = [
            'company_name', 'unified_social_credit_code',
            'legal_representative', 'registered_address'
        ];
        return readonlyFields.includes(fieldName);
    }

    /**
     * 绑定自动保存事件
     */
    bindAutoSaveEvents() {
        const autoSaveInputs = document.querySelectorAll('input[data-auto-save="true"], textarea[data-auto-save="true"]');
        
        console.log(`🔧 [自动保存] 找到 ${autoSaveInputs.length} 个可编辑字段`);
        autoSaveInputs.forEach(input => {
            console.log(`  - ${input.dataset.fieldName}: ${input.type}`);
        });

        autoSaveInputs.forEach(input => {
            // 防抖处理
            let saveTimeout;

            input.addEventListener('input', () => {
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => {
                    this.autoSaveField(input);
                }, 1000); // 1秒后自动保存
            });

            input.addEventListener('blur', () => {
                clearTimeout(saveTimeout);
                this.autoSaveField(input);
            });
        });
    }

    /**
     * 自动保存字段
     */
    async autoSaveField(inputElement) {
        try {
            const fieldName = inputElement.dataset.fieldName;
            const fieldValue = inputElement.value;

            console.log(`💾 [自动保存] 保存字段: ${fieldName} = ${fieldValue}`);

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

        statusElement.textContent = message;
        statusElement.style.color = type === 'success' ? '#28a745' : '#dc3545';
        statusElement.style.display = 'inline';

        // 3秒后隐藏状态
        setTimeout(() => {
            statusElement.style.display = 'none';
        }, 3000);
    }

    /**
     * 更新状态反馈 - 兼容存在的方法
     */
    updateStatusFeedback(message, type = 'info') {
        // 这里可以添加状态反馈逻辑，但为了简化先使用console输出
        const iconMap = {
            'info': 'ℹ️',
            'success': '✅',
            'error': '❌'
        };
        
        const icon = iconMap[type] || 'ℹ️';
        console.log(`${icon} 状态反馈: ${message}`);
    }
}

// 创建全局实例
const depositServicesModule = new DepositServicesModule();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    depositServicesModule.init();
});
