/**
 * 价格减免业务模块
 * 遵循最重要的MD文档标准规范
 * 实现资料清单标准设计模式和客户上下文自动传递
 */

class PriceReductionModule {
    constructor() {
        this.moduleName = 'price_reduction';
        this.currentCompany = null;
        this.moduleContainer = null;
        this.isInitialized = false;

        console.log('🚀 价格减免模块初始化...');
    }

    /**
     * 获取公司简称
     */
    getCompanyShortName() {
        const fullName = this.currentCompany?.name || this.currentCompany?.company_name || '';

        // 如果公司名称过长，进行简化处理
        if (fullName.length > 20) {
            // 提取关键词，如"科技"、"集团"、"有限公司"等
            const keywords = ['科技', '集团', '有限公司', '股份', '实业', '发展', '投资', '控股'];
            let shortName = fullName;

            // 尝试提取公司核心名称
            for (const keyword of keywords) {
                const index = fullName.indexOf(keyword);
                if (index > 0) {
                    shortName = fullName.substring(0, index + keyword.length);
                    break;
                }
            }

            // 如果还是太长，截取前15个字符
            if (shortName.length > 15) {
                shortName = shortName.substring(0, 15) + '...';
            }

            return shortName;
        }

        return fullName;
    }

    /**
     * 模块渲染主方法
     * 遵循第6.5节客户上下文自动传递标准模式
     */
    render() {
        console.log('📄 开始渲染价格减免模块...');
        
        // 从统一驾驶舱管理器获取当前客户信息
        if (!this.currentCompany && typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.currentCustomer) {
            this.currentCompany = {
                id: unifiedCockpitManager.currentCustomer.id,
                name: unifiedCockpitManager.currentCustomer.name
            };
            console.log(`✅ 从统一驾驶舱获取客户信息: ${this.currentCompany.name}`);
        }

        // 错误处理：如果无法获取客户信息
        if (!this.currentCompany) {
            this.showErrorState('请先选择客户，然后重新进入模块。');
            return;
        }

        // 创建模块容器
        this.createModuleContainer();
        
        // 渲染各个组件
        this.renderTaskChecklist();
        this.renderSimplifiedDataArea();
        this.renderInfoFormArea();
        this.renderDocumentGenerationArea();
        
        // 绑定事件
        this.bindEvents();
        
        // 价格减免模块无需加载客户数据
        
        this.isInitialized = true;
        console.log('✅ 价格减免模块渲染完成');
    }

    /**
     * 创建模块容器 - 遵循MD文档第7.3.2节标准流程
     */
    createModuleContainer() {
        // 使用统一驾驶舱的模块内容区域 - 遵循MD文档标准
        const mainContent = document.getElementById('module-content-area');
        if (!mainContent) {
            console.error('❌ 未找到统一驾驶舱的模块容器 #module-content-area');
            return;
        }
        console.log('✅ 找到统一驾驶舱模块容器');

        this.moduleContainer = document.createElement('div');
        this.moduleContainer.className = 'price-reduction-module';
        this.moduleContainer.innerHTML = `
            <div class="module-header">
                <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回模块选择</button>
                <h2>💰 价格减免业务 - ${this.getCompanyShortName()}</h2>
                <div class="current-customer-info">
                    <span class="customer-label">当前客户：</span>
                    <span class="customer-name">${this.currentCompany.name}</span>
                </div>
            </div>
            
            <div class="module-content">
                <!-- 左上角固定资料清单将在这里插入 -->
                
                <!-- 价格减免模块无需数据检索（模板无占位符） -->
                <div class="data-display-section">
                    <div class="section-header">
                        <div class="section-title">💡 价格减免业务说明</div>
                    </div>
                    <div class="module-info-notice">
                        <div class="info-card">
                            <h4>📋 关于此模块</h4>
                            <p>价格减免业务的模板文件不包含需要替换的占位符字段，因此无需进行客户信息检索。</p>
                            <p>您可以直接进行信息填写并生成相关文档。</p>
                        </div>
                    </div>
                </div>
                
                <!-- 信息填写区域 -->
                <div class="info-form-section">
                    <div class="section-title">📝 价格减免申请信息</div>
                    <div class="form-container" id="price-reduction-form">
                        <!-- 表单将在这里动态生成 -->
                    </div>
                </div>
                
                <!-- 底部文档生成区域 -->
                <div class="document-generation-section">
                    <div class="section-title">📄 文档生成</div>
                    <div class="generation-controls" id="document-controls">
                        <!-- 文档生成控件将在这里插入 -->
                    </div>
                </div>
            </div>
        `;

        mainContent.innerHTML = '';
        mainContent.appendChild(this.moduleContainer);
    }

    /**
     * 渲染左上角固定资料清单
     * 遵循第6.4节资料清单标准设计模式
     */
    renderTaskChecklist() {
        const checklistHtml = `
            <div class="fixed-task-checklist">
                <div class="checklist-title">📋 资料清单</div>
                <div class="checklist-content">
                    <div class="task-item" data-task="customer_basic_info">
                        <input type="checkbox" class="task-checkbox" id="check-customer-basic-info">
                        <span class="task-text">1. 客户基本信息确认</span>
                    </div>
                    <div class="task-item" data-task="service_items">
                        <input type="checkbox" class="task-checkbox" id="check-service-items">
                        <span class="task-text">2. 优惠服务项目确定</span>
                    </div>
                    <div class="task-item" data-task="discount_policy">
                        <input type="checkbox" class="task-checkbox" id="check-discount-policy">
                        <span class="task-text">3. 优惠政策制定</span>
                    </div>
                    <div class="task-item" data-task="business_volume">
                        <input type="checkbox" class="task-checkbox" id="check-business-volume">
                        <span class="task-text">4. 业务量测算</span>
                    </div>
                    <div class="task-item" data-task="fee_calculation">
                        <input type="checkbox" class="task-checkbox" id="check-fee-calculation">
                        <span class="task-text">5. 费用计算确认</span>
                    </div>
                    <div class="task-item" data-task="document_preparation">
                        <input type="checkbox" class="task-checkbox" id="check-document-preparation">
                        <span class="task-text">6. 申请文档准备</span>
                    </div>
                    <div class="task-item" data-task="final_review">
                        <input type="checkbox" class="task-checkbox" id="check-final-review">
                        <span class="task-text">7. 最终审核确认</span>
                    </div>
                </div>
            </div>
        `;

        // 将资料清单插入到页面中
        document.body.insertAdjacentHTML('beforeend', checklistHtml);
    }

    /**
     * 渲染简化的数据检索展示功能 - 对齐银企直联模块设计
     */
    renderSimplifiedDataArea() {
        const displayContainer = document.getElementById('customer-info-display');
        if (!displayContainer) return;

        // 初始状态：隐藏客户信息容器，只显示提示
        displayContainer.innerHTML = `
            <div class="data-retrieval-prompt">
                <div class="prompt-content">
                    <div class="prompt-icon">🔍</div>
                    <div class="prompt-text">点击"检索客户数据"按钮获取客户信息</div>
                </div>
            </div>
            <div class="customer-basic-info" id="customer-info-container" style="display: none;">
                <h4>📋 客户基本信息</h4>
                <div class="info-grid" id="basic-info-grid">
                    <!-- 基本信息将在这里显示 -->
                </div>
            </div>
        `;
    }

    /**
     * 渲染信息填写和自动保存功能 - 条件显示基于数据检索
     */
    renderInfoFormArea() {
        const formContainer = document.getElementById('price-reduction-form');
        if (!formContainer) return;

        // 价格减免模块直接显示表单（无需数据检索）
        formContainer.innerHTML = `
            <form id="price-reduction-application-form" class="application-form">
                <div class="form-section">
                    <h4>💼 优惠服务项目</h4>
                    <div class="form-group">
                        <label for="service-items">服务项目：</label>
                        <textarea id="service-items" name="service_items" rows="3"
                                placeholder="请输入需要优惠的服务项目..."></textarea>
                    </div>
                    <div class="form-group">
                        <label for="discount-policy">优惠政策：</label>
                        <textarea id="discount-policy" name="discount_policy" rows="3"
                                placeholder="请输入具体的优惠政策..."></textarea>
                    </div>
                </div>

                <div class="form-section">
                    <h4>📊 业务量测算</h4>
                    <div class="form-group">
                        <label for="business-volume">预计业务量：</label>
                        <input type="text" id="business-volume" name="business_volume"
                               placeholder="请输入预计业务量...">
                    </div>
                    <div class="form-group">
                        <label for="fee-calculation">费用测算：</label>
                        <textarea id="fee-calculation" name="fee_calculation" rows="3"
                                placeholder="请输入费用测算说明..."></textarea>
                    </div>
                </div>

                <div class="form-section">
                    <h4>📝 申请说明</h4>
                    <div class="form-group">
                        <label for="application-reason">申请理由：</label>
                        <textarea id="application-reason" name="application_reason" rows="4"
                                placeholder="请输入申请价格减免的理由..."></textarea>
                    </div>
                </div>

                <div class="auto-save-indicator">
                    <span id="save-status">✅ 已自动保存</span>
                    <span id="last-save-time"></span>
                </div>
            </form>
        `;
    }

    /**
     * 渲染底部文档生成功能
     */
    renderDocumentGenerationArea() {
        const controlsContainer = document.getElementById('document-controls');
        if (!controlsContainer) return;

        controlsContainer.innerHTML = `
            <div class="document-options">
                <h4>📄 价格减免业务文档清单</h4>
                <div class="document-list">
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-application-report" checked>
                            <label for="doc-application-report">八支行关于[公司名称]服务价格优惠的请示</label>
                            <span class="document-description">价格减免业务申请的核心报告文件</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="application-report">
                            📥 下载
                        </button>
                    </div>
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-approval-form" checked>
                            <label for="doc-approval-form">服务价格优惠申报审批表</label>
                            <span class="document-description">价格优惠申报的标准审批表格</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="approval-form">
                            📥 下载
                        </button>
                    </div>
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-contribution-table" checked>
                            <label for="doc-contribution-table">客户综合贡献度测算表</label>
                            <span class="document-description">客户对银行综合贡献度的量化分析表</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="contribution-table">
                            📥 下载
                        </button>
                    </div>
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-fee-reduction-table" checked>
                            <label for="doc-fee-reduction-table">单位人民币结算业务收费减免情况表</label>
                            <span class="document-description">详细的收费减免项目和金额统计表</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="fee-reduction-table">
                            📥 下载
                        </button>
                    </div>
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-product-coverage" checked>
                            <label for="doc-product-coverage">产品覆盖度情况统计表</label>
                            <span class="document-description">客户产品使用覆盖度的统计分析</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="product-coverage">
                            📥 下载
                        </button>
                    </div>
                    <div class="document-item">
                        <div class="document-info">
                            <input type="checkbox" id="doc-benefit-evaluation" checked>
                            <label for="doc-benefit-evaluation">收费减免客户效益后评估表</label>
                            <span class="document-description">价格减免实施后的效益评估和分析报告</span>
                        </div>
                        <button type="button" class="btn btn-sm btn-primary generate-single-doc" data-doc-id="benefit-evaluation">
                            📥 下载
                        </button>
                    </div>
                </div>
            </div>

            <div class="generation-controls">
                <button type="button" id="download-all" class="btn btn-info btn-lg">
                    📥 打包下载全部文档
                </button>
            </div>

            <div class="generation-status" id="generation-status">
                <!-- 生成状态将在这里显示 -->
            </div>
        `;
    }

    /**
     * 直接显示表单 - 价格减免模块无需数据检索
     */
    showFormDirectly() {
        // 直接显示表单
        const form = document.getElementById('price-reduction-application-form');
        if (form) {
            form.style.display = 'block';
            
            // 绑定表单自动保存事件
            this.bindAutoSaveEvents();
            
            // 尝试加载已保存的表单数据
            this.loadFormData();
        }
    }

    /**
     * 显示错误状态 - 遵循MD文档容器标准
     */
    showErrorState(message) {
        const mainContent = document.getElementById('module-content-area');
        if (mainContent) {
            mainContent.innerHTML = `
                <div class="error-state">
                    <div class="error-icon">❌</div>
                    <div class="error-message">${message}</div>
                    <button onclick="window.location.reload()" class="retry-button">重新加载</button>
                </div>
            `;
        }
    }

    /**
     * 显示错误消息（不清空整个容器）
     */
    showErrorMessage(message) {
        const infoGrid = document.getElementById('basic-info-grid');
        if (infoGrid) {
            infoGrid.innerHTML = `
                <div class="error-message-inline">
                    <span class="error-icon">⚠️</span>
                    <span class="error-text">${message}</span>
                </div>
            `;
        }
    }

    /**
     * 绑定事件处理器
     */
    bindEvents() {
        // 绑定返回按钮事件 - 遵循MD文档统一标准
        this.bindBackButtonEvent();

        // 绑定资料清单事件
        this.bindChecklistEvents();

        // 价格减免模块无需数据检索

        // 直接显示表单并绑定自动保存事件
        this.showFormDirectly();

        // 绑定文档生成事件
        this.bindDocumentGenerationEvents();
    }

    /**
     * 绑定客户信息编辑事件 - 实现自动保存功能
     */
    bindCustomerEditEvents() {
        console.log('🔗 绑定客户信息编辑事件...');

        // 绑定保存按钮事件
        const saveBtn = document.getElementById('save-customer-data');
        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                this.saveCustomerData();
            });
        }

        // 绑定重置按钮事件
        const resetBtn = document.getElementById('reset-customer-data');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.resetCustomerData();
            });
        }

        // 绑定表单字段的自动保存事件
        const form = document.getElementById('customer-edit-form');
        if (form) {
            const inputs = form.querySelectorAll('input, textarea');
            inputs.forEach(input => {
                // 实时保存 - 输入时延迟保存
                let saveTimeout;
                input.addEventListener('input', () => {
                    this.showAutoSaveStatus('正在保存...', 'saving');

                    clearTimeout(saveTimeout);
                    saveTimeout = setTimeout(() => {
                        this.autoSaveCustomerData();
                    }, 1000); // 1秒延迟保存
                });

                // 失去焦点时立即保存
                input.addEventListener('blur', () => {
                    clearTimeout(saveTimeout);
                    this.autoSaveCustomerData();
                });
            });
        }

        console.log('✅ 客户信息编辑事件绑定完成');
    }

    /**
     * 自动保存客户数据到数据库
     */
    async autoSaveCustomerData() {
        try {
            const formData = this.getCustomerFormData();

            console.log('💾 自动保存客户数据...', formData);

            // 调用后端API保存数据
            const response = await fetch('/api/customers/update', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    customer_id: this.currentCompany.id,
                    data: formData
                })
            });

            const result = await response.json();

            if (result.status === 'success') {
                // 更新本地数据
                Object.assign(this.currentCompany, formData);

                this.showAutoSaveStatus('✅ 已自动保存', 'success');
                console.log('✅ 客户数据自动保存成功');
            } else {
                throw new Error(result.message || '保存失败');
            }

        } catch (error) {
            console.error('❌ 自动保存失败:', error);
            this.showAutoSaveStatus('❌ 保存失败', 'error');
        }
    }

    /**
     * 手动保存客户数据
     */
    async saveCustomerData() {
        try {
            this.showAutoSaveStatus('正在保存...', 'saving');

            await this.autoSaveCustomerData();

            // 显示成功提示
            this.updateGenerationStatus('客户信息保存成功', 'success');

        } catch (error) {
            console.error('❌ 保存客户数据失败:', error);
            this.updateGenerationStatus('保存失败，请重试', 'error');
        }
    }

    /**
     * 重置客户数据
     */
    resetCustomerData() {
        if (confirm('确定要重置客户数据吗？这将恢复到最初检索的数据。')) {
            // 重新加载原始数据
            this.loadCustomerBasicInfo().then(() => {
                this.convertToEditableForm();
                this.updateGenerationStatus('客户数据已重置', 'info');
            });
        }
    }

    /**
     * 获取客户表单数据
     */
    getCustomerFormData() {
        const form = document.getElementById('customer-edit-form');
        if (!form) return {};

        const formData = new FormData(form);
        const data = {};

        for (let [key, value] of formData.entries()) {
            data[key] = value;
        }

        return data;
    }

    /**
     * 显示自动保存状态
     */
    showAutoSaveStatus(message, type = 'info') {
        const statusElement = document.getElementById('auto-save-status');
        if (!statusElement) return;

        const statusText = statusElement.querySelector('.status-text');
        if (statusText) {
            statusText.textContent = message;

            // 移除所有状态类
            statusElement.classList.remove('saving', 'success', 'error');

            // 添加当前状态类
            if (type !== 'info') {
                statusElement.classList.add(type);
            }
        }
    }

    /**
     * 绑定返回按钮事件 - 遵循MD文档统一标准
     */
    bindBackButtonEvent() {
        const backButton = document.querySelector('[data-action="go-back-to-module-selection"]');
        if (backButton) {
            backButton.addEventListener('click', () => {
                console.log('🔙 用户点击返回模块选择');

                // 销毁当前模块
                this.destroy();

                // 调用统一驾驶舱管理器的返回方法
                if (typeof unifiedCockpitManager !== 'undefined' && unifiedCockpitManager.goBackToModuleSelection) {
                    unifiedCockpitManager.goBackToModuleSelection();
                } else {
                    console.error('❌ 统一驾驶舱管理器不可用');
                    // 备用方案：直接刷新页面
                    window.location.reload();
                }
            });
        }
    }

    /**
     * 绑定资料清单事件
     * 遵循第6.4节资料清单标准设计模式
     */
    bindChecklistEvents() {
        const checkboxes = document.querySelectorAll('.fixed-task-checklist .task-checkbox');

        checkboxes.forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                const taskItem = e.target.closest('.task-item');
                const taskId = taskItem.getAttribute('data-task');

                if (e.target.checked) {
                    taskItem.classList.add('completed');
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    this.saveChecklistState(taskId, false);
                }

                this.checkAllItemsCompleted();
            });
        });

        this.loadChecklistState();
    }

    /**
     * 绑定数据检索按钮事件
     */
    bindDataRetrievalEvents() {
        const retrieveBtn = document.getElementById('retrieve-customer-data');
        if (retrieveBtn) {
            retrieveBtn.addEventListener('click', () => {
                this.retrieveCustomerData();
            });
        }
    }

    /**
     * 保存勾选状态到本地存储
     */
    saveChecklistState(taskId, isChecked) {
        const storageKey = `${this.moduleName}_checklist_${this.currentCompany.id}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    /**
     * 加载勾选状态 - 必须确保默认状态为未勾选
     */
    loadChecklistState() {
        const storageKey = `${this.moduleName}_checklist_${this.currentCompany.id}`;
        const checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');

        // 【重要】首先确保所有复选框都是未勾选状态（修复默认勾选问题）
        const allCheckboxes = document.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const allTaskItems = document.querySelectorAll('.fixed-task-checklist .task-item');

        allCheckboxes.forEach(checkbox => {
            checkbox.checked = false;
        });

        allTaskItems.forEach(taskItem => {
            taskItem.classList.remove('completed');
        });

        // 然后根据保存的状态设置勾选状态
        Object.keys(checklistState).forEach(taskId => {
            const checkbox = document.querySelector(`[data-task="${taskId}"] .task-checkbox`);
            const taskItem = document.querySelector(`[data-task="${taskId}"]`);

            if (checkbox && taskItem && checklistState[taskId] === true) {
                checkbox.checked = true;
                taskItem.classList.add('completed');
            }
        });
    }

    /**
     * 检查所有项目是否完成
     */
    checkAllItemsCompleted() {
        const allCheckboxes = document.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = document.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');

        if (allCheckboxes.length === checkedBoxes.length && allCheckboxes.length > 0) {
            console.log('🎉 所有资料清单项目已完成！');
            this.showCompletionNotification();
        }
    }

    /**
     * 显示完成通知
     */
    showCompletionNotification() {
        // 可以在这里添加完成通知的逻辑
        const notification = document.createElement('div');
        notification.className = 'completion-notification';
        notification.innerHTML = '🎉 所有资料清单项目已完成！';
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    /**
     * 绑定表单自动保存事件
     */
    bindAutoSaveEvents() {
        const form = document.getElementById('price-reduction-application-form');
        if (!form) return;

        const inputs = form.querySelectorAll('input, textarea, select');

        inputs.forEach(input => {
            input.addEventListener('input', () => {
                this.autoSaveFormData();
            });

            input.addEventListener('change', () => {
                this.autoSaveFormData();
            });
        });

        // 加载已保存的表单数据
        this.loadFormData();
    }

    /**
     * 自动保存表单数据
     */
    autoSaveFormData() {
        const form = document.getElementById('price-reduction-application-form');
        if (!form) return;

        const formData = new FormData(form);
        const data = {};

        for (let [key, value] of formData.entries()) {
            data[key] = value;
        }

        const storageKey = `${this.moduleName}_form_${this.currentCompany.id}`;
        localStorage.setItem(storageKey, JSON.stringify(data));

        // 更新保存状态显示
        this.updateSaveStatus();
    }

    /**
     * 加载表单数据
     */
    loadFormData() {
        const storageKey = `${this.moduleName}_form_${this.currentCompany.id}`;
        const savedData = JSON.parse(localStorage.getItem(storageKey) || '{}');

        Object.keys(savedData).forEach(key => {
            const input = document.querySelector(`[name="${key}"]`);
            if (input) {
                input.value = savedData[key];
            }
        });
    }

    /**
     * 更新保存状态显示
     */
    updateSaveStatus() {
        const saveStatus = document.getElementById('save-status');
        const lastSaveTime = document.getElementById('last-save-time');

        if (saveStatus) {
            saveStatus.textContent = '✅ 已自动保存';
            saveStatus.className = 'save-success';
        }

        if (lastSaveTime) {
            lastSaveTime.textContent = new Date().toLocaleTimeString();
        }
    }

    /**
     * 加载客户数据
     */
    loadCustomerData() {
        if (!this.currentCompany) return;

        console.log(`📊 加载客户数据: ${this.currentCompany.name}`);

        // 加载客户基本信息
        this.loadCustomerBasicInfo();
    }

    /**
     * 检索客户数据 - 手动触发数据检索
     */
    async retrieveCustomerData() {
        console.log('🔍 手动检索客户数据...');

        // 显示加载状态
        this.updateGenerationStatus('正在检索客户数据...', 'info');

        // 显示加载状态但保持原有结构
        this.showLoadingStateForRetrieval();

        try {
            // 重新加载客户数据
            await this.loadCustomerBasicInfo();

            // 数据检索成功后显示客户信息容器
            this.showCustomerInfoAfterRetrieval();

            // 数据检索成功后显示表单
            this.showFormAfterDataRetrieval();

            // 显示成功状态
            this.updateGenerationStatus('客户数据检索完成，可以填写申请信息', 'success');

            console.log('✅ 客户数据检索完成');
        } catch (error) {
            console.error('❌ 客户数据检索失败:', error);
            this.updateGenerationStatus('客户数据检索失败，请重试', 'error');
            this.showErrorStateForRetrieval(error.message || '数据检索失败，请重试');
        }
    }

    /**
     * 显示数据检索的加载状态
     */
    showLoadingStateForRetrieval() {
        console.log('🔄 显示加载状态...');

        // 隐藏提示信息，显示加载状态
        const prompt = document.querySelector('.data-retrieval-prompt');
        if (prompt) {
            prompt.innerHTML = `
                <div class="prompt-content">
                    <div class="prompt-icon">⏳</div>
                    <div class="prompt-text">正在检索客户数据...</div>
                </div>
            `;
        }

        // 确保客户信息容器是隐藏的
        const infoContainer = document.getElementById('customer-info-container');
        if (infoContainer) {
            infoContainer.style.display = 'none';
        }
    }

    /**
     * 显示数据检索的错误状态
     */
    showErrorStateForRetrieval(errorMessage) {
        console.log('❌ 显示错误状态:', errorMessage);

        // 在提示区域显示错误信息
        const prompt = document.querySelector('.data-retrieval-prompt');
        if (prompt) {
            prompt.innerHTML = `
                <div class="prompt-content error">
                    <div class="prompt-icon">❌</div>
                    <div class="prompt-text">${errorMessage}</div>
                    <button class="retry-button" onclick="window.priceReductionModule?.retrieveCustomerData()">重试</button>
                </div>
            `;
        }

        // 确保客户信息容器是隐藏的
        const infoContainer = document.getElementById('customer-info-container');
        if (infoContainer) {
            infoContainer.style.display = 'none';
        }
    }

    /**
     * 数据检索成功后显示客户信息容器
     */
    showCustomerInfoAfterRetrieval() {
        console.log('✅ 显示客户信息容器...');

        // 隐藏提示信息
        const prompt = document.querySelector('.data-retrieval-prompt');
        if (prompt) {
            prompt.style.display = 'none';
        }

        // 显示客户信息容器并转换为可编辑表单
        const infoContainer = document.getElementById('customer-info-container');
        if (infoContainer) {
            infoContainer.style.display = 'block';

            // 转换为可编辑表单
            this.convertToEditableForm();

            console.log('✅ 客户信息容器已显示并转换为可编辑表单');
        } else {
            console.error('❌ 找不到客户信息容器元素');
        }
    }

    /**
     * 转换客户信息为可编辑表单 - 遵循第8章数据展示与自动保存标准规范
     */
    convertToEditableForm() {
        console.log('🔄 转换客户信息为可编辑表单...');

        const infoGrid = document.getElementById('basic-info-grid');
        if (!infoGrid) {
            console.error('❌ 找不到客户信息网格元素');
            return;
        }

        // 获取当前显示的客户数据
        const currentData = this.currentCompany || {};

        // 创建可编辑表单HTML
        const editableFormHtml = `
            <div class="editable-customer-form">
                <div class="form-header">
                    <h4>📝 客户基本信息（可编辑）</h4>
                    <div class="form-actions">
                        <button type="button" class="btn btn-sm btn-success" id="save-customer-data" title="保存修改">
                            💾 保存修改
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" id="reset-customer-data" title="重置数据">
                            🔄 重置
                        </button>
                    </div>
                </div>

                <form id="customer-edit-form" class="customer-edit-form">
                    <div class="form-row">
                        <div class="form-group">
                            <label for="edit-company-name">公司名称 *</label>
                            <input type="text" id="edit-company-name" name="company_name"
                                   value="${currentData.name || currentData.company_name || ''}"
                                   class="form-control" required>
                        </div>
                        <div class="form-group">
                            <label for="edit-company-code">统一社会信用代码</label>
                            <input type="text" id="edit-company-code" name="company_code"
                                   value="${currentData.company_code || ''}"
                                   class="form-control">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="edit-legal-representative">法定代表人</label>
                            <input type="text" id="edit-legal-representative" name="legal_representative"
                                   value="${currentData.legal_representative || ''}"
                                   class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="edit-registered-capital">注册资本</label>
                            <input type="text" id="edit-registered-capital" name="registered_capital"
                                   value="${currentData.registered_capital || ''}"
                                   class="form-control">
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="edit-business-scope">经营范围</label>
                            <textarea id="edit-business-scope" name="business_scope"
                                      class="form-control" rows="3">${currentData.business_scope || ''}</textarea>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="edit-registered-address">注册地址</label>
                            <textarea id="edit-registered-address" name="registered_address"
                                      class="form-control" rows="2">${currentData.registered_address || ''}</textarea>
                        </div>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label for="edit-contact-person">联系人</label>
                            <input type="text" id="edit-contact-person" name="contact_person"
                                   value="${currentData.contact_person || ''}"
                                   class="form-control">
                        </div>
                        <div class="form-group">
                            <label for="edit-contact-phone">联系电话</label>
                            <input type="tel" id="edit-contact-phone" name="contact_phone"
                                   value="${currentData.contact_phone || ''}"
                                   class="form-control">
                        </div>
                    </div>

                    <div class="auto-save-status" id="auto-save-status">
                        <span class="status-text">✅ 数据已同步</span>
                    </div>
                </form>
            </div>
        `;

        // 替换原有的只读显示
        infoGrid.innerHTML = editableFormHtml;

        // 绑定自动保存事件
        this.bindCustomerEditEvents();

        console.log('✅ 客户信息已转换为可编辑表单');
    }

    /**
     * 数据检索成功后显示表单并预填充数据
     */
    showFormAfterDataRetrieval() {
        // 隐藏占位符
        const placeholder = document.getElementById('form-placeholder');
        if (placeholder) {
            placeholder.style.display = 'none';
        }

        // 显示表单
        const form = document.getElementById('price-reduction-application-form');
        if (form) {
            form.style.display = 'block';

            // 绑定表单自动保存事件
            this.bindAutoSaveEvents();

            // 尝试预填充已有数据
            this.loadFormData();
        }
    }

    /**
     * 加载客户基本信息 - 遵循MD文档API响应处理标准
     */
    async loadCustomerBasicInfo() {
        try {
            console.log(`🔍 [DEBUG] 开始加载客户基本信息，客户ID: ${this.currentCompany.id}`);
            const response = await fetch(`/api/companies/${this.currentCompany.id}`);
            const result = await response.json();

            console.log(`🔍 [DEBUG] API响应:`, result);

            // 修复：正确处理API响应格式 - 使用status而不是success
            if (result.status === 'success') {
                // API返回格式：{status: "success", message: "获取企业详情成功", data: {...}}
                console.log('🔍 [DEBUG] 准备显示客户数据:', result.data);

                // 检查数据结构
                if (result.data && result.data.company_info) {
                    console.log('🔍 [DEBUG] 使用 company_info 数据:', result.data.company_info);
                    this.displayCustomerBasicInfo(result.data.company_info);
                } else {
                    console.log('🔍 [DEBUG] 使用直接数据:', result.data);
                    this.displayCustomerBasicInfo(result.data);
                }

                console.log('✅ 客户基本信息加载成功');
            } else {
                console.error('❌ 加载客户基本信息失败:', result.message);
                this.showErrorMessage('加载客户信息失败: ' + result.message);
            }
        } catch (error) {
            console.error('❌ 加载客户基本信息出错:', error);
            this.showErrorMessage('网络错误，请稍后重试');
        }
    }

    /**
     * 显示客户基本信息 - 仅显示有实际数据的字段
     */
    displayCustomerBasicInfo(customerData) {
        console.log('📋 开始显示客户基本信息:', customerData);

        const infoGrid = document.getElementById('basic-info-grid');
        if (!infoGrid) {
            console.error('❌ 找不到 basic-info-grid 元素');
            return;
        }

        console.log('✅ 找到 basic-info-grid 元素:', infoGrid);

        // 定义字段映射和显示名称
        const fieldMappings = [
            { key: 'company_name', label: '公司名称' },
            { key: 'company_short_name', label: '公司简称' },
            { key: 'unified_social_credit_code', label: '统一社会信用代码' },
            { key: 'legal_representative', label: '法定代表人' },
            { key: 'bank_account_number', label: '银行账户号' },
            { key: 'registered_address', label: '注册地址' },
            { key: 'business_scope', label: '经营范围' },
            { key: 'registered_capital', label: '注册资本' }
        ];

        // 只显示有实际数据的字段
        const validFields = fieldMappings.filter(field =>
            customerData[field.key] &&
            customerData[field.key] !== null &&
            customerData[field.key] !== '' &&
            customerData[field.key] !== '未设置'
        );

        console.log('📊 有效字段数量:', validFields.length);
        console.log('📊 有效字段:', validFields);

        if (validFields.length === 0) {
            console.log('⚠️ 没有有效字段，显示无数据消息');
            infoGrid.innerHTML = `
                <div class="no-data-message">
                    <div class="no-data-icon">📋</div>
                    <div class="no-data-text">暂无可显示的客户基本信息</div>
                </div>
            `;
            return;
        }

        // 渲染有效字段
        const htmlContent = validFields.map(field => `
            <div class="info-item">
                <label>${field.label}：</label>
                <span>${customerData[field.key]}</span>
            </div>
        `).join('');

        console.log('📋 生成的HTML内容:', htmlContent);
        infoGrid.innerHTML = htmlContent;
        console.log('✅ 客户信息已渲染到页面');
    }



    /**
     * 绑定文档生成事件
     */
    bindDocumentGenerationEvents() {
        const downloadBtn = document.getElementById('download-all');

        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => {
                this.downloadAllDocuments();
            });
        }

        // 绑定单个文档下载按钮事件
        const singleDocBtns = document.querySelectorAll('.generate-single-doc');
        singleDocBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const docId = e.target.getAttribute('data-doc-id');
                this.downloadSingleDocument(docId);
            });
        });
    }

    /**
     * 下载单个文档
     */
    downloadSingleDocument(docId) {
        console.log(`📥 下载单个文档: ${docId}`);

        // 验证表单是否可见和必填字段
        if (!this.validateFormBeforeGeneration()) {
            return;
        }

        // 显示下载状态
        this.updateGenerationStatus(`正在准备下载: ${docId}...`, 'info');

        // 实现单个文档下载逻辑
        this.performSingleDocumentDownload(docId);
    }

    /**
     * 执行单个文档下载
     */
    async performSingleDocumentDownload(docId) {
        try {
            // 首先生成文档
            const generationData = {
                company_id: this.currentCompany.id,
                documents: [docId],
                form_data: this.getFormData()
            };

            // 调用文档生成API
            const response = await fetch('/api/modules/price-reduction/generate-documents', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(generationData)
            });

            const result = await response.json();

            if (result.status === 'success' && result.data.generated_files.length > 0) {
                // 获取生成的文件信息
                const file = result.data.generated_files[0];

                // 触发下载
                this.triggerFileDownload(file.url, file.name);
                this.updateGenerationStatus(`文档下载完成: ${file.name}`, 'success');
            } else {
                this.updateGenerationStatus(`下载失败: ${result.message}`, 'error');
            }
        } catch (error) {
            console.error('❌ 单个文档下载出错:', error);
            this.updateGenerationStatus(`下载出错: ${docId}`, 'error');
        }
    }

    /**
     * 触发文件自动保存 - 无需用户交互的自动保存版本
     */
    async triggerFileDownload(fileUrl, fileName) {
        try {
            // 构建自动保存URL，包含company_name参数
            const companyName = this.currentCompany.name || this.currentCompany.company_name;
            const autoSaveUrl = `/api/modules/price-reduction/download/${fileName}?company_name=${encodeURIComponent(companyName)}`;

            console.log(`🔄 开始自动保存文件: ${fileName}`);

            // 调用自动保存API
            const response = await fetch(autoSaveUrl);
            const result = await response.json();

            if (result.status === 'success') {
                // 显示自动保存成功信息
                this.updateGenerationStatus(`
                    <div class="download-info">
                        <div class="download-success">✅ 文件已自动保存！</div>
                        <div class="download-details">
                            <strong>文件名：</strong>${fileName}<br>
                            <strong>保存位置：</strong>${result.data.file_path}<br>
                            <strong>文件大小：</strong>${this.formatFileSize(result.data.file_size)}<br>
                            <div class="auto-save-notice">
                                🎉 <strong>无需手动下载！</strong>文件已直接保存到指定目录
                            </div>
                        </div>
                    </div>
                `, 'success');

                console.log(`✅ 文件自动保存成功: ${result.data.file_path}`);
                console.log(`📏 文件大小: ${result.data.file_size} bytes`);

                // 可选：提供传统下载链接作为备用
                setTimeout(() => {
                    this.addBrowserDownloadOption(fileName, companyName);
                }, 2000);

            } else {
                throw new Error(result.message || '自动保存失败');
            }

        } catch (error) {
            console.error('❌ 自动保存失败:', error);
            this.updateGenerationStatus(`
                <div class="download-info">
                    <div class="download-error">❌ 自动保存失败</div>
                    <div class="download-details">
                        <strong>错误信息：</strong>${error.message}<br>
                        <small>正在尝试传统下载方式...</small>
                    </div>
                </div>
            `, 'error');

            // 回退到传统下载方式
            this.fallbackToBrowserDownload(fileName);
        }
    }

    /**
     * 格式化文件大小显示
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 添加浏览器下载选项作为备用
     */
    addBrowserDownloadOption(fileName, companyName) {
        const statusElement = document.getElementById('generation-status');
        if (statusElement) {
            const browserDownloadHtml = `
                <div class="browser-download-option">
                    <hr style="margin: 15px 0; border: 1px solid #e2e8f0;">
                    <div class="backup-download">
                        <strong>📥 备用下载选项：</strong>
                        <button class="btn btn-sm btn-outline-primary" onclick="priceReductionModule.fallbackToBrowserDownload('${fileName}')">
                            浏览器下载 ${fileName}
                        </button>
                        <small style="display: block; margin-top: 5px; color: #6c757d;">
                            如需在浏览器中下载文件副本，请点击上方按钮
                        </small>
                    </div>
                </div>
            `;
            statusElement.innerHTML += browserDownloadHtml;
        }
    }

    /**
     * 回退到传统浏览器下载方式
     */
    fallbackToBrowserDownload(fileName) {
        try {
            const companyName = this.currentCompany.name || this.currentCompany.company_name;
            const browserDownloadUrl = `/api/modules/price-reduction/download-browser/${fileName}?company_name=${encodeURIComponent(companyName)}`;

            console.log(`🔄 回退到浏览器下载: ${fileName}`);

            // 创建传统下载链接
            const link = document.createElement('a');
            link.href = browserDownloadUrl;
            link.download = fileName;
            link.style.display = 'none';
            link.target = '_blank';

            // 添加到页面并触发下载
            document.body.appendChild(link);
            link.click();

            // 清理
            setTimeout(() => {
                document.body.removeChild(link);
            }, 1000);

            this.updateGenerationStatus(`📥 已启动浏览器下载: ${fileName}`, 'info');
            console.log(`✅ 浏览器下载已启动: ${fileName}`);

        } catch (error) {
            console.error('❌ 浏览器下载也失败:', error);
            this.updateGenerationStatus('所有下载方式都失败，请联系技术支持', 'error');
        }
    }

    /**
     * 下载所有文档（打包下载）
     */
    async downloadAllDocuments() {
        console.log('📥 打包下载全部文档...');

        // 验证表单是否可见和必填字段
        if (!this.validateFormBeforeGeneration()) {
            return;
        }

        // 获取所有文档 - 修复：与模板文件保持一致
        const allDocuments = [
            'application-report',
            'approval-form',
            'contribution-table',
            'fee-reduction-table',
            'product-coverage',
            'benefit-evaluation'
        ];

        // 显示下载状态
        this.updateGenerationStatus('正在生成并打包全部文档...', 'info');

        try {
            // 准备生成数据
            const generationData = {
                company_id: this.currentCompany.id,
                documents: allDocuments,
                form_data: this.getFormData()
            };

            // 调用文档生成API
            const response = await fetch('/api/modules/price-reduction/generate-documents', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(generationData)
            });

            const result = await response.json();

            if (result.status === 'success' && result.data.generated_files.length > 0) {
                // 显示文件保存位置信息
                const companyName = this.currentCompany.name || this.currentCompany.company_name;
                this.updateGenerationStatus(`📁 ${result.data.generated_files.length}个文件已生成并保存到：C:\\Users\\123\\Desktop\\enterprise_service_db\\output\\price_reduction\\${companyName}\\`, 'success');

                // 创建打包下载
                this.createPackageDownload(result.data.generated_files);
            } else {
                this.updateGenerationStatus(`打包下载失败: ${result.message}`, 'error');
            }
        } catch (error) {
            console.error('❌ 打包下载出错:', error);
            this.updateGenerationStatus('打包下载出错', 'error');
        }
    }

    /**
     * 验证表单是否可见和必填字段是否完整
     */
    validateFormBeforeGeneration() {
        // 检查表单是否可见
        const form = document.getElementById('price-reduction-application-form');
        if (!form || form.style.display === 'none') {
            this.updateGenerationStatus('请先点击"检索客户数据"按钮获取客户信息', 'error');
            return false;
        }

        // 检查必填字段
        const requiredFields = [
            { id: 'service-items', name: '服务项目' },
            { id: 'application-reason', name: '申请理由' }
        ];

        for (const field of requiredFields) {
            const element = document.getElementById(field.id);
            if (!element || !element.value.trim()) {
                this.updateGenerationStatus(`请填写必填字段: ${field.name}`, 'error');
                element?.focus();
                return false;
            }
        }

        return true;
    }

    /**
     * 获取选中的文档
     */
    getSelectedDocuments() {
        const checkboxes = document.querySelectorAll('.document-item input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(cb => cb.id);
    }

    /**
     * 获取表单数据
     */
    getFormData() {
        const form = document.getElementById('price-reduction-application-form');
        if (!form) return {};

        const formData = new FormData(form);
        const data = {};

        for (let [key, value] of formData.entries()) {
            data[key] = value;
        }

        return data;
    }

    /**
     * 更新生成状态显示
     */
    updateGenerationStatus(message, type = 'info') {
        const statusContainer = document.getElementById('generation-status');
        if (!statusContainer) return;

        const statusClass = {
            'info': 'status-info',
            'success': 'status-success',
            'error': 'status-error'
        }[type] || 'status-info';

        statusContainer.innerHTML = `
            <div class="status-message ${statusClass}">
                ${message}
            </div>
        `;
    }

    /**
     * 显示生成的文档
     */
    displayGeneratedDocuments(documents) {
        const statusContainer = document.getElementById('generation-status');
        if (!statusContainer) return;

        const documentLinks = documents.map(doc => `
            <div class="generated-document">
                <a href="${doc.url}" target="_blank" class="document-link">
                    📄 ${doc.name}
                </a>
                <span class="document-size">(${doc.size})</span>
            </div>
        `).join('');

        statusContainer.innerHTML = `
            <div class="status-message status-success">
                文档生成完成
            </div>
            <div class="generated-documents">
                ${documentLinks}
            </div>
        `;
    }

    /**
     * 创建打包下载 - 改进版本，提供更好的用户体验
     */
    createPackageDownload(files) {
        try {
            console.log('📦 创建打包下载，文件数量:', files.length);
            const companyName = this.currentCompany.name || this.currentCompany.company_name;

            // 显示详细的文件列表
            const fileList = files.map(file => `• ${file.name}`).join('\n');
            console.log(`📋 生成的文件列表:\n${fileList}`);

            // 为每个文件创建下载链接
            files.forEach((file, index) => {
                setTimeout(() => {
                    this.triggerFileDownload(file.url, file.name);
                }, index * 500); // 间隔500ms下载，避免浏览器阻止多个下载
            });

            // 更新状态显示文件列表
            setTimeout(() => {
                this.updateGenerationStatus(`✅ 打包下载完成！共${files.length}个文件已保存到本地目录`, 'success');
            }, files.length * 500 + 1000);

            console.log('✅ 打包下载已启动');
        } catch (error) {
            console.error('❌ 创建打包下载失败:', error);
            this.updateGenerationStatus('打包下载失败', 'error');
        }
    }



    /**
     * 销毁模块
     */
    destroy() {
        // 移除固定的资料清单
        const checklist = document.querySelector('.fixed-task-checklist');
        if (checklist) {
            checklist.remove();
        }

        // 清理事件监听器
        // 这里可以添加具体的清理逻辑

        console.log('🗑️ 价格减免模块已销毁');
    }
}

// 导出模块类
window.PriceReductionModule = PriceReductionModule;

// 全局实例引用，用于重试按钮等功能
window.priceReductionModule = null;
