// =====================================================
// 权限控制JavaScript - 根据用户角色显示/隐藏元素
// =====================================================

// 全局当前用户信息
window.currentUser = null;

/**
 * 初始化权限系统
 */
async function initAuth() {
    try {
        // 获取当前用户信息
        const response = await fetch('/api/me');

        if (!response.ok) {
            // 未登录，重定向到登录页
            window.location.href = '/login';
            return;
        }

        const result = await response.json();

        if (result.status === 'success' && result.data) {
            window.currentUser = result.data;

            // 根据角色显示/隐藏元素
            applyRoleBasedVisibility();

            // 显示用户信息
            displayUserInfo();

            console.log('✓ 权限系统初始化完成', window.currentUser);
        } else {
            // 获取用户信息失败，重定向到登录页
            window.location.href = '/login';
        }
    } catch (error) {
        console.error('权限系统初始化失败:', error);
        window.location.href = '/login';
    }
}

/**
 * 根据角色应用可见性规则
 */
function applyRoleBasedVisibility() {
    const role = window.currentUser.role;

    // 处理所有带 data-role 属性的元素
    document.querySelectorAll('[data-role]').forEach(element => {
        const requiredRoles = element.getAttribute('data-role').split(',').map(r => r.trim());

        if (requiredRoles.includes(role) || requiredRoles.includes('all')) {
            // 用户角色匹配，显示元素
            element.style.display = '';
            element.classList.remove('auth-hidden');
        } else {
            // 用户角色不匹配，隐藏元素
            element.style.display = 'none';
            element.classList.add('auth-hidden');
        }
    });

    // 如果是普通用户，只显示新闻部分
    if (role === 'user') {
        hideBusinessModules();
        expandNewsSection();
    }
}

/**
 * 隐藏业务模块（普通用户不可见）
 */
function hideBusinessModules() {
    const businessSections = [
        '.customer-selection',
        '.customer-info',
        '.document-template',
        '.business-workflow',
        '.extended-info',
        '.operation-log',
        '.customer-link-section'
    ];

    businessSections.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
            if (!el.hasAttribute('data-role')) {
                el.style.display = 'none';
                el.classList.add('auth-hidden');
            }
        });
    });

    console.log('✓ 业务模块已隐藏（普通用户权限）');
}

/**
 * 展开新闻区域（普通用户主界面）
 */
function expandNewsSection() {
    const newsSection = document.querySelector('.news-section, #newsSection');
    if (newsSection) {
        newsSection.style.display = 'block';
        newsSection.classList.remove('auth-hidden');

        // 自动展开新闻预览
        const toggleButton = document.getElementById('toggleNewsPreview');
        if (toggleButton) {
            toggleButton.click();
        }
    }
}

/**
 * 显示用户信息在页面头部
 */
function displayUserInfo() {
    const user = window.currentUser;

    // 查找或创建用户信息显示区域
    let userInfoBar = document.querySelector('.user-info-bar');

    if (!userInfoBar) {
        // 创建用户信息栏
        userInfoBar = document.createElement('div');
        userInfoBar.className = 'user-info-bar';
        userInfoBar.style.cssText = `
            position: fixed;
            top: 0;
            right: 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 12px 24px;
            border-bottom-left-radius: 12px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: 9999;
            display: flex;
            align-items: center;
            gap: 16px;
            font-size: 14px;
        `;

        document.body.prepend(userInfoBar);
    }

    // 设置内容
    const roleName = user.is_admin ? '管理员' : '普通用户';
    const roleIcon = user.is_admin ? '👨‍💼' : '👤';

    userInfoBar.innerHTML = `
        <span style="font-weight: 500;">
            ${roleIcon} ${user.username}
        </span>
        <span style="opacity: 0.8; font-size: 12px;">
            (${roleName})
        </span>
        <button id="logoutBtn" style="
            background: rgba(255,255,255,0.2);
            border: 1px solid rgba(255,255,255,0.3);
            color: white;
            padding: 6px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            transition: all 0.3s ease;
        " onmouseover="this.style.background='rgba(255,255,255,0.3)'"
           onmouseout="this.style.background='rgba(255,255,255,0.2)'">
            退出登录
        </button>
    `;

    // 用户管理按钮（仅管理员可见）
    if (user.is_admin) {
        const adminBtn = document.createElement('button');
        adminBtn.id = 'userManagementBtn';
        adminBtn.textContent = '用户管理';
        adminBtn.style.cssText = `
            background: rgba(255,255,255,0.2);
            border: 1px solid rgba(255,255,255,0.3);
            color: white;
            padding: 6px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 13px;
            transition: all 0.3s ease;
        `;
        adminBtn.onmouseover = () => adminBtn.style.background = 'rgba(255,255,255,0.3)';
        adminBtn.onmouseout = () => adminBtn.style.background = 'rgba(255,255,255,0.2)';
        adminBtn.onclick = () => window.location.href = '/admin/user-management.html';

        userInfoBar.insertBefore(adminBtn, userInfoBar.querySelector('#logoutBtn'));
    }

    // 绑定退出登录按钮事件
    document.getElementById('logoutBtn').addEventListener('click', logout);
}

/**
 * 退出登录
 */
async function logout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });

        if (response.ok) {
            // 清除本地存储
            window.currentUser = null;

            // 重定向到登录页
            window.location.href = '/login';
        } else {
            console.error('退出登录失败');
            alert('退出登录失败，请重试');
        }
    } catch (error) {
        console.error('退出登录请求失败:', error);
        alert('网络错误，请重试');
    }
}

/**
 * 检查当前用户是否是管理员
 */
function isAdmin() {
    return window.currentUser && window.currentUser.is_admin === true;
}

/**
 * 检查当前用户角色
 */
function hasRole(role) {
    return window.currentUser && window.currentUser.role === role;
}

// 页面加载时自动初始化权限系统
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuth);
} else {
    // DOM已经加载完成
    initAuth();
}
