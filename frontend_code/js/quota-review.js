/**
 * 额度重检模块 - 独立的业务模块实现
 * 严格遵循模块化隔离原则，不修改地基代码
 */

class QuotaReviewModule {
    constructor() {
        this.currentCompanyId = null;
        this.currentCompanyData = null;
        this.moduleContainer = null;
    }

    /**
     * 初始化模块 - 绑定事件监听器
     */
    init() {
        console.log('🚀 初始化额度重检模块...');
        this.bindModuleEvents();
    }

    /**
     * 绑定模块事件
     */
    bindModuleEvents() {
        // 监听业务模块选择界面上的额度重检按钮点击
        document.addEventListener('click', (e) => {
            // 检查是否点击了额度重检模块按钮
            if (e.target.closest('[data-action="enter-quota_review"]') ||
                e.target.closest('.business-module-card[data-module="quota_review"]')) {
                e.preventDefault();
                this.handleModuleClick();
            }

            // 处理返回按钮
            if (e.target.closest('[data-action="go-back-to-module-selection"]')) {
                e.preventDefault();
                this.goBack();
            }

            // 处理生成报告按钮
            if (e.target.closest('[data-action="generate-quota-review-report"]')) {
                e.preventDefault();
                this.generateQuotaReviewReport();
            }

            // 处理重试按钮
            if (e.target.closest('[data-action="retry-quota-review"]')) {
                e.preventDefault();
                const companyId = e.target.closest('[data-action="retry-quota-review"]').dataset.companyId;
                this.loadQuotaReviewModule(companyId);
            }
        });
    }

    /**
     * 处理模块点击事件
     */
    handleModuleClick() {
        console.log('📋 额度重检模块被点击');

        // 获取当前选中的公司ID
        const customerSelect = document.getElementById('customer-select');
        if (!customerSelect || !customerSelect.value) {
            alert('请先选择一个客户');
            return;
        }

        this.currentCompanyId = customerSelect.value;
        this.loadQuotaReviewModule(this.currentCompanyId);
    }

    /**
     * 加载额度重检模块界面
     */
    async loadQuotaReviewModule(companyId) {
        try {
            console.log(`🔍 加载额度重检模块: ${companyId}`);

            // 获取模块容器
            this.moduleContainer = this.getOrCreateModuleContainer();

            // 显示加载状态
            this.showLoadingState();

            // 调用API获取客户详情
            const response = await fetch(`http://127.0.0.1:5000/api/modules/quota-review/details?company_id=${companyId}`);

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

            console.log('✅ 额度重检模块加载完成');

        } catch (error) {
            console.error('❌ 加载额度重检模块失败:', error);
            this.showErrorState(error.message);
        }
    }

    /**
     * 获取或创建模块容器
     */
    getOrCreateModuleContainer() {
        // 查找现有的模块容器
        let container = document.getElementById('quota-review-module-container');

        if (!container) {
            // 创建新的模块容器
            container = document.createElement('div');
            container.id = 'quota-review-module-container';
            container.className = 'module-container';
            container.style.display = 'none';

            // 插入到主内容区域
            const mainContent = document.querySelector('.cockpit-main') || document.body;
            mainContent.appendChild(container);
        }

        return container;
    }

    /**
     * 隐藏所有其他界面
     */
    hideAllOtherStages() {
        // 隐藏客户选择界面
        const customerStage = document.getElementById('customer-selection-stage');
        if (customerStage) {
            customerStage.style.display = 'none';
        }

        // 隐藏业务选择界面
        const businessStage = document.getElementById('business-selection-stage');
        if (businessStage) {
            businessStage.style.display = 'none';
        }

        // 隐藏所有其他模块内容区域
        const allModuleContents = document.querySelectorAll('.module-content-area');
        allModuleContents.forEach(content => {
            content.style.display = 'none';
        });
    }

    /**
     * 显示加载状态
     */
    showLoadingState() {
        // 隐藏所有其他界面
        this.hideAllOtherStages();

        // 显示模块容器
        this.moduleContainer.style.display = 'block';
        this.moduleContainer.innerHTML = `
            <div class="module-loading">
                <div class="loading-spinner"></div>
                <h3>🔍 正在加载额度重检模块...</h3>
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
                <button class="btn btn-secondary" data-action="go-back-to-module-selection">返回</button>
                <button class="btn btn-primary" data-action="retry-quota-review" data-company-id="${this.currentCompanyId}">重试</button>
            </div>
        `;
    }

    /**
     * 渲染模块界面
     */
    renderModuleInterface() {
        const companyInfo = this.currentCompanyData.company_info;

        this.moduleContainer.innerHTML = `
            <div class="card">
                <!-- 模块标题 -->
                <div class="card-header">
                    <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回</button>
                    <h2 class="card-title">🔍 额度重检 - ${companyInfo.company_name}</h2>
                </div>

                <!-- 基本信息展示区 -->
                <div class="card">
                    <h3 class="card-title">📊 企业基本信息</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>公司名称:</label>
                            <span>${companyInfo.company_name || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>统一社会信用代码:</label>
                            <span>${companyInfo.credit_code || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>成立日期:</label>
                            <span>${companyInfo.establishment_date || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>注册资本:</label>
                            <span>${companyInfo.registered_capital || '未填写'}</span>
                        </div>
                    </div>
                </div>

                <!-- 提示信息 -->
                <div class="card" style="background-color: #f8f9fa;">
                    <h3 class="card-title">💡 温馨提示</h3>
                    <p style="margin: 0; color: #6c757d; line-height: 1.6;">
                        额度重检模块正在准备中，后续将支持：<br>
                        • 企业资质重新审核<br>
                        • 额度调整申请与评估<br>
                        • 风险等级重新评定<br>
                        • 生成额度重检报告
                    </p>
                </div>

                <!-- 操作区（暂时禁用） -->
                <div class="card">
                    <button class="btn btn-primary btn-large" disabled style="opacity: 0.5; cursor: not-allowed;">
                        📄 生成额度重检报告（开发中）
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 生成额度重检报告
     */
    async generateQuotaReviewReport() {
        try {
            console.log('📄 开始生成额度重检报告...');

            // 收集用户输入的数据
            const formData = {
                company_id: this.currentCompanyId
            };

            // 显示生成中状态
            const generateBtn = document.querySelector('[data-action="generate-quota-review-report"]');
            const originalText = generateBtn.textContent;
            generateBtn.textContent = '⏳ 正在生成...';
            generateBtn.disabled = true;

            // 调用生成API
            const response = await fetch('http://127.0.0.1:5000/api/modules/quota-review/generate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) {
                throw new Error(`生成失败: ${response.status} ${response.statusText}`);
            }

            // 处理文件下载
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${this.currentCompanyData.company_info.company_name}_额度重检报告.docx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log('✅ 额度重检报告生成成功');
            alert('额度重检报告生成成功！文件已开始下载。');

        } catch (error) {
            console.error('❌ 生成额度重检报告失败:', error);
            alert(`生成失败: ${error.message}`);
        } finally {
            // 恢复按钮状态
            const generateBtn = document.querySelector('[data-action="generate-quota-review-report"]');
            if (generateBtn) {
                generateBtn.textContent = '📄 生成额度重检报告';
                generateBtn.disabled = false;
            }
        }
    }

    /**
     * 返回业务模块选择界面
     */
    goBack() {
        // 隐藏当前模块
        if (this.moduleContainer) {
            this.moduleContainer.style.display = 'none';
        }

        // 显示业务选择界面
        const businessStage = document.getElementById('business-selection-stage');
        if (businessStage) {
            businessStage.style.display = 'block';
        }

        console.log('🔙 返回业务模块选择界面');
    }
}

// 创建全局实例
const quotaReviewModule = new QuotaReviewModule();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    quotaReviewModule.init();
});
