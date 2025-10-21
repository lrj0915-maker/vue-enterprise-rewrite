// =====================================================
// 新闻解读模块管理器
// =====================================================

class NewsDigestManager {
    constructor() {
        this.financeNewsList = document.getElementById('finance-news-list');
        this.financeUpdateTime = document.getElementById('finance-update-time');
        this.refreshBtn = document.getElementById('refresh-news-btn');

        this.refreshInterval = null;
        this.isLoading = false;

        // 初始化
        this.init();
    }

    init() {
        console.log('📰 初始化新闻解读模块...');
        this.loadTodayNews();

        // 绑定刷新按钮事件
        if (this.refreshBtn) {
            this.refreshBtn.addEventListener('click', () => {
                if (!this.isLoading) {
                    console.log('🔄 手动刷新新闻...');
                    this.loadTodayNews();
                }
            });
        }

        // 每5分钟自动刷新一次
        this.refreshInterval = setInterval(() => {
            this.loadTodayNews();
        }, 5 * 60 * 1000);
    }
    
    async loadTodayNews() {
        if (this.isLoading) {
            console.log('⏳ 正在加载中，跳过本次请求...');
            return;
        }

        try {
            this.isLoading = true;

            // 更新按钮状态
            if (this.refreshBtn) {
                this.refreshBtn.disabled = true;
                this.refreshBtn.textContent = '⏳ 加载中...';
            }

            // 显示加载提示
            if (this.financeNewsList) {
                this.financeNewsList.innerHTML = '<li class="news-item loading">正在实时获取财联社新闻...</li>';
            }

            const response = await fetch('/api/news/today');
            const result = await response.json();

            if (result.status === 'success') {
                this.renderNews(result.data);
            } else {
                this.showError('获取新闻数据失败: ' + result.message);
            }
        } catch (error) {
            console.error('获取新闻数据失败:', error);
            this.showError('网络连接错误，请稍后重试');
        } finally {
            this.isLoading = false;

            // 恢复按钮状态
            if (this.refreshBtn) {
                this.refreshBtn.disabled = false;
                this.refreshBtn.textContent = '🔄 刷新';
            }
        }
    }
    
    renderNews(data) {
        console.log('📰 渲染新闻数据:', data);

        // 只渲染财联社新闻（不再渲染微博热搜）
        if (data.finance_news && data.finance_news.length > 0) {
            this.renderNewsList(this.financeNewsList, data.finance_news);
            const latestFinance = data.finance_news[0];
            if (latestFinance.updated_at) {
                const time = this.formatTime(latestFinance.updated_at);
                this.financeUpdateTime.textContent = time;
            }
        } else {
            this.renderNewsList(this.financeNewsList, [], '暂无财联社新闻');
        }
    }
    
    renderNewsList(container, newsList, emptyMessage = '暂无数据') {
        if (!container) return;

        if (!newsList || newsList.length === 0) {
            container.innerHTML = `<li class="news-item loading">${emptyMessage}</li>`;
            return;
        }

        const html = newsList.map((news, index) => `
            <li class="news-item"
                data-news-id="${index}"
                data-title="${this.escapeHtml(news.title || '')}"
                data-image-url="${news.image_url || ''}"
                data-thumbnail-url="${news.thumbnail_url || ''}"
                data-original-url="${news.original_url || ''}"
                title="点击查看详情">
                <div class="news-summary">${this.escapeHtml(this.cleanTitle(news.summary || news.title || '无内容'))}</div>
            </li>
        `).join('');

        container.innerHTML = html;

        // 存储原始数据，供返回时使用
        container.newsData = newsList;

        // 添加点击展开事件
        container.querySelectorAll('.news-item').forEach(item => {
            item.addEventListener('click', (e) => {
                this.showNewsDetailFullscreen(item, container);
            });
        });
    }
    
    showNewsDetailFullscreen(newsItem, container) {
        const title = newsItem.dataset.title;
        const imageUrl = newsItem.dataset.imageUrl || '';  // 原图URL
        const thumbnailUrl = newsItem.dataset.thumbnailUrl || '';  // 缩略图URL
        const originalUrl = newsItem.dataset.originalUrl || '';

        console.log('===== 展开新闻详情 =====');
        console.log('标题:', title);
        console.log('原图URL (imageUrl):', imageUrl);
        console.log('缩略图URL (thumbnailUrl):', thumbnailUrl);
        console.log('原文链接 (originalUrl):', originalUrl);
        console.log('========================');

        // 创建详情展示视图（显示缩略图，点击可查看原图）
        const detailHtml = this.generateNewsDetail(title, imageUrl, thumbnailUrl, originalUrl);

        // 保存原始HTML，供返回使用
        if (!container.originalHTML) {
            container.originalHTML = container.innerHTML;
        }

        // 添加管理器引用供图片点击使用
        container.manager = this;

        // 替换整个容器内容
        container.innerHTML = detailHtml;

        // 绑定返回按钮事件
        const backButton = container.querySelector('.news-back-btn');
        if (backButton) {
            backButton.addEventListener('click', () => {
                this.returnToNewsList(container);
            });
        }
    }
    
    returnToNewsList(container) {
        if (container.originalHTML && container.newsData) {
            // 恢复原始列表显示
            this.renderNewsList(container, container.newsData);
        }
    }
    
    showContentError(container, title) {
        const errorHtml = `
            <div class="news-error-message">
                <div class="error-icon">⚠️</div>
                <div class="error-title">内容加载失败</div>
                <div class="error-subtitle">「${this.escapeHtml(title)}」的详细内容暂时无法显示</div>
                <div class="error-actions">
                    <button class="btn btn-sm btn-outline-primary" onclick="location.reload()">刷新页面</button>
                </div>
            </div>
        `;
        
        // 临时替换为错误提示
        const originalHTML = container.innerHTML;
        container.innerHTML = errorHtml;
        
        // 3秒后恢复原始内容
        setTimeout(() => {
            container.innerHTML = originalHTML;
        }, 3000);
    }
    
    generateNewsDetail(title, imageUrl, thumbnailUrl, originalUrl) {
        // 直接使用原图，确保清晰度
        const displayUrl = imageUrl;

        return `
            <div class="news-detail-view">
                <div class="news-detail-header">
                    <button class="news-back-btn">
                        <span class="back-icon">←</span>
                        <span class="back-text">返回列表</span>
                    </button>
                    <button class="news-home-btn" onclick="window.location.href='/';" style="margin-left: 12px;">
                        <span class="home-icon">🏠</span>
                        <span class="home-text">返回首页</span>
                    </button>
                </div>
                <div class="news-detail-content">
                    ${displayUrl ? `
                        <div class="news-image-container" style="text-align: center; margin: 20px auto; padding: 20px; overflow-x: auto;">
                            <img src="${displayUrl}"
                                 alt="新闻配图"
                                 class="news-image"
                                 onclick="this.parentNode.parentNode.parentNode.parentNode.manager.showImageFullscreen('${imageUrl}')"
                                 style="cursor: zoom-in; max-width: none; width: auto; height: auto; display: inline-block; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);"
                                 onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
                            <div class="image-error-placeholder" style="display:none;">
                                <span style="font-size: 48px;">📷</span>
                                <p style="color: #9ca3af; margin-top: 12px;">图片暂时无法加载</p>
                            </div>
                            <div class="image-hint" style="text-align: center; margin-top: 12px; color: #6b7280; font-size: 13px;">
                                💡 点击图片全屏查看
                            </div>
                        </div>
                    ` : `
                        <div class="no-image-placeholder" style="padding: 40px; text-align: center; color: #9ca3af;">
                            <span style="font-size: 48px; display: block; margin-bottom: 12px;">📄</span>
                            <p>暂无配图</p>
                        </div>
                    `}
                </div>
            </div>
        `;
    }
    
    formatContent(content) {
        if (!content) return '';
        
        // 处理Markdown格式
        return content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')  // 加粗
            .replace(/\n\n/g, '</p><p>')  // 段落
            .replace(/\n/g, '<br>')       // 换行
            .replace(/^/, '<p>')          // 开始段落
            .replace(/$/, '</p>');        // 结束段落
    }
    
    formatTime(timeString) {
        try {
            if (!timeString || timeString === '--:--') {
                return '--:--';
            }
            
            const date = new Date(timeString);
            if (isNaN(date.getTime())) {
                return '--:--';
            }
            
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');
            return `${hours}:${minutes}`;
        } catch (error) {
            console.warn('时间格式化失败:', error);
            return '--:--';
        }
    }
    
    cleanTitle(title) {
        if (!title) return '';
        // 移除【】符号及其内容
        return title.replace(/【[^】]*】/g, '').trim();
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    showError(message) {
        console.error('新闻模块错误:', message);

        // 在财经新闻区域显示错误
        if (this.financeNewsList) {
            this.financeNewsList.innerHTML = `<li class="news-item loading">加载失败: ${message}</li>`;
        }
    }
    
    showImageFullscreen(imageUrl) {
        console.log('===== 全屏显示调试信息 =====');
        console.log('接收到的URL:', imageUrl);
        console.log('URL包含thumbnail参数?', imageUrl.includes('thumbnail'));
        console.log('URL包含format参数?', imageUrl.includes('format'));
        console.log('================================');

        // 如果URL包含缩略图参数，移除这些参数（确保显示原图）
        let finalUrl = imageUrl;
        if (imageUrl.includes('?')) {
            // 移除所有URL参数，只保留基础URL
            finalUrl = imageUrl.split('?')[0];
            console.log('⚠️ 检测到URL参数，已移除');
            console.log('最终URL:', finalUrl);
        }

        // 创建全屏遮罩层
        const overlay = document.createElement('div');
        overlay.className = 'image-fullscreen-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: zoom-out;
        `;
        
        // 创建大图容器（不限制尺寸，允许滚动）
        const imageContainer = document.createElement('div');
        imageContainer.style.cssText = `
            position: relative;
            overflow: auto;
            max-width: 95vw;
            max-height: 95vh;
        `;

        // 创建大图（显示原始尺寸）
        const img = document.createElement('img');
        img.src = finalUrl;  // 使用清理后的URL
        img.alt = '新闻大图';
        img.style.cssText = `
            width: auto;
            height: auto;
            max-width: none;
            max-height: none;
            display: block;
            border-radius: 8px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        `;
        
        // 创建关闭按钮
        const closeBtn = document.createElement('button');
        closeBtn.innerHTML = '✕';
        closeBtn.style.cssText = `
            position: absolute;
            top: -15px;
            right: -15px;
            width: 30px;
            height: 30px;
            border-radius: 50%;
            background: white;
            border: none;
            font-size: 16px;
            font-weight: bold;
            color: #333;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
            z-index: 10000;
        `;
        
        // 添加元素
        imageContainer.appendChild(img);
        imageContainer.appendChild(closeBtn);
        overlay.appendChild(imageContainer);
        document.body.appendChild(overlay);
        
        // 添加关闭事件
        const closeFullscreen = () => {
            document.body.removeChild(overlay);
        };
        
        overlay.addEventListener('click', closeFullscreen);
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeFullscreen();
        });
        
        // 添加键盘ESC关闭
        const keyHandler = (e) => {
            if (e.key === 'Escape') {
                closeFullscreen();
                document.removeEventListener('keydown', keyHandler);
            }
        };
        document.addEventListener('keydown', keyHandler);
    }
    
    destroy() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }
}

// 全局新闻管理器实例
let newsDigestManager = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    // 检查是否在客户选择页面（包含新闻模块）
    const newsModule = document.querySelector('.news-digest-module');
    if (newsModule) {
        console.log('📰 检测到新闻模块，初始化管理器...');
        newsDigestManager = new NewsDigestManager();
    }
});

// 页面卸载时清理
window.addEventListener('beforeunload', function() {
    if (newsDigestManager) {
        newsDigestManager.destroy();
    }
});

// 导出供其他脚本使用
window.NewsDigestManager = NewsDigestManager;