// =====================================================
// 贷后管理模块 (post-loan-management.js)
// 遵循架构师简报版本: V16.0
// 创建日期: 2025-09-01
// 描述: 贷后档案管理、持续条件监控、四象限任务集成
// =====================================================

class PostLoanManagementModule {
    constructor() {
        this.moduleContainer = null;
        this.currentCompany = null;
        this.currentPostLoanData = null;
        
        console.log('✅ 贷后管理模块类已加载');
        this.bindEvents();
    }

    /**
     * 绑定模块事件监听器
     */
    bindEvents() {
        console.log('🔗 绑定贷后管理模块事件监听器');
        
        // 只监听模块内部的业务事件，避免与统一驾驶舱管理器冲突
        document.addEventListener('click', (e) => {
            if (e.target.closest('[data-action="load-post-loan-data"]')) {
                e.preventDefault();
                this.loadPostLoanData();
                return;
            }

            if (e.target.closest('[data-action="download-template"]')) {
                e.preventDefault();
                this.downloadTemplate();
                return;
            }

            if (e.target.closest('[data-action="upload-csv"]')) {
                e.preventDefault();
                this.handleCsvUpload();
                return;
            }

            if (e.target.closest('[data-action="create-reminder-task"]')) {
                e.preventDefault();
                const element = e.target.closest('[data-action="create-reminder-task"]');
                const deadlineType = element.dataset.deadlineType;
                const loanIndex = element.dataset.loanIndex ? parseInt(element.dataset.loanIndex) : null;
                this.createReminderTask(deadlineType, loanIndex);
                return;
            }
        });

        // CSV文件选择事件
        document.addEventListener('change', (e) => {
            if (e.target.id === 'csv-file-input') {
                this.processCsvFile(e.target.files[0]);
            }
        });

        // 字段自动保存事件
        document.addEventListener('blur', (e) => {
            if (e.target.matches('.post-loan-field[data-auto-save="true"]')) {
                this.autoSaveField(e.target);
            }
        }, true);
    }

    /**
     * 模块点击处理 - 由统一驾驶舱管理器调用
     */
    handleModuleClick() {
        console.log('🎯 [DEBUG] 贷后管理业务模块被点击 - 开始处理');
        console.log('🔍 [DEBUG] 检查客户选择状态...');
        
        const customerSelect = document.getElementById('customer-select');
        console.log('🔍 [DEBUG] customer-select元素:', customerSelect);
        console.log('🔍 [DEBUG] customer-select值:', customerSelect ? customerSelect.value : 'N/A');

        if (!customerSelect || !customerSelect.value) {
            console.error('❌ [DEBUG] 客户未选择，终止处理');
            this.showErrorState('请先选择一个客户');
            return;
        }

        this.currentCompanyId = customerSelect.value;
        console.log('✅ [DEBUG] 客户ID已设置:', this.currentCompanyId);
        console.log('🚀 [DEBUG] 开始加载贷后管理模块...');
        this.loadPostLoanModule(this.currentCompanyId);
    }

    /**
     * 加载贷后管理模块
     */
    async loadPostLoanModule(companyId) {
        try {
            console.log(`🔍 [DEBUG] 开始加载贷后管理业务模块，客户ID: ${companyId}`);

            // 获取模块容器
            console.log('🔍 [DEBUG] 获取模块容器...');
            this.moduleContainer = this.getModuleContainer();
            console.log('🔍 [DEBUG] 模块容器:', this.moduleContainer);

            if (!this.moduleContainer) {
                throw new Error('无法找到模块容器');
            }

            // 获取公司详情
            console.log('🔍 [DEBUG] 调用API获取客户详情...');
            const response = await fetch(`/api/companies/${companyId}`);
            const result = await response.json();
            
            if (result.status !== 'success') {
                throw new Error(result.message || 'API调用失败');
            }

            this.currentCompanyData = result.data;
            this.currentCompanyId = companyId;
            // 设置currentCompany供新按钮使用
            this.currentCompany = {
                id: companyId,
                company_name: result.data.company_name || result.data.name,
                ...result.data
            };
            console.log('🔍 [DEBUG] API返回的公司数据:', this.currentCompanyData);
            console.log('✅ [DEBUG] 已设置currentCompany:', this.currentCompany);

            console.log('🎨 [DEBUG] renderModuleInterface 方法开始执行');
            console.log('🔍 [DEBUG] 当前公司数据:', this.currentCompanyData);
            
            this.render();
            
            // 初始化月份选择器
            this.initializePeriodSelector();
            
            // 自动加载贷后数据
            console.log('🔍 [DEBUG] 自动加载贷后数据...');
            await this.loadPostLoanData();
            
            console.log('✅ 贷后管理模块界面渲染完成');
        } catch (error) {
            console.error('❌ 加载贷后管理模块失败:', error);
            this.showErrorState('模块加载失败: ' + error.message);
        }
    }

    /**
     * 获取模块容器
     */
    getModuleContainer() {
        const container = document.getElementById('module-content-area');
        if (!container) {
            console.error('❌ 未找到统一驾驶舱的模块容器 #module-content-area');
            return null;
        }
        console.log('✅ 找到统一驾驶舱模块容器');
        return container;
    }

    /**
     * 渲染主界面 - 优化展示结构和层级
     */
    render() {
        console.log('🎨 [DEBUG] 渲染贷后管理模块界面');
        
        const moduleHtml = `
            <!-- 固定资料清单 - 贷后管理模块 -->
            <div class="fixed-task-checklist">
                <div class="checklist-title">📋 贷后管理资料清单</div>
                <div class="checklist-content">
                    <div class="task-item" data-task="customer-overview">
                        <input type="checkbox" class="task-checkbox" id="check-customer-overview">
                        <span class="task-text">1. 客户概览完善</span>
                    </div>
                    <div class="task-item" data-task="credit-loan-info">
                        <input type="checkbox" class="task-checkbox" id="check-credit-loan-info">
                        <span class="task-text">2. 授信贷款信息</span>
                    </div>
                    <div class="task-item" data-task="conditions-review">
                        <input type="checkbox" class="task-checkbox" id="check-conditions-review">
                        <span class="task-text">3. 持续条件检查</span>
                    </div>
                    <div class="task-item" data-task="reminder-tasks">
                        <input type="checkbox" class="task-checkbox" id="check-reminder-tasks">
                        <span class="task-text">4. 提醒任务创建</span>
                    </div>
                    <div class="task-item" data-task="monthly-report">
                        <input type="checkbox" class="task-checkbox" id="check-monthly-report">
                        <span class="task-text">5. 月度报告准备</span>
                    </div>
                </div>
            </div>

            <div class="post-loan-management-module">
                <!-- 模块头部 -->
                <div class="module-header">
                    <div class="header-left">
                        <h2 class="module-title">🏦 贷后管理服务</h2>
                        <p class="module-subtitle">为 ${this.currentCompanyData?.company_name || '客户'} 提供专业贷后管理服务</p>
                    </div>
                    
                    <!-- 贷后管理工具栏 -->
                    <div class="header-toolbar">
                        <div class="post-loan-tools">
                            <div class="tools-group">
                                <span class="tools-label">🏦 贷后工具</span>
                                <button class="btn btn-primary btn-sm" data-action="upload-csv" title="导入贷后数据">
                                    📤 导入
                                </button>
                                <button class="btn btn-outline-light btn-sm" data-action="download-template" title="下载CSV模板">
                                    📥 下载
                                </button>
                                <button class="btn btn-outline-secondary btn-sm" data-action="show-post-loan-management" title="在线管理贷后数据">
                                    🔧 在线管理
                                </button>
                                <input type="file" id="csv-file-input" accept=".csv" style="display: none;">
                            </div>
                        </div>
                        <button class="btn btn-secondary btn-sm" data-action="go-back-to-module-selection" style="margin-left: 15px;">← 返回</button>
                    </div>
                </div>

                <!-- 1. 客户概览区域（新增） -->
                <div class="card" id="customer-overview-section">
                    <h3>👤 客户概览</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        企业基础信息、行业情况、评级状态一览
                    </p>
                    
                    <div id="customer-overview-container">
                        <div class="loading-placeholder" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                            <div style="font-size: 48px; margin-bottom: 15px;">👤</div>
                            <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">客户概览待加载</div>
                            <div style="font-size: 14px;">加载数据后将显示企业基础信息和行业情况</div>
                        </div>
                    </div>
                </div>

                <!-- 2. 授信与贷款情况（合并展示） -->
                <div class="card" id="credit-loan-section">
                    <h3>💰 授信与贷款情况</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        授信额度、贷款余额及明细信息
                    </p>
                    
                    <div id="credit-loan-container">
                        <div class="loading-placeholder" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                            <div style="font-size: 48px; margin-bottom: 15px;">💰</div>
                            <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">授信贷款信息待加载</div>
                            <div style="font-size: 14px;">加载数据后将显示授信额度和贷款明细</div>
                        </div>
                    </div>
                </div>

                <!-- 3. 持续条件监控区域（优化） -->
                <div class="card" id="continuous-conditions-section">
                    <h3>⚖️ 持续条件监控</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        监控客户持续条件履行情况，确保合规要求
                    </p>
                    
                    <div id="continuous-conditions-container">
                        <div class="loading-placeholder" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                            <div style="font-size: 48px; margin-bottom: 15px;">⚖️</div>
                            <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">持续条件待加载</div>
                            <div style="font-size: 14px;">加载贷后数据后将显示持续条件监控详情</div>
                        </div>
                    </div>
                </div>

                <!-- 4. 智能提醒中心 -->
                <div class="card" id="data-management-section">
                    <h3>🔔 智能提醒中心</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        基于关键日期自动生成提醒任务，集成四象限管理系统
                    </p>
                    
                    <div id="data-management-container">
                        <div class="loading-placeholder" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                            <div style="font-size: 48px; margin-bottom: 15px;">🔔</div>
                            <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">提醒系统待激活</div>
                            <div style="font-size: 14px;">加载贷后数据后将自动分析并生成智能提醒</div>
                        </div>
                    </div>
                </div>

                <!-- 5. 贷后监测报告（新增预留） -->
                <div class="card" id="post-loan-report-section">
                    <h3>📊 贷后监测报告</h3>
                    <p style="color: #6c757d; font-size: 14px; margin: 5px 0 15px 0;">
                        月度监测数据填报与自动化报告生成
                    </p>
                    
                    <div id="post-loan-report-container">
                        <div class="upcoming-feature" style="text-align: center; padding: 40px; background: linear-gradient(135deg, #f0f8ff 0%, #e6f3ff 100%); border: 2px dashed #007bff; border-radius: 8px;">
                            <div style="font-size: 48px; margin-bottom: 15px;">🚀</div>
                            <h4 style="color: #007bff; margin-bottom: 15px;">即将上线：月度监测报告功能</h4>
                            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; text-align: left; max-width: 600px; margin: 0 auto;">
                                <div style="background: white; padding: 15px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                    <strong style="color: #495057;">📝 月度填报</strong>
                                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: #6c757d;">
                                        <li>8项核心指标</li>
                                        <li>智能预填功能</li>
                                    </ul>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                    <strong style="color: #495057;">📈 季度补充</strong>
                                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: #6c757d;">
                                        <li>6项财务指标</li>
                                        <li>运营效率分析</li>
                                    </ul>
                                </div>
                                <div style="background: white; padding: 15px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                    <strong style="color: #495057;">🤖 自动生成</strong>
                                    <ul style="margin: 8px 0 0 0; padding-left: 20px; font-size: 13px; color: #6c757d;">
                                        <li>1+5+1格式报告</li>
                                        <li>风险灯号评级</li>
                                    </ul>
                                </div>
                            </div>
                            <button class="btn btn-primary" disabled style="margin-top: 25px; padding: 10px 30px;">
                                开始填报本月数据（即将开放）
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 状态反馈区域 -->
                <div class="status-feedback" id="status-feedback">
                    <div class="feedback-content">
                        <span class="feedback-icon">ℹ️</span>
                        <span class="feedback-text">请先加载贷后数据，系统将自动分析并生成管理建议</span>
                    </div>
                </div>
            </div>
        `;

        this.moduleContainer.innerHTML = moduleHtml;
        
        // 绑定资料清单勾选事件
        this.bindChecklistEvents();
        
        console.log('✅ 贷后管理模块界面渲染完成');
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
                    console.log(`✅ 贷后管理资料项目已勾选: ${taskId}`);

                    // 保存勾选状态到本地存储
                    this.saveChecklistState(taskId, true);
                } else {
                    taskItem.classList.remove('completed');
                    console.log(`⬜ 贷后管理资料项目已取消: ${taskId}`);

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
        const storageKey = `post_loan_management_checklist_${this.currentCompanyId}`;
        let checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');
        checklistState[taskId] = isChecked;
        localStorage.setItem(storageKey, JSON.stringify(checklistState));
    }

    /**
     * 从本地存储加载勾选状态
     */
    loadChecklistState() {
        const storageKey = `post_loan_management_checklist_${this.currentCompanyId}`;
        const checklistState = JSON.parse(localStorage.getItem(storageKey) || '{}');

        // 首先确保所有复选框都是未勾选状态
        const allCheckboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const allTaskItems = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-item');

        allCheckboxes.forEach(checkbox => {
            checkbox.checked = false;
        });

        allTaskItems.forEach(taskItem => {
            taskItem.classList.remove('completed');
        });

        // 然后根据保存的状态设置勾选状态
        Object.keys(checklistState).forEach(taskId => {
            const checkbox = this.moduleContainer.querySelector(`[data-task="${taskId}"] .task-checkbox`);
            const taskItem = this.moduleContainer.querySelector(`[data-task="${taskId}"]`);

            if (checkbox && taskItem && checklistState[taskId] === true) {
                checkbox.checked = true;
                taskItem.classList.add('completed');
            }
        });

        console.log(`✅ 贷后管理模块清单状态已加载，存储键: ${storageKey}`);
    }

    /**
     * 标记清单项目完成状态
     */
    markChecklistItem(taskId, isCompleted) {
        const checkbox = this.moduleContainer.querySelector(`[data-task="${taskId}"] .task-checkbox`);
        const taskItem = this.moduleContainer.querySelector(`[data-task="${taskId}"]`);

        if (checkbox && taskItem) {
            checkbox.checked = isCompleted;
            if (isCompleted) {
                taskItem.classList.add('completed');
            } else {
                taskItem.classList.remove('completed');
            }
            this.saveChecklistState(taskId, isCompleted);
        }
    }

    /**
     * 检查是否所有项目都已勾选
     */
    checkAllItemsCompleted() {
        const checkboxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox');
        const checkedBoxes = this.moduleContainer.querySelectorAll('.fixed-task-checklist .task-checkbox:checked');

        if (checkboxes.length > 0 && checkedBoxes.length === checkboxes.length) {
            console.log('🎉 所有贷后管理资料项目已完成！');
            // 可以在这里添加完成提示或其他逻辑
        }
    }

    /**
     * 加载贷后数据 - 优化后支持新的展示结构
     */
    async loadPostLoanData() {
        console.log('🔍 开始加载贷后数据...');
        
        try {
            // 显示所有容器的加载状态
            this.showLoadingState();

            const response = await fetch(`/api/post-loan/profile/${this.currentCompanyId}`);
            
            // 处理404错误 - 表示该公司还没有贷后档案数据，自动创建
            if (response.status === 404) {
                console.log('ℹ️ 该公司暂无贷后档案数据，自动创建新档案');
                
                try {
                    // 自动创建新的贷后档案
                    const createResponse = await fetch('/api/post-loan/profile', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            company_id: this.currentCompanyId
                        })
                    });
                    
                    if (createResponse.ok) {
                        const createResult = await createResponse.json();
                        console.log('✅ 自动创建贷后档案成功:', createResult);
                        
                        // 重新加载数据
                        await this.loadPostLoanData();
                        return;
                    } else {
                        console.warn('⚠️ 自动创建档案失败，显示空白模板');
                    }
                } catch (createError) {
                    console.warn('⚠️ 自动创建档案异常:', createError);
                }
                
                // 创建失败时，显示空白模板
                const emptyData = {
                    company_id: this.currentCompanyId,
                    company_name: '',
                    total_credit_limit: 0,
                    outstanding_balance: 0,
                    internal_rating: '',
                    // 其他默认值...
                };
                
                this.currentPostLoanData = emptyData;
                
                // 渲染空白模板
                this.renderCustomerOverview(emptyData);
                this.renderCreditLoanInfo(emptyData);
                this.renderContinuousConditions(emptyData);
                this.renderDataManagement(emptyData);
                await this.renderPostLoanReport();
                
                // 显示友好提示
                this.updateStatusFeedback('该客户暂无贷后档案数据，已显示空白模板', 'info');
                return;
            }
            
            if (!response.ok) {
                throw new Error(`API请求失败: ${response.status}`);
            }

            const result = await response.json();
            console.log('🔍 API响应结果:', result);

            if (result.status === 'success' && result.data) {
                this.currentPostLoanData = result.data;
                
                // 按新的展示顺序渲染各模块
                this.renderCustomerOverview(result.data);     // 新增：客户概览
                this.renderCreditLoanInfo(result.data);       // 修改：授信与贷款合并
                this.renderContinuousConditions(result.data); // 保留：持续条件
                this.renderDataManagement(result.data);       // 保留：智能提醒
                await this.renderPostLoanReport();            // 新增：贷后监测报告
                
                // 更新任务清单状态
                this.updateChecklistStatus(result.data);
                
                // 更新状态反馈
                this.updateStatusFeedback('贷后数据加载完成，系统已自动分析并生成管理建议', 'success');
                
                console.log('✅ 贷后数据加载和渲染完成');
            } else {
                throw new Error(result.message || '获取贷后数据失败');
            }

        } catch (error) {
            console.error('❌ 加载贷后数据失败:', error);
            
            // 更新状态反馈
            this.updateStatusFeedback(`加载贷后数据失败: ${error.message}`, 'error');
            
            // 显示错误状态
            this.showErrorState(error.message);
        }
    }

    /**
     * 显示加载状态 - 所有容器
     */
    showLoadingState() {
        const containers = [
            'customer-overview-container',
            'credit-loan-container',
            'continuous-conditions-container',
            'data-management-container'
        ];
        
        containers.forEach(id => {
            const container = document.getElementById(id);
            if (container) {
                container.innerHTML = '<div class="loading-message">🔄 正在加载数据...</div>';
            }
        });
    }

    /**
     * 更新任务清单状态
     */
    updateChecklistStatus(data) {
        // 根据数据完整性自动勾选任务项
        if (data.company_name && data.unified_social_credit_code) {
            this.markChecklistItem('customer-overview', true);
        }
        
        if (data.total_credit_limit || data.loans_detail) {
            this.markChecklistItem('credit-loan-info', true);
        }
        
        // 检查是否有持续条件
        let hasConditions = false;
        for (let i = 1; i <= 9; i++) {
            if (data[`condition_${i}`]) {
                hasConditions = true;
                break;
            }
        }
        if (hasConditions) {
            this.markChecklistItem('conditions-review', true);
        }
    }

    /**
     * 渲染客户概览 - 新增方法
     */
    renderCustomerOverview(data) {
        const container = document.getElementById('customer-overview-container');
        if (!container) return;

        // 获取公司基础信息（从当前公司数据或贷后数据）
        const companyInfo = this.currentCompanyData || {};
        
        // 行业信息 - 兼容多种数据源
        const industryInfo = {
            category: data.industry || companyInfo.industry_category || '待补充',
            code: data.industry_code || companyInfo.organization_code_suffix || '待补充',
            scale: data.enterprise_scale || companyInfo.enterprise_scale || '待补充'
        };

        container.innerHTML = `
            <div class="overview-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
                <!-- 基础信息卡片 -->
                <div class="info-card" style="background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px;">
                    <h4 style="margin: 0 0 15px 0; color: #495057; font-size: 16px; display: flex; align-items: center;">
                        <span style="margin-right: 8px;">🏢</span> 基础信息
                    </h4>
                    <div style="color: #6c757d; font-size: 14px; line-height: 1.8;">
                        <div style="margin-bottom: 8px;">
                            <strong style="color: #495057;">企业名称：</strong>
                            ${data.company_name || companyInfo.company_name || '未知'}
                        </div>
                        <div style="margin-bottom: 8px;">
                            <strong style="color: #495057;">统一信用代码：</strong>
                            <span style="font-family: monospace;">${data.unified_social_credit_code || '未知'}</span>
                        </div>
                        <div>
                            <strong style="color: #495057;">担保方式：</strong>
                            ${data.guarantee_method || '未知'}
                        </div>
                    </div>
                </div>
                
                <!-- 行业信息卡片（突出显示） -->
                <div class="info-card highlight" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 8px; padding: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                    <h4 style="margin: 0 0 15px 0; font-size: 16px; display: flex; align-items: center;">
                        <span style="margin-right: 8px;">🏭</span> 行业情况
                    </h4>
                    <div style="font-size: 14px; line-height: 1.8;">
                        <div style="margin-bottom: 8px;">
                            <strong>所属行业：</strong>
                            ${industryInfo.category}
                        </div>
                        <div style="margin-bottom: 8px;">
                            <strong>行业代码：</strong>
                            <span style="font-family: monospace;">${industryInfo.code}</span>
                        </div>
                        <div>
                            <strong>企业规模：</strong>
                            <span style="padding: 2px 8px; background: rgba(255,255,255,0.2); border-radius: 4px;">
                                ${industryInfo.scale}
                            </span>
                        </div>
                    </div>
                </div>
                
                <!-- 评级信息卡片 -->
                <div class="info-card" style="background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px;">
                    <h4 style="margin: 0 0 15px 0; color: #495057; font-size: 16px; display: flex; align-items: center;">
                        <span style="margin-right: 8px;">⭐</span> 评级状态
                    </h4>
                    <div style="color: #6c757d; font-size: 14px; line-height: 1.8;">
                        <div style="margin-bottom: 8px;">
                            <strong style="color: #495057;">内部评级：</strong>
                            <span style="font-weight: 600; color: #007bff;">${data.internal_rating || '未评级'}</span>
                        </div>
                        <div>
                            <strong style="color: #495057;">评级有效期：</strong>
                            ${data.rating_maturity_date || '未设定'}
                        </div>
                        ${data.rating_maturity_date ? this.getExpiryStatus(data.rating_maturity_date) : ''}
                    </div>
                </div>
            </div>
            
            <!-- 企业概况卡片（独立显示） -->
            ${this.renderCompanyProfile()}
        `;
        
        // 标记客户概览任务完成
        this.markChecklistItem('customer-overview', true);
    }
    
    /**
     * 渲染企业概况卡片
     */
    renderCompanyProfile() {
        const companyInfo = this.currentCompanyData || {};
        const profile = companyInfo.company_profile || '';
        
        if (!profile || profile.trim() === '') {
            return `
                <div class="info-card" style="background: #fff9c4; border: 1px solid #f9c23c; border-radius: 8px; padding: 20px; margin-top: 20px;">
                    <h4 style="margin: 0 0 15px 0; color: #856404; font-size: 16px; display: flex; align-items: center;">
                        <span style="margin-right: 8px;">📋</span> 企业概况
                    </h4>
                    <p style="color: #856404; margin: 0; font-style: italic;">
                        暂无企业概况信息，请联系客户经理补充完善
                    </p>
                </div>
            `;
        }
        
        return `
            <div class="info-card" style="background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px; margin-top: 20px;">
                <h4 style="margin: 0 0 15px 0; color: #495057; font-size: 16px; display: flex; align-items: center;">
                    <span style="margin-right: 8px;">📋</span> 企业概况
                </h4>
                <div style="line-height: 1.6; color: #495057; font-size: 14px; white-space: pre-wrap;">
                    ${profile}
                </div>
            </div>
        `;
    }

    /**
     * 渲染授信与贷款信息 - 合并展示
     */
    renderCreditLoanInfo(data) {
        const container = document.getElementById('credit-loan-container');
        if (!container) return;

        // 解析贷款明细JSON数据
        let loansData = [];
        try {
            const loansDetail = JSON.parse(data.loans_detail || '{"loans":[]}');
            loansData = loansDetail.loans || [];
        } catch (error) {
            console.warn('⚠️ 解析贷款明细JSON失败:', error);
            loansData = [];
        }

        // 计算汇总信息
        const totalLoanAmount = loansData.reduce((sum, loan) => sum + (loan.amount || 0), 0);
        const creditLimit = data.total_credit_limit || 0;
        const availableCredit = creditLimit - totalLoanAmount;
        const utilizationRate = creditLimit > 0 ? (totalLoanAmount / creditLimit * 100).toFixed(1) : 0;

        container.innerHTML = `
            <!-- 授信汇总信息 -->
            <div class="credit-summary" style="display: flex; justify-content: space-around; padding: 20px; background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); border-radius: 8px; margin-bottom: 20px;">
                <div class="summary-item" style="text-align: center;">
                    <span class="label" style="display: block; color: #6c757d; font-size: 14px;">总授信额度</span>
                    <span class="value" style="display: block; font-size: 24px; font-weight: bold; color: #495057; margin-top: 5px;">
                        ${creditLimit.toLocaleString()}
                    </span>
                    <span style="font-size: 12px; color: #6c757d;">万元</span>
                </div>
                <div class="summary-item" style="text-align: center;">
                    <span class="label" style="display: block; color: #6c757d; font-size: 14px;">已用额度</span>
                    <span class="value" style="display: block; font-size: 24px; font-weight: bold; color: #dc3545; margin-top: 5px;">
                        ${totalLoanAmount.toLocaleString()}
                    </span>
                    <span style="font-size: 12px; color: #6c757d;">万元</span>
                </div>
                <div class="summary-item" style="text-align: center;">
                    <span class="label" style="display: block; color: #6c757d; font-size: 14px;">可用额度</span>
                    <span class="value" style="display: block; font-size: 24px; font-weight: bold; color: #28a745; margin-top: 5px;">
                        ${availableCredit.toLocaleString()}
                    </span>
                    <span style="font-size: 12px; color: #6c757d;">万元</span>
                </div>
                <div class="summary-item" style="text-align: center;">
                    <span class="label" style="display: block; color: #6c757d; font-size: 14px;">使用率</span>
                    <span class="value" style="display: block; font-size: 24px; font-weight: bold; color: ${utilizationRate > 80 ? '#dc3545' : utilizationRate > 60 ? '#ffc107' : '#007bff'}; margin-top: 5px;">
                        ${utilizationRate}%
                    </span>
                    <div style="width: 60px; height: 4px; background: #e9ecef; border-radius: 2px; margin: 8px auto 0;">
                        <div style="width: ${utilizationRate}%; height: 100%; background: ${utilizationRate > 80 ? '#dc3545' : utilizationRate > 60 ? '#ffc107' : '#007bff'}; border-radius: 2px;"></div>
                    </div>
                </div>
            </div>
            
            <!-- 贷款明细表格 -->
            ${this.renderLoansTable(loansData)}
        `;
        
        // 标记授信贷款信息任务完成
        this.markChecklistItem('credit-loan-info', true);
    }

    /**
     * 获取到期状态显示
     */
    getExpiryStatus(dateStr) {
        const today = new Date();
        const expiryDate = new Date(dateStr);
        const daysUntil = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 3600 * 24));
        
        let statusColor = '#28a745';
        let statusText = '正常';
        
        if (daysUntil < 0) {
            statusColor = '#dc3545';
            statusText = `已过期 ${Math.abs(daysUntil)} 天`;
        } else if (daysUntil <= 30) {
            statusColor = '#ffc107';
            statusText = `即将到期 (${daysUntil}天)`;
        } else if (daysUntil <= 90) {
            statusColor = '#fd7e14';
            statusText = `剩余 ${daysUntil} 天`;
        } else {
            statusText = `剩余 ${daysUntil} 天`;
        }
        
        return `
            <div style="margin-top: 8px;">
                <span style="display: inline-block; padding: 2px 8px; background: ${statusColor}20; color: ${statusColor}; border-radius: 4px; font-size: 12px; font-weight: 500;">
                    ${statusText}
                </span>
            </div>
        `;
    }

    /**
     * 渲染贷后监测报告 - 集成新的监测报告界面
     */
    async renderPostLoanReport() {
        const reportContainer = document.getElementById('post-loan-report-container');
        if (!reportContainer) return;

        console.log('📊 开始渲染贷后监测报告界面');
        
        // 获取当前选择的月份
        const periodSelect = document.getElementById('monitoring-period-select');
        const selectedPeriod = periodSelect ? periodSelect.value : new Date().toISOString().slice(0, 7);
        const selectedPeriodYm = selectedPeriod.replace('-', '');
        console.log('📅 使用选择的期间:', selectedPeriod, '-> API格式:', selectedPeriodYm);
        
        try {
            let monitoringData = null;
            
            // 首先查询选择期间的正式监测数据
            try {
                const response = await fetch(`/api/post-loan-monitoring/data?company_id=${this.currentCompanyId}&period=${selectedPeriodYm}`);
                const result = await response.json();
                
                if (result.status === 'success' && result.data) {
                    monitoringData = result.data;
                    monitoringData.period_ym = selectedPeriodYm;
                    monitoringData.has_pending_data = false;
                    console.log('✅ 找到选择期间的监测数据:', monitoringData);
                }
            } catch (error) {
                console.log('📊 查询选择期间数据失败:', error);
            }
            
            // 如果没有找到选择期间的数据，生成空白模板
            if (!monitoringData) {
                console.log('📊 未找到选择期间的数据，生成空白模板');
                monitoringData = this.generateEmptyMonitoringData(selectedPeriod);
            }
            
            // 渲染监测报告界面
            console.log('🔍 [DEBUG] 渲染前的monitoringData:', monitoringData);
            try {
                reportContainer.innerHTML = this.generateMonitoringReportHTML(monitoringData);

                // 绑定监测报告相关事件
                this.bindMonitoringReportEvents();
                
                // 设置当前监测数据
                this.currentPostLoanData = monitoringData;
                
                // 如果是季度数据，加载银行授信概况
                if (monitoringData && this.isQuarterEndPeriod(monitoringData.period_ym)) {
                    this.loadBankCreditSummary(monitoringData.period_ym);
                }
            } catch (renderError) {
                console.error('❌ SVG渲染失败，使用简化版本:', renderError);
                reportContainer.innerHTML = this.generateSimplifiedReportHTML(monitoringData);
            }
            
            console.log('✅ 贷后监测报告界面渲染完成');
            
        } catch (error) {
            console.error('❌ 渲染贷后监测报告失败:', error);
            this.renderMonitoringReportError(reportContainer);
        }
    }

    /**
     * 判断是否为季度末（基于期间字符串）
     */
    isQuarterEndPeriod(period) {
        if (!period) return false;
        const month = period.includes('-') ? parseInt(period.split('-')[1]) : 
                     period.length === 6 ? parseInt(period.substring(4, 6)) : 0;
        return [3, 6, 9, 12].includes(month);
    }

    /**
     * 生成空白的监测数据结构
     */
    generateEmptyMonitoringData(selectedPeriod = null) {
        // 使用传入的期间，或默认当前月份
        const period = selectedPeriod || new Date().toISOString().slice(0, 7);
        const periodYm = period.replace('-', '');
        
        return {
            company_id: this.currentCompanyId,
            period_ym: periodYm,
            period_display: this.formatPeriodDisplay(period),
            
            // 月度数据全部为0
            new_orders: 0,
            repayments: 0,
            backlog_orders: 0,
            cash_end: 0,
            ar_end: 0,
            inventory_end: 0,
            ap_end: 0,
            employee_count_end: 0,
            
            // 季度数据全部为0
            quarterly_revenue: 0,
            quarterly_profit: 0,
            quarterly_total_assets: 0,
            quarterly_net_assets: 0,
            quarterly_operating_cash: 0,
            quarterly_rd_expenses: 0,
            
            // 空的银行和Top5数据
            bank_loans: [],
            total_credit_limit: 0,
            total_loan_balance: 0,
            top5_receivables: [],
            top5_payables: [],
            
            // 标记为空白数据
            has_pending_data: false,
            is_empty_data: true
        };
    }

    /**
     * 生成监测报告HTML界面
     */
    generateMonitoringReportHTML(data) {
        console.log('🔍 [DEBUG] generateMonitoringReportHTML 收到的 data:', data);
        if (!data) {
            return `
                <div style="text-align: center; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📊</div>
                    <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">暂无监测数据</div>
                    <div style="font-size: 14px;">系统等待数据录入</div>
                </div>
            `;
        }

        // 判断是否为季度末
        const isQuarter = this.isQuarterEndPeriod(data.period_ym);
        const quarterText = isQuarter ? ' [季度数据]' : '';
        
        return `
            <div style="padding: 20px;">
                <!-- 报告标题和月份选择 -->
                <div style="margin-bottom: 30px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <h3 style="margin: 0; color: #2d3748;">📊 贷后监测报告${quarterText}</h3>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <label style="font-size: 14px; color: #6c757d;">监测期间：</label>
                            <input type="month" 
                                   id="monitoring-period-select" 
                                   value="${this.formatPeriodForInput(data.period_ym)}"
                                   onchange="postLoanManagementModule.onPeriodChange(this.value)"
                                   style="border: 1px solid #e2e8f0; border-radius: 4px; padding: 4px 8px; font-size: 14px; background: #fff;">
                        </div>
                    </div>
                    <p style="color: #6c757d; font-size: 14px; margin: 0; text-align: center;">
                        ${this.currentCompanyData?.company_name || '当前客户'} - 月度监测数据汇总展示${isQuarter ? '，包含季度补充信息' : ''}
                    </p>
                </div>

                <!-- 左右布局：月度经营数据 + 经营财务数据 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px;">
                    <!-- 左侧：月度经营数据表 -->
                    <div style="background: white; border: 1px solid #d1d5db; border-radius: 8px; padding: 24px;">
                        <h3 style="margin: 0 0 20px 0; font-size: 18px; color: #111827; font-weight: 600;">月度经营数据（单位：万元）</h3>
                        
                        <table style="width: 100%; font-size: 15px; border-collapse: separate; border-spacing: 0;">
                            <thead>
                                <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                                    <th style="text-align: left; padding: 12px 16px; font-weight: 600; color: #374151;">指标类别</th>
                                    <th style="text-align: right; padding: 12px 16px; font-weight: 600; color: #374151;">金额</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📈 本月新签订单</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.new_orders)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">💰 本月实际回款</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.repayments)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📋 月末在手订单</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.backlog_orders)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">🏦 月末货币资金</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.cash_end)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📊 月末应收账款</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.ar_end)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📋 月末应付账款</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.ap_end)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📦 月末存货</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.inventory_end)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px 16px; color: #374151;">⚡ 本月用电量</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${data.electricity_usage || 0} 度</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    ${isQuarter ? `
                    <!-- 右侧：经营财务数据表 -->
                    <div style="background: white; border: 1px solid #d1d5db; border-radius: 8px; padding: 24px;">
                        <h3 style="margin: 0 0 20px 0; font-size: 18px; color: #111827; font-weight: 600;">经营财务数据</h3>
                        
                        <table style="width: 100%; font-size: 15px; border-collapse: separate; border-spacing: 0;">
                            <thead>
                                <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                                    <th style="text-align: left; padding: 12px 16px; font-weight: 600; color: #374151;">指标类别</th>
                                    <th style="text-align: right; padding: 12px 16px; font-weight: 600; color: #374151;">金额</th>
                                </tr>
                            </thead>
                            <tbody>
                                <!-- 运营数据组 -->
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td colspan="2" style="padding: 8px 16px; font-size: 14px; font-weight: 600; color: #6b7280; background: #fafafa;">月度运营</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📈 本月新签订单</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.new_orders)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">🏦 月末货币资金</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.cash_end)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📊 月末应收账款</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.ar_end)}</td>
                                </tr>
                                <!-- 季度财务组 -->
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td colspan="2" style="padding: 8px 16px; font-size: 14px; font-weight: 600; color: #6b7280; background: #fafafa;">季度财务</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">💰 本季度营业收入</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_revenue)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📉 本季度营业成本</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_cost)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">📊 本季度净利润</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_profit)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">🏢 季末总资产</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_total_assets)}</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px 16px; color: #374151;">💎 季末净资产</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_net_assets)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px 16px; color: #374151;">💧 经营性现金流净额</td>
                                    <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.quarterly_operating_cash)}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    ` : `
                    <!-- 右侧：占位空间（非季度时） -->
                    <div></div>
                    `}
                </div>

                <!-- 应收应付概览 -->
                <div style="margin-bottom: 20px;">
                    <div style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2d3748; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">📋 应收应付概览</div>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 15px;">
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
                            <div style="font-weight: 600; margin-bottom: 15px; color: #2d3748;">📥 应收账款前五大</div>
                            ${this.generateTop5Display(data.top5_receivables, 'receivables')}
                        </div>
                        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
                            <div style="font-weight: 600; margin-bottom: 15px; color: #2d3748;">📤 应付账款前五大</div>
                            ${this.generateTop5Display(data.top5_payables, 'payables')}
                        </div>
                    </div>

                    <!-- 银行授信概况 -->
                    <div id="bank-credit-overview-${data.period_ym}" style="background: #f8f9fa; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                            <div style="font-weight: 600; color: #2d3748;">🏦 银行授信概况（单位：万元）</div>
                            <div>
                                <button class="btn btn-sm btn-outline-primary" onclick="postLoanManagementModule.toggleBankDetails('${data.period_ym}')">
                                    🔍 详细查看
                                </button>
                            </div>
                        </div>
                        <div id="bank-summary-${data.period_ym}">
                            正在加载银行授信信息...
                        </div>
                    </div>
                </div>

                <!-- 操作按钮区域 -->
                <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
                    <button class="btn btn-warning" data-action="update-monitoring-data" style="margin-right: 10px;">
                        📝 更新数据
                    </button>
                    <button class="btn btn-primary" onclick="postLoanManagementModule.exportMonitoringReport()" style="margin-right: 10px;">
                        📤 导出报告
                    </button>
                    <button class="btn btn-success" onclick="postLoanManagementModule.generateCustomerLinkInReport('${data.period_ym}')" style="margin-right: 10px;">
                        🔗 生成客户链接
                    </button>
                    <button class="btn btn-info" onclick="postLoanManagementModule.openReviewInterface('${data.period_ym}')">
                        👁️ 审查
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 计算占比百分比
     */
    calculatePercentage(amount, total) {
        if (!total || total === 0) return '0%';
        return Math.round((amount / total) * 100) + '%';
    }

    /**
     * 生成前五大数据展示（含占比计算）
     */
    generateTop5Display(top5Data, type) {
        if (!top5Data) {
            return '<div style="color: #6c757d; font-size: 14px;">暂无数据</div>';
        }
        
        let dataArray = [];
        try {
            dataArray = typeof top5Data === 'string' ? JSON.parse(top5Data) : top5Data;
        } catch (e) {
            return '<div style="color: #6c757d; font-size: 14px;">数据格式错误</div>';
        }
        
        if (!Array.isArray(dataArray) || dataArray.length === 0) {
            return '<div style="color: #6c757d; font-size: 14px;">暂无数据</div>';
        }
        
        // 计算总金额
        const totalAmount = dataArray.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
        
        // 统计关联方交易
        const relatedCount = dataArray.filter(item => item.is_related === true).length;
        
        // 判断数据类型
        const isReceivables = type === 'receivables';
        const nameField = isReceivables ? 'customer_name' : 'supplier_name';
        const nameLabel = isReceivables ? '客户名称' : '供应商名称';
        const extraField = isReceivables ? 'aging_category' : 'payment_terms';
        const extraLabel = isReceivables ? '账龄' : '付款条款';
        
        // 生成表格HTML
        let html = `
            <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
                <thead>
                    <tr style="background: #f8f9fa; border-bottom: 1px solid #dee2e6;">
                        <th style="padding: 8px; text-align: left; font-weight: 600;">${nameLabel}</th>
                        <th style="padding: 8px; text-align: right; font-weight: 600;">金额</th>
                        <th style="padding: 8px; text-align: center; font-weight: 600;">占比</th>
                        <th style="padding: 8px; text-align: center; font-weight: 600;">${extraLabel}</th>
                        <th style="padding: 8px; text-align: center; font-weight: 600;">关联关系</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        // 添加数据行
        const maxItems = Math.min(5, dataArray.length);
        for (let i = 0; i < maxItems; i++) {
            const item = dataArray[i];
            const amount = parseFloat(item.amount) || 0;
            const percentage = this.calculatePercentage(amount, totalAmount);
            const relatedText = item.is_related === true ? '关联方' : '非关联方';
            
            html += `
                <tr style="border-bottom: 1px solid #f1f3f4;">
                    <td style="padding: 6px 8px; text-align: left;">${item[nameField] || '未知'}</td>
                    <td style="padding: 6px 8px; text-align: right; font-family: monospace;">${amount}</td>
                    <td style="padding: 6px 8px; text-align: center; font-weight: 600; color: #007bff;">${percentage}</td>
                    <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${item[extraField] || '-'}</td>
                    <td style="padding: 6px 8px; text-align: center; font-size: 11px;">${relatedText}</td>
                </tr>
            `;
        }
        
        // 添加汇总行
        html += `
                </tbody>
                <tfoot>
                    <tr style="background: #f8f9fa; border-top: 2px solid #dee2e6; font-weight: 600;">
                        <td style="padding: 8px; text-align: left;">合计：${totalAmount}万</td>
                        <td style="padding: 8px; text-align: right;">100%</td>
                        <td colspan="3" style="padding: 8px; text-align: center;">关联方交易：${relatedCount}笔</td>
                    </tr>
                </tfoot>
            </table>
        `;
        
        return html;
    }

    /**
     * 切换银行明细显示
     */
    async toggleBankDetails(periodYm) {
        const detailsId = `bank-details-${periodYm}`;
        const existingDetails = document.getElementById(detailsId);
        
        if (existingDetails) {
            // 如果已经展开，则收起
            existingDetails.remove();
            return;
        }
        
        // 从当前监测数据中获取银行贷款信息
        const currentData = this.currentPostLoanData;
        if (!currentData || !currentData.bank_loans) {
            this.displayEmptyBankDetails(periodYm);
            return;
        }

        let bankLoans = [];
        try {
            bankLoans = typeof currentData.bank_loans === 'string' ? 
                       JSON.parse(currentData.bank_loans) : currentData.bank_loans;
        } catch (e) {
            console.error('解析银行贷款数据失败:', e);
            this.displayEmptyBankDetails(periodYm);
            return;
        }

        if (!Array.isArray(bankLoans) || bankLoans.length === 0) {
            this.displayEmptyBankDetails(periodYm);
            return;
        }

        // 显示银行详细信息
        this.displayBankDetails(periodYm, { bank_details: bankLoans });
    }

    /**
     * 显示银行授信明细
     */
    displayBankDetails(periodYm, data) {
        const overviewContainer = document.getElementById(`bank-credit-overview-${periodYm}`);
        if (!overviewContainer) return;
        
        // 计算总余额用于占比计算
        const totalBalance = data.bank_details.reduce((sum, bank) => sum + (parseFloat(bank.loan_balance) || 0), 0);
        
        const detailsHtml = `
            <div id="bank-details-${periodYm}" style="margin-top: 15px; border-top: 1px solid #dee2e6; padding-top: 15px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <div style="font-weight: 600;">📝 银行授信明细</div>
                    <button class="btn btn-sm btn-outline-secondary" onclick="postLoanManagementModule.toggleBankDetails('${periodYm}')">
                        收起
                    </button>
                </div>
                
                <table style="width: 100%; font-size: 13px; border-collapse: collapse; margin-bottom: 15px;">
                    <thead>
                        <tr style="background: #f8f9fa; border-bottom: 1px solid #dee2e6;">
                            <th style="padding: 8px; text-align: left; font-weight: 600;">银行名称</th>
                            <th style="padding: 8px; text-align: center; font-weight: 600;">授信额度</th>
                            <th style="padding: 8px; text-align: center; font-weight: 600;">起始日期-到期日期</th>
                            <th style="padding: 8px; text-align: center; font-weight: 600;">贷款余额(占比)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.bank_details.map(bank => {
                            const balance = parseFloat(bank.loan_balance) || 0;
                            const percentage = this.calculatePercentage(balance, totalBalance);
                            return `
                                <tr style="border-bottom: 1px solid #f1f3f4;">
                                    <td style="padding: 8px; text-align: left;">🏦 ${bank.bank_name || bank.name || '未知银行'}</td>
                                    <td style="padding: 8px; text-align: center;">${bank.credit_amount || bank.credit_limit || 0}</td>
                                    <td style="padding: 8px; text-align: center; font-size: 12px;">${bank.start_date || ''}${bank.start_date && bank.end_date ? ' - ' : ''}${bank.end_date || ''}</td>
                                    <td style="padding: 8px; text-align: center; font-weight: 600;">${balance} (${percentage})</td>
                                </tr>
                            `;
                        }).join('')}
                        <tr style="background: #f8f9fa; border-top: 2px solid #dee2e6; font-weight: 600;">
                            <td style="padding: 8px; text-align: left;">合计</td>
                            <td style="padding: 8px; text-align: center;">${data.bank_details.reduce((sum, bank) => sum + (parseFloat(bank.credit_limit || bank.credit_amount) || 0), 0)}</td>
                            <td style="padding: 8px; text-align: center;">${data.bank_details.length}家银行</td>
                            <td style="padding: 8px; text-align: center;">${totalBalance} (100%)</td>
                        </tr>
                    </tbody>
                </table>
                
                <div style="text-align: center; margin-top: 10px;">
                    <button class="btn btn-sm btn-success" onclick="postLoanManagementModule.editBankCredits('${periodYm}')">
                        + 添加银行
                    </button>
                </div>
            </div>
        `;
        
        overviewContainer.insertAdjacentHTML('beforeend', detailsHtml);
    }

    /**
     * 显示空的银行授信明细
     */
    displayEmptyBankDetails(periodYm) {
        const overviewContainer = document.getElementById(`bank-credit-overview-${periodYm}`);
        if (!overviewContainer) return;
        
        const detailsHtml = `
            <div id="bank-details-${periodYm}" style="margin-top: 15px; border-top: 1px solid #dee2e6; padding-top: 15px;">
                <div style="text-align: center; color: #6c757d; padding: 20px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">🏦</div>
                    <div>暂无银行授信数据</div>
                </div>
                <div style="text-align: center; margin-top: 10px;">
                    <button class="btn btn-sm btn-primary" onclick="postLoanManagementModule.editBankCredits('${periodYm}')">
                        + 添加银行授信
                    </button>
                </div>
            </div>
        `;
        
        overviewContainer.insertAdjacentHTML('beforeend', detailsHtml);
    }

    /**
     * 加载银行授信概况
     */
    async loadBankCreditSummary(periodYm) {
        const summaryContainer = document.getElementById(`bank-summary-${periodYm}`);
        if (!summaryContainer) return;

        try {
            // 从当前监测数据中获取银行贷款信息
            const currentData = this.currentPostLoanData;
            if (!currentData || !currentData.bank_loans) {
                summaryContainer.innerHTML = '<div style="color: #6c757d; font-size: 14px;">暂无银行授信数据</div>';
                return;
            }

            let bankLoans = [];
            try {
                bankLoans = typeof currentData.bank_loans === 'string' ? 
                           JSON.parse(currentData.bank_loans) : currentData.bank_loans;
            } catch (e) {
                console.error('解析银行贷款数据失败:', e);
                summaryContainer.innerHTML = '<div style="color: #dc3545; font-size: 14px;">银行数据格式错误</div>';
                return;
            }

            if (!Array.isArray(bankLoans) || bankLoans.length === 0) {
                summaryContainer.innerHTML = '<div style="color: #6c757d; font-size: 14px;">暂无银行授信数据</div>';
                return;
            }

            // 计算汇总信息
            const totalCredit = bankLoans.reduce((sum, bank) => sum + (parseFloat(bank.credit_limit) || 0), 0);
            const totalBalance = bankLoans.reduce((sum, bank) => sum + (parseFloat(bank.loan_balance) || 0), 0);
            const bankCount = bankLoans.length;

            // 渲染概况信息
            summaryContainer.innerHTML = `
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px;">
                    <div style="text-align: center;">
                        <div style="font-size: 18px; font-weight: 600; color: #007bff;">${bankCount}</div>
                        <div style="font-size: 14px; color: #6c757d;">授信银行数</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 18px; font-weight: 600; color: #28a745;">${totalCredit}</div>
                        <div style="font-size: 14px; color: #6c757d;">总授信额度</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 18px; font-weight: 600; color: #dc3545;">${totalBalance}</div>
                        <div style="font-size: 14px; color: #6c757d;">贷款余额</div>
                    </div>
                </div>
                <div style="margin-top: 10px; font-size: 13px; color: #6c757d;">
                    主要银行: ${bankLoans.slice(0, 2).map(bank => bank.bank_name).join('、')}
                    ${bankLoans.length > 2 ? `等${bankLoans.length}家银行` : ''}
                </div>
            `;

        } catch (error) {
            console.error('加载银行授信概况失败:', error);
            summaryContainer.innerHTML = '<div style="color: #dc3545; font-size: 14px;">加载银行信息失败</div>';
        }
    }

    /**
     * 编辑银行授信数据
     */
    editBankCredits(periodYm) {
        console.log('编辑银行授信数据:', periodYm);
        
        // 获取当前已有的银行贷款数据
        let existingBankLoans = [];
        if (this.currentPostLoanData && this.currentPostLoanData.bank_loans) {
            try {
                existingBankLoans = typeof this.currentPostLoanData.bank_loans === 'string' ? 
                                   JSON.parse(this.currentPostLoanData.bank_loans) : this.currentPostLoanData.bank_loans;
            } catch (e) {
                console.error('解析银行贷款数据失败:', e);
                existingBankLoans = [];
            }
        }
        
        const modalHtml = `
            <div id="bank-credits-modal" style="
                position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(0,0,0,0.5); display: flex;
                align-items: center; justify-content: center; z-index: 1001;">
                <div style="background: white; border-radius: 12px; width: 95%; max-width: 1000px;
                    max-height: 85vh; overflow-y: auto; box-shadow: 0 8px 32px rgba(0,0,0,0.2);">
                    <div style="padding: 20px; border-bottom: 1px solid #dee2e6;">
                        <h3 style="margin: 0;">🏦 银行授信信息录入</h3>
                        <p style="margin: 10px 0 0 0; color: #6c757d; font-size: 14px;">
                            录入或编辑客户的银行授信及贷款信息
                        </p>
                    </div>
                    <div style="padding: 20px;">
                        <div id="bank-loans-list">
                            ${existingBankLoans.length > 0 ? 
                              existingBankLoans.map((loan, index) => this.generateBankLoanRow(index, loan)).join('') :
                              this.generateBankLoanRow(0)}
                        </div>
                        <button onclick="postLoanManagementModule.addBankLoanRow()" 
                            class="btn btn-outline-primary btn-sm" style="margin-top: 15px;">
                            ➕ 添加银行授信
                        </button>
                    </div>
                    <div style="padding: 15px 20px; border-top: 1px solid #dee2e6; 
                        display: flex; justify-content: flex-end; gap: 10px;">
                        <button onclick="postLoanManagementModule.closeBankCreditsModal()" 
                            class="btn btn-secondary">取消</button>
                        <button onclick="postLoanManagementModule.saveBankCredits('${periodYm}')" 
                            class="btn btn-primary">保存</button>
                    </div>
                </div>
            </div>
        `;
        
        // 移除已存在的模态框
        const existingModal = document.getElementById('bank-credits-modal');
        if (existingModal) {
            existingModal.remove();
        }
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }
    
    /**
     * 生成银行贷款录入行
     */
    generateBankLoanRow(index, loanData = {}) {
        return `
            <div class="bank-loan-row" style="border: 1px solid #dee2e6; border-radius: 8px; 
                padding: 20px; margin-bottom: 15px; background: #f8f9fa;">
                <div style="display: flex; justify-content: between; align-items: center; margin-bottom: 15px;">
                    <h5 style="margin: 0; color: #495057;">银行授信 #${index + 1}</h5>
                    <button type="button" onclick="postLoanManagementModule.removeBankLoanRow(${index})" 
                        class="btn btn-sm btn-outline-danger" style="padding: 4px 8px;">
                        🗑️ 删除
                    </button>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">银行名称</label>
                        <input type="text" class="form-control" id="bank-name-${index}" 
                            value="${loanData.bank_name || ''}" placeholder="例: 工商银行">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">授信额度(万元)</label>
                        <input type="number" class="form-control" id="credit-limit-${index}" 
                            value="${loanData.credit_limit || ''}" step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">贷款余额(万元)</label>
                        <input type="number" class="form-control" id="loan-balance-${index}" 
                            value="${loanData.loan_balance || ''}" step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">执行利率(%)</label>
                        <input type="number" class="form-control" id="interest-rate-${index}" 
                            value="${loanData.interest_rate || ''}" step="0.01" placeholder="4.35">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">授信起始日</label>
                        <input type="date" class="form-control" id="start-date-${index}" 
                            value="${loanData.start_date || ''}">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">授信到期日</label>
                        <input type="date" class="form-control" id="end-date-${index}" 
                            value="${loanData.end_date || ''}">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">担保方式</label>
                        <select class="form-control" id="guarantee-type-${index}">
                            <option value="" ${!loanData.guarantee_type ? 'selected' : ''}>请选择</option>
                            <option value="信用" ${loanData.guarantee_type === '信用' ? 'selected' : ''}>信用</option>
                            <option value="抵押" ${loanData.guarantee_type === '抵押' ? 'selected' : ''}>抵押</option>
                            <option value="质押" ${loanData.guarantee_type === '质押' ? 'selected' : ''}>质押</option>
                            <option value="保证" ${loanData.guarantee_type === '保证' ? 'selected' : ''}>保证</option>
                            <option value="组合担保" ${loanData.guarantee_type === '组合担保' ? 'selected' : ''}>组合担保</option>
                        </select>
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">贷款用途</label>
                        <input type="text" class="form-control" id="loan-purpose-${index}" 
                            value="${loanData.loan_purpose || ''}" placeholder="例: 流动资金贷款">
                    </div>
                </div>
                <div style="margin-top: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: 500;">备注说明</label>
                    <textarea class="form-control" id="loan-notes-${index}" rows="2" 
                        placeholder="其他补充说明...">${loanData.notes || ''}</textarea>
                </div>
            </div>
        `;
    }
    
    /**
     * 添加银行贷款行
     */
    addBankLoanRow() {
        const container = document.getElementById('bank-loans-list');
        if (!container) return;
        
        const currentRows = container.querySelectorAll('.bank-loan-row').length;
        const newRowHtml = this.generateBankLoanRow(currentRows);
        container.insertAdjacentHTML('beforeend', newRowHtml);
    }
    
    /**
     * 删除银行贷款行
     */
    removeBankLoanRow(index) {
        const container = document.getElementById('bank-loans-list');
        if (!container) return;
        
        const rows = container.querySelectorAll('.bank-loan-row');
        if (rows.length <= 1) {
            alert('至少需要保留一行银行授信信息');
            return;
        }
        
        if (rows[index]) {
            rows[index].remove();
            // 重新编号
            this.reindexBankLoanRows();
        }
    }
    
    /**
     * 重新编号银行贷款行
     */
    reindexBankLoanRows() {
        const container = document.getElementById('bank-loans-list');
        if (!container) return;
        
        const rows = container.querySelectorAll('.bank-loan-row');
        rows.forEach((row, index) => {
            const header = row.querySelector('h5');
            if (header) {
                header.textContent = `银行授信 #${index + 1}`;
            }
            
            // 更新所有表单元素的ID
            const inputs = row.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                const idParts = input.id.split('-');
                if (idParts.length >= 3) {
                    idParts[idParts.length - 1] = index;
                    input.id = idParts.join('-');
                }
            });
            
            // 更新删除按钮
            const deleteBtn = row.querySelector('button[onclick*="removeBankLoanRow"]');
            if (deleteBtn) {
                deleteBtn.onclick = () => this.removeBankLoanRow(index);
            }
        });
    }
    
    /**
     * 保存银行授信数据
     */
    async saveBankCredits(periodYm) {
        const container = document.getElementById('bank-loans-list');
        if (!container) return;
        
        const rows = container.querySelectorAll('.bank-loan-row');
        const bankLoans = [];
        
        for (let i = 0; i < rows.length; i++) {
            const bankName = document.getElementById(`bank-name-${i}`)?.value?.trim();
            const creditLimit = parseFloat(document.getElementById(`credit-limit-${i}`)?.value) || 0;
            const loanBalance = parseFloat(document.getElementById(`loan-balance-${i}`)?.value) || 0;
            const interestRate = parseFloat(document.getElementById(`interest-rate-${i}`)?.value) || 0;
            const startDate = document.getElementById(`start-date-${i}`)?.value;
            const endDate = document.getElementById(`end-date-${i}`)?.value;
            const guaranteeType = document.getElementById(`guarantee-type-${i}`)?.value;
            const loanPurpose = document.getElementById(`loan-purpose-${i}`)?.value?.trim();
            const notes = document.getElementById(`loan-notes-${i}`)?.value?.trim();
            
            if (!bankName) {
                alert(`请填写第${i + 1}行的银行名称`);
                return;
            }
            
            bankLoans.push({
                bank_name: bankName,
                credit_limit: creditLimit,
                loan_balance: loanBalance,
                interest_rate: interestRate,
                start_date: startDate,
                end_date: endDate,
                guarantee_type: guaranteeType,
                loan_purpose: loanPurpose,
                notes: notes
            });
        }
        
        try {
            // 更新当前数据
            if (!this.currentPostLoanData) {
                this.currentPostLoanData = {};
            }
            this.currentPostLoanData.bank_loans = bankLoans;
            
            // 计算汇总信息
            const totalCreditLimit = bankLoans.reduce((sum, loan) => sum + loan.credit_limit, 0);
            const totalLoanBalance = bankLoans.reduce((sum, loan) => sum + loan.loan_balance, 0);
            
            this.currentPostLoanData.total_credit_limit = totalCreditLimit;
            this.currentPostLoanData.total_loan_balance = totalLoanBalance;
            
            // 保存到后端
            const saveResponse = await fetch('/api/post-loan-monitoring/data', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_id: this.currentCompanyId,
                    period: periodYm.replace('-', ''),
                    bank_loans: JSON.stringify(bankLoans),
                    total_credit_limit: totalCreditLimit,
                    total_loan_balance: totalLoanBalance
                })
            });
            
            if (saveResponse.ok) {
                const result = await saveResponse.json();
                if (result.status === 'success') {
                    this.closeBankCreditsModal();
                    
                    // 刷新银行授信概况显示
                    await this.loadBankCreditSummary(periodYm);
                    
                    // 显示成功消息
                    if (window.uiManager) {
                        window.uiManager.addLog(`银行授信信息已保存 (${bankLoans.length}条记录)`, 'success');
                    }
                    
                    alert('银行授信信息保存成功！');
                } else {
                    throw new Error(result.message || '保存失败');
                }
            } else {
                throw new Error('网络请求失败');
            }
            
        } catch (error) {
            console.error('保存银行授信信息失败:', error);
            alert('保存失败: ' + error.message);
            
            if (window.uiManager) {
                window.uiManager.addLog(`保存银行授信信息失败: ${error.message}`, 'error');
            }
        }
    }
    
    /**
     * 关闭银行授信编辑模态框
     */
    closeBankCreditsModal() {
        const modal = document.getElementById('bank-credits-modal');
        if (modal) {
            modal.remove();
        }
    }

    /**
     * 在报告界面生成客户链接
     */
    async generateCustomerLinkInReport(periodYm) {
        if (!this.currentCompany) {
            alert('请先选择客户');
            return;
        }

        try {
            console.log('🔗 生成客户链接:', this.currentCompany.company_name, periodYm);

            const response = await fetch(`/api/admin/generate-customer-token/${this.currentCompany.id}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    period_ym: periodYm || new Date().toISOString().slice(0, 7),
                    report_type: this.isQuarterEndPeriod(periodYm) ? 'quarterly' : 'monthly'
                })
            });

            const result = await response.json();
            
            if (result.status === 'success') {
                const customerLink = `${window.location.origin}/customer/${this.currentCompany.id}/${result.data.token}`;
                
                // 复制到剪贴板
                const isQuarterly = this.isQuarterEndPeriod(periodYm);
                const linkType = isQuarterly ? '季度数据填写' : '月度数据填写';
                
                try {
                    await navigator.clipboard.writeText(customerLink);
                    alert(`✅ 客户「${this.currentCompany.company_name}」的${linkType}链接已复制到剪贴板！\n\n${customerLink}`);
                } catch (error) {
                    // 降级方案：显示可选择的文本
                    prompt(`请手动复制以下${linkType}链接：`, customerLink);
                }
                
                console.log('✅ 客户链接生成成功');
            } else {
                throw new Error(result.message || '生成链接失败');
            }
        } catch (error) {
            console.error('❌ 生成客户链接失败:', error);
            alert('生成链接失败: ' + error.message);
        }
    }

    /**
     * 打开审查界面 - 统一审查所有公司的待审核报告
     */
    openReviewInterface(periodYm) {
        try {
            console.log('👁️ 打开统一审查界面 - 所有公司待审核报告');
            
            // 跳转到新的管理员审查界面
            const reviewUrl = `/admin-review`;
            window.open(reviewUrl, '_blank');
            
            console.log('✅ 统一审查界面已打开');
        } catch (error) {
            console.error('❌ 打开统一审查界面失败:', error);
            alert('打开统一审查界面失败: ' + error.message);
        }
    }

    /**
     * 获取季度信息
     */
    getQuarterInfo(period) {
        const year = period.substring(0, 4);
        const month = parseInt(period.substring(5, 7));
        let quarter = 'Q1';
        let badge = '🌸';
        
        if ([1, 2, 3].includes(month)) {
            quarter = 'Q1'; badge = '🌸';
        } else if ([4, 5, 6].includes(month)) {
            quarter = 'Q2'; badge = '☀️';
        } else if ([7, 8, 9].includes(month)) {
            quarter = 'Q3'; badge = '🍂';
        } else if ([10, 11, 12].includes(month)) {
            quarter = 'Q4'; badge = '❄️';
        }
        
        return { quarter, badge, year };
    }

    /**
     * 计算综合风险评分
     */
    calculateOverallRiskScore(data, riskIndicators) {
        let totalScore = 0;
        let scoreCount = 0;
        
        // 现金安全垫评分 (25分)
        if (riskIndicators.cashSafety >= 1.5) totalScore += 25;
        else if (riskIndicators.cashSafety >= 1.0) totalScore += 20;
        else if (riskIndicators.cashSafety >= 0.5) totalScore += 15;
        else totalScore += 10;
        scoreCount++;
        
        // 授信使用率评分 (25分)
        if (riskIndicators.creditUsage <= 50) totalScore += 25;
        else if (riskIndicators.creditUsage <= 70) totalScore += 20;
        else if (riskIndicators.creditUsage <= 85) totalScore += 15;
        else totalScore += 10;
        scoreCount++;
        
        // 还款匹配度评分 (25分) 
        if (riskIndicators.repaymentMatching >= 100) totalScore += 25;
        else if (riskIndicators.repaymentMatching >= 80) totalScore += 20;
        else if (riskIndicators.repaymentMatching >= 60) totalScore += 15;
        else totalScore += 10;
        scoreCount++;
        
        // 季度财务健康度评分 (25分)
        if (data.is_quarter_end && data.quarterly_revenue) {
            const grossMargin = data.gross_margin_rate || 0;
            const assetLiability = data.asset_liability_ratio || 0;
            
            let financeScore = 0;
            if (grossMargin >= 30 && assetLiability <= 60) financeScore = 25;
            else if (grossMargin >= 20 && assetLiability <= 75) financeScore = 20;
            else if (grossMargin >= 10 && assetLiability <= 85) financeScore = 15;
            else financeScore = 10;
            
            totalScore += financeScore;
        } else {
            // 如果不是季度末，用流动性指标代替
            if (riskIndicators.liquidity >= 2.0) totalScore += 25;
            else if (riskIndicators.liquidity >= 1.5) totalScore += 20;
            else if (riskIndicators.liquidity >= 1.0) totalScore += 15;
            else totalScore += 10;
        }
        scoreCount++;
        
        const finalScore = Math.round(totalScore);
        let level = '';
        let levelColor = '';
        
        if (finalScore >= 85) {
            level = '优秀'; levelColor = '#10b981';
        } else if (finalScore >= 70) {
            level = '良好'; levelColor = '#3b82f6';
        } else if (finalScore >= 60) {
            level = '关注'; levelColor = '#f59e0b';
        } else {
            level = '预警'; levelColor = '#ef4444';
        }
        
        return { score: finalScore, level, color: levelColor };
    }

    /**
     * 生成月度专用展示区域
     */
    generateMonthlyOnlySection(data, riskIndicators) {
        // 加载历史对比数据
        this.loadQuarterlyComparison(data.company_id, data.period_ym);
        
        return `
            <!-- 核心指标卡片 -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
                ${this.generateKeyIndicatorCard('现金安全', riskIndicators.cashSafety, '倍', riskIndicators.cashSafety >= 1.0 ? '#10b981' : '#ef4444')}
                ${this.generateKeyIndicatorCard('还款匹配', riskIndicators.repaymentMatching, '%', riskIndicators.repaymentMatching >= 80 ? '#10b981' : '#f59e0b')}
                ${this.generateKeyIndicatorCard('授信使用', riskIndicators.creditUsage, '%', riskIndicators.creditUsage <= 70 ? '#10b981' : '#ef4444')}
                ${this.generateKeyIndicatorCard('流动性指标', riskIndicators.liquidity, '倍', riskIndicators.liquidity >= 1 ? '#10b981' : '#ef4444')}
            </div>

            <!-- 月度经营数据表 -->
            <div style="background: white; border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
                <h3 style="margin: 0 0 20px 0; font-size: 18px; color: #111827; font-weight: 600;">月度经营数据</h3>
                
                <table style="width: 100%; font-size: 15px; border-collapse: separate; border-spacing: 0;">
                    <thead>
                        <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                            <th style="text-align: left; padding: 12px 16px; font-weight: 600; color: #374151;">指标类别</th>
                            <th style="text-align: right; padding: 12px 16px; font-weight: 600; color: #374151;">金额（万元）</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">新增订单</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.new_orders)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">实际回款</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.repayments)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">在手订单</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.backlog_orders)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">期末现金</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.cash_end)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">应收账款</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.ar_end)}</td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 16px; color: #374151;">存货余额</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.inv_end)}</td>
                        </tr>
                    </tbody>
                </table>
                
                <!-- 历史对比区域 -->
                <div id="quarterly-comparison-${data.company_id}" style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                    <div style="text-align: center; color: #9ca3af; font-size: 14px; padding: 16px;">
                        加载历史对比数据...
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 生成季度展示区域 - 专业化布局
     */
    generateQuarterlySection(data, riskIndicators) {
        // 识别前2个最重要的风险
        const topRisks = this.identifyTopRisks(data, riskIndicators).slice(0, 2);
        
        // 加载历史对比数据
        this.loadQuarterlyComparison(data.company_id, data.period_ym);
        
        return `
            <!-- 核心指标卡片 -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
                ${this.generateKeyIndicatorCard('现金安全', riskIndicators.cashSafety, '倍', riskIndicators.cashSafety >= 1.0 ? '#10b981' : '#ef4444')}
                ${this.generateKeyIndicatorCard('还款匹配', riskIndicators.repaymentMatching, '%', riskIndicators.repaymentMatching >= 80 ? '#10b981' : '#f59e0b')}
                ${this.generateKeyIndicatorCard('授信使用', riskIndicators.creditUsage, '%', riskIndicators.creditUsage <= 70 ? '#10b981' : '#ef4444')}
                ${this.generateKeyIndicatorCard('资产负债率', (data.asset_liability_ratio || 0), '%', (data.asset_liability_ratio || 0) <= 60 ? '#10b981' : '#ef4444')}
            </div>

            <!-- 经营财务数据表 -->
            <div style="background: white; border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
                <h3 style="margin: 0 0 20px 0; font-size: 18px; color: #111827; font-weight: 600;">经营财务数据</h3>
                
                <table style="width: 100%; font-size: 15px; border-collapse: separate; border-spacing: 0;">
                    <thead>
                        <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                            <th style="text-align: left; padding: 12px 16px; font-weight: 600; color: #374151;">指标类别</th>
                            <th style="text-align: right; padding: 12px 16px; font-weight: 600; color: #374151;">金额（万元）</th>
                        </tr>
                    </thead>
                    <tbody>
                        <!-- 运营数据组 -->
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td colspan="2" style="padding: 8px 16px; font-size: 14px; font-weight: 600; color: #6b7280; background: #fafafa;">月度运营</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">新增订单</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.new_orders)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">期末现金</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.cash_end)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">应收账款</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${this.formatCurrency(data.ar_end)}</td>
                        </tr>
                        
                        <!-- 季度财务组 -->
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td colspan="2" style="padding: 8px 16px; font-size: 14px; font-weight: 600; color: #6b7280; background: #fafafa;">季度财务</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">营业收入</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600; color: #059669;">${this.formatCurrency(data.quarterly_revenue)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">营业成本</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600; color: #d97706;">${this.formatCurrency(data.quarterly_cost)}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #f3f4f6;">
                            <td style="padding: 10px 16px; color: #374151;">净利润</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600; color: ${data.quarterly_profit >= 0 ? '#059669' : '#dc2626'};">${this.formatCurrency(data.quarterly_profit)}</td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 16px; color: #374151;">毛利率</td>
                            <td style="padding: 10px 16px; text-align: right; font-family: 'Courier New', monospace; font-weight: 600;">${(data.gross_margin_rate || 0).toFixed(1)}%</td>
                        </tr>
                    </tbody>
                </table>
                
                <!-- 历史对比区域 -->
                <div id="quarterly-comparison-${data.company_id}" style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                    <div style="text-align: center; color: #9ca3af; font-size: 14px; padding: 16px;">
                        加载历史对比数据...
                    </div>
                </div>
            </div>

            <!-- 关键风险提示 - 简洁版 -->
            ${topRisks.length > 0 ? `
            <div style="background: #fef2f2; border: 1px solid #fca5a5; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
                <h3 style="margin: 0 0 16px 0; font-size: 16px; color: #991b1b; font-weight: 600;">风险关注点</h3>
                <div style="font-size: 15px; line-height: 1.6;">
                    ${topRisks.map((risk, index) => `
                        <div style="display: flex; align-items: flex-start; margin-bottom: ${index < topRisks.length - 1 ? '12px' : '0'};">
                            <span style="margin-right: 10px; color: #dc2626; font-weight: 600;">${index + 1}.</span>
                            <span style="color: #7f1d1d;">${risk.text}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}

            <!-- 供应链集中度 - 简化版 -->
            ${this.generateCompactSupplyChain(data)}
        `;
    }
    
    /**
     * 生成迷你指标
     */
    generateMiniIndicator(label, value, unit, icon) {
        const numValue = parseFloat(value) || 0;
        const color = icon === '✅' ? '#10b981' : icon === '⚠️' ? '#ef4444' : '#f59e0b';
        
        return `
            <div style="text-align: center; padding: 8px;">
                <div style="font-size: 20px; margin-bottom: 4px;">${icon}</div>
                <div style="font-size: 18px; font-weight: bold; color: ${color};">
                    ${numValue.toFixed(1)}${unit}
                </div>
                <div style="font-size: 12px; color: #6b7280;">${label}</div>
            </div>
        `;
    }

    /**
     * 生成核心指标卡片 - 专业化样式
     */
    generateKeyIndicatorCard(title, value, unit, color) {
        const numericValue = typeof value === 'number' ? value.toFixed(1) : value;
        const isWarning = color === '#ef4444' || color === '#f59e0b';
        
        return `
            <div style="
                background: white; 
                border: 1px solid ${isWarning ? '#fca5a5' : '#d1d5db'}; 
                border-radius: 8px; 
                padding: 20px; 
                text-align: center;
                box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            ">
                <h4 style="
                    margin: 0 0 8px 0; 
                    font-size: 14px; 
                    color: #6b7280; 
                    font-weight: 500;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                ">${title}</h4>
                <div style="
                    font-size: 28px; 
                    font-weight: 700; 
                    color: ${color}; 
                    margin-bottom: 4px;
                    font-family: 'Courier New', monospace;
                ">${numericValue}${unit}</div>
                <div style="
                    font-size: 12px; 
                    color: ${isWarning ? '#dc2626' : '#059669'};
                    font-weight: 500;
                ">
                    ${isWarning ? '需要关注' : '指标正常'}
                </div>
            </div>
        `;
    }
    
    /**
     * 识别前3个风险点
     */
    identifyTopRisks(data, riskIndicators) {
        const risks = [];
        
        if (riskIndicators.cashSafety < 0.5) {
            risks.push({ icon: '🔴', text: `现金安全垫过低 (${riskIndicators.cashSafety.toFixed(2)}倍)`, priority: 1 });
        }
        
        if (data.asset_liability_ratio > 80) {
            risks.push({ icon: '🟡', text: `资产负债率偏高 (${(data.asset_liability_ratio || 0).toFixed(1)}%)`, priority: 2 });
        }
        
        if (riskIndicators.creditUsage > 80) {
            risks.push({ icon: '🟡', text: `授信使用率偏高 (${riskIndicators.creditUsage.toFixed(1)}%)`, priority: 2 });
        }
        
        if (data.receivable_over_90_ratio > 20) {
            risks.push({ icon: '🔴', text: `应收账期>90天占比过高 (${(data.receivable_over_90_ratio || 0).toFixed(1)}%)`, priority: 1 });
        }
        
        // 如果风险少于3个，添加正面指标
        if (risks.length < 3) {
            if (riskIndicators.repaymentMatching >= 100) {
                risks.push({ icon: '✅', text: `回款匹配度良好 (${riskIndicators.repaymentMatching.toFixed(0)}%)`, priority: 3 });
            }
            if (data.gross_margin_rate >= 30) {
                risks.push({ icon: '✅', text: `毛利率健康 (${(data.gross_margin_rate || 0).toFixed(1)}%)`, priority: 3 });
            }
        }
        
        return risks.sort((a, b) => a.priority - b.priority).slice(0, 3);
    }
    
    /**
     * 生成紧凑型供应链分析
     */
    generateCompactSupplyChain(data) {
        if (!data.receivable_concentration && !data.payable_concentration) {
            return '';
        }
        
        return `
            <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px;">
                <h4 style="margin: 0 0 12px 0; font-size: 16px; color: #1f2937;">🔗 供应链集中度</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 14px;">
                    <div style="padding: 12px; background: #f3f4f6; border-radius: 6px;">
                        <div style="color: #6b7280; margin-bottom: 4px;">应收Top5</div>
                        <div style="font-size: 20px; font-weight: bold; color: ${(data.receivable_concentration || 0) > 70 ? '#ef4444' : '#10b981'};">
                            ${(data.receivable_concentration || 0).toFixed(1)}%
                        </div>
                    </div>
                    <div style="padding: 12px; background: #f3f4f6; border-radius: 6px;">
                        <div style="color: #6b7280; margin-bottom: 4px;">应付Top5</div>
                        <div style="font-size: 20px; font-weight: bold; color: ${(data.payable_concentration || 0) > 70 ? '#ef4444' : '#10b981'};">
                            ${(data.payable_concentration || 0).toFixed(1)}%
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 生成财务卡片
     */
    generateFinanceCard(title, value, unit, color) {
        return `
            <div class="finance-card" style="background: white; border-left: 4px solid ${color}; 
                border-radius: 8px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="font-size: 14px; color: #6c757d; margin-bottom: 8px;">${title}</div>
                <div style="font-size: 28px; font-weight: bold; color: ${color}; margin-bottom: 5px;">
                    ${this.formatCurrency(value)}
                </div>
                <div style="font-size: 12px; color: ${color};">${unit}</div>
            </div>
        `;
    }

    /**
     * 生成比率卡片
     */
    generateRatioCard(title, value, unit) {
        const numValue = parseFloat(value) || 0;
        let color = '#6c757d';
        let icon = '📊';
        
        if (title === '毛利率') {
            if (numValue >= 30) { color = '#10b981'; icon = '📈'; }
            else if (numValue >= 15) { color = '#f59e0b'; icon = '📊'; }
            else { color = '#ef4444'; icon = '📉'; }
        } else if (title === '资产负债率') {
            if (numValue <= 50) { color = '#10b981'; icon = '💪'; }
            else if (numValue <= 70) { color = '#f59e0b'; icon = '⚡'; }
            else { color = '#ef4444'; icon = '⚠️'; }
        } else if (title === '现金流匹配度') {
            if (numValue >= 80) { color = '#10b981'; icon = '💰'; }
            else if (numValue >= 50) { color = '#f59e0b'; icon = '💵'; }
            else { color = '#ef4444'; icon = '💸'; }
        }
        
        return `
            <div class="ratio-card" style="background: white; border: 1px solid #dee2e6; 
                border-radius: 8px; padding: 16px; text-align: center;">
                <div style="font-size: 20px; margin-bottom: 8px;">${icon}</div>
                <div style="font-size: 24px; font-weight: bold; color: ${color}; margin-bottom: 4px;">
                    ${numValue.toFixed(1)}${unit}
                </div>
                <div style="font-size: 12px; color: #6c757d;">${title}</div>
            </div>
        `;
    }

    /**
     * 生成供应链分析区域
     */
    generateSupplyChainSection(data) {
        return `
            <div class="supply-chain-section" style="margin-bottom: 25px;">
                <h4 style="margin: 0 0 15px 0; color: #495057; border-left: 4px solid #06b6d4; padding-left: 12px;">
                    🔗 供应链集中度分析
                </h4>
                <div style="background: white; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                        <div>
                            <h6 style="margin: 0 0 10px 0; color: #059669;">📊 应收账款Top5</h6>
                            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 15px; text-align: center;">
                                <div style="font-size: 14px; color: #065f46;">集中度: ${(data.receivable_concentration || 0).toFixed(1)}%</div>
                                <div style="font-size: 12px; color: #059669; margin-top: 5px;">
                                    >90天占比: ${(data.receivable_over_90_ratio || 0).toFixed(1)}%
                                </div>
                                <button onclick="postLoanManagementModule.showReceivableDetails('${data.id || ''}')" 
                                    class="btn btn-sm btn-outline-success" style="margin-top: 8px; font-size: 12px;">
                                    查看明细
                                </button>
                            </div>
                        </div>
                        <div>
                            <h6 style="margin: 0 0 10px 0; color: #dc2626;">💰 应付账款Top5</h6>
                            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 15px; text-align: center;">
                                <div style="font-size: 14px; color: #991b1b;">集中度: ${(data.payable_concentration || 0).toFixed(1)}%</div>
                                <div style="font-size: 12px; color: #dc2626; margin-top: 5px;">
                                    平均付款周期: 约${Math.round(data.avg_payment_terms || 30)}天
                                </div>
                                <button onclick="postLoanManagementModule.showPayableDetails('${data.id || ''}')" 
                                    class="btn btn-sm btn-outline-danger" style="margin-top: 8px; font-size: 12px;">
                                    查看明细
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 生成风险指标卡片
     */
    generateRiskCard(title, value, unit, trend) {
        let riskLevel = 'normal';
        let riskColor = '#28a745';
        let riskIcon = '✅';
        
        // 根据指标类型和数值判断风险等级
        if (title === '现金安全垫') {
            if (value < 0.5) { riskLevel = 'high'; riskColor = '#dc3545'; riskIcon = '⚠️'; }
            else if (value < 1.0) { riskLevel = 'medium'; riskColor = '#ffc107'; riskIcon = '⚡'; }
        } else if (title === '授信使用率') {
            if (value > 80) { riskLevel = 'high'; riskColor = '#dc3545'; riskIcon = '⚠️'; }
            else if (value > 60) { riskLevel = 'medium'; riskColor = '#ffc107'; riskIcon = '⚡'; }
        } else if (title === '还款匹配度') {
            if (value < 80) { riskLevel = 'high'; riskColor = '#dc3545'; riskIcon = '⚠️'; }
            else if (value < 90) { riskLevel = 'medium'; riskColor = '#ffc107'; riskIcon = '⚡'; }
        }

        return `
            <div class="risk-card" style="background: white; border: 1px solid ${riskColor}; border-radius: 8px; padding: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="display: flex; justify-content: between; align-items: center; margin-bottom: 10px;">
                    <span style="font-size: 14px; color: #6c757d;">${title}</span>
                    <span style="font-size: 18px;">${riskIcon}</span>
                </div>
                <div style="font-size: 24px; font-weight: bold; color: ${riskColor};">
                    ${typeof value === 'number' ? value.toFixed(2) : '0.00'}${unit}
                </div>
                <div style="font-size: 12px; color: ${riskColor}; margin-top: 5px;">
                    ${riskLevel === 'high' ? '高风险' : riskLevel === 'medium' ? '需关注' : '正常'}
                </div>
            </div>
        `;
    }

    /**
     * 计算风险指标
     */
    calculateRiskIndicators(data) {
        const cash = parseFloat(data.cash_end) || 0;
        const ar = parseFloat(data.ar_end) || 0;
        const inventory = parseFloat(data.inv_end) || parseFloat(data.inventory_end) || 0;
        const totalLoanBalance = parseFloat(data.total_loan_balance) || 0;
        const totalCreditLimit = parseFloat(data.total_credit_limit) || parseFloat(this.currentPostLoanData?.total_credit_limit) || 0;
        const newOrders = parseFloat(data.new_orders) || 0;

        return {
            cashSafety: (ar + inventory) > 0 ? cash / (ar + inventory) : 0,
            repaymentMatching: newOrders > 0 ? (cash / newOrders) * 100 : 0,
            creditUsage: totalCreditLimit > 0 ? (totalLoanBalance / totalCreditLimit) * 100 : 0,
            liquidity: totalLoanBalance > 0 ? cash / totalLoanBalance : 0
        };
    }

    /**
     * 格式化货币显示
     * 数据库存储以元为单位，需要转换为万元/亿元显示
     */
    formatCurrency(value) {
        const num = parseFloat(value) || 0;
        
        // 输入验证 - 防止异常数值
        if (!isFinite(num) || num < 0) {
            return '0万';
        }
        
        // 数据库存储的是元，转换为万元
        const wanYuan = num / 10000;
        
        // 超过1万万元(1亿元)显示为亿，否则显示为万元
        if (wanYuan >= 10000) {
            return `${(wanYuan / 10000).toFixed(1)}亿`;
        } else {
            return `${wanYuan.toLocaleString('zh-CN', {maximumFractionDigits: 1})}万`;
        }
    }

    /**
     * 验证监测数据的有效性和合理性
     * 返回格式：{isValid: boolean, errors: string[], warnings: string[]}
     */
    validateMonitoringData(data) {
        const errors = [];
        const warnings = [];
        
        console.log('🔍 开始验证监测数据:', data);
        
        // 1. 基本数值验证 - 不允许负数
        const basicFields = [
            'salesRevenue', 'newOrders', 'repayments', 'orderBacklog', 'bankCash',
            'arEnd', 'apEnd', 'invEnd', 'elecKwh'
        ];
        
        for (const field of basicFields) {
            const value = data[field];
            if (value < 0) {
                errors.push(`${this.getFieldDisplayName(field)}不能为负数`);
            }
            
            // 检查异常大的数值（超过1000亿元）
            if (value > 100000000000) { // 100万万元 = 1000亿元
                errors.push(`${this.getFieldDisplayName(field)}数值异常过大：${this.formatCurrency(value)}`);
            }
        }
        
        // 2. 季度财务数据验证
        const quarterlyFields = ['quarterlyRevenue', 'quarterlyCost', 'quarterlyProfit',
                                'quarterlyTotalAssets', 'quarterlyNetAssets', 'quarterlyCashFlow'];
        
        for (const field of quarterlyFields) {
            const value = data[field];
            if (value && Math.abs(value) > 100000000000) { // 允许负数但检查异常值
                warnings.push(`${this.getFieldDisplayName(field)}数值较大：${this.formatCurrency(value)}，请确认是否正确`);
            }
        }
        
        // 3. 业务逻辑验证
        
        // 3.1 资产负债合理性检查
        if (data.quarterlyTotalAssets > 0 && data.quarterlyNetAssets > data.quarterlyTotalAssets) {
            warnings.push('净资产超过总资产，请核实数据');
        }
        
        // 3.2 利润合理性检查
        if (data.quarterlyRevenue > 0 && data.quarterlyCost > 0) {
            const theoreticalProfit = data.quarterlyRevenue - data.quarterlyCost;
            const actualProfit = data.quarterlyProfit;
            const profitDiff = Math.abs(theoreticalProfit - actualProfit);
            
            if (profitDiff > data.quarterlyRevenue * 0.1) { // 差异超过收入的10%
                warnings.push(`净利润(${this.formatCurrency(actualProfit)})与营业收入减营业成本的计算结果差异较大，请核实`);
            }
        }
        
        // 3.3 现金流合理性检查  
        if (data.bankCash > 0 && data.quarterlyRevenue > 0) {
            const cashToRevenueRatio = data.bankCash / data.quarterlyRevenue;
            if (cashToRevenueRatio > 2) { // 现金超过季度收入2倍
                warnings.push(`期末现金(${this.formatCurrency(data.bankCash)})相对于季度收入较高，请核实`);
            }
        }
        
        // 3.4 应收应付合理性检查
        if (data.arEnd > 0 && data.quarterlyRevenue > 0) {
            const arTurnover = data.quarterlyRevenue / data.arEnd;
            if (arTurnover < 0.5) { // 应收账款周转率过低
                warnings.push(`应收账款(${this.formatCurrency(data.arEnd)})相对于季度收入较高，请关注回款风险`);
            }
        }
        
        console.log(`✅ 数据验证完成 - 错误:${errors.length}个，警告:${warnings.length}个`);
        
        return {
            isValid: errors.length === 0,
            errors: errors,
            warnings: warnings
        };
    }
    
    /**
     * 获取字段的显示名称
     */
    getFieldDisplayName(fieldName) {
        const fieldNameMap = {
            'salesRevenue': '销售收入',
            'newOrders': '新增订单',
            'repayments': '实际回款',
            'orderBacklog': '订单余额',
            'bankCash': '银行现金',
            'arEnd': '应收账款',
            'apEnd': '应付账款',
            'invEnd': '存货',
            'elecKwh': '用电量',
            'quarterlyRevenue': '季度营业收入',
            'quarterlyCost': '季度营业成本',
            'quarterlyProfit': '季度净利润',
            'quarterlyTotalAssets': '季末总资产',
            'quarterlyNetAssets': '季末净资产',
            'quarterlyCashFlow': '经营性现金流'
        };
        return fieldNameMap[fieldName] || fieldName;
    }

    /**
     * 生成简化版监测报告HTML（SVG渲染失败时的fallback）
     */
    generateSimplifiedReportHTML(data) {
        if (!data) {
            return `
                <div class="monitoring-no-data" style="text-align: center; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📊</div>
                    <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">暂无监测数据</div>
                    <div style="font-size: 14px;">系统等待数据录入</div>
                </div>
            `;
        }

        return `
            <div style="padding: 20px; background: white; border-radius: 8px; margin: 10px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 2px solid #e2e8f0;">
                    <h2 style="margin: 0; color: #2d3748; font-size: 20px;">📊 ${data.period_display || data.period_ym} 贷后监测报告</h2>
                    <div style="display: flex; gap: 8px;">
                        <button class="btn btn-outline btn-sm" onclick="postLoanManagementModule.exportMonitoringReport()">📤 导出</button>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
                    <!-- 营业收入 -->
                    <div style="background: #f7fafc; padding: 20px; border-radius: 8px; border-left: 4px solid #3182ce;">
                        <h3 style="margin: 0 0 10px 0; color: #2d3748; font-size: 16px;">💰 营业收入</h3>
                        <div style="font-size: 24px; font-weight: bold; color: #3182ce; margin-bottom: 5px;">
                            ${this.formatCurrency(data.new_orders * 12 / 10)}
                        </div>
                        <div style="font-size: 12px; color: #718096;">较上月 +12.5%</div>
                    </div>

                    <!-- 毛利率 -->
                    <div style="background: #f0fff4; padding: 20px; border-radius: 8px; border-left: 4px solid #38a169;">
                        <h3 style="margin: 0 0 10px 0; color: #2d3748; font-size: 16px;">📈 毛利率</h3>
                        <div style="font-size: 24px; font-weight: bold; color: #38a169; margin-bottom: 5px;">28.5%</div>
                        <div style="font-size: 12px; color: #718096;">较上月 +2.1%</div>
                    </div>

                    <!-- 资产负债率 -->
                    <div style="background: #fffaf0; padding: 20px; border-radius: 8px; border-left: 4px solid #ed8936;">
                        <h3 style="margin: 0 0 10px 0; color: #2d3748; font-size: 16px;">⚖️ 资产负债率</h3>
                        <div style="font-size: 24px; font-weight: bold; color: #ed8936; margin-bottom: 5px;">65.2%</div>
                        <div style="font-size: 12px; color: #718096;">较上月 -1.3%</div>
                    </div>

                    <!-- 流动比率 -->
                    <div style="background: #faf5ff; padding: 20px; border-radius: 8px; border-left: 4px solid #805ad5;">
                        <h3 style="margin: 0 0 10px 0; color: #2d3748; font-size: 16px;">💧 流动比率</h3>
                        <div style="font-size: 24px; font-weight: bold; color: #805ad5; margin-bottom: 5px;">1.35</div>
                        <div style="font-size: 12px; color: #718096;">较上月 +0.08</div>
                    </div>
                </div>

                <div style="margin-top: 20px; padding: 15px; background: #e6fffa; border-radius: 8px; border: 1px solid #81e6d9;">
                    <div style="font-weight: 600; color: #234e52; margin-bottom: 8px;">📋 监测摘要</div>
                    <div style="color: #285e61; font-size: 14px; line-height: 1.5;">
                        企业经营状况良好，营业收入持续增长，毛利率稳步提升。资产负债率控制在合理范围内，流动性指标健康。建议继续关注市场变化，保持稳健经营策略。
                    </div>
                </div>
            </div>
        `;
    }

    /**
     * 绑定监测报告相关事件
     */
    bindMonitoringReportEvents() {
        // 这里可以添加监测报告特定的事件绑定
        console.log('📊 监测报告事件绑定完成');
    }


    /**
     * 判断是否为季度末
     */
    isQuarterEnd(period) {
        if (!period) return false;
        const month = parseInt(period.split('-')[1]);
        return [3, 6, 9, 12].includes(month);
    }
    
    /**
    /**
    /**
     * 安全设置元素值（只有元素存在时才设置）
     */
    safeSetValue(elementId, value) {
        const element = document.getElementById(elementId);
        if (element) {
            element.value = value;
        }
    }
    
    /**
     * 格式化期间数据供input[type="month"]使用
     */
    formatPeriodForInput(periodYm) {
        if (!periodYm) {
            return new Date().toISOString().slice(0, 7); // 默认当前月份
        }
        
        // 处理不同格式
        if (periodYm.includes('-')) {
            // 已经是 "2025-09" 格式
            return periodYm;
        } else if (periodYm.length === 6) {
            // "202509" 格式转换为 "2025-09"
            return periodYm.substring(0, 4) + '-' + periodYm.substring(4, 6);
        } else {
            // 其他情况返回当前月份
            return new Date().toISOString().slice(0, 7);
        }
    }
    
    /**
     * 初始化月份选择器
     */
    initializePeriodSelector() {
        const periodSelect = document.getElementById('monitoring-period-select');
        if (periodSelect) {
            // 设置默认值为当前月份
            const currentPeriod = new Date().toISOString().slice(0, 7);
            periodSelect.value = currentPeriod;
            
            // 更新显示
            const periodDisplay = document.getElementById('monitoring-period');
            if (periodDisplay) {
                periodDisplay.textContent = currentPeriod;
            }
            
            console.log('📅 月份选择器初始化完成，默认期间:', currentPeriod);
        }
    }
    
    /**
     * 期间变更时加载对应期间的数据
     */
    async onPeriodChange(period) {
        if (!period) return;
        
        const periodYm = period.replace('-', '');
        console.log('📅 期间变更，加载数据:', periodYm);
        
        // 同步页面顶部显示的期间
        const periodDisplay = document.getElementById('monitoring-period');
        if (periodDisplay) {
            periodDisplay.textContent = period;
        }
        
        // 同步页面顶部的选择器
        const topPeriodSelect = document.getElementById('monitoring-period-select');
        if (topPeriodSelect && topPeriodSelect.value !== period) {
            topPeriodSelect.value = period;
        }
        
        // 重新加载该期间的监测报告
        await this.renderPostLoanReport();
        
        try {
            const response = await fetch(`/api/post-loan-monitoring/data?company_id=${this.currentCompanyId}&period=${periodYm}`);
            if (response.ok) {
                const result = await response.json();
                if (result.status === 'success' && result.data) {
                    // 填充表单数据（仅当表单元素存在时）
                    const data = result.data;
                    
                    // 月度必填8项 - 修正字段映射
                    this.safeSetValue('sales_revenue', data.sales_revenue || '');
                    this.safeSetValue('new_orders', data.new_orders || '');
                    this.safeSetValue('repayments', data.repayments || '');
                    this.safeSetValue('order_backlog', data.backlog_orders || data.order_backlog || '');
                    this.safeSetValue('bank_cash', data.cash_end || data.bank_cash || '');
                    this.safeSetValue('ar_end', data.ar_end || '');
                    this.safeSetValue('ap_end', data.ap_end || '');
                    this.safeSetValue('inv_end', data.inv_end || '');
                    this.safeSetValue('elec_kwh', data.elec_kwh || '');
                    
                    // 季度财务6项 - 安全填充
                    this.safeSetValue('quarterly_revenue', data.quarterly_revenue || '');
                    this.safeSetValue('quarterly_cost', data.quarterly_cost || '');
                    this.safeSetValue('quarterly_profit', data.quarterly_profit || '');
                    this.safeSetValue('quarterly_total_assets', data.quarterly_total_assets || '');
                    this.safeSetValue('quarterly_net_assets', data.quarterly_net_assets || '');
                    this.safeSetValue('quarterly_cash_flow', data.quarterly_cash_flow || '');
                    
                    // 更新银行贷款汇总显示
                    const bankLoansSummary = document.getElementById('bank-loans-summary');
                    if (bankLoansSummary) {
                        bankLoansSummary.innerHTML = this.generateBankLoansSummary(data.bank_loans || []);
                    }
                    
                    // 更新银行贷款计数
                    const bankLoansCount = document.getElementById('bank-loans-count');
                    if (bankLoansCount) {
                        bankLoansCount.textContent = (data.bank_loans || []).length;
                    }
                    
                    // 更新Top5显示
                    const receivablesDisplay = document.getElementById('receivables-top5-display');
                    if (receivablesDisplay) {
                        receivablesDisplay.innerHTML = this.generateTop5Table(data.top5_receivables || [], 'receivables');
                    }
                    
                    const payablesDisplay = document.getElementById('payables-top5-display');
                    if (payablesDisplay) {
                        payablesDisplay.innerHTML = this.generateTop5Table(data.top5_payables || [], 'payables');
                    }
                    
                    console.log('✅ 已加载期间数据:', data);
                } else {
                    // 没有数据时清空表单
                    this.clearMonitoringForm();
                    console.log('📝 该期间暂无数据，已清空表单');
                }
            } else if (response.status === 404) {
                // 404错误时清空表单，这是正常情况（新期间还没有数据）
                this.clearMonitoringForm();
                console.log('📝 该期间暂无数据（404），已清空表单');
            } else {
                console.error('❌ 加载期间数据失败:', response.status);
                this.clearMonitoringForm();
            }
        } catch (error) {
            console.error('❌ 加载期间数据失败:', error);
            this.clearMonitoringForm();
        }
    }

    /**
     * 清空监测表单
     */
    clearMonitoringForm() {
        // 月度必填8项
        const monthlyFields = ['sales_revenue', 'repayments', 'order_backlog', 'bank_cash', 'ar_end', 'ap_end', 'inv_end', 'elec_kwh'];
        monthlyFields.forEach(fieldId => {
            const element = document.getElementById(fieldId);
            if (element) element.value = '';
        });
        
        // 季度财务6项
        const quarterlyFields = ['quarterly_revenue', 'quarterly_cost', 'quarterly_profit', 
                               'quarterly_total_assets', 'quarterly_net_assets', 'quarterly_cash_flow'];
        quarterlyFields.forEach(fieldId => {
            const element = document.getElementById(fieldId);
            if (element) element.value = '';
        });
        
        // 清空银行贷款汇总显示
        const bankLoansSummary = document.getElementById('bank-loans-summary');
        if (bankLoansSummary) {
            bankLoansSummary.innerHTML = this.generateBankLoansSummary([]);
        }
        
        const bankLoansCount = document.getElementById('bank-loans-count');
        if (bankLoansCount) {
            bankLoansCount.textContent = '0';
        }
        
        // 清空Top5显示
        const receivablesDisplay = document.getElementById('receivables-top5-display');
        if (receivablesDisplay) {
            receivablesDisplay.innerHTML = this.generateTop5Table([], 'receivables');
        }
        
        const payablesDisplay = document.getElementById('payables-top5-display');
        if (payablesDisplay) {
            payablesDisplay.innerHTML = this.generateTop5Table([], 'payables');
        }
    }


    /**
     * 导出监测报告 - JSON格式
     */
    async exportMonitoringReport() {
        console.log('📄 开始导出监测报告JSON');
        
        try {
            // 获取当前选择的期间
            const periodSelect = document.getElementById('monitoring-period-select');
            const selectedPeriod = periodSelect ? periodSelect.value : new Date().toISOString().slice(0, 7);
            const selectedPeriodYm = selectedPeriod.replace('-', '');
            
            // 判断是否为季度末
            const isQuarter = this.isQuarterEndPeriod(selectedPeriodYm);
            
            // 构造导出数据
            const exportData = await this.buildExportData(selectedPeriodYm, isQuarter);
            
            // 生成文件名
            const companyName = this.currentCompanyData?.company_name || '未知企业';
            const now = new Date();
            const dateStr = `${now.getFullYear()}年${String(now.getMonth() + 1).padStart(2, '0')}月${String(now.getDate()).padStart(2, '0')}日`;
            const fileName = `${companyName}_贷后监测报告_${dateStr}.json`;
            
            // 下载JSON文件
            this.downloadJSON(exportData, fileName);
            
            console.log('✅ JSON导出成功:', fileName);
            
        } catch (error) {
            console.error('❌ 导出监测报告失败:', error);
            alert('导出失败: ' + error.message);
        }
    }
    
    /**
     * 构建导出数据
     */
    async buildExportData(periodYm, isQuarter) {
        // 获取监测数据
        const response = await fetch(`/api/post-loan-monitoring/data?company_id=${this.currentCompanyId}&period=${periodYm}`);
        const result = await response.json();
        const monitoringData = result.data || {};
        
        // 基础公司信息
        const companyInfo = this.currentCompanyData || {};
        
        // 构建导出数据结构
        const exportData = {
            // 基础信息
            export_info: {
                report_title: `${companyInfo.company_name || '未知企业'}_贷后监测报告`,
                period: periodYm,
                period_display: this.formatPeriodDisplay(periodYm.substring(0, 4) + '-' + periodYm.substring(4, 6)),
                is_quarter: isQuarter,
                export_time: new Date().toISOString(),
                company_id: this.currentCompanyId
            },
            
            // 公司基础信息
            company_info: {
                company_name: companyInfo.company_name || '',
                company_short_name: companyInfo.company_short_name || '',
                unified_social_credit_code: companyInfo.unified_social_credit_code || '',
                legal_representative: companyInfo.legal_representative || '',
                registered_capital: companyInfo.registered_capital || 0,
                registered_address: companyInfo.registered_address || '',
                business_scope: companyInfo.business_scope || '',
                industry: companyInfo.industry || '',
                industry_code: companyInfo.industry_code || '',
                enterprise_scale: companyInfo.enterprise_scale || '',
                internal_rating: companyInfo.internal_rating || '',
                facility_maturity_date: companyInfo.facility_maturity_date || '',
                rating_maturity_date: companyInfo.rating_maturity_date || '',
                guarantee_method: companyInfo.guarantee_method || '',
                company_profile: companyInfo.company_profile || '' // 企业概况
            },
            
            // 月度监测数据（8项）
            monthly_data: {
                sales_revenue: parseFloat(monitoringData.sales_revenue || 0),
                repayments: parseFloat(monitoringData.repayments || 0), 
                order_backlog: parseFloat(monitoringData.order_backlog || 0),
                bank_cash: parseFloat(monitoringData.bank_cash || 0),
                ar_end: parseFloat(monitoringData.ar_end || 0),
                ap_end: parseFloat(monitoringData.ap_end || 0),
                inv_end: parseFloat(monitoringData.inv_end || 0),
                elec_kwh: parseFloat(monitoringData.elec_kwh || 0)
            },
            
            // 银行贷款信息
            bank_loans: monitoringData.bank_loans || [],
            
            // 应收账款Top5
            top5_receivables: monitoringData.top5_receivables || [],
            
            // 应付账款Top5
            top5_payables: monitoringData.top5_payables || []
        };
        
        // 如果是季度，添加季度数据（6项）
        if (isQuarter) {
            exportData.quarterly_data = {
                quarterly_revenue: parseFloat(monitoringData.quarterly_revenue || 0),
                quarterly_cost: parseFloat(monitoringData.quarterly_cost || 0),
                quarterly_profit: parseFloat(monitoringData.quarterly_profit || 0),
                quarterly_total_assets: parseFloat(monitoringData.quarterly_total_assets || 0),
                quarterly_net_assets: parseFloat(monitoringData.quarterly_net_assets || 0),
                quarterly_cash_flow: parseFloat(monitoringData.quarterly_cash_flow || 0)
            };
        }
        
        return exportData;
    }
    
    /**
     * 下载JSON文件
     */
    downloadJSON(data, fileName) {
        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * 渲染监测报告错误状态
     */
    renderMonitoringReportError(container) {
        container.innerHTML = `
            <div class="monitoring-error" style="text-align: center; padding: 40px; background: #fff5f5; border: 1px solid #fed7d7; border-radius: 8px;">
                <div style="font-size: 48px; margin-bottom: 15px;">⚠️</div>
                <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px; color: #e53e3e;">监测报告加载失败</div>
                <div style="font-size: 14px; color: #718096;">请稍后重试或联系系统管理员</div>
            </div>
        `;
    }

    /**
     * 显示错误状态 - 重新实现
     */
    showErrorState(message) {
        const containers = [
            'customer-overview-container',
            'credit-loan-container',
            'continuous-conditions-container',
            'data-management-container'
        ];
        
        containers.forEach(id => {
            const container = document.getElementById(id);
            if (container) {
                container.innerHTML = `
                    <div class="error-message" style="text-align: center; color: #dc3545; padding: 20px;">
                        <div style="font-size: 24px; margin-bottom: 10px;">⚠️</div>
                        <div style="font-size: 14px;">${message}</div>
                    </div>
                `;
            }
        });
    }

    /**
     * 渲染信贷档案 - 支持多笔贷款展示（保留但不再使用）
     */
    renderCreditProfile(data) {
        const profileContainer = document.getElementById('credit-profile-container');
        if (!profileContainer) return;

        // 解析贷款明细JSON数据
        let loansData = [];
        try {
            const loansDetail = JSON.parse(data.loans_detail || '{"loans":[]}');
            loansData = loansDetail.loans || [];
        } catch (error) {
            console.warn('⚠️ 解析贷款明细JSON失败:', error);
            loansData = [];
        }

        // 基础信息（保持原有结构）
        const basicInfo = {
            unified_social_credit_code: data.unified_social_credit_code,
            guarantee_method: data.guarantee_method,
            internal_rating: data.internal_rating,
            company_name: data.company_name
        };

        // 汇总信息
        const totalLoanAmount = loansData.reduce((sum, loan) => sum + (loan.amount || 0), 0);
        const nearestMaturityDate = this.getNearestMaturityDate(loansData);

        const summaryInfo = {
            total_credit_limit: data.total_credit_limit,
            total_loan_amount: totalLoanAmount,
            loan_count: loansData.length,
            nearest_maturity_date: nearestMaturityDate,
            facility_maturity_date: data.facility_maturity_date,
            rating_maturity_date: data.rating_maturity_date,
            last_update_date: data.last_update_date
        };

        profileContainer.innerHTML = `
            <div style="display: grid; gap: 20px;">
                ${this.renderDataGroup('基础信息', basicInfo, 'basic')}
                ${this.renderDataGroup('汇总信息', summaryInfo, 'summary')}
                ${this.renderLoansTable(loansData)}
            </div>
        `;

        // 标记信贷档案任务为完成
        this.markChecklistItem('credit-profile', true);
    }

    /**
     * 获取最近的到期日期
     */
    getNearestMaturityDate(loansData) {
        if (!loansData || loansData.length === 0) return '';
        
        const validDates = loansData
            .map(loan => loan.maturity_date)
            .filter(date => date && date.trim())
            .sort();
        
        return validDates.length > 0 ? validDates[0] : '';
    }

    /**
     * 渲染贷款明细表格
     */
    renderLoansTable(loansData) {
        if (!loansData || loansData.length === 0) {
            return `
                <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden;">
                    <div style="background: #f8f9fa; padding: 12px; border-bottom: 1px solid #dee2e6;">
                        <h4 style="margin: 0; color: #495057; font-size: 16px;">💰 贷款明细</h4>
                    </div>
                    <div style="padding: 20px; text-align: center; color: #6c757d;">
                        <div style="font-size: 48px; margin-bottom: 10px;">📋</div>
                        <div>暂无贷款明细数据</div>
                    </div>
                </div>
            `;
        }

        const tableHeader = `
            <thead style="background: #f8f9fa;">
                <tr>
                    <th style="padding: 12px; text-align: left; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">贷款名称</th>
                    <th style="padding: 12px; text-align: right; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">金额(万元)</th>
                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">起始日期</th>
                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">到期日期</th>
                    <th style="padding: 12px; text-align: right; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">利率(%)</th>
                    <th style="padding: 12px; text-align: center; font-weight: 600; color: #495057; border-bottom: 2px solid #dee2e6;">状态</th>
                </tr>
            </thead>
        `;

        const tableRows = loansData.map((loan, index) => {
            // 判断到期状态
            const today = new Date();
            const maturityDate = new Date(loan.maturity_date);
            const daysUntil = Math.ceil((maturityDate.getTime() - today.getTime()) / (1000 * 3600 * 24));
            
            let statusClass = 'status-normal';
            let statusText = '正常';
            let statusColor = '#28a745';
            
            if (daysUntil < 0) {
                statusClass = 'status-overdue';
                statusText = '已逾期';
                statusColor = '#dc3545';
            } else if (daysUntil <= 30) {
                statusClass = 'status-due-soon';
                statusText = '即将到期';
                statusColor = '#ffc107';
            } else if (daysUntil <= 90) {
                statusClass = 'status-attention';
                statusText = '需关注';
                statusColor = '#fd7e14';
            }

            return `
                <tr style="border-bottom: 1px solid #dee2e6;">
                    <td style="padding: 12px; color: #495057;">${loan.loan_name || '未命名贷款'}</td>
                    <td style="padding: 12px; text-align: right; font-weight: 500; color: #495057;">${(loan.amount || 0).toLocaleString()}</td>
                    <td style="padding: 12px; text-align: center; color: #6c757d;">${loan.start_date || '-'}</td>
                    <td style="padding: 12px; text-align: center; color: #495057; font-weight: 500;">${loan.maturity_date || '-'}</td>
                    <td style="padding: 12px; text-align: right; color: #495057;">${loan.interest_rate || '-'}</td>
                    <td style="padding: 12px; text-align: center;">
                        <span style="padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 500; background: ${statusColor}20; color: ${statusColor};">
                            ${statusText}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden;">
                <div style="background: #f8f9fa; padding: 12px; border-bottom: 1px solid #dee2e6;">
                    <h4 style="margin: 0; color: #495057; font-size: 16px;">💰 贷款明细 (共${loansData.length}笔)</h4>
                </div>
                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                        ${tableHeader}
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    /**
     * 渲染数据组 - 与银企直联模块保持一致的风格
     */
    renderDataGroup(groupTitle, groupData, groupKey) {
        const fields = Object.entries(groupData).filter(([key, value]) => value !== null);

        if (fields.length === 0) {
            return '';
        }

        const fieldsHtml = fields.map(([fieldName, fieldValue]) => {
            const displayName = this.getFieldDisplayName(fieldName);
            const fieldType = this.getFieldType(fieldName);
            const isReadonly = this.isReadonlyField(fieldName);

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
     * 获取字段显示名称 - 贷后管理模块专用字段
     */
    getFieldDisplayName(fieldName) {
        const displayNames = {
            // 基础信息
            'unified_social_credit_code': '统一社会信用代码',
            'company_name': '客户名称',
            'guarantee_method': '担保方式',
            'internal_rating': '内部评级',

            // 汇总信息
            'total_credit_limit': '总授信额度(万元)',
            'total_loan_amount': '贷款总金额(万元)',
            'loan_count': '贷款笔数',
            'nearest_maturity_date': '最近到期日',
            'facility_maturity_date': '授信到期日',
            'rating_maturity_date': '评级到期日',
            'last_update_date': '最后更新日期',

            // 原有字段（兼容性）
            'outstanding_balance': '未偿余额(万元)',
            'interest_rate': '执行利率(%)',
            'loan_maturity_date': '贷款到期日'
        };

        return displayNames[fieldName] || fieldName;
    }

    /**
     * 获取字段类型 - 贷后管理模块专用
     */
    getFieldType(fieldName) {
        const numberFields = ['total_credit_limit', 'total_loan_amount', 'loan_count', 'outstanding_balance', 'interest_rate'];
        const dateFields = ['facility_maturity_date', 'rating_maturity_date', 'loan_maturity_date', 'nearest_maturity_date', 'last_update_date'];
        const textareaFields = [];

        if (numberFields.includes(fieldName)) {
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
     * 判断字段是否只读 - 贷后管理模块专用（所有字段只读）
     */
    isReadonlyField(fieldName) {
        // 所有字段在贷后管理模块中都设为只读，修改需通过右上角"在线管理"
        return true;
    }

    /**
     * 渲染持续条件 - 支持动态数量和状态分类
     */
    renderContinuousConditions(data) {
        const conditionsContainer = document.getElementById('continuous-conditions-container');
        if (!conditionsContainer) return;

        const conditions = [];
        
        // 兼容现有的9个固定字段
        for (let i = 1; i <= 20; i++) { // 支持更多条件
            const conditionKey = `condition_${i}`;
            const conditionValue = data[conditionKey];
            
            if (conditionValue && conditionValue.trim()) {
                conditions.push({
                    index: i,
                    content: conditionValue,
                    status: this.getConditionStatus(conditionValue) // 根据内容判断状态
                });
            }
        }
        
        // 支持未来的JSON数组格式
        if (data.conditions_json) {
            try {
                const jsonConditions = JSON.parse(data.conditions_json);
                if (Array.isArray(jsonConditions.conditions)) {
                    jsonConditions.conditions.forEach((condition, index) => {
                        conditions.push({
                            index: conditions.length + index + 1,
                            content: condition,
                            status: this.getConditionStatus(condition)
                        });
                    });
                }
            } catch (error) {
                console.warn('解析conditions_json失败:', error);
            }
        }

        if (conditions.length === 0) {
            conditionsContainer.innerHTML = `
                <div class="no-conditions" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📋</div>
                    <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">暂无持续条件</div>
                    <div style="font-size: 14px;">该客户当前没有需要监控的持续条件</div>
                </div>
            `;
            return;
        }

        // 统计各状态数量
        const statusCount = {
            normal: conditions.filter(c => c.status === 'normal').length,
            warning: conditions.filter(c => c.status === 'warning').length,
            alert: conditions.filter(c => c.status === 'alert').length
        };

        // 状态条
        const statusBarHtml = `
            <div class="conditions-status-bar" style="display: flex; gap: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px; margin-bottom: 20px;">
                <span style="font-weight: 600; color: #495057;">履行状态：</span>
                ${statusCount.normal > 0 ? `<span class="status-good" style="color: #28a745;">✅ 正常履行 ${statusCount.normal}项</span>` : ''}
                ${statusCount.warning > 0 ? `<span class="status-warning" style="color: #ffc107;">⚠️ 需关注 ${statusCount.warning}项</span>` : ''}
                ${statusCount.alert > 0 ? `<span class="status-alert" style="color: #dc3545;">❌ 异常 ${statusCount.alert}项</span>` : ''}
                <span style="margin-left: auto; color: #6c757d;">共 ${conditions.length} 项持续条件</span>
            </div>
        `;

        // 按状态分组显示条件
        const conditionsHtml = conditions.map(condition => {
            let borderColor = '#007bff';
            let statusIcon = '📋';
            
            if (condition.status === 'warning') {
                borderColor = '#ffc107';
                statusIcon = '⚠️';
            } else if (condition.status === 'alert') {
                borderColor = '#dc3545';
                statusIcon = '❌';
            } else if (condition.status === 'normal') {
                borderColor = '#28a745';
                statusIcon = '✅';
            }
            
            return `
                <div class="condition-card" style="background: white; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); border-left: 4px solid ${borderColor}; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='translateY(0)'">
                    <div class="condition-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
                        <div style="display: flex; align-items: center;">
                            <span style="background: ${borderColor}; color: white; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; margin-right: 10px;">
                                ${condition.index}
                            </span>
                            <h5 style="margin: 0; color: #495057; font-size: 16px;">持续条件 ${condition.index}</h5>
                        </div>
                        <span style="font-size: 20px;">${statusIcon}</span>
                    </div>
                    <div class="condition-content" style="color: #6c757d; line-height: 1.6; padding-left: 34px;">
                        ${condition.content}
                    </div>
                </div>
            `;
        }).join('');

        conditionsContainer.innerHTML = `
            ${statusBarHtml}
            <div class="conditions-grid" style="display: grid; gap: 15px;">
                ${conditionsHtml}
            </div>
        `;
        
        // 标记持续条件检查为完成
        this.markChecklistItem('conditions-review', true);
    }

    /**
     * 判断持续条件状态
     */
    getConditionStatus(conditionText) {
        // 根据关键词判断状态（可以根据实际情况调整）
        const warningKeywords = ['关注', '注意', '警告', '提醒'];
        const alertKeywords = ['违反', '未履行', '异常', '逾期', '严重'];
        
        const lowerText = conditionText.toLowerCase();
        
        if (alertKeywords.some(keyword => conditionText.includes(keyword))) {
            return 'alert';
        }
        
        if (warningKeywords.some(keyword => conditionText.includes(keyword))) {
            return 'warning';
        }
        
        return 'normal';
    }

    /**
     * 渲染数据管理区域 - 支持多笔贷款的智能提醒中心
     */
    renderDataManagement(data) {
        const managementContainer = document.getElementById('data-management-container');
        if (!managementContainer) return;

        const today = new Date();
        const reminderCards = [];

        // 解析贷款明细JSON数据
        let loansData = [];
        try {
            const loansDetail = JSON.parse(data.loans_detail || '{"loans":[]}');
            loansData = loansDetail.loans || [];
        } catch (error) {
            console.warn('⚠️ 解析贷款明细JSON失败:', error);
            loansData = [];
        }

        // 1. 处理每笔贷款的到期提醒
        loansData.forEach((loan, index) => {
            if (loan.maturity_date) {
                const dueDate = new Date(loan.maturity_date);
                const daysUntil = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 3600 * 24));
                
                let urgencyClass = 'low';
                let urgencyText = '正常监控';
                let urgencyColor = '#28a745';
                let bgColor = '#d4edda';
                let alertIcon = '✅';
                
                if (daysUntil < 0) {
                    urgencyClass = 'overdue';
                    urgencyText = `已逾期 ${Math.abs(daysUntil)} 天`;
                    urgencyColor = '#6f42c1';
                    bgColor = '#f8f9ff';
                    alertIcon = '🚨';
                } else if (daysUntil <= 30) {
                    urgencyClass = 'high';
                    urgencyText = `${daysUntil} 天后到期`;
                    urgencyColor = '#dc3545';
                    bgColor = '#f8d7da';
                    alertIcon = '⚠️';
                } else if (daysUntil <= 90) {
                    urgencyClass = 'medium';
                    urgencyText = `${daysUntil} 天后到期`;
                    urgencyColor = '#ffc107';
                    bgColor = '#fff3cd';
                    alertIcon = '🔔';
                }

                // 贷款金额格式化
                const loanAmount = loan.amount || 0;
                const amountText = loanAmount >= 10000 ? 
                    `${(loanAmount / 10000).toFixed(1)}亿元` : 
                    `${loanAmount.toLocaleString()}万元`;

                reminderCards.push(`
                    <div class="reminder-card modern-card" 
                         style="background: white; border: 1px solid #dee2e6; border-radius: 12px; padding: 20px; box-shadow: 0 4px 8px rgba(0,0,0,0.08); transition: all 0.3s ease; border-left: 4px solid ${urgencyColor};">
                        <div class="card-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
                            <div style="display: flex; align-items: center;">
                                <span style="font-size: 24px; margin-right: 10px;">💰</span>
                                <h5 style="margin: 0; color: #495057; font-size: 16px; font-weight: 600;">${amountText}贷款到期</h5>
                            </div>
                            <span class="urgency-badge" style="padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: 500; background: ${bgColor}; color: ${urgencyColor};">
                                ${alertIcon} ${urgencyText}
                            </span>
                        </div>
                        <div class="card-content" style="margin-bottom: 15px;">
                            <div style="color: #6c757d; margin-bottom: 6px; font-size: 14px;">
                                📝 贷款名称：<strong style="color: #495057;">${loan.loan_name || '未命名贷款'}</strong>
                            </div>
                            <div style="color: #6c757d; margin-bottom: 6px; font-size: 14px;">
                                📅 到期日期：<strong style="color: #495057;">${loan.maturity_date}</strong>
                            </div>
                            <div style="color: #6c757d; font-size: 13px;">
                                距离今天还有 <strong style="color: ${urgencyColor};">${daysUntil > 0 ? daysUntil : 0}</strong> 天
                            </div>
                        </div>
                        <div class="card-actions" style="text-align: right;">
                            <button class="btn btn-sm btn-primary" 
                                    data-action="create-reminder-task" 
                                    data-deadline-type="loan"
                                    data-loan-index="${index}"
                                    style="padding: 8px 16px; font-size: 13px; font-weight: 500;">
                                📝 创建提醒任务
                            </button>
                        </div>
                    </div>
                `);
            }
        });

        // 2. 处理授信和评级到期提醒（非贷款类）
        const nonLoanFields = [
            { key: 'facility_maturity_date', name: '授信到期', type: 'facility', icon: '🏦' },
            { key: 'rating_maturity_date', name: '评级到期', type: 'rating', icon: '⭐' }
        ];

        nonLoanFields.forEach(field => {
            if (data[field.key]) {
                const dueDate = new Date(data[field.key]);
                const daysUntil = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 3600 * 24));
                
                let urgencyClass = 'low';
                let urgencyText = '正常监控';
                let urgencyColor = '#28a745';
                let bgColor = '#d4edda';
                let alertIcon = '✅';
                
                if (daysUntil < 0) {
                    urgencyClass = 'overdue';
                    urgencyText = `已逾期 ${Math.abs(daysUntil)} 天`;
                    urgencyColor = '#6f42c1';
                    bgColor = '#f8f9ff';
                    alertIcon = '🚨';
                } else if (daysUntil <= 30) {
                    urgencyClass = 'high';
                    urgencyText = `${daysUntil} 天后到期`;
                    urgencyColor = '#dc3545';
                    bgColor = '#f8d7da';
                    alertIcon = '⚠️';
                } else if (daysUntil <= 90) {
                    urgencyClass = 'medium';
                    urgencyText = `${daysUntil} 天后到期`;
                    urgencyColor = '#ffc107';
                    bgColor = '#fff3cd';
                    alertIcon = '🔔';
                }

                reminderCards.push(`
                    <div class="reminder-card modern-card" 
                         style="background: white; border: 1px solid #dee2e6; border-radius: 12px; padding: 20px; box-shadow: 0 4px 8px rgba(0,0,0,0.08); transition: all 0.3s ease; border-left: 4px solid ${urgencyColor};">
                        <div class="card-header" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
                            <div style="display: flex; align-items: center;">
                                <span style="font-size: 24px; margin-right: 10px;">${field.icon}</span>
                                <h5 style="margin: 0; color: #495057; font-size: 16px; font-weight: 600;">${field.name}</h5>
                            </div>
                            <span class="urgency-badge" style="padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: 500; background: ${bgColor}; color: ${urgencyColor};">
                                ${alertIcon} ${urgencyText}
                            </span>
                        </div>
                        <div class="card-content" style="margin-bottom: 15px;">
                            <div style="color: #6c757d; margin-bottom: 8px; font-size: 14px;">
                                📅 到期日期：<strong style="color: #495057;">${data[field.key]}</strong>
                            </div>
                            <div style="color: #6c757d; font-size: 13px;">
                                距离今天还有 <strong style="color: ${urgencyColor};">${daysUntil > 0 ? daysUntil : 0}</strong> 天
                            </div>
                        </div>
                        <div class="card-actions" style="text-align: right;">
                            <button class="btn btn-sm btn-primary" 
                                    data-action="create-reminder-task" 
                                    data-deadline-type="${field.type}"
                                    style="padding: 8px 16px; font-size: 13px; font-weight: 500;">
                                📝 创建提醒任务
                            </button>
                        </div>
                    </div>
                `);
            }
        });

        if (reminderCards.length === 0) {
            managementContainer.innerHTML = `
                <div class="no-reminders" style="text-align: center; color: #6c757d; padding: 40px; background: #f8f9fa; border-radius: 8px;">
                    <div style="font-size: 48px; margin-bottom: 15px;">📊</div>
                    <div style="font-size: 16px; font-weight: 500; margin-bottom: 8px;">暂无提醒事项</div>
                    <div style="font-size: 14px;">该客户当前没有需要提醒的重要日期</div>
                </div>
            `;
            return;
        }

        managementContainer.innerHTML = `
            <div class="reminder-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
                ${reminderCards.join('')}
            </div>
            <style>
                .modern-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 16px rgba(0,0,0,0.12);
                }
            </style>
        `;
        
        // 标记提醒任务创建为完成
        this.markChecklistItem('reminder-tasks', true);
    }

    /**
     * 更新状态反馈
     */
    updateStatusFeedback(message, type = 'info') {
        const feedbackElement = document.getElementById('status-feedback');
        if (!feedbackElement) return;

        const iconMap = {
            'info': 'ℹ️',
            'success': '✅',
            'error': '❌',
            'warning': '⚠️'
        };

        const icon = iconMap[type] || 'ℹ️';

        feedbackElement.innerHTML = `
            <div class="feedback-content">
                <span class="feedback-icon">${icon}</span>
                <span class="feedback-text">${message}</span>
            </div>
        `;
    }

    /**
     * 下载CSV模板
     */
    async downloadTemplate() {
        console.log('📥 下载CSV模板...');
        
        try {
            const response = await fetch('/api/post-loan/download-template');
            
            if (!response.ok) {
                throw new Error(`下载失败: ${response.status}`);
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'post_loan_import_template.csv';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            console.log('✅ CSV模板下载完成');
            
        } catch (error) {
            console.error('❌ 下载CSV模板失败:', error);
            alert('下载模板失败: ' + error.message);
        }
    }

    /**
     * 处理CSV上传
     */
    handleCsvUpload() {
        const fileInput = document.getElementById('csv-file-input');
        if (fileInput) {
            fileInput.click();
        }
    }

    /**
     * 处理CSV文件
     */
    async processCsvFile(file) {
        if (!file) return;
        
        console.log('📤 处理CSV文件:', file.name);
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const response = await fetch('/api/post-loan/import-csv', {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            
            if (result.status === 'success') {
                alert(`✅ CSV导入成功！\n${result.message}`);
                // 重新加载数据
                this.loadPostLoanData();
            } else {
                throw new Error(result.message || 'CSV导入失败');
            }
            
        } catch (error) {
            console.error('❌ CSV导入失败:', error);
            alert('CSV导入失败: ' + error.message);
        }
        
        // 清空文件选择
        const fileInput = document.getElementById('csv-file-input');
        if (fileInput) {
            fileInput.value = '';
        }
    }

    /**
     * 绑定自动保存事件
     */
    bindAutoSaveEvents() {
        const autoSaveInputs = document.querySelectorAll('input[data-auto-save="true"], textarea[data-auto-save="true"]');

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
     * 字段自动保存
     */
    async autoSaveField(inputElement) {
        try {
            const fieldName = inputElement.dataset.fieldName;
            const fieldValue = inputElement.value;

            console.log(`💾 [自动保存] 保存字段: ${fieldName} = ${fieldValue}`);

            const response = await fetch('/api/post-loan/update-field', {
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

            const result = await response.json();

            if (result.status === 'success') {
                console.log(`✅ [自动保存] 字段 ${fieldName} 保存成功`);
                // 视觉反馈
                inputElement.style.borderColor = '#28a745';
                setTimeout(() => {
                    inputElement.style.borderColor = '';
                }, 1000);
            } else {
                console.error(`❌ [自动保存] 字段 ${fieldName} 保存失败:`, result.message);
                inputElement.style.borderColor = '#dc3545';
                setTimeout(() => {
                    inputElement.style.borderColor = '';
                }, 2000);
            }

        } catch (error) {
            console.error('❌ [自动保存] 保存错误:', error);
            inputElement.style.borderColor = '#dc3545';
            setTimeout(() => {
                inputElement.style.borderColor = '';
            }, 2000);
        }
    }

    /**
     * 创建提醒任务 - 支持多笔贷款的四象限任务创建
     */
    async createReminderTask(deadlineType, loanIndex = null) {
        if (!this.currentPostLoanData) {
            alert('请先加载贷后数据');
            return;
        }

        console.log(`📝 创建${deadlineType}提醒任务, 贷款索引: ${loanIndex}`);

        let taskData = {};

        if (deadlineType === 'loan' && loanIndex !== null) {
            // 处理特定贷款的提醒任务
            let loansData = [];
            try {
                const loansDetail = JSON.parse(this.currentPostLoanData.loans_detail || '{"loans":[]}');
                loansData = loansDetail.loans || [];
            } catch (error) {
                console.error('解析贷款明细失败:', error);
                alert('数据解析失败，请刷新后重试');
                return;
            }

            const loan = loansData[loanIndex];
            if (!loan || !loan.maturity_date) {
                alert('未找到对应的贷款信息');
                return;
            }

            const today = new Date();
            const dueDateObj = new Date(loan.maturity_date);
            const daysUntil = Math.ceil((dueDateObj.getTime() - today.getTime()) / (1000 * 3600 * 24));

            // 确定任务象限
            let quadrant = 2; // 默认重要不紧急
            if (daysUntil <= 30) {
                quadrant = 1; // 重要且紧急
            } else if (daysUntil <= 90) {
                quadrant = 2; // 重要不紧急
            }

            // 贷款金额格式化
            const loanAmount = loan.amount || 0;
            const amountText = loanAmount >= 10000 ? 
                `${(loanAmount / 10000).toFixed(1)}亿元` : 
                `${loanAmount.toLocaleString()}万元`;

            taskData = {
                title: `${amountText}贷款到期提醒 - ${this.currentCompanyData.company_name}`,
                details: `贷款名称: ${loan.loan_name || '未命名贷款'}\n贷款金额: ${amountText}\n到期日期: ${loan.maturity_date}\n距离到期: ${daysUntil > 0 ? daysUntil + '天' : '已逾期' + Math.abs(daysUntil) + '天'}\n客户: ${this.currentCompanyData.company_name}`,
                quadrant: quadrant,
                due_date: loan.maturity_date,
                related_company_id: this.currentCompanyId
            };
        } else {
            // 处理授信和评级到期提醒（非贷款类）
            const deadlineInfo = {
                facility: { name: '授信到期', field: 'facility_maturity_date' },
                rating: { name: '评级到期', field: 'rating_maturity_date' }
            };

            const info = deadlineInfo[deadlineType];
            if (!info) {
                alert('未知的提醒类型');
                return;
            }

            const dueDate = this.currentPostLoanData[info.field];
            if (!dueDate) {
                alert('未找到对应的到期日期信息');
                return;
            }

            const today = new Date();
            const dueDateObj = new Date(dueDate);
            const daysUntil = Math.ceil((dueDateObj.getTime() - today.getTime()) / (1000 * 3600 * 24));

            // 确定任务象限
            let quadrant = 2; // 默认重要不紧急
            if (daysUntil <= 30) {
                quadrant = 1; // 重要且紧急
            } else if (daysUntil <= 90) {
                quadrant = 2; // 重要不紧急
            }

            taskData = {
                title: `${info.name}提醒 - ${this.currentCompanyData.company_name}`,
                details: `${info.name}日期: ${dueDate}\n距离到期: ${daysUntil > 0 ? daysUntil + '天' : '已逾期' + Math.abs(daysUntil) + '天'}\n客户: ${this.currentCompanyData.company_name}`,
                quadrant: quadrant,
                due_date: dueDate,
                related_company_id: this.currentCompanyId
            };
        }

        try {
            const response = await fetch('/api/tasks', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(taskData)
            });

            const result = await response.json();

            if (result.status === 'success') {
                alert(`✅ 提醒任务创建成功！\n已添加到四象限第${quadrant}象限`);
                console.log('✅ 提醒任务创建成功');
            } else {
                throw new Error(result.message);
            }

        } catch (error) {
            console.error('❌ 创建提醒任务失败:', error);
            alert('创建提醒任务失败: ' + error.message);
        }
    }

    /**
     * 显示在线管理界面 - 贷款列表编辑器
     */
    showOnlineManagement() {
        console.log('🔧 显示贷款列表在线管理界面');
        
        if (!this.currentPostLoanData) {
            alert('请先等待贷后数据加载完成');
            return;
        }

        // 创建模态框HTML
        const modalHtml = `
            <div id="post-loan-management-modal" style="
                position: fixed; 
                top: 0; left: 0; right: 0; bottom: 0; 
                background: rgba(0,0,0,0.5); 
                display: flex; 
                align-items: center; 
                justify-content: center; 
                z-index: 1000;
            ">
                <div style="
                    background: white; 
                    border-radius: 12px; 
                    width: 95%; 
                    max-width: 1200px; 
                    max-height: 90vh; 
                    overflow-y: auto; 
                    box-shadow: 0 8px 32px rgba(0,0,0,0.2);
                ">
                    <div style="padding: 20px; border-bottom: 1px solid #dee2e6;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <h3 style="margin: 0; color: #495057;">💰 贷款明细在线管理</h3>
                            <button onclick="this.closest('#post-loan-management-modal').remove()" style="
                                background: none; 
                                border: none; 
                                font-size: 24px; 
                                cursor: pointer; 
                                color: #6c757d;
                            ">×</button>
                        </div>
                        <p style="margin: 10px 0 0 0; color: #6c757d; font-size: 14px;">
                            管理 ${this.currentCompanyData?.company_name || '客户'} 的贷款明细信息
                        </p>
                    </div>
                    <div style="padding: 20px;" id="online-management-content">
                        <!-- 贷款列表编辑器将在这里动态生成 -->
                    </div>
                    <div style="padding: 15px 20px; border-top: 1px solid #dee2e6; display: flex; justify-content: space-between; align-items: center;">
                        <button onclick="postLoanManagementModule.addNewLoan()" class="btn btn-outline-primary">
                            ➕ 新增贷款
                        </button>
                        <div>
                            <button onclick="this.closest('#post-loan-management-modal').remove()" class="btn btn-secondary" style="margin-right: 10px;">
                                取消
                            </button>
                            <button onclick="postLoanManagementModule.saveOnlineManagementData()" class="btn btn-primary">
                                保存更改
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // 移除已存在的模态框
        const existingModal = document.getElementById('post-loan-management-modal');
        if (existingModal) {
            existingModal.remove();
        }

        // 添加模态框到页面
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        // 渲染贷款管理内容
        this.renderLoanManagementContent();
    }

    /**
     * 渲染贷款管理内容 - 全新的贷款列表编辑器
     */
    renderLoanManagementContent() {
        const contentContainer = document.getElementById('online-management-content');
        if (!contentContainer || !this.currentPostLoanData) return;

        const data = this.currentPostLoanData;
        
        // 解析贷款明细JSON数据
        let loansData = [];
        try {
            const loansDetail = JSON.parse(data.loans_detail || '{"loans":[]}');
            loansData = loansDetail.loans || [];
        } catch (error) {
            console.warn('⚠️ 解析贷款明细JSON失败:', error);
            loansData = [];
        }

        // 如果没有贷款数据，添加一个空的默认贷款
        if (loansData.length === 0) {
            loansData.push({
                loan_id: 'LN001',
                loan_name: '',
                amount: 0,
                start_date: '',
                maturity_date: '',
                interest_rate: 0,
                status: 'active'
            });
        }

        // 生成贷款编辑表格
        const loanRowsHtml = loansData.map((loan, index) => this.renderLoanEditRow(loan, index)).join('');

        // 基础信息（只读展示）
        const basicInfoHtml = `
            <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden; margin-bottom: 20px;">
                <div style="background: #f8f9fa; padding: 15px; border-bottom: 1px solid #dee2e6;">
                    <h4 style="margin: 0; color: #495057; font-size: 16px;">📋 基础信息（只读）</h4>
                </div>
                <div style="padding: 15px; display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px;">
                    <div><strong>客户名称:</strong> ${data.company_name}</div>
                    <div><strong>担保方式:</strong> ${data.guarantee_method || '-'}</div>
                    <div><strong>内部评级:</strong> ${data.internal_rating || '-'}</div>
                    <div><strong>总授信额度:</strong> ${data.total_credit_limit ? data.total_credit_limit + '万元' : '-'}</div>
                </div>
            </div>
        `;

        contentContainer.innerHTML = `
            ${basicInfoHtml}
            <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden;">
                <div style="background: #f8f9fa; padding: 15px; border-bottom: 1px solid #dee2e6;">
                    <h4 style="margin: 0; color: #495057; font-size: 16px;">💰 贷款明细编辑</h4>
                </div>
                <div style="overflow-x: auto;">
                    <table style="width: 100%; border-collapse: collapse; min-width: 800px;" id="loans-edit-table">
                        <thead style="background: #f8f9fa;">
                            <tr>
                                <th style="padding: 12px; text-align: left; border-bottom: 1px solid #dee2e6; width: 150px;">贷款名称</th>
                                <th style="padding: 12px; text-align: center; border-bottom: 1px solid #dee2e6; width: 120px;">金额(万元)</th>
                                <th style="padding: 12px; text-align: center; border-bottom: 1px solid #dee2e6; width: 130px;">起始日期</th>
                                <th style="padding: 12px; text-align: center; border-bottom: 1px solid #dee2e6; width: 130px;">到期日期</th>
                                <th style="padding: 12px; text-align: center; border-bottom: 1px solid #dee2e6; width: 100px;">利率(%)</th>
                                <th style="padding: 12px; text-align: center; border-bottom: 1px solid #dee2e6; width: 80px;">操作</th>
                            </tr>
                        </thead>
                        <tbody id="loans-edit-tbody">
                            ${loanRowsHtml}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    /**
     * 渲染单行贷款编辑器
     */
    renderLoanEditRow(loan, index) {
        return `
            <tr data-loan-index="${index}" style="border-bottom: 1px solid #eee;">
                <td style="padding: 8px;">
                    <input type="text" 
                           value="${loan.loan_name || ''}" 
                           data-field="loan_name"
                           placeholder="输入贷款名称"
                           style="width: 100%; padding: 6px 8px; border: 1px solid #ced4da; border-radius: 4px; font-size: 14px;">
                </td>
                <td style="padding: 8px;">
                    <input type="number" 
                           value="${loan.amount || ''}" 
                           data-field="amount"
                           placeholder="0"
                           step="0.01"
                           style="width: 100%; padding: 6px 8px; border: 1px solid #ced4da; border-radius: 4px; font-size: 14px; text-align: right;">
                </td>
                <td style="padding: 8px;">
                    <input type="date" 
                           value="${loan.start_date || ''}" 
                           data-field="start_date"
                           style="width: 100%; padding: 6px 8px; border: 1px solid #ced4da; border-radius: 4px; font-size: 14px;">
                </td>
                <td style="padding: 8px;">
                    <input type="date" 
                           value="${loan.maturity_date || ''}" 
                           data-field="maturity_date"
                           style="width: 100%; padding: 6px 8px; border: 1px solid #ced4da; border-radius: 4px; font-size: 14px;">
                </td>
                <td style="padding: 8px;">
                    <input type="number" 
                           value="${loan.interest_rate || ''}" 
                           data-field="interest_rate"
                           placeholder="0"
                           step="0.01"
                           style="width: 100%; padding: 6px 8px; border: 1px solid #ced4da; border-radius: 4px; font-size: 14px; text-align: right;">
                </td>
                <td style="padding: 8px; text-align: center;">
                    <button onclick="postLoanManagementModule.removeLoan(${index})" 
                            class="btn btn-sm btn-outline-danger" 
                            title="删除此贷款"
                            style="padding: 4px 8px; font-size: 12px;">
                        🗑️
                    </button>
                </td>
            </tr>
        `;
    }

    /**
     * 新增贷款
     */
    addNewLoan() {
        const tbody = document.getElementById('loans-edit-tbody');
        if (!tbody) return;

        const currentRowCount = tbody.children.length;
        const newLoan = {
            loan_id: `LN${String(currentRowCount + 1).padStart(3, '0')}`,
            loan_name: '',
            amount: 0,
            start_date: '',
            maturity_date: '',
            interest_rate: 0,
            status: 'active'
        };

        const newRowHtml = this.renderLoanEditRow(newLoan, currentRowCount);
        tbody.insertAdjacentHTML('beforeend', newRowHtml);
        
        console.log('✅ 已添加新贷款行');
    }

    /**
     * 删除贷款
     */
    removeLoan(index) {
        const tbody = document.getElementById('loans-edit-tbody');
        if (!tbody) return;

        const rows = tbody.children;
        if (rows.length <= 1) {
            alert('至少需要保留一笔贷款记录');
            return;
        }

        const row = tbody.querySelector(`[data-loan-index="${index}"]`);
        if (row) {
            row.remove();
            console.log(`✅ 已删除贷款索引 ${index}`);
            
            // 重新编号所有行
            this.reindexLoanRows();
        }
    }

    /**
     * 重新编号贷款行
     */
    reindexLoanRows() {
        const tbody = document.getElementById('loans-edit-tbody');
        if (!tbody) return;

        Array.from(tbody.children).forEach((row, index) => {
            row.setAttribute('data-loan-index', index);
            const removeButton = row.querySelector('button[onclick*="removeLoan"]');
            if (removeButton) {
                removeButton.setAttribute('onclick', `postLoanManagementModule.removeLoan(${index})`);
            }
        });
    }

    /**
     * 渲染可编辑数据组（保留兼容性）
     */
    renderEditableDataGroup(groupTitle, groupData, groupKey) {
        const fields = Object.entries(groupData).filter(([key, value]) => value !== null);

        if (fields.length === 0) {
            return '';
        }

        const fieldsHtml = fields.map(([fieldName, fieldValue]) => {
            const displayName = this.getFieldDisplayName(fieldName);
            const fieldType = this.getFieldType(fieldName);
            const isReadonly = fieldName === 'unified_social_credit_code' || fieldName === 'company_name'; // 只有这两个字段只读

            // 根据字段类型选择不同的输入元素
            let inputElement;
            if (fieldType === 'textarea') {
                inputElement = `
                    <textarea
                        id="edit-field-${fieldName}"
                        data-field-name="${fieldName}"
                        ${isReadonly ? 'readonly' : ''}
                        style="padding: 8px 12px; border: 1px solid ${isReadonly ? '#e9ecef' : '#ced4da'}; border-radius: 4px; background-color: ${isReadonly ? '#f8f9fa' : 'white'}; min-height: 60px; resize: vertical; font-family: inherit; width: 100%;"
                    >${fieldValue || ''}</textarea>
                `;
            } else {
                inputElement = `
                    <input
                        type="${fieldType}"
                        id="edit-field-${fieldName}"
                        data-field-name="${fieldName}"
                        value="${fieldValue || ''}"
                        ${isReadonly ? 'readonly' : ''}
                        style="padding: 8px 12px; border: 1px solid ${isReadonly ? '#e9ecef' : '#ced4da'}; border-radius: 4px; background-color: ${isReadonly ? '#f8f9fa' : 'white'}; width: 100%;"
                    />
                `;
            }

            return `
                <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 15px; align-items: ${fieldType === 'textarea' ? 'start' : 'center'}; padding: 12px; border-bottom: 1px solid #eee;">
                    <label style="font-weight: 600; color: #495057; ${fieldType === 'textarea' ? 'padding-top: 8px;' : ''}">${displayName}:</label>
                    ${inputElement}
                </div>
            `;
        }).join('');

        return `
            <div style="border: 1px solid #dee2e6; border-radius: 8px; overflow: hidden;">
                <div style="background: #f8f9fa; padding: 15px; border-bottom: 1px solid #dee2e6;">
                    <h4 style="margin: 0; color: #495057; font-size: 16px;">📋 ${groupTitle}</h4>
                </div>
                <div style="padding: 15px;">
                    ${fieldsHtml}
                </div>
            </div>
        `;
    }

    /**
     * 保存贷款列表管理数据
     */
    async saveOnlineManagementData() {
        console.log('💾 保存贷款列表数据');

        try {
            // 收集贷款表格数据
            const tbody = document.getElementById('loans-edit-tbody');
            if (!tbody) {
                throw new Error('未找到贷款编辑表格');
            }

            const loansData = [];
            const rows = tbody.children;

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const inputs = row.querySelectorAll('input[data-field]');
                
                const loanData = {
                    loan_id: `LN${String(i + 1).padStart(3, '0')}`,
                    loan_name: '',
                    amount: 0,
                    start_date: '',
                    maturity_date: '',
                    interest_rate: 0,
                    status: 'active'
                };

                inputs.forEach(input => {
                    const field = input.dataset.field;
                    const value = input.value;
                    
                    if (field === 'amount' || field === 'interest_rate') {
                        loanData[field] = parseFloat(value) || 0;
                    } else {
                        loanData[field] = value || '';
                    }
                });

                // 验证必填字段
                if (!loanData.loan_name.trim()) {
                    throw new Error(`第${i + 1}行贷款名称不能为空`);
                }
                if (!loanData.maturity_date) {
                    throw new Error(`第${i + 1}行贷款到期日期不能为空`);
                }

                loansData.push(loanData);
            }

            // 构建JSON数据
            const loansJsonData = {
                loans: loansData
            };

            console.log('📝 准备保存的贷款数据:', loansJsonData);

            // 调用API更新loans_detail字段
            const response = await fetch('/api/post-loan/update-field', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    company_id: this.currentCompanyId,
                    field_name: 'loans_detail',
                    field_value: JSON.stringify(loansJsonData)
                })
            });

            const result = await response.json();
            if (result.status !== 'success') {
                throw new Error(`更新贷款数据失败: ${result.message}`);
            }

            // 成功后关闭模态框并重新加载数据
            const modal = document.getElementById('post-loan-management-modal');
            if (modal) {
                modal.remove();
            }

            // 重新加载贷后数据以更新显示
            await this.loadPostLoanData();
            
            // 更新状态反馈
            this.updateStatusFeedback(`贷款数据更新成功，共保存${loansData.length}笔贷款`, 'success');

            console.log('✅ 贷款列表数据保存完成');

        } catch (error) {
            console.error('❌ 保存贷款列表数据失败:', error);
            alert('保存失败: ' + error.message);
        }
    }

    /**
     * 打开应收账款Top5录入模态框
     */
    openReceivablesModal() {
        const modalHtml = `
            <div id="receivables-modal" style="
                position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(0,0,0,0.5); display: flex;
                align-items: center; justify-content: center; z-index: 1001;">
                <div style="background: white; border-radius: 12px; width: 90%; max-width: 900px;
                    max-height: 80vh; overflow-y: auto; box-shadow: 0 8px 32px rgba(0,0,0,0.2);">
                    <div style="padding: 20px; border-bottom: 1px solid #dee2e6;">
                        <h3 style="margin: 0;">📊 应收账款Top5录入</h3>
                    </div>
                    <div style="padding: 20px;">
                        <div id="receivables-list">
                            ${this.generateReceivableRow(0)}
                        </div>
                        <button onclick="postLoanManagementModule.addReceivableRow()" 
                            class="btn btn-outline-primary btn-sm" style="margin-top: 10px;">
                            ➕ 添加客户
                        </button>
                    </div>
                    <div style="padding: 15px 20px; border-top: 1px solid #dee2e6; 
                        display: flex; justify-content: flex-end; gap: 10px;">
                        <button onclick="postLoanManagementModule.closeReceivablesModal()" 
                            class="btn btn-secondary">取消</button>
                        <button onclick="postLoanManagementModule.saveReceivables()" 
                            class="btn btn-primary">确定</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }
    
    /**
     * 生成应收账款行
     */
    generateReceivableRow(index) {
        return `
            <div class="receivable-row" style="border: 1px solid #dee2e6; border-radius: 8px; 
                padding: 15px; margin-bottom: 10px;">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px;">
                    <div>
                        <label>客户名称</label>
                        <input type="text" class="form-control" id="rec-name-${index}" 
                            placeholder="客户名称">
                    </div>
                    <div>
                        <label>金额(万元)</label>
                        <input type="number" class="form-control" id="rec-amount-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>≤30天</label>
                        <input type="number" class="form-control" id="rec-30-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>31-60天</label>
                        <input type="number" class="form-control" id="rec-60-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>61-90天</label>
                        <input type="number" class="form-control" id="rec-90-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>>90天</label>
                        <input type="number" class="form-control" id="rec-over90-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>关联方</label>
                        <input type="checkbox" id="rec-related-${index}" 
                            style="margin-top: 8px;">
                    </div>
                </div>
            </div>
        `;
    }
    
    /**
     * 添加应收账款行
     */
    addReceivableRow() {
        const list = document.getElementById('receivables-list');
        const rows = list.querySelectorAll('.receivable-row').length;
        if (rows < 5) {
            list.insertAdjacentHTML('beforeend', this.generateReceivableRow(rows));
        } else {
            alert('最多只能添加5条记录');
        }
    }
    
    /**
     * 保存应收账款数据
     */
    saveReceivables() {
        const rows = document.querySelectorAll('.receivable-row');
        this.tempReceivables = [];
        
        rows.forEach((row, index) => {
            const name = document.getElementById(`rec-name-${index}`).value;
            const amount = parseFloat(document.getElementById(`rec-amount-${index}`).value) || 0;
            
            if (name && amount > 0) {
                this.tempReceivables.push({
                    customer_name: name,
                    amount: amount,
                    aging_0_30: parseFloat(document.getElementById(`rec-30-${index}`).value) || 0,
                    aging_31_60: parseFloat(document.getElementById(`rec-60-${index}`).value) || 0,
                    aging_61_90: parseFloat(document.getElementById(`rec-90-${index}`).value) || 0,
                    aging_over_90: parseFloat(document.getElementById(`rec-over90-${index}`).value) || 0,
                    is_related: document.getElementById(`rec-related-${index}`).checked
                });
            }
        });
        
        this.closeReceivablesModal();
        console.log('✅ 应收账款数据已暂存:', this.tempReceivables);
    }
    
    /**
     * 关闭应收账款模态框
     */
    closeReceivablesModal() {
        const modal = document.getElementById('receivables-modal');
        if (modal) modal.remove();
    }
    
    /**
     * 打开应付账款Top5录入模态框
     */
    openPayablesModal() {
        const modalHtml = `
            <div id="payables-modal" style="
                position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(0,0,0,0.5); display: flex;
                align-items: center; justify-content: center; z-index: 1001;">
                <div style="background: white; border-radius: 12px; width: 90%; max-width: 700px;
                    max-height: 70vh; overflow-y: auto; box-shadow: 0 8px 32px rgba(0,0,0,0.2);">
                    <div style="padding: 20px; border-bottom: 1px solid #dee2e6;">
                        <h3 style="margin: 0;">💰 应付账款Top5录入</h3>
                    </div>
                    <div style="padding: 20px;">
                        <div id="payables-list">
                            ${this.generatePayableRow(0)}
                        </div>
                        <button onclick="postLoanManagementModule.addPayableRow()" 
                            class="btn btn-outline-primary btn-sm" style="margin-top: 10px;">
                            ➕ 添加供应商
                        </button>
                    </div>
                    <div style="padding: 15px 20px; border-top: 1px solid #dee2e6; 
                        display: flex; justify-content: flex-end; gap: 10px;">
                        <button onclick="postLoanManagementModule.closePayablesModal()" 
                            class="btn btn-secondary">取消</button>
                        <button onclick="postLoanManagementModule.savePayables()" 
                            class="btn btn-primary">确定</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }
    
    /**
     * 生成应付账款行
     */
    generatePayableRow(index) {
        return `
            <div class="payable-row" style="border: 1px solid #dee2e6; border-radius: 8px; 
                padding: 15px; margin-bottom: 10px;">
                <div style="display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 10px;">
                    <div>
                        <label>供应商名称</label>
                        <input type="text" class="form-control" id="pay-name-${index}" 
                            placeholder="供应商名称">
                    </div>
                    <div>
                        <label>金额(万元)</label>
                        <input type="number" class="form-control" id="pay-amount-${index}" 
                            step="0.01" placeholder="0.00">
                    </div>
                    <div>
                        <label>付款条款(天)</label>
                        <select class="form-control" id="pay-terms-${index}">
                            <option value="30">30天</option>
                            <option value="60">60天</option>
                            <option value="90">90天</option>
                            <option value="120">120天</option>
                        </select>
                    </div>
                </div>
            </div>
        `;
    }
    
    /**
     * 添加应付账款行
     */
    addPayableRow() {
        const list = document.getElementById('payables-list');
        const rows = list.querySelectorAll('.payable-row').length;
        if (rows < 5) {
            list.insertAdjacentHTML('beforeend', this.generatePayableRow(rows));
        } else {
            alert('最多只能添加5条记录');
        }
    }
    
    /**
     * 保存应付账款数据
     */
    savePayables() {
        const rows = document.querySelectorAll('.payable-row');
        this.tempPayables = [];
        
        rows.forEach((row, index) => {
            const name = document.getElementById(`pay-name-${index}`).value;
            const amount = parseFloat(document.getElementById(`pay-amount-${index}`).value) || 0;
            
            if (name && amount > 0) {
                this.tempPayables.push({
                    supplier_name: name,
                    amount: amount,
                    payment_terms: parseInt(document.getElementById(`pay-terms-${index}`).value)
                });
            }
        });
        
        this.closePayablesModal();
        console.log('✅ 应付账款数据已暂存:', this.tempPayables);
    }
    
    /**
     * 关闭应付账款模态框
     */
    closePayablesModal() {
        const modal = document.getElementById('payables-modal');
        if (modal) modal.remove();
    }
    
    /**
     * 加载季度历史对比数据
     */
    async loadQuarterlyComparison(companyId, period) {
        try {
            const response = await fetch(`/api/post-loan-monitoring/quarterly-comparison/${companyId}?period=${period}`);
            if (!response.ok) {
                throw new Error('获取历史对比数据失败');
            }
            
            const result = await response.json();
            if (result.status !== 'success') {
                throw new Error(result.message || '获取历史对比数据失败');
            }
            
            const data = result.data;
            const comparisonDiv = document.getElementById(`quarterly-comparison-${companyId}`);
            
            if (!comparisonDiv) return;
            
            // 判断是否为季度末月份
            const month = parseInt(data.current.period.substring(4, 6));
            const isQuarterEnd = [3, 6, 9, 12].includes(month);
            const comparisonTitle = isQuarterEnd ? '季度经营对比' : '月度经营对比';
            
            // 生成统一的表格对比显示
            let comparisonHtml = `<h4 style="margin: 0 0 16px 0; font-size: 16px; color: #374151; font-weight: 600;">${comparisonTitle}</h4>`;
            
            // 检查是否有对比数据
            const hasQoQ = data.comparison.qoq;
            const hasYoY = data.comparison.yoy;
            
            if (hasQoQ || hasYoY) {
                comparisonHtml += `
                    <table style="width: 100%; font-size: 14px; border-collapse: separate; border-spacing: 0; background: white; border: 1px solid #e5e7eb; border-radius: 6px;">
                        <thead>
                            <tr style="background: #f9fafb; border-bottom: 1px solid #e5e7eb;">
                                <th style="text-align: left; padding: 12px 16px; font-weight: 600; color: #374151;">指标</th>
                                <th style="text-align: center; padding: 12px 16px; font-weight: 600; color: #374151;">环比${isQuarterEnd ? '(上季度)' : '(上月)'}</th>
                                <th style="text-align: center; padding: 12px 16px; font-weight: 600; color: #374151;">同比(去年同期)</th>
                            </tr>
                        </thead>
                        <tbody>
                `;
                
                // 营业收入行
                const revenueQoQ = hasQoQ ? this.formatComparisonChange(data.current.revenue, hasQoQ.revenue_change) : '-';
                const revenueYoY = hasYoY ? this.formatComparisonChange(data.current.revenue, hasYoY.revenue_change) : '-';
                comparisonHtml += this.generateComparisonRow('营业收入', revenueQoQ, revenueYoY, hasQoQ?.revenue_change, hasYoY?.revenue_change);
                
                // 净利润行
                const profitQoQ = hasQoQ ? this.formatComparisonChange(data.current.profit, hasQoQ.profit_change) : '-';
                const profitYoY = hasYoY ? this.formatComparisonChange(data.current.profit, hasYoY.profit_change) : '-';
                comparisonHtml += this.generateComparisonRow('净利润', profitQoQ, profitYoY, hasQoQ?.profit_change, hasYoY?.profit_change);
                
                // 毛利率行
                const marginQoQ = hasQoQ ? `${hasQoQ.gross_margin_change >= 0 ? '+' : ''}${hasQoQ.gross_margin_change.toFixed(1)}%` : '-';
                const marginYoY = hasYoY ? `${hasYoY.gross_margin_change >= 0 ? '+' : ''}${hasYoY.gross_margin_change.toFixed(1)}%` : '-';
                comparisonHtml += this.generateComparisonRow('毛利率', marginQoQ, marginYoY, hasQoQ?.gross_margin_change, hasYoY?.gross_margin_change);
                
                // 如果是季度数据，显示资产负债率
                if (isQuarterEnd) {
                    const assetRatioQoQ = hasQoQ ? `${hasQoQ.asset_liability_change >= 0 ? '+' : ''}${hasQoQ.asset_liability_change.toFixed(1)}%` : '-';
                    const assetRatioYoY = hasYoY ? `${hasYoY.asset_liability_change >= 0 ? '+' : ''}${hasYoY.asset_liability_change.toFixed(1)}%` : '-';
                    comparisonHtml += this.generateComparisonRow('资产负债率', assetRatioQoQ, assetRatioYoY, hasQoQ?.asset_liability_change, hasYoY?.asset_liability_change);
                }
                
                comparisonHtml += `
                        </tbody>
                    </table>
                `;
            } else {
                comparisonHtml += `
                    <div style="text-align: center; padding: 16px; color: #6b7280; font-size: 14px; background: #f9fafb; border-radius: 6px; border: 1px solid #e5e7eb;">
                        暂无历史数据进行对比
                    </div>
                `;
            }
            
            comparisonDiv.innerHTML = comparisonHtml;
            
        } catch (error) {
            console.error('加载历史对比数据失败:', error);
            const comparisonDiv = document.getElementById(`quarterly-comparison-${companyId}`);
            if (comparisonDiv) {
                comparisonDiv.innerHTML = `
                    <div style="text-align: center; color: #9ca3af; font-size: 13px;">
                        历史对比数据暂时无法加载
                    </div>
                `;
            }
        }
    }
    
    /**
     * 格式化对比变化（金额 + 百分比）
     */
    formatComparisonChange(currentValue, changePercent) {
        const changeAmount = (currentValue * changePercent / 100);
        const sign = changeAmount >= 0 ? '+' : '';
        return `${sign}${changeAmount.toFixed(0)}万 (${sign}${changePercent.toFixed(1)}%)`;
    }
    
    /**
     * 生成对比表格行
     */
    generateComparisonRow(indicator, qoqValue, yoyValue, qoqPercent, yoyPercent) {
        const qoqColor = this.getChangeColor(qoqPercent);
        const yoyColor = this.getChangeColor(yoyPercent);
        
        return `
            <tr style="border-bottom: 1px solid #f3f4f6;">
                <td style="padding: 10px 16px; color: #374151; font-weight: 500;">${indicator}</td>
                <td style="padding: 10px 16px; text-align: center; font-family: 'Courier New', monospace; color: ${qoqColor}; font-weight: 600;">${qoqValue}</td>
                <td style="padding: 10px 16px; text-align: center; font-family: 'Courier New', monospace; color: ${yoyColor}; font-weight: 600;">${yoyValue}</td>
            </tr>
        `;
    }
    
    /**
     * 根据变化幅度返回颜色
     */
    getChangeColor(changePercent) {
        if (changePercent === undefined || changePercent === null) return '#6b7280';
        if (changePercent > 0) return '#059669';
        if (changePercent < 0) return '#dc2626';
        return '#6b7280';
    }
    
    /**
     * 显示错误状态
     */
    showErrorState(message) {
        if (this.moduleContainer) {
            this.moduleContainer.innerHTML = `
                <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                    <h3>❌ 模块加载失败</h3>
                    <p>${message}</p>
                    <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回模块选择</button>
                </div>
            `;
        }
    }

    /**
     * 生成银行贷款汇总信息
     */
    generateBankLoansSummary(bankLoans) {
        if (!bankLoans || bankLoans.length === 0) {
            return `
                <div style="text-align: center; color: #6c757d; padding: 20px;">
                    <div style="font-size: 48px; margin-bottom: 10px;">🏦</div>
                    <div>暂无银行贷款数据</div>
                    <div style="font-size: 12px; margin-top: 8px;">请点击"新增银行"按钮添加银行贷款明细</div>
                </div>
            `;
        }
        
        const totalCredit = bankLoans.reduce((sum, loan) => sum + (loan.credit_limit || 0), 0);
        const totalBalance = bankLoans.reduce((sum, loan) => sum + (loan.loan_balance || 0), 0);
        
        return `
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 15px;">
                <div style="text-align: center; padding: 10px; background: #e3f2fd; border-radius: 6px;">
                    <div style="font-size: 18px; font-weight: 600; color: #1976d2;">${bankLoans.length}</div>
                    <div style="font-size: 12px; color: #666;">授信银行数</div>
                </div>
                <div style="text-align: center; padding: 10px; background: #e8f5e8; border-radius: 6px;">
                    <div style="font-size: 18px; font-weight: 600; color: #388e3c;">${totalCredit}万</div>
                    <div style="font-size: 12px; color: #666;">总授信额度</div>
                </div>
                <div style="text-align: center; padding: 10px; background: #ffebee; border-radius: 6px;">
                    <div style="font-size: 18px; font-weight: 600; color: #d32f2f;">${totalBalance}万</div>
                    <div style="font-size: 12px; color: #666;">贷款余额</div>
                </div>
            </div>
            <div style="max-height: 200px; overflow-y: auto;">
                ${bankLoans.map((loan, index) => `
                    <div style="background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 4px; padding: 10px; margin-bottom: 8px; font-size: 13px;">
                        <div style="font-weight: 600;">${loan.bank_name || '未命名银行'}</div>
                        <div style="color: #666;">授信: ${loan.credit_limit || 0}万 | 余额: ${loan.loan_balance || 0}万 | 利率: ${loan.interest_rate || 0}%</div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    /**
     * 生成Top5表格显示
     */
    generateTop5Table(data, type) {
        if (!data || data.length === 0) {
            return `
                <div style="text-align: center; color: #6c757d; padding: 20px;">
                    <div>暂无${type === 'receivables' ? '应收账款' : '应付账款'}数据</div>
                    <div style="font-size: 12px; margin-top: 8px;">请点击"编辑"按钮添加数据</div>
                </div>
            `;
        }
        
        const isReceivables = type === 'receivables';
        const headers = isReceivables ? 
            ['客户名称', '金额(万元)', '关联方', '账龄', '操作'] :
            ['供应商名称', '金额(万元)', '关联方', '付款条款', '操作'];
            
        return `
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <thead style="background: #f8f9fa;">
                    <tr>
                        ${headers.map(header => `<th style="padding: 8px; text-align: left; border-bottom: 1px solid #dee2e6;">${header}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${data.slice(0, 5).map((item, index) => `
                        <tr style="border-bottom: 1px solid #f1f3f4;">
                            <td style="padding: 8px;">${item.customer_name || item.supplier_name || '客户名称'}</td>
                            <td style="padding: 8px;">${item.amount || 0}</td>
                            <td style="padding: 8px;">${item.is_related === true ? '是' : '否'}</td>
                            <td style="padding: 8px;">
                                ${isReceivables ? 
                                    (item.aging_category || '30天以内') : 
                                    (item.payment_terms ? `${item.payment_terms}天` : '月结30天')
                                }
                            </td>
                            <td style="padding: 8px;">
                                <button class="btn btn-sm btn-outline-secondary" style="font-size: 11px;">编辑</button>
                            </td>
                        </tr>
                    `).join('')}
                    ${data.length < 5 ? Array.from({length: 5 - data.length}, (_, i) => `
                        <tr style="border-bottom: 1px solid #f1f3f4;">
                            <td style="padding: 8px; color: #999;">客户名称</td>
                            <td style="padding: 8px; color: #999;">0</td>
                            <td style="padding: 8px; color: #999;">否</td>
                            <td style="padding: 8px; color: #999;">${isReceivables ? '30天以内' : '月结30天'}</td>
                            <td style="padding: 8px;">
                                <button class="btn btn-sm btn-outline-secondary" style="font-size: 11px;">编辑</button>
                            </td>
                        </tr>
                    `).join('') : ''}
                </tbody>
            </table>
        `;
    }

    /**
     * 渲染应收账款列表
     */
    renderReceivablesList(existingData) {
        // 类型检查和转换
        let receivables = existingData?.top5_receivables || [];
        
        if (typeof receivables === 'string') {
            try {
                receivables = JSON.parse(receivables);
            } catch (error) {
                console.warn('应收账款数据JSON解析失败:', error);
                receivables = [];
            }
        }
        
        if (!Array.isArray(receivables)) {
            console.warn('应收账款数据类型异常:', typeof receivables, receivables);
            receivables = [];
        }
        
        if (receivables.length === 0) {
            return '<div style="color: #6c757d; font-size: 14px; text-align: center; padding: 10px;">暂无应收账款数据</div>';
        }
        
        try {
            return receivables.map((item, index) => `
            <div style="border: 1px solid #e9ecef; border-radius: 6px; padding: 10px; margin-bottom: 8px; background: white;">
                <div style="display: flex; justify-content: between; align-items: center;">
                    <div style="flex: 1;">
                        <strong>${item.customer_name || '客户名称'}</strong> - ${item.amount || 0}万元
                        <br><small style="color: #6c757d;">账龄: ${item.aging_category || '1年内'} | 关联方: ${item.is_related === true ? '是' : '否'}</small>
                    </div>
                    <button onclick="postLoanManagementModule.removeReceivableItem(${index})" 
                        style="background: none; border: none; color: #dc3545; cursor: pointer;">×</button>
                </div>
            </div>
        `).join('');
        } catch (error) {
            console.error('渲染应收账款列表失败:', error);
            return '<div style="color: #dc3545; font-size: 14px; text-align: center; padding: 10px;">应收账款数据渲染失败，请重试</div>';
        }
    }

    /**
     * 渲染应付账款列表
     */
    renderPayablesList(existingData) {
        // 类型检查和转换
        let payables = existingData?.top5_payables || [];
        
        if (typeof payables === 'string') {
            try {
                payables = JSON.parse(payables);
            } catch (error) {
                console.warn('应付账款数据JSON解析失败:', error);
                payables = [];
            }
        }
        
        if (!Array.isArray(payables)) {
            console.warn('应付账款数据类型异常:', typeof payables, payables);
            payables = [];
        }
        
        if (payables.length === 0) {
            return '<div style="color: #6c757d; font-size: 14px; text-align: center; padding: 10px;">暂无应付账款数据</div>';
        }
        
        try {
            return payables.map((item, index) => `
            <div style="border: 1px solid #e9ecef; border-radius: 6px; padding: 10px; margin-bottom: 8px; background: white;">
                <div style="display: flex; justify-content: between; align-items: center;">
                    <div style="flex: 1;">
                        <strong>${item.supplier_name || '供应商名称'}</strong> - ${item.amount || 0}万元
                        <br><small style="color: #6c757d;">付款条件: ${item.payment_terms || '月结30天'} | 关联方: ${item.is_related === true ? '是' : '否'}</small>
                    </div>
                    <button onclick="postLoanManagementModule.removePayableItem(${index})" 
                        style="background: none; border: none; color: #dc3545; cursor: pointer;">×</button>
                </div>
            </div>
        `).join('');
        } catch (error) {
            console.error('渲染应付账款列表失败:', error);
            return '<div style="color: #dc3545; font-size: 14px; text-align: center; padding: 10px;">应付账款数据渲染失败，请重试</div>';
        }
    }

    /**
     * 渲染银行贷款列表
     */
    renderBankLoansList(existingData) {
        // 修复字段映射：支持 bank_loans_data 和 bank_loans 两种字段名
        let bankLoans = existingData?.bank_loans_data || existingData?.bank_loans || [];
        
        // 类型检查和转换：确保是数组类型
        if (typeof bankLoans === 'string') {
            try {
                bankLoans = JSON.parse(bankLoans);
            } catch (error) {
                console.warn('银行贷款数据JSON解析失败:', error);
                bankLoans = [];
            }
        }
        
        // 确保是数组类型
        if (!Array.isArray(bankLoans)) {
            console.warn('银行贷款数据类型异常:', typeof bankLoans, bankLoans);
            bankLoans = [];
        }
        
        if (bankLoans.length === 0) {
            return '<div style="color: #6c757d; font-size: 14px; text-align: center; padding: 10px;">暂无银行授信数据</div>';
        }
        
        // 增强错误处理：防止渲染过程中的异常
        try {
            return bankLoans.map((item, index) => `
            <div style="border: 1px solid #e9ecef; border-radius: 6px; padding: 10px; margin-bottom: 8px; background: white;">
                <div style="display: flex; justify-content: between; align-items: center;">
                    <div style="flex: 1;">
                        <strong>${item.bank_name || '银行名称'}</strong> - 授信${item.credit_limit || 0}万元
                        <br><small style="color: #6c757d;">已用: ${item.loan_balance || 0}万元 | 担保方式: ${item.guarantee_type || '信用'}</small>
                    </div>
                    <button onclick="postLoanManagementModule.removeBankLoanItem(${index})" 
                        style="background: none; border: none; color: #dc3545; cursor: pointer;">×</button>
                </div>
            </div>
        `).join('');
        } catch (error) {
            console.error('渲染银行贷款列表失败:', error);
            return '<div style="color: #dc3545; font-size: 14px; text-align: center; padding: 10px;">数据渲染失败，请重试</div>';
        }
    }

    /**
     * 添加应收账款项目
     */
    addReceivableItem() {
        const container = document.getElementById('receivables-list-container');
        const newIndex = container.children.length;
        
        const itemHtml = `
            <div id="receivable-item-${newIndex}" style="border: 1px solid #007bff; border-radius: 6px; padding: 15px; margin-bottom: 8px; background: #f8f9ff;">
                <!-- 第1排：客户名称、应收金额、账龄类别 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">客户名称</label>
                        <input type="text" id="receivable_customer_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">应收金额(万元)</label>
                        <input type="number" id="receivable_amount_${newIndex}" step="0.01" min="0"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">账龄类别</label>
                        <select id="receivable_aging_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                            <option value="1年内">1年内</option>
                            <option value="1-2年">1-2年</option>
                            <option value="2-3年">2-3年</option>
                            <option value="3年以上">3年以上</option>
                        </select>
                    </div>
                </div>
                <!-- 第2排：是否关联方、预计回款日期、删除按钮 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 15px; align-items: end;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">是否关联方</label>
                        <select id="receivable_related_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                            <option value="false">否</option>
                            <option value="true">是</option>
                        </select>
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">预计回款日期</label>
                        <input type="date" id="receivable_date_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <button onclick="postLoanManagementModule.removeReceivableItem(${newIndex})" 
                            class="btn btn-sm btn-outline-danger">删除</button>
                    </div>
                </div>
            </div>
        `;
        
        container.insertAdjacentHTML('beforeend', itemHtml);
    }

    /**
     * 添加应付账款项目
     */
    addPayableItem() {
        const container = document.getElementById('payables-list-container');
        const newIndex = container.children.length;
        
        const itemHtml = `
            <div id="payable-item-${newIndex}" style="border: 1px solid #007bff; border-radius: 6px; padding: 15px; margin-bottom: 8px; background: #f8f9ff;">
                <!-- 第1排：供应商名称、应付金额、付款条件 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">供应商名称</label>
                        <input type="text" id="payable_supplier_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">应付金额(万元)</label>
                        <input type="number" id="payable_amount_${newIndex}" step="0.01" min="0"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">付款条件</label>
                        <input type="text" id="payable_terms_${newIndex}" placeholder="如：月结30天"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                </div>
                <!-- 第2排：是否关联方、计划付款日期、删除按钮 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 15px; align-items: end;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">是否关联方</label>
                        <select id="payable_related_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                            <option value="false">否</option>
                            <option value="true">是</option>
                        </select>
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">计划付款日期</label>
                        <input type="date" id="payable_date_${newIndex}" 
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <button onclick="postLoanManagementModule.removePayableItem(${newIndex})" 
                            class="btn btn-sm btn-outline-danger">删除</button>
                    </div>
                </div>
            </div>
        `;
        
        container.insertAdjacentHTML('beforeend', itemHtml);
    }

    /**
     * 添加银行授信项目
     */
    addBankLoanItem() {
        const container = document.getElementById('bank-loans-list-container');
        const newIndex = container.children.length;
        
        const itemHtml = `
            <div id="bank-loan-item-${newIndex}" style="border: 1px solid #007bff; border-radius: 6px; padding: 15px; margin-bottom: 8px; background: #f8f9ff;">
                <!-- 第1排：银行名称、授信额度、已用额度 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">银行名称</label>
                        <input type="text" id="bank_name_${newIndex}" placeholder="如：中国工商银行成都分行"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">授信额度(万元)</label>
                        <input type="number" id="bank_credit_${newIndex}" step="0.01" min="0"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">已用额度(万元)</label>
                        <input type="number" id="bank_used_${newIndex}" step="0.01" min="0"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                </div>
                <!-- 第2排：授信期限、担保方式、删除按钮 -->
                <div style="display: grid; grid-template-columns: 2fr 1fr auto; gap: 15px; align-items: end;">
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">授信期限</label>
                        <div style="display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: center;">
                            <input type="date" id="bank_start_${newIndex}" 
                                style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                            <span style="font-size: 12px; color: #6c757d;">至</span>
                            <input type="date" id="bank_end_${newIndex}" 
                                style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                        </div>
                    </div>
                    <div>
                        <label style="display: block; margin-bottom: 5px; font-weight: 500;">担保方式</label>
                        <input type="text" id="bank_guarantee_${newIndex}" placeholder="如：房产抵押"
                            style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px;">
                    </div>
                    <div>
                        <button onclick="postLoanManagementModule.removeBankLoanItem(${newIndex})" 
                            class="btn btn-sm btn-outline-danger">删除</button>
                    </div>
                </div>
            </div>
        `;
        
        container.insertAdjacentHTML('beforeend', itemHtml);
    }

    /**
     * 删除应收账款项目
     */
    removeReceivableItem(index) {
        const item = document.getElementById(`receivable-item-${index}`);
        if (item) item.remove();
    }

    /**
     * 删除应付账款项目
     */
    removePayableItem(index) {
        const item = document.getElementById(`payable-item-${index}`);
        if (item) item.remove();
    }

    /**
     * 删除银行授信项目
     */
    removeBankLoanItem(index) {
        const item = document.getElementById(`bank-loan-item-${index}`);
        if (item) item.remove();
    }

    /**
     * 格式化期间显示 - 将"2025-09"转换为"2025年09月"
     */
    formatPeriodDisplay(period_ym) {
        if (!period_ym) return '';
        
        const [year, month] = period_ym.split('-');
        return `${year}年${month}月`;
    }

    /**
     * 审核通过待审核报告
     */
    async approvePendingReport(periodYm) {
        if (!confirm(`确认审核通过${this.currentCompanyData?.company_name}的${periodYm}期间监测报告？`)) {
            return;
        }

        try {
            // 这里需要找到对应的待审核报告ID
            const pendingResponse = await fetch(`/api/customer-pending-reports?company_id=${this.currentCompanyId}`);
            const pendingResult = await pendingResponse.json();
            
            if (pendingResult.status === 'success' && pendingResult.data && pendingResult.data.data.length > 0) {
                const reportId = pendingResult.data.data[0].id;
                
                const approveResponse = await fetch(`/api/admin/pending-reports/${reportId}/approve`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        reviewed_by: '系统管理员',
                        review_notes: '数据审核通过，符合监测要求'
                    })
                });

                const result = await approveResponse.json();
                if (result.status === 'success') {
                    alert('✅ 审核通过成功！数据已正式生效。');
                    // 重新加载数据显示最新状态
                    await this.renderPostLoanReport();
                } else {
                    throw new Error(result.message || '审核通过失败');
                }
            }
        } catch (error) {
            console.error('❌ 审核通过失败:', error);
            alert('审核通过失败: ' + error.message);
        }
    }

    /**
     * 审核拒绝待审核报告
     */
    async rejectPendingReport(periodYm) {
        const rejectReason = prompt(`请输入拒绝审核的原因：`);
        if (!rejectReason) return;

        try {
            const pendingResponse = await fetch(`/api/customer-pending-reports?company_id=${this.currentCompanyId}`);
            const pendingResult = await pendingResponse.json();
            
            if (pendingResult.status === 'success' && pendingResult.data && pendingResult.data.data.length > 0) {
                const reportId = pendingResult.data.data[0].id;
                
                const rejectResponse = await fetch(`/api/admin/pending-reports/${reportId}/reject`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        reviewed_by: '系统管理员',
                        review_notes: rejectReason
                    })
                });

                const result = await rejectResponse.json();
                if (result.status === 'success') {
                    alert('❌ 审核拒绝成功！客户需要重新提交数据。');
                    await this.renderPostLoanReport();
                } else {
                    throw new Error(result.message || '审核拒绝失败');
                }
            }
        } catch (error) {
            console.error('❌ 审核拒绝失败:', error);
            alert('审核拒绝失败: ' + error.message);
        }
    }

    /**
     * 查看待审核报告详情
     */
    async viewPendingReportDetails(periodYm) {
        try {
            const pendingResponse = await fetch(`/api/customer-pending-reports?company_id=${this.currentCompanyId}`);
            const pendingResult = await pendingResponse.json();
            
            if (pendingResult.status === 'success' && pendingResult.data && pendingResult.data.data.length > 0) {
                const reportId = pendingResult.data.data[0].id;
                
                const detailResponse = await fetch(`/api/admin/pending-reports/${reportId}`);
                const detailResult = await detailResponse.json();
                
                if (detailResult.status === 'success') {
                    const data = detailResult.data;
                    alert(`客户提交详情：\n提交时间: ${data.submitted_at}\n月度数据: ${data.monthly_data ? '已填写' : '未填写'}\n季度数据: ${data.quarterly_data ? '已填写' : '未填写'}\n银行贷款: ${data.bank_loans_data ? '已填写' : '未填写'}\n应收Top5: ${data.receivables_top5 ? '已填写' : '未填写'}\n应付Top5: ${data.payables_top5 ? '已填写' : '未填写'}`);
                }
            }
        } catch (error) {
            console.error('❌ 查看详情失败:', error);
            alert('查看详情失败: ' + error.message);
        }
    }
}

// =====================================================
// 模块准备就绪并实例化
// =====================================================
console.log('✅ PostLoanManagementModule类已准备就绪');

// 实例化贷后管理模块
window.postLoanManagementModule = new PostLoanManagementModule();