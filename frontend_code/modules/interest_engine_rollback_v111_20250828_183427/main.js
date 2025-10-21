/**
 * 利息计算引擎模块
 * 基于 interest-engine-full-with-ui.md 规范实现
 * 目标：最少输入，按需显隐；一键检索并回显；自动保存；计算过程透明，结果可审计
 */

class InterestEngineModule {
    constructor() {
        this.container = null;
        this.customerData = null;
        this.currentCustomerId = null;
        this.eventListeners = [];
        this.autoSaveTimeout = null;
        this.dbData = null; // 数据库回显的数据
        this.isModified = {}; // 跟踪字段修改状态
        this.calculationResult = null;
    }

    /**
     * 模块初始化
     */
    async init(customerData) {
        console.log('🧮 [利息计算] 模块初始化', customerData);

        this.container = document.getElementById('module-content-area');
        if (!this.container) {
            console.error('找不到模块容器 module-content-area');
            return;
        }

        this.customerData = customerData;
        this.currentCustomerId = customerData?.id || customerData?.company_id;

        console.log('🧮 [利息计算] 客户数据设置完成:', {
            customerData: this.customerData,
            currentCustomerId: this.currentCustomerId
        });

        this.render();
    }

    /**
     * 渲染模块界面
     */
    render() {
        if (!this.container) {
            console.error('找不到模块容器');
            return;
        }

        this.container.innerHTML = `
            <div class="interest-engine-module">
                <!-- 模块头部 -->
                <div class="module-header">
                    <div class="header-left">
                        <h2 class="module-title">🧮 利息计算引擎</h2>
                        <p class="module-subtitle">为 ${this.customerData?.name || this.customerData?.company_name || '客户'} 提供精确的利息计算服务</p>
                    </div>
                </div>

                <!-- 顶部区域（固定） -->
                <div class="card">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 15px;">
                        <div>
                            <h3>📊 当前客户</h3>
                            <p style="color: #6c757d; margin: 0;">客户：${this.customerData?.name || this.customerData?.company_name || '未选择客户'}</p>
                        </div>
                        <div style="display: flex; gap: 10px; align-items: center;">
                            <button id="retrieve-data-btn" class="btn btn-primary" onclick="interestEngine.retrieveAndFillData()">
                                🔍 检索并回显
                            </button>
                            <span id="retrieve-status" style="display: none;"></span>
                            <div class="dropdown" style="position: relative;">
                                <button class="btn btn-outline-secondary dropdown-toggle" type="button" onclick="interestEngine.toggleResetDropdown()">
                                    重置
                                </button>
                                <div id="reset-dropdown" class="dropdown-menu" style="display: none; position: absolute; top: 100%; right: 0; z-index: 1000; background: white; border: 1px solid #ccc; border-radius: 4px; box-shadow: 0 2px 5px rgba(0,0,0,0.1); min-width: 180px;">
                                    <a class="dropdown-item" href="#" onclick="interestEngine.restoreDbValues(); return false;" style="padding: 8px 16px; display: block; text-decoration: none; color: #333;">恢复为回显值（DB）</a>
                                    <a class="dropdown-item" href="#" onclick="interestEngine.clearToDefaults(); return false;" style="padding: 8px 16px; display: block; text-decoration: none; color: #333;">清空为默认值</a>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div id="auto-save-status" class="auto-save-status" style="display: none;">
                        ✅ 已自动保存
                    </div>
                </div>

                <!-- 表单区域 -->
                <div class="calculation-form">
                    <!-- 1) 计息区间 -->
                    <div class="card form-section">
                        <h3>📅 计息区间（必填）</h3>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="start-date">起息日</label>
                                <input type="date" id="start-date" class="form-control auto-save-field" data-field="start_date" required>
                                <span class="field-status"></span>
                            </div>
                            <div class="form-group">
                                <label for="end-date">结息日</label>
                                <input type="date" id="end-date" class="form-control auto-save-field" data-field="end_date" required>
                                <span class="field-status"></span>
                            </div>
                        </div>
                        <div id="days-display" class="readonly-hint" style="display: none;">
                            💡 含首含尾天数：<span id="days-count">0</span> 天
                        </div>
                    </div>

                    <!-- 2) 本金与参与行 -->
                    <div class="card form-section">
                        <h3>💰 本金与参与行</h3>
                        <div class="form-group">
                            <label>计算模式</label>
                            <div class="radio-group">
                                <input type="radio" id="single-participant" name="participant-mode" value="single" checked>
                                <label for="single-participant">传统模式（单一贷款）</label>
                                <input type="radio" id="multi-participant" name="participant-mode" value="multi">
                                <label for="multi-participant">多参与行模式</label>
                                <input type="radio" id="tranche-mode" name="participant-mode" value="tranche">
                                <label for="tranche-mode">子贷模式（Tranche）</label>
                            </div>
                        </div>
                        
                        <!-- 单一本金模式 -->
                        <div id="single-principal-section">
                            <div class="form-group">
                                <label for="total-principal">总本金（元）</label>
                                <input type="number" id="total-principal" class="form-control auto-save-field" data-field="total_principal" min="0" step="0.01">
                                <span class="field-status"></span>
                            </div>
                        </div>

                        <!-- 多参与行模式 -->
                        <div id="multi-participant-section" style="display: none;">
                            <div class="participants-table">
                                <div class="table-header">
                                    <span>参与行名称</span>
                                    <span>本金（元）</span>
                                    <span>操作</span>
                                </div>
                                <div id="participants-list">
                                    <!-- 动态生成的参与行列表 -->
                                </div>
                                <div class="participants-summary">
                                    <span>合计：</span>
                                    <span id="participants-total">0.00 元</span>
                                </div>
                                <button type="button" class="btn btn-outline-primary btn-sm" data-action="add-participant">
                                    ➕ 新增参与行
                                </button>
                            </div>
                        </div>

                        <!-- 子贷模式（Tranche） -->
                        <div id="tranche-section" style="display: none;">
                            <div class="tranche-notice">
                                <div class="alert alert-info">
                                    <strong>💡 子贷模式说明：</strong> 每个参与行可包含多个独立的子贷（Tranche），每个子贷拥有独立的放款日期、利率参数和还本计划。
                                </div>
                            </div>
                            <div id="tranche-participants-list">
                                <!-- 动态生成的参与行及子贷列表 -->
                            </div>
                            <div class="tranche-summary">
                                <div class="summary-item">
                                    <span>总参与行数：</span>
                                    <span id="total-participants">0</span>
                                </div>
                                <div class="summary-item">
                                    <span>总子贷数：</span>
                                    <span id="total-tranches">0</span>
                                </div>
                                <div class="summary-item">
                                    <span>总本金：</span>
                                    <span id="total-tranche-principal">0.00 元</span>
                                </div>
                            </div>
                            <div class="tranche-controls">
                                <button type="button" class="btn btn-primary btn-sm" onclick="interestEngine.addTrancheParticipant()">
                                    ➕ 新增参与行
                                </button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="interestEngine.showTrancheTemplate()">
                                    📋 查看数据格式
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- 3) 利率模式（互斥） -->
                    <div class="card form-section">
                        <h3>📈 利率模式</h3>
                        <div class="form-group">
                            <div class="radio-group">
                                <input type="radio" id="fixed-rate-mode" name="rate-mode" value="fixed" checked>
                                <label for="fixed-rate-mode">固定利率</label>
                                <input type="radio" id="lpr-spread-mode" name="rate-mode" value="lpr_spread">
                                <label for="lpr-spread-mode">LPR+点差</label>
                            </div>
                        </div>

                        <!-- 固定利率区域 -->
                        <div id="fixed-rate-section">
                            <div class="form-group">
                                <label for="fixed-rate">年利率（小数形式，如：0.03400）</label>
                                <input type="number" id="fixed-rate" class="form-control auto-save-field" data-field="fixed_rate" min="0" max="1" step="0.00001">
                                <span class="field-status"></span>
                            </div>
                        </div>

                        <!-- LPR+点差参数组 -->
                        <div id="lpr-spread-section" style="display: none;">
                            <div class="form-row">
                                <div class="form-group">
                                    <label>LPR期限</label>
                                    <div class="radio-group">
                                        <input type="radio" id="lpr-1y" name="lpr-term" value="1Y" checked>
                                        <label for="lpr-1y">1Y</label>
                                        <input type="radio" id="lpr-5y" name="lpr-term" value="5Y+">
                                        <label for="lpr-5y">5Y+</label>
                                    </div>
                                </div>
                                <div class="form-group">
                                    <label for="spread-bps">点差（BP，可正可负，如：-60 / +40）</label>
                                    <input type="number" id="spread-bps" class="form-control auto-save-field" data-field="spread_bps" step="1" placeholder="如 -60 / +40">
                                    <span class="field-status"></span>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="disbursement-date">首次放款日（决定锚的月/日）</label>
                                <input type="date" id="disbursement-date" class="form-control auto-save-field" data-field="disbursement_date">
                                <span class="field-status"></span>
                            </div>
                            <div class="form-group">
                                <label>LPR基准</label>
                                <div class="radio-group">
                                    <input type="radio" id="lpr-basis-repricing" name="lpr-basis" value="repricing_day" checked>
                                    <label for="lpr-basis-repricing">重定价日</label>
                                    <input type="radio" id="lpr-basis-prev" name="lpr-basis" value="prev_business_day">
                                    <label for="lpr-basis-prev">前一工作日(T-1)</label>
                                </div>
                            </div>

                            <!-- 实时提示区域 -->
                            <div id="lpr-hints" class="readonly-hint">
                                <div id="first-repricing-hint">💡 首个重定价日：待计算</div>
                                <div id="first-rate-hint">💡 首段执行利率：待计算</div>
                            </div>
                        </div>
                    </div>

                    <!-- 4) 是否重定价？（仅当 LPR+点差） -->
                    <div id="repricing-section" class="card form-section" style="display: none;">
                        <h3>🔄 重定价设置</h3>
                        <div class="form-group">
                            <div class="radio-group">
                                <input type="radio" id="no-repricing" name="repricing-mode" value="none">
                                <label for="no-repricing">不重定价</label>
                                <input type="radio" id="anchored-repricing" name="repricing-mode" value="anchored" checked>
                                <label for="anchored-repricing">按锚重定价</label>
                                <input type="radio" id="custom-repricing" name="repricing-mode" value="custom">
                                <label for="custom-repricing">自定义重定价</label>
                            </div>
                        </div>

                        <!-- 按锚重定价 -->
                        <div id="anchored-settings">
                            <div class="form-group">
                                <label>重定价频率</label>
                                <select id="repricing-frequency" class="form-control auto-save-field" data-field="repricing_frequency">
                                    <option value="annual">年度</option>
                                    <option value="semiannual">半年度</option>
                                    <option value="quarterly">季度</option>
                                    <option value="monthly">月度</option>
                                </select>
                                <span class="field-status"></span>
                            </div>
                        </div>

                        <!-- 自定义重定价 -->
                        <div id="custom-repricing-settings" style="display: none;">
                            <div class="form-group">
                                <label>自定义重定价日期</label>
                                <div id="custom-dates-list">
                                    <!-- 动态生成的日期列表 -->
                                </div>
                                <button type="button" class="btn btn-outline-primary btn-sm" onclick="interestEngine.addCustomDate()">
                                    ➕ 添加重定价日期
                                </button>
                            </div>
                        </div>

                        <div id="no-repricing-hint" style="display: none;" class="readonly-hint">
                            💡 本期不重定价，整期沿用首段利率
                        </div>
                    </div>

                    <!-- 5) 是否有还本？ -->
                    <div class="card form-section">
                        <h3>💸 还本设置</h3>
                        <div class="form-group">
                            <div class="radio-group">
                                <input type="radio" id="no-repayment" name="repayment-mode" value="no" checked>
                                <label for="no-repayment">无还本</label>
                                <input type="radio" id="has-repayment" name="repayment-mode" value="yes">
                                <label for="has-repayment">有还本</label>
                            </div>
                        </div>

                        <div id="repayment-section" style="display: none;">
                            <div class="repayments-table">
                                <div class="table-header">
                                    <span>还本日期</span>
                                    <span>还本金额（元）</span>
                                    <span>操作</span>
                                </div>
                                <div id="repayments-list">
                                    <!-- 动态生成的还本列表 -->
                                </div>
                                <button type="button" class="btn btn-outline-primary btn-sm" onclick="interestEngine.addRepayment()">
                                    ➕ 添加还本
                                </button>
                            </div>
                            <div class="readonly-hint">
                                💡 还本日当日起新本金生效
                            </div>
                        </div>
                    </div>

                    <!-- 6) 动作区 -->
                    <div class="card form-section">
                        <h3>⚡ 执行计算</h3>
                        <div style="text-align: center; margin: 20px 0;">
                            <button id="calculate-btn" class="btn btn-primary btn-lg" onclick="interestEngine.calculateInterest()" style="padding: 12px 30px; font-size: 18px;">
                                🧮 计算利息
                            </button>
                            <button class="btn btn-outline-secondary" onclick="interestEngine.resetCurrentForm()" style="margin-left: 15px;">
                                🔄 重置本次修改
                            </button>
                        </div>
                        <div id="validation-errors" class="validation-errors" style="display: none;">
                            <!-- 校验错误信息 -->
                        </div>
                    </div>
                </div>

                <!-- 结果展示区域 -->
                <div id="results-section" class="card" style="display: none;">
                    <h3>📊 计算结果</h3>
                    <div id="results-summary" class="results-summary">
                        <!-- 汇总卡片 -->
                    </div>
                    <div id="results-details" class="results-details">
                        <!-- 分段明细表 -->
                    </div>
                </div>
            </div>
        `;

        this.bindEvents();
        this.updateDaysDisplay();
    }

    /**
     * 绑定事件处理
     */
    bindEvents() {
        // 清理之前的事件监听器
        this.eventListeners.forEach(({ element, event, handler }) => {
            element.removeEventListener(event, handler);
        });
        this.eventListeners = [];

        // 计息区间变化
        const startDate = document.getElementById('start-date');
        const endDate = document.getElementById('end-date');
        if (startDate && endDate) {
            const updateDays = () => this.updateDaysDisplay();
            startDate.addEventListener('change', updateDays);
            endDate.addEventListener('change', updateDays);
            this.eventListeners.push({ element: startDate, event: 'change', handler: updateDays });
            this.eventListeners.push({ element: endDate, event: 'change', handler: updateDays });
        }

        // 参与行模式切换
        const participantRadios = document.querySelectorAll('input[name="participant-mode"]');
        participantRadios.forEach(radio => {
            const handler = () => this.toggleParticipantMode();
            radio.addEventListener('change', handler);
            this.eventListeners.push({ element: radio, event: 'change', handler });
        });

        // 利率模式切换
        const rateModeRadios = document.querySelectorAll('input[name="rate-mode"]');
        rateModeRadios.forEach(radio => {
            const handler = () => this.toggleRateMode();
            radio.addEventListener('change', handler);
            this.eventListeners.push({ element: radio, event: 'change', handler });
        });

        // 重定价模式切换
        const repricingRadios = document.querySelectorAll('input[name="repricing-mode"]');
        repricingRadios.forEach(radio => {
            const handler = () => this.toggleRepricingMode();
            radio.addEventListener('change', handler);
            this.eventListeners.push({ element: radio, event: 'change', handler });
        });

        // 还本模式切换
        const repaymentRadios = document.querySelectorAll('input[name="repayment-mode"]');
        repaymentRadios.forEach(radio => {
            const handler = () => this.toggleRepaymentMode();
            radio.addEventListener('change', handler);
            this.eventListeners.push({ element: radio, event: 'change', handler });
        });

        // 自动保存字段
        this.bindAutoSaveFields();

        // 点击外部关闭下拉菜单
        const handler = (e) => {
            const dropdown = document.getElementById('reset-dropdown');
            if (dropdown && !e.target.closest('.dropdown')) {
                dropdown.style.display = 'none';
            }
        };
        document.addEventListener('click', handler);
        this.eventListeners.push({ element: document, event: 'click', handler });
    }

    /**
     * 绑定自动保存字段
     */
    bindAutoSaveFields() {
        const autoSaveFields = document.querySelectorAll('.auto-save-field');
        autoSaveFields.forEach(field => {
            const saveHandler = () => this.autoSaveField(field);
            const changeHandler = () => this.markFieldAsModified(field);
            
            field.addEventListener('blur', saveHandler);
            field.addEventListener('change', changeHandler);
            this.eventListeners.push({ element: field, event: 'blur', handler: saveHandler });
            this.eventListeners.push({ element: field, event: 'change', handler: changeHandler });
        });
    }

    /**
     * 更新天数显示
     */
    updateDaysDisplay() {
        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        const daysDisplay = document.getElementById('days-display');
        const daysCount = document.getElementById('days-count');

        if (startDate && endDate) {
            const start = new Date(startDate);
            const end = new Date(endDate);
            const days = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1; // 含首含尾
            
            daysCount.textContent = days;
            daysDisplay.style.display = days > 0 ? 'block' : 'none';
        } else {
            daysDisplay.style.display = 'none';
        }
    }

    /**
     * 切换参与行模式
     */
    toggleParticipantMode() {
        const mode = document.querySelector('input[name="participant-mode"]:checked').value;
        const singleSection = document.getElementById('single-principal-section');
        const multiSection = document.getElementById('multi-participant-section');
        const trancheSection = document.getElementById('tranche-section');
        
        // 查找还本设置卡片和利率模式卡片
        const repaymentSection = Array.from(document.querySelectorAll('.card.form-section')).find(card => 
            card.innerHTML.includes('💸 还本设置')
        );
        const rateModeSection = Array.from(document.querySelectorAll('.card.form-section')).find(card => 
            card.innerHTML.includes('📈 利率模式')
        );

        if (mode === 'single') {
            // 传统单一贷款模式
            singleSection.style.display = 'block';
            multiSection.style.display = 'none';
            trancheSection.style.display = 'none';
            
            // 显示全局设置
            if (repaymentSection) repaymentSection.style.display = 'block';
            if (rateModeSection) rateModeSection.style.display = 'block';
            
        } else if (mode === 'multi') {
            // 多参与行模式
            singleSection.style.display = 'none';
            multiSection.style.display = 'block';
            trancheSection.style.display = 'none';
            
            // 隐藏全局还本设置，使用行内还本
            if (repaymentSection) repaymentSection.style.display = 'none';
            if (rateModeSection) rateModeSection.style.display = 'block';
            this.ensureMinimumParticipants();
            
        } else if (mode === 'tranche') {
            // 子贷模式（Tranche）
            singleSection.style.display = 'none';
            multiSection.style.display = 'none';
            trancheSection.style.display = 'block';
            
            // 隐藏全局设置，子贷有独立的利率和还本
            if (repaymentSection) repaymentSection.style.display = 'none';
            if (rateModeSection) rateModeSection.style.display = 'none';
            this.ensureMinimumTrancheParticipants();
        }
    }

    /**
     * 切换利率模式
     */
    toggleRateMode() {
        const mode = document.querySelector('input[name="rate-mode"]:checked').value;
        const fixedSection = document.getElementById('fixed-rate-section');
        const lprSection = document.getElementById('lpr-spread-section');
        const repricingSection = document.getElementById('repricing-section');

        if (mode === 'fixed') {
            fixedSection.style.display = 'block';
            lprSection.style.display = 'none';
            repricingSection.style.display = 'none';
        } else {
            fixedSection.style.display = 'none';
            lprSection.style.display = 'block';
            repricingSection.style.display = 'block';
            this.updateLprHints();
        }
    }

    /**
     * 切换重定价模式
     */
    toggleRepricingMode() {
        const mode = document.querySelector('input[name="repricing-mode"]:checked').value;
        const anchoredSettings = document.getElementById('anchored-settings');
        const customSettings = document.getElementById('custom-repricing-settings');
        const noRepricingHint = document.getElementById('no-repricing-hint');

        // 隐藏所有设置
        anchoredSettings.style.display = 'none';
        customSettings.style.display = 'none';
        noRepricingHint.style.display = 'none';

        // 根据模式显示相应设置
        if (mode === 'anchored') {
            anchoredSettings.style.display = 'block';
        } else if (mode === 'custom') {
            customSettings.style.display = 'block';
            this.ensureMinimumCustomDates();
        } else if (mode === 'none') {
            noRepricingHint.style.display = 'block';
        }

        this.updateLprHints();
    }

    /**
     * 切换还本模式
     */
    toggleRepaymentMode() {
        const mode = document.querySelector('input[name="repayment-mode"]:checked').value;
        const repaymentSection = document.getElementById('repayment-section');

        if (mode === 'yes') {
            repaymentSection.style.display = 'block';
            this.ensureMinimumRepayments();
        } else {
            repaymentSection.style.display = 'none';
        }
    }

    /**
     * 标记字段为已修改
     */
    markFieldAsModified(field) {
        const fieldName = field.dataset.field;
        if (fieldName) {
            this.isModified[fieldName] = true;
            const statusSpan = field.parentNode.querySelector('.field-status');
            if (statusSpan) {
                statusSpan.innerHTML = '<span class="badge badge-warning">已修改</span>';
            }
        }
    }

    /**
     * 自动保存字段
     */
    async autoSaveField(field) {
        const fieldName = field.dataset.field;
        const fieldValue = field.value;

        if (!fieldName || !this.currentCustomerId) {
            return;
        }

        // 清除之前的定时器
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }

        // 800ms 防抖
        this.autoSaveTimeout = setTimeout(async () => {
            try {
                console.log(`💾 [利息计算] 自动保存字段: ${fieldName} = ${fieldValue}`);

                const formData = this.collectFormData();
                formData.customer_id = this.currentCustomerId;
                formData[fieldName] = fieldValue;

                const response = await fetch('/api/interest/prefill', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });

                if (response.ok) {
                    const result = await response.json();
                    if (result.status === 'success') {
                        this.showAutoSaveStatus();
                        console.log(`✅ [利息计算] 字段 ${fieldName} 保存成功`);
                    }
                }
            } catch (error) {
                console.error('❌ [利息计算] 自动保存失败:', error);
            }
        }, 800);
    }

    /**
     * 显示自动保存状态
     */
    showAutoSaveStatus() {
        const statusElement = document.getElementById('auto-save-status');
        if (statusElement) {
            statusElement.style.display = 'block';
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 2000);
        }
    }

    /**
     * 检索并回显数据
     */
    async retrieveAndFillData() {
        try {
            const btn = document.getElementById('retrieve-data-btn');
            const status = document.getElementById('retrieve-status');
            
            btn.disabled = true;
            btn.textContent = '🔄 检索中...';
            status.style.display = 'inline';
            status.innerHTML = '<span style="color: #007bff;">检索中...</span>';

            const response = await fetch(`/api/interest/prefill?customer_id=${this.currentCustomerId}`);
            const result = await response.json();

            if (result.status === 'success' && result.data && Object.keys(result.data).length > 0) {
                this.dbData = result.data;
                this.fillFormWithData(result.data);
                status.innerHTML = '<span style="color: #28a745;">✅ 已回显</span>';
                console.log('✅ [利息计算] 数据回显成功');
            } else {
                status.innerHTML = '<span style="color: #6c757d;">未找到数据</span>';
                console.log('ℹ️ [利息计算] 未找到历史数据');
            }
        } catch (error) {
            console.error('❌ [利息计算] 检索数据失败:', error);
            document.getElementById('retrieve-status').innerHTML = '<span style="color: #dc3545;">检索失败</span>';
        } finally {
            const btn = document.getElementById('retrieve-data-btn');
            btn.disabled = false;
            btn.textContent = '🔍 检索并回显';
        }
    }

    /**
     * 用数据填充表单
     */
    fillFormWithData(data) {
        // 基础字段
        this.setFieldValue('start-date', data.start_date);
        this.setFieldValue('end-date', data.end_date);
        this.setFieldValue('total-principal', data.total_principal);
        this.setFieldValue('fixed-rate', data.fixed_rate);
        this.setFieldValue('spread-bps', data.spread_bps);
        this.setFieldValue('disbursement-date', data.disbursement_date);

        // 单选框
        this.setRadioValue('rate-mode', data.rate_mode);
        this.setRadioValue('lpr-term', data.lpr_term);
        this.setRadioValue('lpr-basis', data.lpr_basis);
        this.setRadioValue('repricing-mode', data.repricing_mode);
        this.setSelectValue('repricing-frequency', data.repricing_frequency);

        // 标记为DB数据
        this.markAllFieldsAsDb();
        
        // 清空修改标记
        this.isModified = {};
    }

    /**
     * 设置字段值
     */
    setFieldValue(fieldId, value) {
        const field = document.getElementById(fieldId);
        if (field && value !== undefined && value !== null) {
            field.value = value;
        }
    }

    /**
     * 设置单选框值
     */
    setRadioValue(name, value) {
        if (value) {
            const radio = document.querySelector(`input[name="${name}"][value="${value}"]`);
            if (radio) {
                radio.checked = true;
                radio.dispatchEvent(new Event('change'));
            }
        }
    }

    /**
     * 设置下拉框值
     */
    setSelectValue(fieldId, value) {
        const select = document.getElementById(fieldId);
        if (select && value) {
            select.value = value;
        }
    }

    /**
     * 标记所有字段为DB数据
     */
    markAllFieldsAsDb() {
        const allFields = document.querySelectorAll('.auto-save-field');
        allFields.forEach(field => {
            const statusSpan = field.parentNode.querySelector('.field-status');
            if (statusSpan) {
                statusSpan.innerHTML = '<span class="badge badge-primary">DB</span>';
            }
        });
    }

    /**
     * 收集表单数据
     */
    collectFormData() {
        const data = {};
        
        // 基础字段
        data.start_date = document.getElementById('start-date')?.value;
        data.end_date = document.getElementById('end-date')?.value;
        
        // 参与行数据
        const participantMode = document.querySelector('input[name="participant-mode"]:checked')?.value;
        if (participantMode === 'single') {
            data.total_principal = document.getElementById('total-principal')?.value;
        }
        // TODO: 处理多参与行数据
        
        // 利率模式
        data.rate_mode = document.querySelector('input[name="rate-mode"]:checked')?.value;
        
        if (data.rate_mode === 'fixed') {
            data.fixed_rate = document.getElementById('fixed-rate')?.value;
        } else if (data.rate_mode === 'lpr_spread') {
            data.lpr_term = document.querySelector('input[name="lpr-term"]:checked')?.value;
            data.spread_bps = document.getElementById('spread-bps')?.value;
            data.disbursement_date = document.getElementById('disbursement-date')?.value;
            data.lpr_basis = document.querySelector('input[name="lpr-basis"]:checked')?.value;
            data.repricing_mode = document.querySelector('input[name="repricing-mode"]:checked')?.value;
            data.repricing_frequency = document.getElementById('repricing-frequency')?.value;
        }
        
        return data;
    }

    /**
     * 计算利息 - 调试增强版
     */
    async calculateInterest() {
        try {
            const calculateBtn = document.getElementById('calculate-btn');
            calculateBtn.disabled = true;
            calculateBtn.textContent = '🧮 计算中...';

            // 前端验证规则
            const validation = this.validateFormWithDebug();
            if (!validation.valid) {
                this.showValidationErrors(validation.errors);
                return;
            }

            // 准备API请求数据
            const payload = this.prepareCalculationRequest();
            
            // 调试日志：输出完整payload
            console.log('[IE] payload =', JSON.stringify(payload, null, 2));
            
            // 前端验证payload完整性
            const payloadValidation = this.validatePayload(payload);
            if (!payloadValidation.valid) {
                console.error('[IE] payload validation failed:', payloadValidation.errors);
                alert(`Payload验证失败：${payloadValidation.errors.join(', ')}`);
                return;
            }

            const response = await fetch('/api/interest/compute', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            // 详细的错误响应处理
            if (!response.ok) {
                let errTxt;
                try { 
                    errTxt = await response.clone().text(); 
                } catch(e) {
                    console.warn('[IE] Failed to read error as text:', e);
                }
                try { 
                    const j = await response.clone().json(); 
                    errTxt = j.message || JSON.stringify(j); 
                } catch(e) {
                    console.warn('[IE] Failed to read error as JSON:', e);
                }
                console.error('HTTP', response.status, errTxt);
                console.error('[IE] Request payload that caused error:', JSON.stringify(payload, null, 2));
                alert(`计算失败（${response.status}）：${errTxt || 'No message'}`);
                return;
            }

            const result = await response.json();
            
            if (result.status === 'success') {
                this.calculationResult = result.data;
                this.displayResults(result.data);
                console.log('✅ [利息计算] 计算成功:', result.data);
                
                // 保存计算结果
                await this.saveCalculationResult(result.data);
            } else {
                console.error('[IE] Backend returned error:', result);
                throw new Error(result.message || '计算失败');
            }

        } catch (error) {
            console.error('❌ [利息计算] 计算失败:', error);
            alert('计算失败: ' + error.message);
        } finally {
            const calculateBtn = document.getElementById('calculate-btn');
            calculateBtn.disabled = false;
            calculateBtn.textContent = '🧮 计算利息';
        }
    }

    /**
     * 校验表单 - 调试增强版
     */
    validateFormWithDebug() {
        const errors = [];
        
        // 必填字段校验
        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        
        if (!startDate) errors.push('起息日不能为空');
        if (!endDate) errors.push('结息日不能为空');
        if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
            errors.push('起息日不能晚于结息日');
        }

        // 参与行模式检查
        const participantMode = document.querySelector('input[name="participant-mode"]:checked')?.value;
        
        // 利率模式校验 - 子贷模式跳过全局利率验证
        if (participantMode !== 'tranche') {
            const rateMode = document.querySelector('input[name="rate-mode"]:checked')?.value;
            if (rateMode === 'fixed') {
                const fixedRate = document.getElementById('fixed-rate').value;
                if (!fixedRate) errors.push('固定利率不能为空');
            } else if (rateMode === 'lpr_spread') {
                const spreadBps = document.getElementById('spread-bps').value;
                const disbursementDate = document.getElementById('disbursement-date').value;
                if (!spreadBps) errors.push('点差不能为空');
                if (!disbursementDate) errors.push('首次放款日不能为空');
            }
        }

        // 参与行校验
        if (participantMode === 'single') {
            const totalPrincipal = document.getElementById('total-principal').value;
            if (!totalPrincipal || parseFloat(totalPrincipal) <= 0) {
                errors.push('单一本金模式下，总本金必须大于0');
            }
        } else if (participantMode === 'multi') {
            const participantRows = document.querySelectorAll('#participants-list .participant-row');
            if (participantRows.length === 0) {
                errors.push('多参与行模式下，必须至少添加一个参与行');
            } else {
                let totalPrincipal = 0;
                let hasValidParticipant = false;
                participantRows.forEach((row, index) => {
                    const nameInput = row.querySelector('.participant-name');
                    const principalInput = row.querySelector('.participant-principal');
                    if (nameInput && principalInput) {
                        const name = nameInput.value.trim();
                        const principal = parseFloat(principalInput.value || 0);
                        if (!name) {
                            errors.push(`第${index + 1}个参与行名称不能为空`);
                        }
                        if (principal <= 0) {
                            errors.push(`第${index + 1}个参与行本金必须大于0`);
                        } else {
                            totalPrincipal += principal;
                            hasValidParticipant = true;
                        }
                    }
                });
                if (!hasValidParticipant) {
                    errors.push('多参与行模式下，至少需要一个有效的参与行');
                }
                if (totalPrincipal <= 0) {
                    errors.push('多参与行模式下，总本金必须大于0');
                }
            }
        } else if (participantMode === 'tranche') {
            // 子贷模式验证
            const trancheParticipants = document.querySelectorAll('.tranche-participant');
            if (trancheParticipants.length === 0) {
                errors.push('子贷模式下，必须至少添加一个参与行');
            } else {
                let totalPrincipal = 0;
                let totalTranches = 0;
                
                trancheParticipants.forEach((participant, participantIndex) => {
                    const participantName = participant.querySelector('.participant-name')?.value?.trim();
                    if (!participantName) {
                        errors.push(`第${participantIndex + 1}个参与行名称不能为空`);
                    }
                    
                    const tranches = participant.querySelectorAll('.tranche-item');
                    if (tranches.length === 0) {
                        errors.push(`参与行"${participantName || '第' + (participantIndex + 1) + '个参与行'}"必须至少包含一个子贷`);
                    }
                    
                    tranches.forEach((tranche, trancheIndex) => {
                        totalTranches++;
                        const trancheId = tranche.querySelector('.tranche-id')?.value?.trim();
                        const principal = parseFloat(tranche.querySelector('.tranche-principal')?.value || 0);
                        const disbursementDate = tranche.querySelector('.tranche-disbursement-date')?.value;
                        const rateMode = tranche.querySelector('.tranche-rate-mode')?.value;
                        
                        if (!trancheId) {
                            errors.push(`参与行"${participantName}"的第${trancheIndex + 1}个子贷编号不能为空`);
                        }
                        if (principal <= 0) {
                            errors.push(`参与行"${participantName}"的子贷"${trancheId}"本金必须大于0`);
                        } else {
                            totalPrincipal += principal;
                        }
                        if (!disbursementDate) {
                            errors.push(`参与行"${participantName}"的子贷"${trancheId}"放款日期不能为空`);
                        }
                        
                        // 验证利率参数
                        if (rateMode === 'fixed') {
                            const fixedRate = parseFloat(tranche.querySelector('.tranche-fixed-rate')?.value || 0);
                            if (fixedRate <= 0) {
                                errors.push(`参与行"${participantName}"的子贷"${trancheId}"固定利率必须大于0`);
                            }
                        } else if (rateMode === 'lpr_spread') {
                            const lprTerm = tranche.querySelector('.tranche-lpr-term')?.value;
                            const spreadBps = tranche.querySelector('.tranche-spread-bps')?.value;
                            if (!lprTerm || !['1Y', '5Y+'].includes(lprTerm)) {
                                errors.push(`参与行"${participantName}"的子贷"${trancheId}"LPR期限必须为1Y或5Y+`);
                            }
                            if (!spreadBps || !Number.isInteger(parseFloat(spreadBps))) {
                                errors.push(`参与行"${participantName}"的子贷"${trancheId}"点差必须为整数`);
                            }
                        }
                    });
                });
                
                if (totalTranches === 0) {
                    errors.push('子贷模式下，至少需要一个有效的子贷');
                }
                if (totalPrincipal <= 0) {
                    errors.push('子贷模式下，总本金必须大于0');
                }
            }
        }

        // 还本校验（如果启用了还本模式）
        const repaymentMode = document.querySelector('input[name="repayment-mode"]:checked')?.value;
        if (repaymentMode === 'yes') {
            const repaymentRows = document.querySelectorAll('#repayments-list .repayment-row');
            if (repaymentRows.length === 0) {
                errors.push('启用还本模式下，必须至少添加一个还本记录');
            } else {
                repaymentRows.forEach((row, index) => {
                    const dateInput = row.querySelector('.repayment-date');
                    const amountInput = row.querySelector('.repayment-amount');
                    if (dateInput && amountInput) {
                        const date = dateInput.value;
                        const amount = parseFloat(amountInput.value || 0);
                        if (!date) {
                            errors.push(`第${index + 1}个还本记录的日期不能为空`);
                        }
                        if (amount <= 0) {
                            errors.push(`第${index + 1}个还本记录的金额必须大于0`);
                        }
                        // 还本日期应在计息区间内或之后
                        if (date && startDate && new Date(date) < new Date(startDate)) {
                            errors.push(`第${index + 1}个还本记录的日期不能早于起息日`);
                        }
                    }
                });
            }
        }

        console.log('[IE] Form validation:', { valid: errors.length === 0, errors });

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * 验证payload完整性 - 行内还本架构
     */
    validatePayload(payload) {
        const errors = [];
        
        // 基础字段验证
        if (!payload.start_date) errors.push('缺少start_date');
        if (!payload.end_date) errors.push('缺少end_date');
        if (!payload.rate_mode) errors.push('缺少rate_mode');
        
        // 日期格式验证
        const startDate = new Date(payload.start_date);
        const endDate = new Date(payload.end_date);
        if (startDate >= endDate) {
            errors.push('start_date必须早于end_date');
        }
        
        // 利率模式验证
        if (payload.rate_mode === 'fixed') {
            if (!payload.fixed_rate || payload.fixed_rate <= 0) {
                errors.push('固定利率模式下fixed_rate必须大于0');
            }
        } else if (payload.rate_mode === 'lpr_spread') {
            if (!payload.lpr_term || !['1Y', '5Y+'].includes(payload.lpr_term)) {
                errors.push('LPR模式下lpr_term必须为1Y或5Y+');
            }
            if (!Number.isInteger(payload.spread_bps)) {
                errors.push('LPR模式下spread_bps必须为整数');
            }
            if (!payload.disbursement_date) {
                errors.push('LPR模式下disbursement_date必填');
            }
        } else {
            errors.push('rate_mode必须为fixed或lpr_spread');
        }

        // 架构验证：多行模式不得有顶层principal/repayments
        if (payload.participants && payload.participants.length > 0) {
            if (payload.hasOwnProperty('principal')) {
                errors.push('多行模式下不得出现顶层principal字段');
            }
            if (payload.hasOwnProperty('repayments')) {
                errors.push('多行模式下不得出现顶层repayments字段');
            }
            
            // 验证每个participant
            payload.participants.forEach((participant, index) => {
                if (!participant.name || participant.name.trim() === '') {
                    errors.push(`participants[${index}]缺少name`);
                }
                if (!participant.principal || participant.principal <= 0) {
                    errors.push(`participants[${index}].principal必须大于0`);
                }
                if (!Array.isArray(participant.repayments)) {
                    errors.push(`participants[${index}].repayments必须是数组`);
                } else {
                    // 验证还本记录
                    participant.repayments.forEach((repayment, repaymentIndex) => {
                        const repaymentDate = new Date(repayment.date);
                        if (!repayment.date || repaymentDate <= startDate || repaymentDate > endDate) {
                            errors.push(`participants[${index}].repayments[${repaymentIndex}].date必须在(start_date, end_date]区间内`);
                        }
                        if (!repayment.amount || repayment.amount <= 0) {
                            errors.push(`participants[${index}].repayments[${repaymentIndex}].amount必须大于0`);
                        }
                    });
                }
            });
        }
        // 单行模式验证
        else if (payload.hasOwnProperty('principal')) {
            if (payload.principal <= 0) {
                errors.push('单行模式下principal必须大于0');
            }
            if (payload.repayments && Array.isArray(payload.repayments)) {
                payload.repayments.forEach((repayment, index) => {
                    const repaymentDate = new Date(repayment.date);
                    if (!repayment.date || repaymentDate <= startDate || repaymentDate > endDate) {
                        errors.push(`repayments[${index}].date必须在(start_date, end_date]区间内`);
                    }
                    if (!repayment.amount || repayment.amount <= 0) {
                        errors.push(`repayments[${index}].amount必须大于0`);
                    }
                });
            }
        } else {
            errors.push('必须提供principal（单行模式）或participants（多行模式）');
        }

        console.log('[IE] Payload validation:', { valid: errors.length === 0, errors });

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * 显示校验错误
     */
    showValidationErrors(errors) {
        const errorsContainer = document.getElementById('validation-errors');
        if (errors.length === 0) {
            errorsContainer.style.display = 'none';
            return;
        }

        errorsContainer.innerHTML = `
            <div class="alert alert-danger">
                <h6>请修复以下错误：</h6>
                <ul style="margin: 0; padding-left: 20px;">
                    ${errors.map(error => `<li>${error}</li>`).join('')}
                </ul>
            </div>
        `;
        errorsContainer.style.display = 'block';
        
        // 滚动到错误位置
        errorsContainer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    /**
     * 统一构造Payload - 行内还本架构
     */
    buildPayload() {
        const formData = this.collectFormData();
        const participantMode = document.querySelector('input[name="participant-mode"]:checked')?.value;
        
        // 基础payload结构
        const payload = {
            start_date: formData.start_date,
            end_date: formData.end_date,
            rate_mode: formData.rate_mode
        };

        // 处理利率模式参数
        if (formData.rate_mode === 'fixed') {
            payload.fixed_rate = this.cleanNumber(formData.fixed_rate);
        } else if (formData.rate_mode === 'lpr_spread') {
            payload.lpr_term = formData.lpr_term;
            payload.spread_bps = parseInt(formData.spread_bps);
            payload.disbursement_date = formData.disbursement_date;
            payload.lpr_basis = formData.lpr_basis || 'repricing_day';
            payload.repricing_mode = formData.repricing_mode || 'anchored';
            
            if (formData.repricing_mode === 'anchored') {
                payload.repricing_frequency = formData.repricing_frequency;
            }
        }

        // 单行模式：顶层principal + repayments
        if (participantMode === 'single') {
            payload.principal = this.cleanNumber(formData.total_principal || 0);
            payload.repayments = this.collectTopLevelRepayments();
        } 
        // 多行模式：仅用participants[]，严禁顶层principal/repayments
        else if (participantMode === 'multi') {
            payload.participants = this.collectParticipantsWithRepayments();
        }
        // 子贷模式：使用participants[]，每个参与行包含多个tranches
        else if (participantMode === 'tranche') {
            payload.participants = this.collectTrancheParticipants();
        }

        console.log('[IE] Built payload:', JSON.stringify(payload, null, 2));
        return payload;
    }

    /**
     * 数据清洗：去除逗号并转换为数字
     */
    cleanNumber(value) {
        if (value === null || value === undefined || value === '') return 0;
        return Number(String(value).replace(/,/g, ''));
    }

    /**
     * 收集顶层还本记录（单行模式用）
     */
    collectTopLevelRepayments() {
        const repayments = [];
        const repaymentMode = document.querySelector('input[name="repayment-mode"]:checked')?.value;
        
        if (repaymentMode === 'yes') {
            const repaymentRows = document.querySelectorAll('#repayments-list .repayment-row');
            repaymentRows.forEach(row => {
                const dateInput = row.querySelector('.repayment-date');
                const amountInput = row.querySelector('.repayment-amount');
                
                if (dateInput && amountInput) {
                    const date = dateInput.value;
                    const amount = this.cleanNumber(amountInput.value);
                    
                    // 过滤空还本记录（空日期或0金额）
                    if (date && amount > 0) {
                        repayments.push({
                            date: date,
                            amount: amount
                        });
                    }
                }
            });
        }
        
        // 按日期排序
        repayments.sort((a, b) => new Date(a.date) - new Date(b.date));
        return repayments;
    }

    /**
     * 收集参与行数据（含行内还本）- 多行模式用
     */
    collectParticipantsWithRepayments() {
        const participants = [];
        const participantRows = document.querySelectorAll('#participants-list .participant-row');
        
        participantRows.forEach((row, index) => {
            const nameInput = row.querySelector('.participant-name');
            const principalInput = row.querySelector('.participant-principal');
            
            if (nameInput && principalInput) {
                const name = nameInput.value.trim() || `参与行${index + 1}`;
                const principal = this.cleanNumber(principalInput.value);
                
                if (principal > 0) {
                    const participant = {
                        name: name,
                        principal: principal,
                        repayments: this.collectParticipantRepayments(row)
                    };
                    participants.push(participant);
                }
            }
        });
        
        return participants;
    }

    /**
     * 收集单个参与行的还本记录
     */
    collectParticipantRepayments(participantRow) {
        const repayments = [];
        const repaymentRows = participantRow.querySelectorAll('.participant-repayment-row');
        
        repaymentRows.forEach(repaymentRow => {
            const dateInput = repaymentRow.querySelector('.repayment-date');
            const amountInput = repaymentRow.querySelector('.repayment-amount');
            
            if (dateInput && amountInput) {
                const date = dateInput.value;
                const amount = this.cleanNumber(amountInput.value);
                
                // 过滤空还本记录
                if (date && amount > 0) {
                    repayments.push({
                        date: date,
                        amount: amount
                    });
                }
            }
        });
        
        // 按日期排序
        repayments.sort((a, b) => new Date(a.date) - new Date(b.date));
        return repayments;
    }

    /**
     * 准备计算请求数据（调用新的buildPayload方法）
     */
    prepareCalculationRequest() {
        return this.buildPayload();
    }

    /**
     * 收集还本数据
     */
    collectRepaymentData() {
        const repayments = [];
        const repaymentMode = document.querySelector('input[name="repayment-mode"]:checked')?.value;
        
        if (repaymentMode === 'yes') {
            const repaymentRows = document.querySelectorAll('#repayments-list .repayment-row');
            repaymentRows.forEach(row => {
                const dateInput = row.querySelector('.repayment-date');
                const amountInput = row.querySelector('.repayment-amount');
                
                if (dateInput && amountInput) {
                    const date = dateInput.value;
                    const amount = parseFloat(amountInput.value || 0);
                    
                    if (date && amount > 0) {
                        repayments.push({
                            date: date,
                            amount: amount
                        });
                    }
                }
            });
        }
        
        // 按日期排序
        repayments.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        console.log('[IE] Collected repayments:', repayments);
        return repayments;
    }

    /**
     * 显示计算结果
     */
    displayResults(resultData) {
        const resultsSection = document.getElementById('results-section');
        const summaryContainer = document.getElementById('results-summary');
        const detailsContainer = document.getElementById('results-details');
        
        // 检测是否为子贷模式结果
        const isTrancheMode = resultData.participants && resultData.participants.some(p => p.tranches && p.tranches.length > 0);

        // 汇总信息
        let summaryCards = `
            <div class="summary-card">
                <div class="summary-title">合计利息</div>
                <div class="summary-value">${this.formatCurrency(resultData.grand_total_interest)}</div>
            </div>
            <div class="summary-card">
                <div class="summary-title">参与行数</div>
                <div class="summary-value">${resultData.participants.length}</div>
            </div>
        `;
        
        // 子贷模式额外显示子贷数量
        if (isTrancheMode) {
            let totalTranches = 0;
            resultData.participants.forEach(participant => {
                if (participant.tranches) {
                    totalTranches += participant.tranches.length;
                }
            });
            
            summaryCards += `
                <div class="summary-card">
                    <div class="summary-title">子贷总数</div>
                    <div class="summary-value">${totalTranches}</div>
                </div>
            `;
        }
        
        summaryCards += `
            <div class="summary-card">
                <div class="summary-title">计算引擎</div>
                <div class="summary-value">${resultData.engine_version}</div>
            </div>
        `;

        summaryContainer.innerHTML = `<div class="result-summary-cards">${summaryCards}</div>`;

        // 分段明细
        let detailsHtml = '<div class="results-tables">';
        
        resultData.participants.forEach(participant => {
            if (isTrancheMode && participant.tranches) {
                // 子贷模式：显示参与行及其子贷明细
                detailsHtml += this.renderTrancheParticipantResults(participant);
            } else {
                // 传统模式：显示参与行明细
                detailsHtml += this.renderTraditionalParticipantResults(participant);
            }
        });
        
        detailsHtml += '</div>';
        detailsContainer.innerHTML = detailsHtml;

        resultsSection.style.display = 'block';
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    /**
     * 渲染子贷模式参与行结果
     */
    renderTrancheParticipantResults(participant) {
        let html = `
            <div class="participant-results tranche-participant-results">
                <div class="participant-header-results">
                    <h3>${participant.name} - 参与行小计：${this.formatCurrency(participant.subtotal_interest)}</h3>
                    <div class="participant-allocation-info">
                        还本分配策略：<span class="allocation-badge">${this.formatAllocationStrategy(participant.repayment_allocation)}</span>
                    </div>
                </div>
        `;
        
        // 遍历参与行的每个子贷
        if (participant.tranches) {
            participant.tranches.forEach((tranche, index) => {
                html += `
                    <div class="tranche-results">
                        <h4 class="tranche-title">
                            ${tranche.tranche_id} - 子贷${index + 1} 
                            <span class="tranche-subtitle">小计：${this.formatCurrency(tranche.subtotal_interest)}</span>
                        </h4>
                        <div class="tranche-info-bar">
                            <span class="info-item">本金：${this.formatCurrency(tranche.principal)}</span>
                            <span class="info-item">放款日：${tranche.disbursement_date}</span>
                            <span class="info-item">利率模式：${this.formatRateMode(tranche.rate_params)}</span>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-striped tranche-table">
                                <thead>
                                    <tr>
                                        <th>段起</th>
                                        <th>段止</th>
                                        <th>天数</th>
                                        <th>段本金</th>
                                        <th>年利率</th>
                                        <th>段息(未取整)</th>
                                        <th>段息</th>
                                        <th>LPR日期</th>
                                        <th>LPR值</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${tranche.segments.map(segment => `
                                        <tr>
                                            <td>${segment.start}</td>
                                            <td>${segment.end}</td>
                                            <td>${segment.days}</td>
                                            <td>${this.formatCurrency(segment.principal)}</td>
                                            <td>${this.formatRate(segment.annual_rate)}</td>
                                            <td>${segment.interest_unrounded.toFixed(6)}</td>
                                            <td>${this.formatCurrency(segment.interest)}</td>
                                            <td>${segment.lpr_date_used || '-'}</td>
                                            <td>${segment.lpr_value_used ? this.formatLPRRate(segment.lpr_value_used) : '-'}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                `;
            });
        }
        
        html += '</div>';
        return html;
    }

    /**
     * 渲染传统模式参与行结果
     */
    renderTraditionalParticipantResults(participant) {
        return `
            <div class="participant-results">
                <h4>${participant.name} - 小计：${this.formatCurrency(participant.subtotal_interest)}</h4>
                <div class="table-responsive">
                    <table class="table table-striped">
                        <thead>
                            <tr>
                                <th>段起</th>
                                <th>段止</th>
                                <th>天数</th>
                                <th>段本金</th>
                                <th>年利率</th>
                                <th>段息(未取整)</th>
                                <th>段息</th>
                                <th>LPR日期</th>
                                <th>LPR值</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${participant.segments.map(segment => `
                                <tr>
                                    <td>${segment.start}</td>
                                    <td>${segment.end}</td>
                                    <td>${segment.days}</td>
                                    <td>${this.formatCurrency(segment.principal)}</td>
                                    <td>${this.formatRate(segment.annual_rate)}</td>
                                    <td>${segment.interest_unrounded.toFixed(6)}</td>
                                    <td>${this.formatCurrency(segment.interest)}</td>
                                    <td>${segment.lpr_date_used || '-'}</td>
                                    <td>${segment.lpr_value_used ? this.formatLPRRate(segment.lpr_value_used) : '-'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    /**
     * 格式化分配策略显示
     */
    formatAllocationStrategy(strategy) {
        const strategies = {
            'pro_rata': '按比例分配',
            'fifo': '先进先出(FIFO)',
            'lifo': '后进先出(LIFO)',
            'explicit': '显式分配'
        };
        return strategies[strategy] || strategy;
    }

    /**
     * 格式化利率模式显示
     */
    formatRateMode(rateParams) {
        if (!rateParams) return '-';
        
        if (rateParams.rate_mode === 'fixed') {
            const rate = rateParams.fixed_rate ? (rateParams.fixed_rate * 100).toFixed(4) + '%' : '-';
            return `固定利率 ${rate}`;
        } else if (rateParams.rate_mode === 'lpr_spread') {
            const term = rateParams.lpr_term || '1Y';
            const spread = rateParams.spread_bps || 0;
            const spreadStr = spread >= 0 ? `+${spread}BP` : `${spread}BP`;
            return `LPR${term}${spreadStr}`;
        }
        
        return rateParams.rate_mode || '-';
    }

    /**
     * 保存计算结果
     */
    async saveCalculationResult(resultData) {
        try {
            const formData = this.collectFormData();
            formData.customer_id = this.currentCustomerId;
            formData.calculation_result = resultData;
            formData.grand_total_interest = resultData.grand_total_interest;

            await fetch('/api/interest/prefill', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        } catch (error) {
            console.error('❌ [利息计算] 保存计算结果失败:', error);
        }
    }

    /**
     * 格式化货币
     */
    formatCurrency(amount) {
        return new Intl.NumberFormat('zh-CN', {
            style: 'currency',
            currency: 'CNY',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    }

    /**
     * 格式化利率
     */
    formatRate(rate) {
        return (rate * 100).toFixed(4) + '%';
    }

    /**
     * 格式化LPR利率显示
     */
    formatLPRRate(lpr_value) {
        return (lpr_value * 100).toFixed(2) + '%';
    }

    /**
     * 切换重置下拉菜单
     */
    toggleResetDropdown() {
        const dropdown = document.getElementById('reset-dropdown');
        dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    }

    /**
     * 恢复DB值
     */
    restoreDbValues() {
        if (this.dbData) {
            this.fillFormWithData(this.dbData);
        }
        document.getElementById('reset-dropdown').style.display = 'none';
    }

    /**
     * 清空为默认值
     */
    clearToDefaults() {
        // 重新渲染表单到初始状态
        this.render();
        document.getElementById('reset-dropdown').style.display = 'none';
    }

    /**
     * 重置当前表单
     */
    resetCurrentForm() {
        if (confirm('确定要重置本次修改吗？这将清空所有未保存的更改。')) {
            this.clearToDefaults();
        }
    }

    /**
     * 更新LPR提示
     */
    updateLprHints() {
        // TODO: 实现LPR提示更新逻辑
        const firstRepricingHint = document.getElementById('first-repricing-hint');
        const firstRateHint = document.getElementById('first-rate-hint');
        
        if (firstRepricingHint) {
            firstRepricingHint.textContent = '💡 首个重定价日：待计算';
        }
        if (firstRateHint) {
            firstRateHint.textContent = '💡 首段执行利率：待计算';
        }
    }

    /**
     * 确保最少参与行数
     */
    ensureMinimumParticipants() {
        const participantsList = document.getElementById('participants-list');
        if (!participantsList) return;

        // 如果没有参与行，添加两个默认参与行
        if (participantsList.children.length === 0) {
            this.addParticipant();
            this.addParticipant();
        }
    }

    /**
     * 添加参与行 - 行内还本架构
     */
    addParticipant() {
        const participantsList = document.getElementById('participants-list');
        if (!participantsList) {
            console.error('未找到参与行列表容器');
            return;
        }

        const participantIndex = participantsList.children.length + 1;
        
        const participantHtml = `
            <div class="participant-row" data-index="${participantIndex}">
                <div class="participant-main-info">
                    <input type="text" 
                           class="form-control participant-name" 
                           placeholder="参与行${participantIndex}" 
                           value="参与行${participantIndex}">
                    <input type="number" 
                           class="form-control participant-principal" 
                           placeholder="0.00" 
                           min="0" 
                           step="0.01">
                    <div class="participant-actions">
                        <button type="button" 
                                class="btn btn-outline-primary btn-sm" 
                                onclick="interestEngine.addParticipantRepayment(${participantIndex})">
                            ➕ 新增还本
                        </button>
                        <button type="button" 
                                class="btn btn-outline-danger btn-sm" 
                                onclick="interestEngine.removeParticipant(${participantIndex})">
                            🗑️ 删除行
                        </button>
                    </div>
                </div>
                <div class="participant-repayments" id="participant-${participantIndex}-repayments">
                    <!-- 行内还本记录将在这里显示 -->
                </div>
            </div>
        `;
        
        participantsList.insertAdjacentHTML('beforeend', participantHtml);
        
        // 绑定新添加的输入框的事件
        this.bindParticipantEvents();
        
        // 更新合计
        this.updateParticipantsTotal();
        
        console.log(`✅ [利息计算] 添加参与行${participantIndex}`);
    }

    /**
     * 删除参与行
     */
    removeParticipant(index) {
        const participantRow = document.querySelector(`[data-index="${index}"]`);
        if (participantRow) {
            participantRow.remove();
            this.updateParticipantsTotal();
            console.log(`✅ [利息计算] 删除参与行${index}`);
        }
    }

    /**
     * 绑定参与行事件
     */
    bindParticipantEvents() {
        const participantInputs = document.querySelectorAll('.participant-principal');
        participantInputs.forEach(input => {
            // 移除旧的事件监听器（如果存在）
            const newInput = input.cloneNode(true);
            input.parentNode.replaceChild(newInput, input);
            
            // 添加新的事件监听器
            const updateHandler = () => this.updateParticipantsTotal();
            newInput.addEventListener('input', updateHandler);
            newInput.addEventListener('change', updateHandler);
        });
    }

    /**
     * 更新参与行合计
     */
    updateParticipantsTotal() {
        const participantInputs = document.querySelectorAll('.participant-principal');
        let total = 0;
        
        participantInputs.forEach(input => {
            const value = parseFloat(input.value) || 0;
            total += value;
        });
        
        const totalElement = document.getElementById('participants-total');
        if (totalElement) {
            totalElement.textContent = new Intl.NumberFormat('zh-CN', {
                style: 'currency',
                currency: 'CNY',
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }).format(total);
        }
    }

    /**
     * 确保最少自定义日期数
     */
    ensureMinimumCustomDates() {
        // TODO: 实现自定义日期管理逻辑
    }

    /**
     * 添加自定义重定价日期
     */
    addCustomDate() {
        // TODO: 实现添加自定义日期逻辑
    }

    /**
     * 确保最少还本记录数
     */
    ensureMinimumRepayments() {
        const repaymentsList = document.getElementById('repayments-list');
        if (!repaymentsList) return;

        // 如果没有还本记录，添加一个默认还本记录
        if (repaymentsList.children.length === 0) {
            this.addRepayment();
        }
    }

    /**
     * 添加还本记录
     */
    addRepayment() {
        const repaymentsList = document.getElementById('repayments-list');
        if (!repaymentsList) {
            console.error('未找到还本列表容器');
            return;
        }

        const repaymentIndex = repaymentsList.children.length + 1;
        
        const repaymentHtml = `
            <div class="repayment-row" data-index="${repaymentIndex}">
                <input type="date" 
                       class="form-control repayment-date" 
                       placeholder="还本日期">
                <input type="number" 
                       class="form-control repayment-amount" 
                       placeholder="0.00" 
                       min="0" 
                       step="0.01">
                <button type="button" 
                        class="btn btn-outline-danger btn-sm" 
                        onclick="interestEngine.removeRepayment(${repaymentIndex})">
                    🗑️ 删除
                </button>
            </div>
        `;
        
        repaymentsList.insertAdjacentHTML('beforeend', repaymentHtml);
        
        console.log(`✅ [利息计算] 添加还本记录${repaymentIndex}`);
    }

    /**
     * 删除还本记录
     */
    removeRepayment(index) {
        const repaymentRow = document.querySelector(`[data-index="${index}"]`);
        if (repaymentRow) {
            repaymentRow.remove();
            console.log(`✅ [利息计算] 删除还本记录${index}`);
        }
    }

    /**
     * 为指定参与行添加还本记录
     */
    addParticipantRepayment(participantIndex) {
        const repaymentsContainer = document.getElementById(`participant-${participantIndex}-repayments`);
        if (!repaymentsContainer) {
            console.error(`未找到参与行${participantIndex}的还本容器`);
            return;
        }

        const repaymentIndex = repaymentsContainer.children.length + 1;
        const repaymentId = `participant-${participantIndex}-repayment-${repaymentIndex}`;
        
        const repaymentHtml = `
            <div class="participant-repayment-row" data-participant="${participantIndex}" data-repayment="${repaymentIndex}" id="${repaymentId}">
                <div class="repayment-fields">
                    <label>还本日期：</label>
                    <input type="date" class="form-control repayment-date" placeholder="还本日期">
                    <label>还本金额：</label>
                    <input type="number" class="form-control repayment-amount" placeholder="0.00" min="0" step="0.01">
                    <button type="button" 
                            class="btn btn-outline-danger btn-sm" 
                            onclick="interestEngine.removeParticipantRepayment('${repaymentId}')">
                        🗑️ 删除
                    </button>
                </div>
            </div>
        `;
        
        repaymentsContainer.insertAdjacentHTML('beforeend', repaymentHtml);
        
        console.log(`✅ [利息计算] 为参与行${participantIndex}添加还本记录${repaymentIndex}`);
    }

    /**
     * 删除指定参与行的还本记录
     */
    removeParticipantRepayment(repaymentId) {
        const repaymentRow = document.getElementById(repaymentId);
        if (repaymentRow) {
            repaymentRow.remove();
            console.log(`✅ [利息计算] 删除还本记录${repaymentId}`);
        }
    }

    /**
     * 确保子贷模式至少有一个参与行
     */
    ensureMinimumTrancheParticipants() {
        const trancheList = document.getElementById('tranche-participants-list');
        if (!trancheList) return;

        if (trancheList.children.length === 0) {
            this.addTrancheParticipant();
        }
    }

    /**
     * 添加子贷参与行
     */
    addTrancheParticipant() {
        const trancheList = document.getElementById('tranche-participants-list');
        if (!trancheList) return;

        const participantId = 'participant-' + Date.now();
        const participantDiv = document.createElement('div');
        participantDiv.className = 'tranche-participant';
        participantDiv.dataset.participantId = participantId;

        participantDiv.innerHTML = `
            <div class="participant-header">
                <div class="participant-info">
                    <input type="text" class="participant-name" placeholder="参与行名称" value="银行${trancheList.children.length + 1}">
                    <div class="participant-controls">
                        <select class="repayment-allocation">
                            <option value="pro_rata">按比例分配</option>
                            <option value="fifo">先进先出</option>
                            <option value="lifo">后进先出</option>
                            <option value="explicit">显式分配</option>
                        </select>
                        <button type="button" class="btn btn-outline-primary btn-sm" onclick="interestEngine.addTranche('${participantId}')">➕ 新增子贷</button>
                        <button type="button" class="btn btn-outline-danger btn-sm" onclick="interestEngine.removeTrancheParticipant('${participantId}')">🗑️ 删除参与行</button>
                    </div>
                </div>
            </div>
            <div class="tranches-container" id="tranches-${participantId}">
                <!-- 子贷列表 -->
            </div>
            <div class="participant-summary">
                <span>参与行小计：</span>
                <span id="participant-total-${participantId}">0.00 元</span>
            </div>
        `;

        trancheList.appendChild(participantDiv);
        
        // 自动添加第一个子贷
        this.addTranche(participantId);
        this.updateTrancheSummary();
    }

    /**
     * 删除子贷参与行
     */
    removeTrancheParticipant(participantId) {
        const participant = document.querySelector(`[data-participant-id="${participantId}"]`);
        if (participant) {
            participant.remove();
            this.updateTrancheSummary();
        }
    }

    /**
     * 添加子贷
     */
    addTranche(participantId) {
        const tranchesContainer = document.getElementById(`tranches-${participantId}`);
        if (!tranchesContainer) return;

        const trancheId = `tranche-${participantId}-${Date.now()}`;
        const trancheDiv = document.createElement('div');
        trancheDiv.className = 'tranche-item';
        trancheDiv.dataset.trancheId = trancheId;

        trancheDiv.innerHTML = `
            <div class="tranche-header">
                <h5>子贷 ${tranchesContainer.children.length + 1}</h5>
                <button type="button" class="btn btn-outline-danger btn-sm" onclick="interestEngine.removeTranche('${trancheId}')">🗑️</button>
            </div>
            <div class="tranche-details">
                <div class="form-row">
                    <div class="form-group">
                        <label>子贷编号</label>
                        <input type="text" class="tranche-id" value="T${tranchesContainer.children.length + 1}" placeholder="子贷编号">
                    </div>
                    <div class="form-group">
                        <label>本金（元）</label>
                        <input type="number" class="tranche-principal" min="0" step="0.01" placeholder="0.00" onchange="interestEngine.updateTrancheSummary()">
                    </div>
                    <div class="form-group">
                        <label>放款日期</label>
                        <input type="date" class="tranche-disbursement-date">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>利率模式</label>
                        <select class="tranche-rate-mode" onchange="interestEngine.toggleTrancheRateMode('${trancheId}')">
                            <option value="fixed">固定利率</option>
                            <option value="lpr_spread">LPR+点差</option>
                        </select>
                    </div>
                    <div class="tranche-rate-params" id="rate-params-${trancheId}">
                        <!-- 利率参数区域 -->
                        <div class="fixed-rate-params">
                            <input type="number" class="tranche-fixed-rate" step="0.00001" placeholder="如：0.035" min="0" max="1">
                            <span class="rate-hint">（年利率，如：0.035 = 3.5%）</span>
                        </div>
                    </div>
                </div>
                <div class="tranche-repayments">
                    <div class="repayments-header">
                        <label>还本计划</label>
                        <button type="button" class="btn btn-outline-primary btn-sm" onclick="interestEngine.addTrancheRepayment('${trancheId}')">➕ 添加还本</button>
                    </div>
                    <div class="repayments-list" id="repayments-${trancheId}">
                        <!-- 还本计划列表 -->
                    </div>
                </div>
            </div>
        `;

        tranchesContainer.appendChild(trancheDiv);
        this.updateTrancheSummary();
    }

    /**
     * 删除子贷
     */
    removeTranche(trancheId) {
        const tranche = document.querySelector(`[data-tranche-id="${trancheId}"]`);
        if (tranche) {
            tranche.remove();
            this.updateTrancheSummary();
        }
    }

    /**
     * 切换子贷利率模式
     */
    toggleTrancheRateMode(trancheId) {
        const rateMode = document.querySelector(`[data-tranche-id="${trancheId}"] .tranche-rate-mode`).value;
        const rateParamsDiv = document.getElementById(`rate-params-${trancheId}`);
        
        if (rateMode === 'fixed') {
            rateParamsDiv.innerHTML = `
                <div class="fixed-rate-params">
                    <input type="number" class="tranche-fixed-rate" step="0.00001" placeholder="如：0.035" min="0" max="1">
                    <span class="rate-hint">（年利率，如：0.035 = 3.5%）</span>
                </div>
            `;
        } else if (rateMode === 'lpr_spread') {
            rateParamsDiv.innerHTML = `
                <div class="lpr-spread-params">
                    <div class="form-row">
                        <div class="form-group">
                            <label>LPR期限</label>
                            <select class="tranche-lpr-term">
                                <option value="1Y">1Y</option>
                                <option value="5Y+">5Y+</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>点差（BP）</label>
                            <input type="number" class="tranche-spread-bps" step="1" placeholder="如：-60 / +40">
                        </div>
                    </div>
                </div>
            `;
        }
    }

    /**
     * 添加子贷还本
     */
    addTrancheRepayment(trancheId) {
        const repaymentsList = document.getElementById(`repayments-${trancheId}`);
        if (!repaymentsList) return;

        const repaymentId = `repayment-${trancheId}-${Date.now()}`;
        const repaymentDiv = document.createElement('div');
        repaymentDiv.className = 'tranche-repayment-item';
        repaymentDiv.dataset.repaymentId = repaymentId;

        repaymentDiv.innerHTML = `
            <div class="form-row">
                <div class="form-group">
                    <input type="date" class="repayment-date" placeholder="还本日期">
                </div>
                <div class="form-group">
                    <input type="number" class="repayment-amount" min="0" step="0.01" placeholder="还本金额" onchange="interestEngine.updateTrancheSummary()">
                </div>
                <div class="form-group">
                    <button type="button" class="btn btn-outline-danger btn-sm" onclick="interestEngine.removeTrancheRepayment('${repaymentId}')">🗑️</button>
                </div>
            </div>
        `;

        repaymentsList.appendChild(repaymentDiv);
    }

    /**
     * 删除子贷还本
     */
    removeTrancheRepayment(repaymentId) {
        const repayment = document.querySelector(`[data-repayment-id="${repaymentId}"]`);
        if (repayment) {
            repayment.remove();
            this.updateTrancheSummary();
        }
    }

    /**
     * 更新子贷汇总信息
     */
    updateTrancheSummary() {
        let totalParticipants = 0;
        let totalTranches = 0;
        let totalPrincipal = 0;

        const participants = document.querySelectorAll('.tranche-participant');
        totalParticipants = participants.length;

        participants.forEach(participant => {
            const participantId = participant.dataset.participantId;
            let participantTotal = 0;
            let participantTranches = 0;

            const tranches = participant.querySelectorAll('.tranche-item');
            participantTranches = tranches.length;
            totalTranches += participantTranches;

            tranches.forEach(tranche => {
                const principalInput = tranche.querySelector('.tranche-principal');
                const principal = parseFloat(principalInput.value) || 0;
                participantTotal += principal;
            });

            totalPrincipal += participantTotal;

            // 更新参与行小计
            const participantTotalSpan = document.getElementById(`participant-total-${participantId}`);
            if (participantTotalSpan) {
                participantTotalSpan.textContent = participantTotal.toFixed(2) + ' 元';
            }
        });

        // 更新总汇总
        const totalParticipantsSpan = document.getElementById('total-participants');
        const totalTranchesSpan = document.getElementById('total-tranches');
        const totalPrincipalSpan = document.getElementById('total-tranche-principal');

        if (totalParticipantsSpan) totalParticipantsSpan.textContent = totalParticipants;
        if (totalTranchesSpan) totalTranchesSpan.textContent = totalTranches;
        if (totalPrincipalSpan) totalPrincipalSpan.textContent = totalPrincipal.toFixed(2) + ' 元';
    }

    /**
     * 收集子贷参与行数据（Tranche模式用）
     */
    collectTrancheParticipants() {
        const participants = [];
        const trancheParticipants = document.querySelectorAll('.tranche-participant');
        
        trancheParticipants.forEach(participant => {
            const participantId = participant.dataset.participantId;
            const nameInput = participant.querySelector('.participant-name');
            const allocationSelect = participant.querySelector('.repayment-allocation');
            
            if (!nameInput) return;
            
            const participantName = nameInput.value.trim();
            const repaymentAllocation = allocationSelect ? allocationSelect.value : 'pro_rata';
            
            // 收集该参与行的所有子贷
            const tranches = [];
            const trancheItems = participant.querySelectorAll('.tranche-item');
            
            trancheItems.forEach(tranche => {
                const trancheData = this.collectSingleTrancheData(tranche);
                if (trancheData && trancheData.principal > 0) {
                    tranches.push(trancheData);
                }
            });
            
            // 如果参与行有有效的子贷，添加到结果中
            if (participantName && tranches.length > 0) {
                participants.push({
                    name: participantName,
                    repayment_allocation: repaymentAllocation,
                    tranches: tranches
                });
            }
        });
        
        console.log('[IE] Collected tranche participants:', JSON.stringify(participants, null, 2));
        return participants;
    }

    /**
     * 收集单个子贷数据
     */
    collectSingleTrancheData(tranche) {
        try {
            // 基本信息
            const trancheIdInput = tranche.querySelector('.tranche-id');
            const principalInput = tranche.querySelector('.tranche-principal');
            const disbursementDateInput = tranche.querySelector('.tranche-disbursement-date');
            const rateModeSelect = tranche.querySelector('.tranche-rate-mode');
            
            if (!trancheIdInput || !principalInput || !disbursementDateInput || !rateModeSelect) {
                console.warn('[IE] Missing required tranche input fields');
                return null;
            }
            
            const trancheId = trancheIdInput.value.trim();
            const principal = this.cleanNumber(principalInput.value);
            const disbursementDate = disbursementDateInput.value;
            const rateMode = rateModeSelect.value;
            
            // 基础验证
            if (!trancheId || principal <= 0 || !disbursementDate || !rateMode) {
                console.warn('[IE] Invalid tranche data:', { trancheId, principal, disbursementDate, rateMode });
                return null;
            }
            
            // 构建子贷数据
            const trancheData = {
                tranche_id: trancheId,
                principal: principal,
                disbursement_date: disbursementDate,
                rate_params: {
                    rate_mode: rateMode
                },
                repayments: this.collectTrancheRepayments(tranche)
            };
            
            // 收集利率参数
            if (rateMode === 'fixed') {
                const fixedRateInput = tranche.querySelector('.tranche-fixed-rate');
                const fixedRate = fixedRateInput ? this.cleanNumber(fixedRateInput.value) : 0;
                if (fixedRate > 0) {
                    trancheData.rate_params.fixed_rate = fixedRate;
                }
            } else if (rateMode === 'lpr_spread') {
                const lprTermSelect = tranche.querySelector('.tranche-lpr-term');
                const spreadBpsInput = tranche.querySelector('.tranche-spread-bps');
                
                const lprTerm = lprTermSelect ? lprTermSelect.value : '1Y';
                const spreadBps = spreadBpsInput ? parseInt(spreadBpsInput.value) : 0;
                
                trancheData.rate_params.lpr_term = lprTerm;
                trancheData.rate_params.spread_bps = spreadBps;
                trancheData.rate_params.lpr_basis = 'repricing_day'; // 默认值
                trancheData.rate_params.repricing_mode = 'anchored'; // 默认值
                trancheData.rate_params.repricing_frequency = 'annual'; // 默认值
            }
            
            return trancheData;
            
        } catch (error) {
            console.error('[IE] Error collecting tranche data:', error);
            return null;
        }
    }

    /**
     * 收集子贷还本记录
     */
    collectTrancheRepayments(tranche) {
        const repayments = [];
        const repaymentItems = tranche.querySelectorAll('.tranche-repayment-item');
        
        repaymentItems.forEach(item => {
            const dateInput = item.querySelector('.repayment-date');
            const amountInput = item.querySelector('.repayment-amount');
            
            if (dateInput && amountInput) {
                const date = dateInput.value;
                const amount = this.cleanNumber(amountInput.value);
                
                if (date && amount > 0) {
                    repayments.push({
                        date: date,
                        amount: amount
                    });
                }
            }
        });
        
        // 按日期排序
        repayments.sort((a, b) => new Date(a.date) - new Date(b.date));
        return repayments;
    }

    /**
     * 显示子贷数据格式模板
     */
    showTrancheTemplate() {
        const template = {
            "participants": [
                {
                    "name": "银行A",
                    "repayment_allocation": "pro_rata",
                    "tranches": [
                        {
                            "tranche_id": "A-001",
                            "principal": 5000000,
                            "disbursement_date": "2024-01-15",
                            "rate_params": {
                                "rate_mode": "lpr_spread",
                                "lpr_term": "1Y",
                                "spread_bps": -60
                            },
                            "repayments": [
                                {"date": "2024-06-15", "amount": 2000000}
                            ]
                        }
                    ]
                }
            ]
        };

        alert('子贷数据格式参考：\n\n' + JSON.stringify(template, null, 2));
    }

    /**
     * 清理资源
     */
    destroy() {
        try {
            // 清理事件监听器
            this.eventListeners.forEach(({ element, event, handler }) => {
                element.removeEventListener(event, handler);
            });
            this.eventListeners = [];

            // 清理定时器
            if (this.autoSaveTimeout) {
                clearTimeout(this.autoSaveTimeout);
                this.autoSaveTimeout = null;
            }

            // 清空容器
            if (this.container) {
                this.container.innerHTML = '';
            }

            // 重置状态
            this.container = null;
            this.customerData = null;
            this.currentCustomerId = null;
            this.dbData = null;
            this.isModified = {};
            this.calculationResult = null;

            console.log('✅ 利息计算模块销毁完成');

        } catch (error) {
            console.error('❌ 利息计算模块销毁失败:', error);
        }
    }
}

// 创建全局实例
window.interestEngine = new InterestEngineModule();