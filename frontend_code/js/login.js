// =====================================================
// 登录页面JavaScript逻辑
// =====================================================

document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');
    const errorMessage = document.getElementById('errorMessage');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const rememberCheckbox = document.getElementById('remember');

    // 显示错误消息
    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.classList.add('show');

        // 3秒后自动隐藏
        setTimeout(() => {
            errorMessage.classList.remove('show');
        }, 3000);
    }

    // 隐藏错误消息
    function hideError() {
        errorMessage.classList.remove('show');
    }

    // 设置按钮加载状态
    function setButtonLoading(loading) {
        if (loading) {
            loginBtn.disabled = true;
            loginBtn.innerHTML = '<span class="loading-spinner"></span>登录中...';
        } else {
            loginBtn.disabled = false;
            loginBtn.innerHTML = '登录';
        }
    }

    // 处理登录表单提交
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        hideError();

        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        const remember = rememberCheckbox.checked;

        // 基本验证
        if (!username || !password) {
            showError('请输入用户名和密码');
            return;
        }

        // 设置加载状态
        setButtonLoading(true);

        try {
            // 发送登录请求
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: username,
                    password: password,
                    remember: remember
                })
            });

            const result = await response.json();

            if (response.ok && result.status === 'success') {
                // 登录成功，显示欢迎消息
                loginBtn.innerHTML = '✓ 登录成功';
                loginBtn.style.background = 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)';

                // 短暂延迟后跳转到首页
                setTimeout(() => {
                    window.location.href = '/';
                }, 500);
            } else {
                // 登录失败，显示错误消息
                showError(result.message || '登录失败，请重试');
                setButtonLoading(false);
            }
        } catch (error) {
            console.error('登录请求失败:', error);
            showError('网络错误，请检查连接后重试');
            setButtonLoading(false);
        }
    });

    // 输入框获得焦点时隐藏错误消息
    usernameInput.addEventListener('focus', hideError);
    passwordInput.addEventListener('focus', hideError);

    // Enter键快捷登录
    usernameInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            passwordInput.focus();
        }
    });

    // 自动聚焦到用户名输入框
    usernameInput.focus();
});
