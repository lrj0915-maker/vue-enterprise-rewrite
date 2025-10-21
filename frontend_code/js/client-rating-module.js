/**
 * 客户评级模块 - 独立的业务模块实现
 * 严格遵循模块化隔离原则，不修改地基代码
 */

class ClientRatingModule {
    constructor() {
        this.currentCompanyId = null;
        this.currentCompanyData = null;
        this.moduleContainer = null;
    }

    /**
     * 初始化模块 - 绑定事件监听器
     */
    init() {
        console.log('🚀 初始化客户评级模块...');
        this.bindModuleEvents();
    }

    /**
     * 绑定模块事件
     */
    bindModuleEvents() {
        // 监听业务模块选择界面上的客户评级按钮点击
        document.addEventListener('click', (e) => {
            // 检查是否点击了客户评级模块按钮
            if (e.target.closest('[data-action="enter-client_rating"]') || 
                e.target.closest('.business-module-card[data-module="client_rating"]')) {
                e.preventDefault();
                this.handleModuleClick();
            }
        });
    }

    /**
     * 处理模块点击事件
     */
    handleModuleClick() {
        console.log('📋 客户评级模块被点击');
        
        // 获取当前选中的公司ID
        const customerSelect = document.getElementById('customer-select');
        if (!customerSelect || !customerSelect.value) {
            alert('请先选择一个客户');
            return;
        }

        this.currentCompanyId = customerSelect.value;
        this.loadClientRatingModule(this.currentCompanyId);
    }

    /**
     * 加载客户评级模块界面
     */
    async loadClientRatingModule(companyId) {
        try {
            console.log(`🔍 加载客户评级模块: ${companyId}`);
            
            // 获取模块容器
            this.moduleContainer = this.getOrCreateModuleContainer();
            
            // 显示加载状态
            this.showLoadingState();
            
            // 调用API获取客户详情
            const response = await fetch(`http://127.0.0.1:5000/api/modules/client-rating/details?company_id=${companyId}`);
            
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
            
            console.log('✅ 客户评级模块加载完成');
            
        } catch (error) {
            console.error('❌ 加载客户评级模块失败:', error);
            this.showErrorState(error.message);
        }
    }

    /**
     * 获取或创建模块容器
     */
    getOrCreateModuleContainer() {
        // 查找现有的模块容器
        let container = document.getElementById('client-rating-module-container');
        
        if (!container) {
            // 创建新的模块容器
            container = document.createElement('div');
            container.id = 'client-rating-module-container';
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
                <h3>🔍 正在加载客户评级模块...</h3>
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
                <button class="btn btn-primary" data-action="retry-client-rating" data-company-id="${this.currentCompanyId}">重试</button>
            </div>
        `;
    }

    /**
     * 渲染模块界面
     */
    renderModuleInterface() {
        const companyInfo = this.currentCompanyData.company_info;
        const auditRecords = this.currentCompanyData.audit_records;
        const templateFields = this.currentCompanyData.template_fields;
        
        this.moduleContainer.innerHTML = `
            <div class="card">
                <!-- 模块标题 -->
                <div class="card-header">
                    <button class="btn btn-secondary" data-action="go-back-to-module-selection">← 返回</button>
                    <h2 class="card-title">📋 客户评级 - ${companyInfo.company_name}</h2>
                </div>

                <!-- 信息展示区 - 仅显示模板占位符相关字段 -->
                <div class="card">
                    <h3 class="card-title">📊 模板需要的信息</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>公司名称:</label>
                            <span>${companyInfo.company_name || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>主营业务类别:</label>
                            <span>${companyInfo.main_business_category || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>评级模型类型:</label>
                            <span>${companyInfo.rating_model_type || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>审计信息:</label>
                            <span>${companyInfo.audit_info_text || '未填写'}</span>
                        </div>
                        <div class="info-item">
                            <label>审计合规状态:</label>
                            <span>${companyInfo.audit_compliance_text || '未填写'}</span>
                        </div>
                    </div>
                    
                    <!-- 审计记录 -->
                    <div class="card">
                        <h4 class="card-title">📋 审计记录</h4>
                        ${auditRecords.length > 0 ?
                            auditRecords.map(record => `
                                <div class="audit-record">
                                    <strong>${record.audit_year}年:</strong>
                                    ${record.firm_name} (${record.rating}级)
                                    ${record.notes ? ` - ${record.notes}` : ''}
                                </div>
                            `).join('') :
                            '<p class="no-data">暂无审计记录</p>'
                        }
                    </div>
                </div>

                <!-- 信息补充区 - 仅对应模板占位符字段 -->
                <div class="card">
                    <h3 class="card-title">✏️ 信息编辑</h3>
                    <div class="info-grid">
                        <div class="form-group">
                            <label for="company_name_input">公司名称 *:</label>
                            <input type="text" id="company_name_input" class="form-control"
                                   value="${companyInfo.company_name || ''}"
                                   placeholder="请输入公司名称">
                        </div>
                        <div class="form-group">
                            <label for="main_business_category_input">主营业务类别 *:</label>
                            <input type="text" id="main_business_category_input" class="form-control"
                                   value="${companyInfo.main_business_category || ''}"
                                   placeholder="请输入主营业务类别">
                        </div>
                        <div class="form-group">
                            <label for="rating_model_type_input">评级模型类型 *:</label>
                            <input type="text" id="rating_model_type_input" class="form-control"
                                   value="${companyInfo.rating_model_type || ''}"
                                   placeholder="请输入评级模型类型">
                        </div>
                        <div class="form-group full-width">
                            <label for="audit_info_text_input">审计信息文本:</label>
                            <textarea id="audit_info_text_input" rows="3" class="form-control"
                                      value="${companyInfo.audit_info_text || ''}"
                                      placeholder="请输入详细的审计信息描述"></textarea>
                        </div>
                        <div class="form-group full-width">
                            <label for="audit_compliance_text_input">审计合规状态:</label>
                            <textarea id="audit_compliance_text_input" rows="2" class="form-control"
                                      value="${companyInfo.audit_compliance_text || ''}"
                                      placeholder="请输入审计合规状态描述"></textarea>
                        </div>
                    </div>
                </div>

                <!-- 操作区 -->
                <div class="card">
                    <button class="btn btn-primary btn-large" data-action="generate-rating-report" data-company-id="${this.currentCompanyId}">
                        📄 生成评级报告
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 生成评级报告
     */
    async generateRatingReport() {
        try {
            console.log('📄 开始生成评级报告...');
            
            // 收集用户输入的数据 - 仅包含模板占位符字段
            const formData = {
                company_id: this.currentCompanyId,
                company_name: document.getElementById('company_name_input').value.trim(),
                main_business_category: document.getElementById('main_business_category_input').value.trim(),
                rating_model_type: document.getElementById('rating_model_type_input').value.trim(),
                audit_info_text: document.getElementById('audit_info_text_input').value.trim(),
                audit_compliance_text: document.getElementById('audit_compliance_text_input').value.trim()
            };
            
            // 验证必填字段
            if (!formData.company_name) {
                alert('请填写公司名称');
                return;
            }
            if (!formData.main_business_category) {
                alert('请填写主营业务类别');
                return;
            }
            if (!formData.rating_model_type) {
                alert('请填写评级模型类型');
                return;
            }
            
            // 显示生成中状态
            const generateBtn = document.querySelector('[data-action="generate-rating-report"]');
            const originalText = generateBtn.textContent;
            generateBtn.textContent = '⏳ 正在生成...';
            generateBtn.disabled = true;
            
            // 调用生成API
            const response = await fetch('http://127.0.0.1:5000/api/modules/client-rating/generate', {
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
            a.download = `${formData.company_name}_信用评级申报信息核查表.docx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            console.log('✅ 评级报告生成成功');
            alert('评级报告生成成功！文件已开始下载。');
            
        } catch (error) {
            console.error('❌ 生成评级报告失败:', error);
            alert(`生成失败: ${error.message}`);
        } finally {
            // 恢复按钮状态
            const generateBtn = document.querySelector('[data-action="generate-rating-report"]');
            if (generateBtn) {
                generateBtn.textContent = originalText;
                generateBtn.disabled = false;
            }
        }
    }

    /**
     * 返回业务模块选择界面
     */
    goBack() {
        window.unifiedCockpitManager.switchStage('business-selection-stage');
    }
}

// 创建全局实例
const clientRatingModule = new ClientRatingModule();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    clientRatingModule.init();
});
