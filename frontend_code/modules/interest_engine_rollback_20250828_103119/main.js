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
                            <label>是否多参与行？</label>
                            <div class="radio-group">
                                <input type="radio" id="single-participant" name="participant-mode" value="single" checked>
                                <label for="single-participant">否（单一本金）</label>
                                <input type="radio" id="multi-participant" name="participant-mode" value="multi">
                                <label for="multi-participant">是（多参与行）</label>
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
                                <button type="button" class="btn btn-outline-primary btn-sm" onclick="interestEngine.addParticipant()">
                                    ➕ 新增参与行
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

        if (mode === 'single') {
            singleSection.style.display = 'block';
            multiSection.style.display = 'none';
        } else {
            singleSection.style.display = 'none';
            multiSection.style.display = 'block';
            this.ensureMinimumParticipants();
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
     * 计算利息
     */
    async calculateInterest() {
        try {
            const calculateBtn = document.getElementById('calculate-btn');
            calculateBtn.disabled = true;
            calculateBtn.textContent = '🧮 计算中...';

            // 校验表单
            const validation = this.validateForm();
            if (!validation.valid) {
                this.showValidationErrors(validation.errors);
                return;
            }

            // 准备API请求数据
            const requestData = this.prepareCalculationRequest();
            
            console.log('🧮 [利息计算] 发送计算请求:', requestData);

            const response = await fetch('/api/interest/compute', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            
            if (result.status === 'success') {
                this.calculationResult = result.data;
                this.displayResults(result.data);
                console.log('✅ [利息计算] 计算成功:', result.data);
                
                // 保存计算结果
                await this.saveCalculationResult(result.data);
            } else {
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
     * 校验表单
     */
    validateForm() {
        const errors = [];
        
        // 必填字段校验
        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        
        if (!startDate) errors.push('起息日不能为空');
        if (!endDate) errors.push('结息日不能为空');
        if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
            errors.push('起息日不能晚于结息日');
        }

        // 利率模式校验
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
     * 准备计算请求数据
     */
    prepareCalculationRequest() {
        const formData = this.collectFormData();
        
        const request = {
            global: {
                start_date: formData.start_date,
                end_date: formData.end_date,
                day_count: 'ACT/360',
                rate_mode: formData.rate_mode
            },
            participants: []
        };

        // 处理利率模式
        if (formData.rate_mode === 'fixed') {
            request.global.fixed_rate = parseFloat(formData.fixed_rate);
        } else if (formData.rate_mode === 'lpr_spread') {
            request.global.lpr_term = formData.lpr_term;
            request.global.spread_bps = parseInt(formData.spread_bps);
            request.global.disbursement_date = formData.disbursement_date;
            request.global.lpr_basis = formData.lpr_basis || 'repricing_day';
            request.global.repricing_mode = formData.repricing_mode || 'anchored';
            
            if (formData.repricing_mode === 'anchored') {
                request.global.repricing_frequency = formData.repricing_frequency;
            }
            // TODO: 处理自定义重定价日期
        }

        // 处理参与行数据
        const participantMode = document.querySelector('input[name="participant-mode"]:checked')?.value;
        if (participantMode === 'single') {
            request.participants.push({
                name: '参与行A',
                principal: parseFloat(formData.total_principal || 0),
                repayments: []
            });
        }
        // TODO: 处理多参与行模式

        return request;
    }

    /**
     * 显示计算结果
     */
    displayResults(resultData) {
        const resultsSection = document.getElementById('results-section');
        const summaryContainer = document.getElementById('results-summary');
        const detailsContainer = document.getElementById('results-details');

        // 汇总信息
        summaryContainer.innerHTML = `
            <div class="result-summary-cards">
                <div class="summary-card">
                    <div class="summary-title">合计利息</div>
                    <div class="summary-value">${this.formatCurrency(resultData.grand_total_interest)}</div>
                </div>
                <div class="summary-card">
                    <div class="summary-title">参与行数</div>
                    <div class="summary-value">${resultData.participants.length}</div>
                </div>
                <div class="summary-card">
                    <div class="summary-title">计算引擎</div>
                    <div class="summary-value">${resultData.engine_version}</div>
                </div>
            </div>
        `;

        // 分段明细
        let detailsHtml = '<div class="results-tables">';
        
        resultData.participants.forEach(participant => {
            detailsHtml += `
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
                                        <td>${segment.lpr_value_used ? this.formatRate(segment.lpr_value_used) : '-'}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        });
        
        detailsHtml += '</div>';
        detailsContainer.innerHTML = detailsHtml;

        resultsSection.style.display = 'block';
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
        // TODO: 实现参与行管理逻辑
    }

    /**
     * 添加参与行
     */
    addParticipant() {
        // TODO: 实现添加参与行逻辑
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
        // TODO: 实现还本记录管理逻辑
    }

    /**
     * 添加还本记录
     */
    addRepayment() {
        // TODO: 实现添加还本记录逻辑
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