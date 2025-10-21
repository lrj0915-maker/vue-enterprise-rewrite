/**
 * 银企直联业务模块 - 主应用文件
 * 负责应用的初始化和整体协调
 */

class BankConnectApp {
    constructor() {
        this.isInitialized = false;
        this.apiClient = window.apiClient;
        this.uiManager = window.uiManager;
        this.documentGenerator = window.documentGenerator;
    }

    /**
     * 应用初始化
     */
    async initialize() {
        try {
            this.uiManager.addLog('正在初始化银企直联业务模块...');
            
            // 检查API连接
            await this.checkAPIConnection();
            
            // 加载初始数据
            await this.loadInitialData();
            
            // 设置定期刷新
            this.setupAutoRefresh();
            
            this.isInitialized = true;
            this.uiManager.addLog('银企直联业务模块初始化完成', 'success');
            
        } catch (error) {
            this.uiManager.addLog(`初始化失败: ${error.message}`, 'error');
            this.uiManager.showError(`应用初始化失败: ${error.message}`);
        }
    }

    /**
     * 检查API连接
     */
    async checkAPIConnection() {
        this.uiManager.addLog('正在检查API服务连接...');
        
        const isConnected = await this.apiClient.testConnection();
        if (!isConnected) {
            throw new Error('无法连接到API服务，请确保后端服务正在运行');
        }
        
        this.uiManager.addLog('API服务连接正常', 'success');
    }

    /**
     * 加载初始数据
     */
    async loadInitialData() {
        this.uiManager.addLog('正在加载客户企业列表...');
        this.uiManager.showLoading();

        try {
            const companies = await this.apiClient.getCompanies();
            this.uiManager.populateCustomerList(companies);
            this.uiManager.addLog(`成功加载 ${companies.length} 个客户企业`, 'success');

            // 加载模板列表
            this.uiManager.addLog('正在加载模板列表...');
            await this.documentGenerator.loadAvailableTemplates();
            this.uiManager.displayTemplateList();
            this.uiManager.addLog('模板列表加载完成', 'success');

        } catch (error) {
            this.uiManager.addLog(`加载初始数据失败: ${error.getUserMessage()}`, 'error');
            throw error;
        } finally {
            this.uiManager.hideLoading();
        }
    }

    /**
     * 设置自动刷新
     */
    setupAutoRefresh() {
        // 每5分钟自动刷新一次客户列表
        setInterval(async () => {
            try {
                this.uiManager.addLog('自动刷新客户列表...');
                const companies = await this.apiClient.getCompanies();
                this.uiManager.populateCustomerList(companies);
                this.uiManager.addLog('自动刷新完成', 'success');
            } catch (error) {
                this.uiManager.addLog(`自动刷新失败: ${error.getUserMessage()}`, 'error');
            }
        }, 5 * 60 * 1000); // 5分钟
    }

    /**
     * 处理应用错误
     */
    handleError(error, context = '') {
        const errorMessage = error instanceof APIError ? error.getUserMessage() : error.message;
        const fullMessage = context ? `${context}: ${errorMessage}` : errorMessage;
        
        this.uiManager.addLog(fullMessage, 'error');
        this.uiManager.showError(fullMessage);
        
        console.error('应用错误:', error);
    }

    /**
     * 获取应用状态
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            apiConnected: this.apiClient ? true : false,
            currentCompany: this.uiManager.currentCompany ? this.uiManager.currentCompany.id : null,
            postLoanModule: window.postLoanManagementModule ? 'loaded' : 'not_found'
        };
    }
}

/**
 * 应用启动函数
 */
async function startApp() {
    try {
        // 等待DOM加载完成
        if (document.readyState === 'loading') {
            await new Promise(resolve => {
                document.addEventListener('DOMContentLoaded', resolve);
            });
        }

        // 创建应用实例
        window.bankConnectApp = new BankConnectApp();
        
        // 初始化应用
        await window.bankConnectApp.initialize();
        
        // 确保依赖模块已准备好后再初始化贷后管理模块
        setTimeout(() => {
            console.log('🔍 检查PostLoanManagementModule是否可用:', typeof window.PostLoanManagementModule);
            console.log('🔍 检查依赖模块 - uiManager:', typeof window.uiManager);
            console.log('🔍 检查依赖模块 - apiClient:', typeof window.apiClient);
            
            if (window.PostLoanManagementModule) {
                try {
                    window.postLoanManagementModule = new PostLoanManagementModule();
                    console.log('✅ 贷后管理模块初始化成功');
                    console.log('📊 模块实例:', window.postLoanManagementModule);
                } catch (error) {
                    console.error('❌ 贷后管理模块初始化失败:', error);
                    console.error('❌ 错误详情:', error.stack);
                }
            } else {
                console.warn('⚠️ 贷后管理模块未找到');
                console.log('🔍 当前window对象上的模块:', Object.keys(window).filter(key => key.includes('Management') || key.includes('Module')));
            }
        }, 500); // 延迟500ms确保所有依赖模块都已初始化
        
        console.log('银企直联业务模块启动成功');
        
    } catch (error) {
        console.error('应用启动失败:', error);
        
        // 显示启动失败的错误信息
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #f8d7da;
            color: #721c24;
            padding: 20px;
            border-radius: 10px;
            border: 1px solid #f5c6cb;
            max-width: 500px;
            text-align: center;
            z-index: 9999;
            font-family: 'Microsoft YaHei', sans-serif;
        `;
        errorDiv.innerHTML = `
            <h3>应用启动失败</h3>
            <p>${error.message}</p>
            <p style="font-size: 0.9em; margin-top: 15px;">
                请检查：<br>
                1. 后端API服务是否正在运行<br>
                2. 数据库连接是否正常<br>
                3. 网络连接是否正常
            </p>
            <button onclick="location.reload()" style="
                margin-top: 15px;
                padding: 8px 16px;
                background: #dc3545;
                color: white;
                border: none;
                border-radius: 5px;
                cursor: pointer;
            ">重新加载</button>
        `;
        document.body.appendChild(errorDiv);
    }
}

/**
 * 全局错误处理
 */
window.addEventListener('error', (event) => {
    console.error('全局错误:', event.error);
    if (window.bankConnectApp) {
        window.bankConnectApp.handleError(event.error, '系统错误');
    }
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('未处理的Promise拒绝:', event.reason);
    if (window.bankConnectApp) {
        window.bankConnectApp.handleError(event.reason, 'Promise错误');
    }
});

/**
 * 客户链接生成功能
 */
function initializeCustomerLinkFeatures() {
    const generateLinkBtn = document.getElementById('generateLinkBtn');
    const copyLinkBtn = document.getElementById('copyLinkBtn');
    const linkInput = document.getElementById('linkInput');
    const generatedLinkDiv = document.getElementById('generatedLink');
    const customerLinkSection = document.getElementById('customerLinkSection');

    if (generateLinkBtn) {
        generateLinkBtn.addEventListener('click', async () => {
            const currentCustomer = window.uiManager?.currentCompany;
            if (!currentCustomer) {
                alert('请先选择一个客户');
                return;
            }

            try {
                generateLinkBtn.disabled = true;
                generateLinkBtn.textContent = '🔄 生成中...';

                const response = await fetch(`/api/admin/generate-customer-token/${currentCustomer.id}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        period_ym: new Date().toISOString().slice(0, 7), // YYYY-MM
                        report_type: 'monthly'
                    })
                });

                const result = await response.json();
                
                if (result.status === 'success') {
                    const customerLink = `${window.location.origin}/customer/${currentCustomer.id}/${result.data.token}`;
                    linkInput.value = customerLink;
                    generatedLinkDiv.classList.remove('hidden');
                    
                    window.uiManager?.addLog(`已为客户 ${currentCustomer.company_name} 生成访问链接`, 'success');
                } else {
                    throw new Error(result.message || '生成链接失败');
                }
            } catch (error) {
                console.error('生成链接失败:', error);
                alert('生成链接失败: ' + error.message);
                window.uiManager?.addLog(`生成链接失败: ${error.message}`, 'error');
            } finally {
                generateLinkBtn.disabled = false;
                generateLinkBtn.textContent = '🔗 生成客户填写链接';
            }
        });
    }

    if (copyLinkBtn) {
        copyLinkBtn.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(linkInput.value);
                copyLinkBtn.textContent = '✅ 已复制';
                setTimeout(() => {
                    copyLinkBtn.textContent = '📋 复制链接';
                }, 2000);
                
                window.uiManager?.addLog('链接已复制到剪贴板', 'success');
            } catch (error) {
                console.error('复制失败:', error);
                // 降级方案：选中文本
                linkInput.select();
                linkInput.setSelectionRange(0, 99999);
                alert('链接已选中，请手动复制 (Ctrl+C)');
            }
        });
    }

    // 监听客户选择变化，显示/隐藏链接生成区域
    const customerSelect = document.getElementById('customerSelect');
    if (customerSelect) {
        const originalOnChange = customerSelect.onchange;
        customerSelect.addEventListener('change', () => {
            if (customerSelect.value) {
                customerLinkSection?.classList.remove('hidden');
                generatedLinkDiv?.classList.add('hidden'); // 隐藏之前生成的链接
            } else {
                customerLinkSection?.classList.add('hidden');
            }
        });
    }
}

/**
 * 检查关键模块是否加载
 */
function checkCriticalModules() {
    const missingModules = [];
    
    if (!window.PostLoanManagementModule) {
        missingModules.push('贷后管理模块');
    }
    
    if (!window.uiManager) {
        missingModules.push('UI管理模块');
    }
    
    if (!window.apiClient) {
        missingModules.push('API客户端模块');
    }
    
    if (missingModules.length > 0) {
        const errorDiv = document.createElement('div');
        errorDiv.id = 'module-loading-warning';
        errorDiv.style.cssText = `
            position: fixed; top: 20px; right: 20px; 
            background: #fff3cd; border: 1px solid #ffeaa7; 
            color: #856404; padding: 15px; border-radius: 8px;
            max-width: 300px; z-index: 9999;
            font-family: 'Microsoft YaHei', sans-serif;
        `;
        errorDiv.innerHTML = `
            <h4 style="margin: 0 0 10px 0;">⚠️ 模块加载警告</h4>
            <p style="margin: 0 0 10px 0;">以下模块未正确加载：</p>
            <ul style="margin: 0 0 15px 0; padding-left: 20px;">${missingModules.map(m => `<li>${m}</li>`).join('')}</ul>
            <button onclick="location.reload()" style="
                margin-top: 10px; padding: 8px 12px; 
                background: #ffc107; border: none; 
                border-radius: 4px; cursor: pointer;
                font-family: 'Microsoft YaHei', sans-serif;
            ">🔄 刷新页面</button>
            <button onclick="document.getElementById('module-loading-warning').remove()" style="
                margin: 10px 0 0 8px; padding: 8px 12px; 
                background: #6c757d; color: white; border: none; 
                border-radius: 4px; cursor: pointer;
                font-family: 'Microsoft YaHei', sans-serif;
            ">❌ 关闭</button>
        `;
        document.body.appendChild(errorDiv);
        
        // 5秒后自动隐藏警告
        setTimeout(() => {
            if (document.getElementById('module-loading-warning')) {
                document.getElementById('module-loading-warning').style.opacity = '0.6';
            }
        }, 5000);
    }
}

/**
 * 初始化新闻模块功能
 */
function initializeNewsModule() {
    const toggleNewsPreview = document.getElementById('toggleNewsPreview');
    const newsPreviewContainer = document.getElementById('newsPreviewContainer');

    if (toggleNewsPreview && newsPreviewContainer) {
        toggleNewsPreview.addEventListener('click', () => {
            const isHidden = newsPreviewContainer.classList.contains('hidden');

            if (isHidden) {
                newsPreviewContainer.classList.remove('hidden');
                toggleNewsPreview.textContent = '隐藏预览';
                window.uiManager?.addLog('已打开新闻预览', 'success');
            } else {
                newsPreviewContainer.classList.add('hidden');
                toggleNewsPreview.textContent = '显示预览';
                window.uiManager?.addLog('已关闭新闻预览', 'info');
            }
        });

        console.log('✅ 新闻模块功能初始化成功');
    }
}

// 在应用初始化完成后设置客户链接功能
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        initializeCustomerLinkFeatures();
        initializeNewsModule();
        // 检查关键模块加载状态
        setTimeout(checkCriticalModules, 500);
    }, 1000); // 延迟1秒确保其他组件已初始化
});

// 启动应用
startApp();
