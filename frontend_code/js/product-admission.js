/**
 * 产品准入模块 - 独立的业务模块实现
 * 严格遵循模块化隔离原则，不修改地基代码
 */

class ProductAdmissionModule {
    constructor() {
        this.currentCompanyId = null;
        this.currentCompanyData = null;
        this.moduleContainer = null;
    }

    /**
     * 初始化模块 - 绑定事件监听器
     */
    init() {
        console.log('🚀 初始化产品准入模块...');
        this.bindModuleEvents();
    }

    /**
     * 绑定模块事件
     */
    bindModuleEvents() {
        // 监听业务模块选择界面上的产品准入按钮点击
        document.addEventListener('click', (e) => {
            // 检查是否点击了产品准入模块按钮
            if (e.target.closest('[data-action="enter-product_admission"]') ||
                e.target.closest('.business-module-card[data-module="product_admission"]')) {
                e.preventDefault();
                this.handleModuleClick();
            }

            // 处理返回按钮
            if (e.target.closest('[data-action="go-back-to-module-selection"]')) {
                e.preventDefault();
                this.goBack();
            }

            // 处理生成报告按钮
            if (e.target.closest('[data-action="generate-product-admission-report"]')) {
                e.preventDefault();
                this.generateProductAdmissionReport();
            }

            // 处理重试按钮
            if (e.target.closest('[data-action="retry-product-admission"]')) {
                e.preventDefault();
                const companyId = e.target.closest('[data-action="retry-product-admission"]').dataset.companyId;
                this.loadProductAdmissionModule(companyId);
            }
        });
    }

    /**
     * 处理模块点击事件
     */
    handleModuleClick() {
        console.log('📋 产品准入模块被点击');

        // 获取当前选中的公司ID
        const customerSelect = document.getElementById('customer-select');
        if (!customerSelect || !customerSelect.value) {
            alert('请先选择一个客户');
            return;
        }

        this.currentCompanyId = customerSelect.value;
        this.loadProductAdmissionModule(this.currentCompanyId);
    }

    /**
     * 加载产品准入模块界面
     */
    async loadProductAdmissionModule(companyId) {
        try {
            console.log(`🔍 加载产品准入模块: ${companyId}`);

            // 获取模块容器
            this.moduleContainer = this.getOrCreateModuleContainer();

            // 显示加载状态
            this.showLoadingState();

            // 调用API获取客户详情
            const response = await fetch(`http://127.0.0.1:5000/api/modules/product-admission/details?company_id=${companyId}`);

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

            console.log('✅ 产品准入模块加载完成');

        } catch (error) {
            console.error('❌ 加载产品准入模块失败:', error);
            this.showErrorState(error.message);
        }
    }

    /**
     * 获取或创建模块容器
     */
    getOrCreateModuleContainer() {
        // 查找现有的模块容器
        let container = document.getElementById('product-admission-module-container');

        if (!container) {
            // 创建新的模块容器
            container = document.createElement('div');
            container.id = 'product-admission-module-container';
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
                <h3>🎯 正在加载产品准入模块...</h3>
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
                <button class="btn btn-primary" data-action="retry-product-admission" data-company-id="${this.currentCompanyId}">重试</button>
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
                    <h2 class="card-title">🎯 产品准入 - ${companyInfo.company_name}</h2>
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
                        产品准入模块正在准备中，后续将支持：<br>
                        • 企业产品准入资格审查<br>
                        • 准入条件核查与评估<br>
                        • 准入材料完整性检查<br>
                        • 生成产品准入报告
                    </p>
                </div>

                <!-- 操作区（暂时禁用） -->
                <div class="card">
                    <button class="btn btn-primary btn-large" disabled style="opacity: 0.5; cursor: not-allowed;">
                        📄 生成产品准入报告（开发中）
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 生成产品准入报告
     */
    async generateProductAdmissionReport() {
        try {
            console.log('📄 开始生成产品准入报告...');

            // 收集用户输入的数据
            const formData = {
                company_id: this.currentCompanyId
            };

            // 显示生成中状态
            const generateBtn = document.querySelector('[data-action="generate-product-admission-report"]');
            const originalText = generateBtn.textContent;
            generateBtn.textContent = '⏳ 正在生成...';
            generateBtn.disabled = true;

            // 调用生成API
            const response = await fetch('http://127.0.0.1:5000/api/modules/product-admission/generate', {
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
            a.download = `${this.currentCompanyData.company_info.company_name}_产品准入报告.docx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            console.log('✅ 产品准入报告生成成功');
            alert('产品准入报告生成成功！文件已开始下载。');

        } catch (error) {
            console.error('❌ 生成产品准入报告失败:', error);
            alert(`生成失败: ${error.message}`);
        } finally {
            // 恢复按钮状态
            const generateBtn = document.querySelector('[data-action="generate-product-admission-report"]');
            if (generateBtn) {
                generateBtn.textContent = '📄 生成产品准入报告';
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
const productAdmissionModule = new ProductAdmissionModule();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    productAdmissionModule.init();
});
