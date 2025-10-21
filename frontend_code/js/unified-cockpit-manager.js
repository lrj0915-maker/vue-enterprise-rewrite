// =====================================================
// 企业服务系统 - 统一驾驶舱管理器 (unified-cockpit-manager.js)
// 架构师简报遵循版本: V12.0
// 创建日期: 2025-08-12
// 描述: 前端核心控制器，实现三大架构原则
// =====================================================

class UnifiedCockpitManager {
    constructor() {
        // 原则二：前端状态的集中管理 - 所有核心状态在此统一管理
        this.currentCustomer = null;
        this.currentStage = 'customer-selection-stage';
        this.businessModules = [];

        // 初始化
        document.addEventListener('DOMContentLoaded', () => this.init());
    }

    init() {
        console.log('🚀 驾驶舱管理器 V12.0 初始化...');
        console.log('📋 遵循架构师简报三大核心原则');
        this.bindEventListeners();
        this.loadCustomers();
        this.loadTasks();
        
        // 🔧 新增：初始化时设置正确的按钮显示状态
        this.updateHeaderButtonsVisibility(this.currentStage);
    }

    /**
     * 通用工具函数：格式化统一社会信用代码 - 处理科学计数法显示问题
     */
    static formatCreditCode(creditCode) {
        if (!creditCode || creditCode === '未知') {
            return '未知';
        }
        
        // 检查是否为科学计数法格式 (例如: 9.15101E+17)
        if (typeof creditCode === 'string' && creditCode.includes('E+')) {
            try {
                // 将科学计数法转换为普通数字，然后转为字符串
                const number = parseFloat(creditCode);
                // 统一社会信用代码通常是18位，转换时保持整数
                const formatted = number.toFixed(0);
                console.log(`🔧 科学计数法转换: ${creditCode} -> ${formatted}`);
                return formatted;
            } catch (error) {
                console.warn('⚠️ 信用代码格式转换失败:', creditCode, error);
                return creditCode; // 转换失败时返回原值
            }
        }
        
        return creditCode;
    }

    // 原则二：核心导航逻辑 - 通过CSS .active类统一控制舞台显示
    switchStage(stageName) {
        console.log(`🔄 切换舞台: ${this.currentStage} -> ${stageName}`);

        // 移除所有舞台的active类
        document.querySelectorAll('.stage-container').forEach(stage => {
            stage.classList.remove('active');
        });

        // 激活目标舞台
        const targetStage = document.getElementById(stageName);
        if (targetStage) {
            targetStage.classList.add('active');
            this.currentStage = stageName;
            console.log(`✅ 舞台切换成功: ${stageName}`);

            // 🔧 新增：控制右上角数据管理按钮的显示
            this.updateHeaderButtonsVisibility(stageName);
        } else {
            console.error(`❌ 关键错误：找不到舞台容器ID: ${stageName}`);
        }
    }

    // 🔧 新增：控制右上角数据管理按钮显示的方法
    updateHeaderButtonsVisibility(stageName) {
        const headerToolbar = document.querySelector('.header-toolbar');
        if (!headerToolbar) {
            console.warn('⚠️ 未找到header-toolbar元素');
            return;
        }

        if (stageName === 'customer-selection-stage') {
            // 在客户选择阶段显示数据管理按钮
            headerToolbar.style.display = 'flex';
            console.log('✅ 显示右上角数据管理按钮 (客户选择阶段)');
        } else {
            // 在其他阶段（业务模块、模块内容）隐藏数据管理按钮
            headerToolbar.style.display = 'none';
            console.log('✅ 隐藏右上角数据管理按钮 (模块内阶段)');
        }
    }

    // 原则三：交互逻辑的统一委托 - 单一全局事件监听器
    bindEventListeners() {
        console.log('🔗 绑定统一事件监听器...');

        // 智能客户搜索功能事件绑定
        this.initSmartCustomerSelector();

        // 原则三：全局事件委托 - 通过data-action属性统一分发所有点击事件
        document.addEventListener('click', async (e) => {
            const actionElement = e.target.closest('[data-action]');
            if (!actionElement) return;

            const action = actionElement.dataset.action;
            console.log(`🎯 执行动作: ${action}`);

            // 统一的事件分发switch语句
            switch (action) {
                case 'go-back-to-customer-selection':
                    this.goBackToCustomerSelection();
                    break;
                case 'go-back-to-business-selection':
                case 'go-back-to-module-selection':  // 兼容客户评级模块的返回按钮
                    this.goBackToBusinessSelection();
                    break;
                case 'select-module':
                    const moduleId = actionElement.dataset.moduleId;
                    await this.selectBusinessModule(moduleId);
                    break;
                case 'add-task':
                    const quadrant = actionElement.dataset.quadrant;
                    await this.showAddTaskModal(quadrant);
                    break;
                case 'close-modal':
                    this.closeAddTaskModal();
                    break;
                case 'submit-add-task':
                    this.submitAddTask();
                    break;
                case 'add-participant':
                    // 调用利息计算引擎的新增参与行方法
                    if (window.interestEngine && typeof window.interestEngine.addParticipant === 'function') {
                        window.interestEngine.addParticipant();
                    }
                    break;
                case 'generate-all-docs':
                    // 委托给当前活动的模块处理文档生成
                    if (window.contractDisbursementModule && this.currentStage === 'module-content-wrapper') {
                        console.log('✅ 委托给合同支用模块处理文档生成');
                        window.contractDisbursementModule.generateAllDocuments();
                    } else {
                        console.warn('⚠️ 当前没有活动的文档生成模块', {
                            hasModule: !!window.contractDisbursementModule,
                            currentStage: this.currentStage
                        });
                    }
                    break;
                case 'generate-single-doc':
                    // 委托给当前活动的模块处理单个文档生成
                    if (window.contractDisbursementModule && this.currentStage === 'module-content-wrapper') {
                        const template = actionElement.dataset.template;
                        console.log('✅ 委托给合同支用模块处理单个文档生成:', template);
                        window.contractDisbursementModule.generateSingleDocument(template);
                    } else {
                        console.warn('⚠️ 当前没有活动的文档生成模块', {
                            hasModule: !!window.contractDisbursementModule,
                            currentStage: this.currentStage
                        });
                    }
                    break;
                case 'view-task-history':
                    this.showTaskHistoryModal();
                    break;
                case 'close-task-history-modal':
                    this.closeTaskHistoryModal();
                    break;
                case 'search-task-history':
                    this.searchTaskHistory();
                    break;
                case 'archive-completed-tasks':
                    this.archiveCompletedTasks();
                    break;
                case 'show-batch-import':
                    // 委托给批量导入管理器处理
                    if (window.batchImportManager) {
                        console.log('✅ 委托给批量导入管理器处理');
                        window.batchImportManager.showBatchImportInterface();
                    } else {
                        console.warn('⚠️ 批量导入管理器未加载');
                    }
                    break;
                case 'download-import-template':
                    // 委托给批量导入管理器处理模板下载
                    if (window.batchImportManager) {
                        console.log('✅ 委托给批量导入管理器处理模板下载');
                        window.batchImportManager.downloadTemplate();
                    } else {
                        console.warn('⚠️ 批量导入管理器未加载');
                    }
                    break;
                case 'close-batch-import-modal':
                    // 委托给批量导入管理器处理模态框关闭
                    if (window.batchImportManager) {
                        console.log('✅ 委托给批量导入管理器处理模态框关闭');
                        window.batchImportManager.closeBatchImportInterface();
                    } else {
                        console.warn('⚠️ 批量导入管理器未加载');
                    }
                    break;
                case 'show-data-management':
                    // 委托给数据管理器处理数据管理界面显示
                    if (window.dataManagementManager) {
                        console.log('✅ 委托给数据管理器处理界面显示');
                        window.dataManagementManager.showDataManagementInterface();
                    } else {
                        console.warn('⚠️ 数据管理器未加载');
                    }
                    break;
                case 'close-data-management-modal':
                    // 委托给数据管理器处理模态框关闭
                    if (window.dataManagementManager) {
                        console.log('✅ 委托给数据管理器处理模态框关闭');
                        window.dataManagementManager.closeDataManagementInterface();
                    } else {
                        console.warn('⚠️ 数据管理器未加载');
                    }
                    break;
                case 'delete-single-customer':
                    // 委托给数据管理器处理单个客户删除
                    if (window.dataManagementManager) {
                        const customerId = actionElement.dataset.customerId;
                        const customerName = actionElement.dataset.customerName;
                        console.log('✅ 委托给数据管理器处理单个客户删除');
                        window.dataManagementManager.handleSingleCustomerDelete(customerId, customerName);
                    } else {
                        console.warn('⚠️ 数据管理器未加载');
                    }
                    break;
                case 'restore-customer':
                    // 委托给数据管理器处理客户恢复
                    if (window.dataManagementManager) {
                        const customerId = actionElement.dataset.customerId;
                        const customerName = actionElement.dataset.customerName;
                        console.log('✅ 委托给数据管理器处理客户恢复');
                        window.dataManagementManager.handleRestoreCustomer(customerId, customerName);
                    } else {
                        console.warn('⚠️ 数据管理器未加载');
                    }
                    break;
                case 'permanent-delete-customer':
                    // 委托给数据管理器处理永久删除
                    if (window.dataManagementManager) {
                        const customerId = actionElement.dataset.customerId;
                        const customerName = actionElement.dataset.customerName;
                        console.log('✅ 委托给数据管理器处理永久删除');
                        window.dataManagementManager.handlePermanentDelete(customerId, customerName);
                    } else {
                        console.warn('⚠️ 数据管理器未加载');
                    }
                    break;
                case 'show-post-loan-management':
                    // 委托给贷后管理模块处理在线管理
                    if (window.postLoanManagementModule) {
                        console.log('✅ 委托给贷后管理模块处理在线管理');
                        window.postLoanManagementModule.showOnlineManagement();
                    } else {
                        console.warn('⚠️ 贷后管理模块未加载');
                    }
                    break;

                case 'update-monitoring-data':
                    // 处理更新监控数据请求
                    console.log('🔍 [DEBUG] 更新监控数据被点击');
                    this.handleUpdateMonitoringData();
                    break;

                default:
                    console.warn(`⚠️ 未知动作: ${action}`);
            }
        });

        // 任务复选框状态切换事件
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('task-checkbox')) {
                const taskId = e.target.dataset.taskId;
                this.toggleTaskStatus(taskId);
            }
        });

        // 任务标题点击展开编辑区事件
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('task-title')) {
                const taskItem = e.target.closest('.task-item');
                this.toggleTaskEditArea(taskItem);
            }
        });

        // 任务删除按钮点击事件
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('task-delete-btn')) {
                e.stopPropagation(); // 防止触发其他点击事件
                const taskId = e.target.dataset.taskId;
                this.deleteTask(taskId);
            }
        });

        // 编辑区输入框自动保存事件
        document.addEventListener('blur', (e) => {
            if (e.target.matches('.task-edit-area .form-input, .task-edit-area .form-textarea, .task-edit-area .form-select')) {
                const taskId = e.target.dataset.taskId;
                const editArea = e.target.closest('.task-edit-area');
                this.autoSaveTask(taskId, editArea);
            }
        }, true);
    }

    // 客户选择事件处理
    onCustomerSelect(event) {
        const companyId = event.target.value;
        if (!companyId) return;

        // 获取客户名称 - 兼容智能搜索和传统select
        let customerName = '';
        if (event.target.options && event.target.selectedIndex >= 0) {
            // 传统select模式
            customerName = event.target.options[event.target.selectedIndex].text;
        } else {
            // 智能搜索模式 - 从客户列表中查找
            const customer = this.customersList.find(c => c.id === companyId);
            customerName = customer ? customer.company_name : '未知客户';
        }

        // 原则二：状态集中管理 - 更新当前客户状态
        this.currentCustomer = {
            id: companyId,
            name: customerName
        };

        console.log(`✅ 客户已选择: ${this.currentCustomer.name}`);

        // 更新客户信息显示
        document.getElementById('selected-customer-info').innerHTML =
            `<h3>当前客户：${this.currentCustomer.name}</h3>`;

        // 加载业务模块并切换舞台
        this.loadBusinessModules();
        this.switchStage('business-selection-stage');
    }

    // 业务模块选择处理
    async selectBusinessModule(moduleId) {
        console.log(`🎯 选择业务模块: ${moduleId}`);
        this.switchStage('module-content-wrapper');

        // 🔧 修复：激活模块内容区域显示
        const moduleContentArea = document.getElementById('module-content-area');
        if (moduleContentArea) {
            moduleContentArea.classList.add('active');
            console.log('✅ 模块内容区域已激活显示');
        }

        // 根据模块ID调用对应的模块处理器
        if (moduleId === 'deposit_services') {
            // 调用协定存款模块 - 使用新的模块化文件
            console.log('🔗 尝试调用协定存款模块...');
            if (typeof depositModule !== 'undefined') {
                console.log('✅ 协定存款模块已加载，开始初始化');
                // 使用新模块的init方法，传入当前客户数据
                await depositModule.init(this.currentCustomer);
            } else {
                console.error('❌ 协定存款模块未加载');
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>协定存款业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else if (moduleId === 'contract_disbursement') {
            // 调用合同支用模块 - 遵循协定存款模块的成功模式
            console.log('🔗 尝试调用合同支用模块...');
            console.log('🔍 [DEBUG] 当前客户信息:', this.currentCustomer);
            if (typeof contractDisbursementModule !== 'undefined') {
                console.log('✅ 合同支用模块已加载，开始初始化');
                // 🔧 修复：传递客户信息给合同支用模块
                await contractDisbursementModule.init(this.currentCustomer);
            } else {
                console.error('❌ 合同支用模块未加载');
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>合同支用业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else if (moduleId === 'yingqi_zhilian') {
            // 调用银企直联模块 - 遵循标准模块模式
            console.log('🔗 尝试调用银企直联模块...');
            if (typeof YingqiZhilianModule !== 'undefined') {
                console.log('✅ 银企直联模块已加载，开始初始化');

                // 创建模块实例
                window.yingqiZhilianModule = new YingqiZhilianModule();

                // 获取容器和客户数据
                const contentArea = document.getElementById('module-content-area');
                const customerData = this.currentCustomer;

                if (contentArea && customerData) {
                    // 初始化模块
                    window.yingqiZhilianModule.init(contentArea, customerData)
                        .then(() => {
                            console.log('✅ 银企直联模块初始化成功');
                        })
                        .catch(error => {
                            console.error('❌ 银企直联模块初始化失败:', error);
                            contentArea.innerHTML = `
                                <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                                    <h3>❌ 模块初始化失败</h3>
                                    <p>银企直联模块初始化失败: ${error.message}</p>
                                </div>
                            `;
                        });
                } else {
                    console.error('❌ 缺少必要的容器或客户数据');
                }
            } else {
                console.error('❌ 银企直联模块未加载');
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>银企直联业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else if (moduleId === 'post_loan_management') {
            // 调用贷后管理模块 - 遵循合同支用模块的成功模式
            console.log('🔗 尝试调用贷后管理模块...');
            if (window.postLoanManagementModule) {
                console.log('✅ 贷后管理模块已加载，开始初始化');
                window.postLoanManagementModule.handleModuleClick();
            } else {
                console.error('❌ 贷后管理模块未加载');
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>贷后管理业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else if (moduleId === 'interest-engine') {
            // 调用利息计算模块 - 遵循标准模块模式
            console.log('🔗 尝试调用利息计算模块...');
            if (typeof interestEngine !== 'undefined') {
                console.log('✅ 利息计算模块已加载，开始初始化');
                // 使用已存在的全局实例，传入当前客户数据
                await interestEngine.init(this.currentCustomer);
            } else {
                console.error('❌ 利息计算模块未加载');
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>利息计算业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else if (moduleId === 'client_rating') {
            // 调用客户评级模块 - 遵循标准模块模式
            console.log('🔗 尝试调用客户评级模块...');
            console.log('🔥 [DEBUG] 检查全局变量:', {
                clientRatingModule: typeof clientRatingModule,
                windowClientRatingModule: typeof window.clientRatingModule
            });
            
            const actualModule = window.clientRatingModule || clientRatingModule;
            
            if (actualModule && typeof actualModule.init === 'function') {
                console.log('✅ 客户评级模块已加载，开始初始化');
                // 获取容器
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    console.log('🔥 [DEBUG] 开始初始化客户评级模块，容器:', contentArea);
                    // 初始化模块
                    actualModule.init(contentArea);
                } else {
                    console.error('❌ 缺少必要的容器');
                }
            } else {
                console.error('❌ 客户评级模块未加载或缺少init方法');
                console.log('🔥 [DEBUG] 模块状态详情:', {
                    actualModule,
                    hasInit: actualModule ? typeof actualModule.init : 'module不存在'
                });
                const contentArea = document.getElementById('module-content-area');
                if (contentArea) {
                    contentArea.innerHTML = `
                        <div class="card" style="margin: 20px; padding: 20px; background: #ffebee; border-radius: 8px;">
                            <h3>❌ 模块加载失败</h3>
                            <p>客户评级业务模块未正确加载，请刷新页面重试。</p>
                        </div>
                    `;
                }
            }
        } else {
            // 其他模块显示占位符
            const contentArea = document.getElementById('module-content-area');
            if (contentArea) {
                contentArea.innerHTML = `
                    <div class="card" style="margin: 20px; padding: 20px; background: white; border-radius: 8px;">
                        <h3>🚧 ${moduleId} 模块</h3>
                        <p>这里是【${moduleId}】模块的功能区域。</p>
                        <p>后续将由独立的模块JS文件进行具体功能实现。</p>
                    </div>
                `;
            }
        }
    }

    // 导航返回方法
    goBackToCustomerSelection() {
        console.log('🔙 返回客户选择');
        this.currentCustomer = null;

        // 清空智能搜索输入框和隐藏字段
        const searchInput = document.getElementById('customer-search-input');
        const hiddenInput = document.getElementById('customer-select');

        if (searchInput) searchInput.value = '';
        if (hiddenInput) hiddenInput.value = '';

        this.hideDropdown();
        this.switchStage('customer-selection-stage');
    }

    goBackToBusinessSelection() {
        console.log('🔙 返回业务模块选择');

        // 恢复固定返回按钮的显示（清理模块的自定义隐藏）
        this.showFixedBackButton();

        // 确保客户信息状态正确
        if (this.currentCustomer) {
            console.log(`📋 当前客户: ${this.currentCustomer.name}`);

            // 1. 强制清理所有模块内容区域
            const moduleContentArea = document.getElementById('module-content-area');
            if (moduleContentArea) {
                moduleContentArea.innerHTML = '';
                moduleContentArea.classList.remove('active'); // 🔧 修复：隐藏模块内容区域
                console.log('✅ 模块内容区域已清空并隐藏');
            }

            // 2. 更新客户信息显示
            const customerInfo = document.getElementById('selected-customer-info');
            if (customerInfo) {
                customerInfo.innerHTML = `<h3>当前客户：${this.currentCustomer.name}</h3>`;
                console.log('✅ 客户信息显示已更新');
            }

            // 3. 确保业务模块容器存在并可见
            const businessContainer = document.getElementById('business-modules-container');
            if (businessContainer) {
                businessContainer.style.display = 'block';
                console.log('✅ 业务模块容器已显示');
            }

            // 4. 先切换舞台
            console.log('🔄 切换到业务模块选择舞台...');
            this.switchStage('business-selection-stage');

            // 5. 延迟加载业务模块，确保舞台切换完成
            setTimeout(() => {
                console.log('⚙️ 开始重新加载业务模块列表...');
                this.loadBusinessModules().then(() => {
                    console.log('✅ 业务模块列表加载完成');
                }).catch(error => {
                    console.error('❌ 业务模块列表加载失败:', error);
                });
            }, 150);

        } else {
            console.warn('⚠️ 当前客户信息丢失，返回客户选择页面');
            this.goBackToCustomerSelection();
        }
    }

    // 智能客户搜索选择器初始化
    initSmartCustomerSelector() {
        this.customersList = []; // 存储所有客户数据
        this.currentHighlightIndex = -1; // 当前高亮选项索引

        const searchInput = document.getElementById('customer-search-input');
        const dropdown = document.getElementById('customer-dropdown');

        if (!searchInput || !dropdown) return;

        // 搜索输入事件
        searchInput.addEventListener('input', (e) => {
            this.handleCustomerSearch(e.target.value);
        });

        // 键盘导航事件
        searchInput.addEventListener('keydown', (e) => {
            this.handleKeyboardNavigation(e);
        });

        // 焦点事件 - 显示完整客户列表
        searchInput.addEventListener('focus', () => {
            if (this.customersList.length > 0) {
                this.renderCustomerOptions(this.customersList); // 显示完整列表
                this.showDropdown();
            }
        });

        // 点击外部关闭下拉框
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.smart-customer-selector')) {
                this.hideDropdown();
            }
        });

        // 下拉选项点击事件
        dropdown.addEventListener('click', (e) => {
            const option = e.target.closest('.customer-option');
            if (option) {
                this.selectCustomer(option.dataset.customerId, option.dataset.customerName);
            }
        });
    }

    // 处理客户搜索
    handleCustomerSearch(query) {
        const dropdown = document.getElementById('customer-dropdown');
        if (!dropdown) return;

        const filteredCustomers = this.filterCustomers(query);
        this.renderCustomerOptions(filteredCustomers);
        this.showDropdown();
        this.currentHighlightIndex = -1;
    }

    // 过滤客户列表
    filterCustomers(query) {
        if (!query.trim()) return this.customersList;

        const searchTerm = query.toLowerCase();
        return this.customersList.filter(customer => {
            const name = customer.company_name.toLowerCase();
            // 支持中文拼音首字母搜索（简化版）
            const pinyin = this.getSimplePinyin(customer.company_name);
            return name.includes(searchTerm) || pinyin.includes(searchTerm);
        });
    }

    // 简化的拼音首字母提取
    getSimplePinyin(text) {
        // 简化版拼音首字母映射
        const pinyinMap = {
            '中': 'z', '国': 'g', '建': 'j', '设': 's', '银': 'y', '行': 'h',
            '成': 'c', '都': 'd', '科': 'k', '技': 'j', '有': 'y', '限': 'x',
            '公': 'g', '司': 's', '集': 'j', '团': 't', '股': 'g', '份': 'f'
        };

        return text.split('').map(char => pinyinMap[char] || char.toLowerCase()).join('');
    }

    // 渲染客户选项
    renderCustomerOptions(customers) {
        const dropdown = document.getElementById('customer-dropdown');
        if (!dropdown) return;

        if (customers.length === 0) {
            dropdown.innerHTML = '<div class="no-results">未找到匹配的客户</div>';
            return;
        }

        const optionsHTML = customers.map(customer => `
            <div class="customer-option"
                 data-customer-id="${customer.id}"
                 data-customer-name="${customer.company_name}">
                <div class="customer-name">${customer.company_name}</div>
            </div>
        `).join('');

        dropdown.innerHTML = optionsHTML;
    }

    // 键盘导航处理
    handleKeyboardNavigation(e) {
        const dropdown = document.getElementById('customer-dropdown');
        const options = dropdown.querySelectorAll('.customer-option');

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.currentHighlightIndex = Math.min(this.currentHighlightIndex + 1, options.length - 1);
                this.updateHighlight(options);
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.currentHighlightIndex = Math.max(this.currentHighlightIndex - 1, -1);
                this.updateHighlight(options);
                break;
            case 'Enter':
                e.preventDefault();
                if (this.currentHighlightIndex >= 0 && options[this.currentHighlightIndex]) {
                    const option = options[this.currentHighlightIndex];
                    this.selectCustomer(option.dataset.customerId, option.dataset.customerName);
                }
                break;
            case 'Escape':
                this.hideDropdown();
                break;
        }
    }

    // 更新高亮状态
    updateHighlight(options) {
        options.forEach((option, index) => {
            option.classList.toggle('highlighted', index === this.currentHighlightIndex);
        });
    }

    // 选择客户
    selectCustomer(customerId, customerName) {
        const searchInput = document.getElementById('customer-search-input');
        const hiddenInput = document.getElementById('customer-select');

        if (searchInput) searchInput.value = customerName;
        if (hiddenInput) hiddenInput.value = customerId;

        this.hideDropdown();

        // 触发原有的客户选择逻辑
        this.onCustomerSelect({ target: { value: customerId } });
    }

    // 显示下拉框
    showDropdown() {
        const dropdown = document.getElementById('customer-dropdown');
        if (dropdown) dropdown.classList.remove('hidden');
    }

    // 隐藏下拉框
    hideDropdown() {
        const dropdown = document.getElementById('customer-dropdown');
        if (dropdown) dropdown.classList.add('hidden');
        this.currentHighlightIndex = -1;
    }

    // 异步加载客户列表
    async loadCustomers() {
        console.log('📋 加载客户列表...');
        const customerSelect = document.getElementById('customer-select');

        try {
            const response = await fetch('/api/companies/list');
            if (!response.ok) throw new Error('API网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 存储客户数据供智能搜索使用
            this.customersList = result.data;

            // 更新搜索输入框占位符
            const searchInput = document.getElementById('customer-search-input');
            if (searchInput) {
                searchInput.placeholder = `点击选择客户或输入关键字搜索... (共${result.data.length}个客户)`;
            }

            // 更新下拉框状态
            const dropdown = document.getElementById('customer-dropdown');
            if (dropdown) {
                dropdown.innerHTML = '<div class="dropdown-loading">点击输入框查看客户列表</div>';
            }

            console.log(`✅ 客户列表加载成功，共 ${result.data.length} 个客户`);

        } catch (error) {
            console.error('❌ 加载客户列表失败:', error);

            // 更新搜索输入框和下拉框的错误状态
            const searchInput = document.getElementById('customer-search-input');
            const dropdown = document.getElementById('customer-dropdown');

            if (searchInput) {
                searchInput.placeholder = '加载客户失败，请检查后端服务';
                searchInput.disabled = true;
            }

            if (dropdown) {
                dropdown.innerHTML = '<div class="dropdown-loading">加载客户失败，请刷新页面重试</div>';
            }
        }
    }

    // 异步加载业务模块列表
    async loadBusinessModules() {
        console.log('⚙️ 加载业务模块列表...');

        // 增强容器查找逻辑
        let container = document.querySelector('#business-modules-container .modules-grid');
        if (!container) {
            console.warn('⚠️ 未找到 .modules-grid 容器，尝试查找备用容器');
            container = document.querySelector('#business-modules-container');
            if (!container) {
                console.error('❌ 未找到业务模块容器');
                return;
            }
        }

        try {
            const response = await fetch('/api/business-modules');
            if (!response.ok) throw new Error('API网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 保存模块数据
            this.businessModules = result.data;

            // 清空并重新渲染模块卡片
            container.innerHTML = '';
            result.data.forEach(module => {
                const card = document.createElement('div');
                card.className = 'business-module-card';
                // 原则三：使用data-action属性进行事件委托
                card.dataset.action = 'select-module';
                card.dataset.moduleId = module.module_name;
                card.innerHTML = `
                    <div class="module-icon">${module.icon || '📋'}</div>
                    <h3 class="module-title">${module.display_name}</h3>
                    <p class="module-description">${module.description || '暂无描述'}</p>
                `;
                container.appendChild(card);
            });

            console.log(`✅ 业务模块加载成功，共 ${result.data.length} 个模块`);

        } catch (error) {
            console.error('❌ 加载业务模块失败:', error);
            if (container) {
                container.innerHTML = '<p style="color: white;">加载业务模块失败,请检查后端服务。</p>';
            }
        }
    }

    // =====================================================
    // 四象限待办事项功能实现 - 精品重建版
    // =====================================================

    // 1. 数据加载功能
    async loadTasks() {
        console.log('📋 加载四象限待办事项...');

        try {
            const response = await fetch('/api/tasks');
            if (!response.ok) {
                console.warn('⚠️ 待办事项API暂时不可用，跳过加载');
                return; // 跳过tasks加载，不影响其他功能
            }

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 清空所有象限
            for (let i = 1; i <= 4; i++) {
                const taskList = document.getElementById(`quadrant-${i}-tasks`);
                if (taskList) {
                    taskList.innerHTML = '';
                }
            }

            // 按象限分组任务 - 过滤已归档任务
            const tasksByQuadrant = { 1: [], 2: [], 3: [], 4: [] };
            result.data.forEach(task => {
                // 只显示未归档的任务
                if (tasksByQuadrant[task.quadrant] && !task.is_archived) {
                    tasksByQuadrant[task.quadrant].push(task);
                }
            });

            // 渲染每个象限的任务
            for (let quadrant = 1; quadrant <= 4; quadrant++) {
                this.renderQuadrantTasks(quadrant, tasksByQuadrant[quadrant]);
            }

            console.log(`✅ 待办事项加载成功，共 ${result.data.length} 个任务`);

        } catch (error) {
            console.error('❌ 加载待办事项失败:', error);
            // 显示错误状态
            for (let i = 1; i <= 4; i++) {
                const taskList = document.getElementById(`quadrant-${i}-tasks`);
                if (taskList) {
                    taskList.innerHTML = '<li class="empty-state"><span class="empty-state-icon">⚠️</span>加载失败，请检查后端服务</li>';
                }
            }
        }
    }

    renderQuadrantTasks(quadrant, tasks) {
        const taskList = document.getElementById(`quadrant-${quadrant}-tasks`);
        if (!taskList) return;

        if (tasks.length === 0) {
            taskList.innerHTML = `
                <li class="empty-state">
                    <span class="empty-state-icon">📝</span>
                    暂无任务
                </li>
            `;
            return;
        }

        taskList.innerHTML = '';
        tasks.forEach(task => {
            const taskItem = this.createTaskElement(task);
            taskList.appendChild(taskItem);
        });
    }

    createTaskElement(task) {
        const li = document.createElement('li');

        // 检查任务是否即将到期（4天内）
        const isDueSoon = this.isTaskDueSoon(task.due_date);

        li.className = `task-item ${task.status === 'completed' ? 'completed' : ''} ${isDueSoon ? 'due-soon' : ''}`;
        li.dataset.taskId = task.id;

        // 构建任务内容HTML
        let taskHTML = `
            <div class="task-content">
                <input type="checkbox"
                       class="task-checkbox"
                       data-task-id="${task.id}"
                       ${task.status === 'completed' ? 'checked' : ''}>
                <div class="task-info">
                    <div class="task-title">${this.escapeHtml(task.title)}</div>
        `;

        // 如果有关联客户，显示客户标签
        if (task.company_name) {
            taskHTML += `<div class="task-company">${this.escapeHtml(task.company_name)}</div>`;
        }

        taskHTML += `
                </div>
                <button class="task-delete-btn"
                        data-task-id="${task.id}"
                        title="删除任务">
                    ×
                </button>
            </div>
        `;

        li.innerHTML = taskHTML;
        return li;
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 2. 状态切换功能
    async toggleTaskStatus(taskId) {
        console.log(`🔄 切换任务临时隐藏状态: ${taskId}`);

        try {
            const response = await fetch(`/api/tasks/${taskId}/toggle`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 处理临时隐藏逻辑（新需求）
            const taskItem = document.querySelector(`[data-task-id="${taskId}"]`);
            if (taskItem) {
                const tempHidden = result.data.temp_hidden;
                if (tempHidden === 1) {
                    // 临时隐藏任务
                    console.log(`👁️‍🗨️ 任务已临时隐藏: ${taskId}`);
                    
                    // 添加淡出动画效果
                    taskItem.style.transition = 'opacity 0.3s ease-out, transform 0.3s ease-out';
                    taskItem.style.opacity = '0';
                    taskItem.style.transform = 'scale(0.95)';

                    // 延迟移除任务
                    setTimeout(() => {
                        taskItem.remove();
                        console.log(`✅ 任务已从界面临时移除: ${taskId}`);
                    }, 300);
                } else {
                    // 恢复显示（这种情况在当前UI流程中不应该发生，因为已隐藏的任务不在界面上）
                    taskItem.style.opacity = '1';
                    taskItem.style.transform = 'scale(1)';
                }
            }

            console.log(`✅ 任务临时隐藏状态切换成功: ${result.data.status_text}`);

        } catch (error) {
            console.error('❌ 切换任务状态失败:', error);
            // 恢复复选框状态
            const checkbox = document.querySelector(`input[data-task-id="${taskId}"]`);
            if (checkbox) {
                checkbox.checked = !checkbox.checked;
            }
        }
    }

    // 3. 就地展开编辑区功能
    async toggleTaskEditArea(taskItem) {
        const taskId = taskItem.dataset.taskId;
        let editArea = taskItem.querySelector('.task-edit-area');

        // 关闭其他已展开的编辑区
        document.querySelectorAll('.task-edit-area').forEach(area => {
            const parentItem = area.closest('.task-item');
            if (parentItem !== taskItem) {
                area.remove();
            }
        });

        // 如果当前任务已展开，则关闭
        if (editArea) {
            editArea.remove();
            return;
        }

        // 创建并展开编辑区
        try {
            // 获取任务详细信息
            const response = await fetch(`/api/tasks/${taskId}`);
            if (!response.ok) throw new Error('获取任务详情失败');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            const taskData = result.data;

            // 创建编辑区HTML
            editArea = document.createElement('div');
            editArea.className = 'task-edit-area';

            editArea.innerHTML = `
                <div class="task-edit-form">
                    <div class="form-group">
                        <label class="form-label">具体事项</label>
                        <textarea class="form-textarea"
                                  data-task-id="${taskId}"
                                  data-field="details"
                                  placeholder="请输入详细的任务描述...">${this.escapeHtml(taskData.details || '')}</textarea>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label class="form-label">截止日期</label>
                            <input type="date"
                                   class="form-input"
                                   data-task-id="${taskId}"
                                   data-field="due_date"
                                   value="${taskData.due_date || ''}">
                        </div>
                        <div class="form-group">
                            <label class="form-label">关联客户</label>
                            <select class="form-select"
                                    data-task-id="${taskId}"
                                    data-field="related_company_id">
                                <option value="">-- 选择客户 --</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;

            // 插入到任务项下方
            taskItem.appendChild(editArea);

            // 填充客户下拉菜单
            this.populateCompanySelect(editArea.querySelector('.form-select'), taskData.related_company_id);

            // 聚焦到第一个输入框
            setTimeout(() => {
                const firstInput = editArea.querySelector('.form-textarea');
                if (firstInput) firstInput.focus();
            }, 100);

        } catch (error) {
            console.error('❌ 展开任务编辑区失败:', error);
        }
    }

    populateCompanySelect(selectElement, selectedCompanyId) {
        // 使用已加载的客户列表填充下拉菜单
        console.log('🔍 填充客户选择下拉菜单，客户数量:', this.customersList?.length || 0);

        if (!selectElement) {
            console.error('❌ 下拉菜单元素不存在');
            return;
        }

        // 清空现有选项
        selectElement.innerHTML = '<option value="">请选择关联客户</option>';

        // 检查客户列表是否存在
        if (!this.customersList || this.customersList.length === 0) {
            console.warn('⚠️ 客户列表为空，尝试重新加载');
            this.loadCustomers().then(() => {
                // 重新调用自己
                this.populateCompanySelect(selectElement, selectedCompanyId);
            });
            return;
        }

        // 使用存储的客户列表数据填充选项
        this.customersList.forEach(customer => {
            const option = document.createElement('option');
            option.value = customer.id;
            option.textContent = customer.company_name;
            if (customer.id === selectedCompanyId) {
                option.selected = true;
            }
            selectElement.appendChild(option);
        });

        console.log('✅ 客户选择下拉菜单填充完成');
    }

    // 4. 自动保存功能
    async autoSaveTask(taskId, editArea) {
        console.log(`💾 自动保存任务数据: ${taskId}`);

        // 收集所有字段的数据
        const updateData = {};
        const inputs = editArea.querySelectorAll('[data-field]');

        inputs.forEach(input => {
            const field = input.dataset.field;
            updateData[field] = input.value;
        });

        try {
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(updateData)
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            console.log('✅ 任务数据自动保存成功');

        } catch (error) {
            console.error('❌ 自动保存任务数据失败:', error);
        }
    }

    // 5. 添加任务功能 - 精品优化版
    async showAddTaskModal(quadrant) {
        const quadrantNames = {
            '1': '重要且紧急',
            '2': '重要但不紧急',
            '3': '紧急但不重要',
            '4': '既不重要也不紧急'
        };

        const quadrantName = quadrantNames[quadrant];

        // 智能预设当前象限
        this.currentAddTaskQuadrant = parseInt(quadrant);

        // 动态设置模态框标题
        const modalTitle = document.getElementById('modal-title');
        if (modalTitle) {
            modalTitle.textContent = `正在为【${quadrantName}】添加新任务`;
        }

        // 清空表单
        this.resetAddTaskForm();

        // 填充客户下拉菜单
        await this.populateModalCompanySelect();

        // 显示模态框
        const modal = document.getElementById('add-task-modal');
        if (modal) {
            modal.style.display = 'flex';
            // 聚焦到标题输入框
            setTimeout(() => {
                const titleInput = document.getElementById('task-title-input');
                if (titleInput) titleInput.focus();
            }, 100);
        }
    }

    closeAddTaskModal() {
        const modal = document.getElementById('add-task-modal');
        if (modal) {
            modal.style.display = 'none';
        }
        // 清空表单
        this.resetAddTaskForm();
    }

    resetAddTaskForm() {
        const form = document.getElementById('add-task-form');
        if (form) {
            form.reset();
        }
    }

    async populateModalCompanySelect() {
        const modalSelect = document.getElementById('task-company-input');

        if (!modalSelect) {
            console.warn('⚠️ 未找到任务公司选择器');
            return;
        }

        try {
            // 清空现有选项（保留第一个默认选项）
            modalSelect.innerHTML = '<option value="">-- 选择客户 --</option>';

            // 直接从API获取客户列表
            const response = await fetch('/api/companies/list');
            const result = await response.json();

            if (result.status === 'success' && result.data) {
                // 添加客户选项
                result.data.forEach(company => {
                    const option = document.createElement('option');
                    option.value = company.id;
                    option.textContent = company.company_name;
                    modalSelect.appendChild(option);
                });

                console.log(`✅ 已加载 ${result.data.length} 个客户到任务模态框`);
            } else {
                console.error('❌ 获取客户列表失败:', result.message);
            }
        } catch (error) {
            console.error('❌ 加载客户列表时发生错误:', error);
            // 提供错误提示选项
            modalSelect.innerHTML = '<option value="">-- 加载客户失败 --</option>';
        }
    }

    async submitAddTask() {
        const titleInput = document.getElementById('task-title-input');
        const detailsInput = document.getElementById('task-details-input');
        const dueDateInput = document.getElementById('task-due-date-input');
        const companyInput = document.getElementById('task-company-input');

        if (!titleInput || !titleInput.value.trim()) {
            alert('请输入任务标题');
            return;
        }

        const taskData = {
            title: titleInput.value.trim(),
            quadrant: this.currentAddTaskQuadrant,
            details: detailsInput ? detailsInput.value : '',
            due_date: dueDateInput ? dueDateInput.value : '',
            related_company_id: companyInput ? companyInput.value : null
        };

        try {
            const response = await fetch('/api/tasks', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(taskData)
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            console.log('✅ 任务创建成功');

            // 关闭模态框
            this.closeAddTaskModal();

            // 重新加载任务列表
            this.loadTasks();

        } catch (error) {
            console.error('❌ 创建任务失败:', error);
            alert('创建任务失败，请稍后重试');
        }
    }

    // 4. 任务删除功能
    async deleteTask(taskId) {
        console.log(`🗑️ 直接删除任务: ${taskId}`);

        // 获取任务元素
        const taskItem = document.querySelector(`[data-task-id="${taskId}"]`);

        try {
            // 调用删除API
            const response = await fetch(`/api/tasks/${taskId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 从界面中移除任务
            if (taskItem) {
                taskItem.style.transition = 'opacity 0.3s ease-out, transform 0.3s ease-out';
                taskItem.style.opacity = '0';
                taskItem.style.transform = 'translateX(-20px)';

                setTimeout(() => {
                    taskItem.remove();
                    console.log(`✅ 任务已删除并从界面移除: ${taskId}`);
                }, 300);
            }

        } catch (error) {
            console.error('❌ 删除任务失败:', error);
            alert('删除任务失败，请稍后重试');
        }
    }

    // 5. 任务到期提醒功能
    isTaskDueSoon(dueDate) {
        if (!dueDate) return false;

        try {
            const today = new Date();
            const due = new Date(dueDate);

            // 计算天数差异
            const timeDiff = due.getTime() - today.getTime();
            const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

            // 如果在4天内（包含今天和过期任务）
            return daysDiff <= 4;

        } catch (error) {
            console.error('❌ 解析任务到期日期失败:', error);
            return false;
        }
    }

    /**
     * 显示HTML中的固定返回按钮（清理模块的自定义隐藏）
     */
    showFixedBackButton() {
        const fixedBackButton = document.querySelector('#module-content-wrapper .stage-header .back-btn');
        if (fixedBackButton) {
            fixedBackButton.style.display = '';
            console.log('✅ 已恢复固定返回按钮显示');
        }
    }

    // =====================================================
    // 任务管理优化功能实现
    // =====================================================

    /**
     * 显示历史任务查询模态框
     */
    showTaskHistoryModal() {
        console.log('📊 显示历史任务查询模态框');
        const modal = document.getElementById('task-history-modal');
        if (modal) {
            modal.style.display = 'flex';

            // 设置默认日期范围（最近30天）
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - 30);

            document.getElementById('history-start-date').value = startDate.toISOString().split('T')[0];
            document.getElementById('history-end-date').value = endDate.toISOString().split('T')[0];
        }
    }

    /**
     * 关闭历史任务查询模态框
     */
    closeTaskHistoryModal() {
        console.log('❌ 关闭历史任务查询模态框');
        const modal = document.getElementById('task-history-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    /**
     * 搜索历史任务
     */
    async searchTaskHistory() {
        console.log('🔍 搜索历史任务');

        try {
            const startDate = document.getElementById('history-start-date').value;
            const endDate = document.getElementById('history-end-date').value;
            const quadrant = document.getElementById('history-quadrant').value;

            // 构建查询参数
            const params = new URLSearchParams();
            if (startDate) params.append('start_date', startDate);
            if (endDate) params.append('end_date', endDate);
            if (quadrant) params.append('quadrant', quadrant);

            // 获取历史任务
            const response = await fetch(`/api/tasks/history?${params}`);
            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 显示任务列表
            this.renderTaskHistory(result.data);

            // 获取并显示统计信息
            await this.loadTaskStatistics(startDate, endDate);

        } catch (error) {
            console.error('❌ 搜索历史任务失败:', error);
            alert('搜索历史任务失败，请稍后重试');
        }
    }

    /**
     * 渲染历史任务列表
     */
    renderTaskHistory(tasks) {
        const listContainer = document.getElementById('task-history-list');
        if (!listContainer) return;

        if (tasks.length === 0) {
            listContainer.innerHTML = '<div class="loading-message">未找到符合条件的历史任务</div>';
            return;
        }

        const quadrantNames = {
            1: '🔥 重要且紧急',
            2: '⚡ 重要不紧急',
            3: '⏰ 紧急不重要',
            4: '📝 既不重要也不紧急'
        };

        const tasksHtml = tasks.map(task => `
            <div class="history-task-item">
                <div class="history-task-content">
                    <div class="history-task-title">${task.title}</div>
                    <div class="history-task-meta">
                        <span>完成日期: ${task.completion_day}</span>
                        ${task.company_name ? `<span>关联客户: ${task.company_name}</span>` : ''}
                        ${task.details ? `<span>备注: ${task.details}</span>` : ''}
                    </div>
                </div>
                <div class="history-task-quadrant quadrant-${task.quadrant}">
                    ${quadrantNames[task.quadrant]}
                </div>
            </div>
        `).join('');

        listContainer.innerHTML = tasksHtml;
    }

    /**
     * 加载任务统计信息
     */
    async loadTaskStatistics(startDate, endDate) {
        try {
            const params = new URLSearchParams();
            if (startDate) params.append('start_date', startDate);
            if (endDate) params.append('end_date', endDate);

            const response = await fetch(`/api/tasks/statistics?${params}`);
            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            // 显示统计信息
            this.renderTaskStatistics(result.data);

        } catch (error) {
            console.error('❌ 加载任务统计失败:', error);
        }
    }

    /**
     * 渲染任务统计信息
     */
    renderTaskStatistics(statistics) {
        const statsContainer = document.getElementById('task-statistics');
        if (!statsContainer) return;

        const { overall_stats } = statistics;

        document.getElementById('total-tasks-count').textContent = overall_stats.total_tasks || 0;
        document.getElementById('active-days-count').textContent = overall_stats.active_days || 0;
        document.getElementById('urgent-important-ratio').textContent = `${overall_stats.urgent_important_ratio || 0}%`;

        statsContainer.style.display = 'block';
    }

    /**
     * 手动归档已完成任务
     */
    async archiveCompletedTasks() {
        console.log('📦 手动归档已完成任务');

        try {
            const response = await fetch('/api/tasks/archive-completed', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('网络响应错误');

            const result = await response.json();
            if (result.status !== 'success') throw new Error(result.message);

            alert('已完成任务归档成功！');

            // 重新加载任务列表
            this.loadTasks();

        } catch (error) {
            console.error('❌ 归档任务失败:', error);
            alert('归档任务失败，请稍后重试');
        }
    }

    /**
     * 处理更新监控数据请求
     */
    handleUpdateMonitoringData() {
        console.log('🔍 [DEBUG] 开始处理更新监控数据请求');
        
        // 优先从贷后管理模块获取当前公司ID
        let companyId = null;
        
        if (window.postLoanManagementModule && window.postLoanManagementModule.currentCompanyId) {
            companyId = window.postLoanManagementModule.currentCompanyId;
            console.log('✅ [DEBUG] 从贷后管理模块获取客户ID:', companyId);
        } else {
            // 备用方案：从customer-select获取
            const customerSelect = document.getElementById('customer-select');
            if (customerSelect && customerSelect.value) {
                companyId = customerSelect.value;
                console.log('✅ [DEBUG] 从customer-select获取客户ID:', companyId);
            }
        }
        
        if (!companyId) {
            console.error('❌ [DEBUG] 客户未选择，终止处理');
            alert('请先选择一个客户');
            return;
        }
        
        // 跳转到更新数据页面
        const updateUrl = `/workspace/update_monitoring_data_simple.html?company_id=${companyId}`;
        console.log('🚀 [DEBUG] 准备跳转到:', updateUrl);
        
        window.location.href = updateUrl;
    }

}

// =====================================================
// 系统启动 - 实例化统一驾驶舱管理器
// =====================================================
console.log('🎯 启动企业服务系统前端控制器...');
const unifiedCockpitManager = new UnifiedCockpitManager();
window.unifiedCockpitManager = unifiedCockpitManager;
