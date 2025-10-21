-- Enterprise Service Database Schema
-- Generated for Vue Rewrite Project
-- Total Tables: 37

-- Table: bank_credit_details
CREATE TABLE bank_credit_details (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_id TEXT NOT NULL,
            period_ym TEXT NOT NULL,
            bank_name TEXT NOT NULL,
            credit_amount REAL NOT NULL DEFAULT 0,
            loan_balance REAL NOT NULL DEFAULT 0,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (company_id) REFERENCES companies (id)
        );

-- Table: bank_policy_config
CREATE TABLE bank_policy_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    policy_name VARCHAR(100) NOT NULL,
    policy_value VARCHAR(200) NOT NULL,
    policy_description TEXT,
    effective_from DATE,
    effective_to DATE,
    is_active BOOLEAN DEFAULT true
);

-- Table: banks
CREATE TABLE banks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        code TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

-- Table: business_modules
CREATE TABLE business_modules (
            module_name TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            icon TEXT,
            description TEXT,
            sort_order INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT 1
        );

-- Table: companies
CREATE TABLE companies (
            id TEXT PRIMARY KEY,
            unified_social_credit_code TEXT,
            company_name TEXT NOT NULL,
            company_short_name TEXT,
            registered_address TEXT,
            legal_representative TEXT,
            registered_capital REAL,
            business_scope TEXT,
            industry_category TEXT,
            bank_account_number TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        , loan_purpose TEXT, contract_amount REAL, guarantor_uscc TEXT, guarantor_address TEXT, disbursement_conditions TEXT, interest_rate REAL, term_in_months_2 INTEGER, amount_in_wan_2 REAL, frequency_count INTEGER, percentage_value REAL, contract_amount_in_wan REAL, loan_term_months INTEGER, guarantor_name TEXT, legal_rep_phone TEXT, finance_contact_phone TEXT, total_credit_limit REAL, single_loan_amount REAL, current_disbursement_amount REAL, business_description TEXT, financial_data_1 REAL, financial_data_2 REAL, organization_code_suffix TEXT, credit_start_date DATE, credit_end_date DATE, report_year INTEGER, report_month INTEGER, finance_supervisor_name TEXT, deposit_rate_adjustment_type TEXT DEFAULT "加", deposit_basis_points INTEGER DEFAULT 25, is_deleted INTEGER DEFAULT 0, deleted_at TEXT, delete_reason TEXT, contract_type TEXT, contract_number TEXT, loan_product_type TEXT, guarantee_method TEXT, contract_amount_chinese VARCHAR(200), company_address_city TEXT, company_name_suffix TEXT, company_establish_date TEXT, loan_term_description TEXT, disbursement_account TEXT, repayment_account TEXT, enterprise_scale VARCHAR(20), industry TEXT, industry_code TEXT, outstanding_balance TEXT, internal_rating TEXT, facility_maturity_date TEXT, rating_maturity_date TEXT, loan_maturity_date TEXT, last_update_date TEXT, loans_detail TEXT, condition_1 TEXT, condition_2 TEXT, condition_3 TEXT, condition_4 TEXT, condition_5 TEXT, condition_6 TEXT, condition_7 TEXT, condition_8 TEXT, condition_9 TEXT, agreement_number TEXT, party_a_name TEXT, party_b_name TEXT, agreement_date DATE, deposit_agreement_number TEXT, bank_name TEXT, deposit_agreement_date DATE, deposit_contract_type TEXT, deposit_amount REAL, deposit_term_months INTEGER, deposit_interest_rate REAL, deposit_start_date DATE, deposit_end_date DATE, deposit_type TEXT, industry_description TEXT, sales_revenue REAL, order_backlog REAL, bank_cash REAL, power_kwh REAL, repay_on_time INTEGER, new_loan_amount REAL, customer_stability TEXT, supplier_stability TEXT, ar_amount REAL, inventory_amount REAL, ap_amount REAL, quarterly_cost REAL, staff_stability TEXT, notes TEXT, company_profile TEXT DEFAULT "");

-- Table: company_accounts
CREATE TABLE company_accounts (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- '基本存款账户', '协定存款账户', '活期存款账户'
    account_number VARCHAR(50) NOT NULL,
    account_name VARCHAR(200),
    opening_date DATE,
    account_status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id)
);

-- Table: company_financial_config
CREATE TABLE company_financial_config (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    deposit_limit_amount DECIMAL(15,2), -- 协定存款额度
    deposit_limit_amount_chinese VARCHAR(100), -- 额度大写
    interest_rate_adjustment VARCHAR(20), -- 利率调整幅度
    credit_rating VARCHAR(10), -- 企业信用等级
    risk_level VARCHAR(20), -- 风险等级
    agreement_number_prefix VARCHAR(50), -- 协议编号前缀
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id)
);

-- Table: company_profile
CREATE TABLE company_profile (
                company_id TEXT PRIMARY KEY,
                company_name TEXT NOT NULL,
                industry TEXT,                  -- 行业
                controller TEXT,               -- 控制人/实控人
                business TEXT,                 -- 主营业务
                upstream TEXT,                 -- 上游情况
                downstream TEXT,               -- 下游情况
                our_bank_limit DECIMAL(14,2), -- 我行授信额度
                our_bank_balance DECIMAL(14,2), -- 我行贷款余额
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: completed_tasks_archive
CREATE TABLE completed_tasks_archive (
            id TEXT PRIMARY KEY,
            original_task_id TEXT NOT NULL,
            title TEXT NOT NULL,
            quadrant INTEGER NOT NULL,
            related_company_id TEXT,
            details TEXT,
            due_date DATE,
            created_at TIMESTAMP,
            completed_at TIMESTAMP NOT NULL,
            archived_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completion_day DATE NOT NULL,
            FOREIGN KEY (related_company_id) REFERENCES companies (id)
        );

-- Table: currencies
CREATE TABLE currencies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        code TEXT,
        symbol TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

-- Table: customer_access_tokens
CREATE TABLE customer_access_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                token TEXT UNIQUE NOT NULL,
                company_id INTEGER NOT NULL,
                company_name TEXT NOT NULL,
                period_ym TEXT NOT NULL,
                report_type TEXT NOT NULL DEFAULT 'monthly',  -- monthly/quarterly
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP NOT NULL,
                used_at TIMESTAMP,
                status TEXT DEFAULT 'active',  -- active/used/expired
                created_by TEXT,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: customer_pending_reports
CREATE TABLE customer_pending_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                token TEXT NOT NULL,
                company_id INTEGER NOT NULL,
                company_name TEXT NOT NULL,
                period_ym TEXT NOT NULL,
                report_type TEXT NOT NULL,
                
                -- 基础字段
                submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                review_status TEXT DEFAULT 'pending',  -- pending/approved/rejected
                reviewed_at TIMESTAMP,
                reviewed_by TEXT,
                review_notes TEXT,
                
                -- 表单数据（JSON格式存储）
                monthly_data TEXT,      -- 月度8项必填数据
                quarterly_data TEXT,    -- 季度6项补充数据
                bank_loans_data TEXT,   -- 银行贷款明细数据
                receivables_top5 TEXT,  -- 应收Top5数据
                payables_top5 TEXT,     -- 应付Top5数据
                
                -- 元数据
                submission_ip TEXT,
                user_agent TEXT,
                form_version TEXT DEFAULT '1.0',
                
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: customer_review_logs
CREATE TABLE customer_review_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pending_report_id INTEGER NOT NULL,
                action TEXT NOT NULL,  -- approve/reject/request_modify
                operator TEXT NOT NULL,
                operator_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                notes TEXT,
                old_data TEXT,
                new_data TEXT,
                FOREIGN KEY (pending_report_id) REFERENCES customer_pending_reports(id)
            );

-- Table: daily_news_digest
CREATE TABLE daily_news_digest (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                news_date DATE NOT NULL,
                news_type TEXT NOT NULL,  -- 'finance' or 'trending'
                title TEXT NOT NULL,
                summary TEXT NOT NULL,    -- AI总结的一句话
                original_url TEXT,
                ranking INTEGER NOT NULL, -- 排序位置 1-5
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, content TEXT, highlights TEXT, image_url TEXT,
                UNIQUE(news_date, news_type, ranking)
            );

-- Table: deposit_business_params
CREATE TABLE deposit_business_params (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    bank_account_number VARCHAR(50),
    deposit_amount DECIMAL(15,2),
    deposit_amount_chinese VARCHAR(100),
    interest_rate_adjustment VARCHAR(20),
    agreement_start_date DATE,
    agreement_end_date DATE,
    notification_period VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_id) REFERENCES companies(id)
);

-- Table: interest_calculations
CREATE TABLE interest_calculations (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    customer_id TEXT NOT NULL,
    calculation_name TEXT,
    
    -- 计息区间
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    day_count TEXT DEFAULT 'ACT/360',
    
    -- 利率模式
    rate_mode TEXT NOT NULL CHECK (rate_mode IN ('fixed', 'lpr_spread')),
    fixed_rate DECIMAL(9,5),
    
    -- LPR模式参数
    lpr_term TEXT CHECK (lpr_term IN ('1Y', '5Y+')),
    spread_bps INTEGER,
    disbursement_date TEXT,
    
    -- 重定价参数
    repricing_mode TEXT DEFAULT 'anchored' CHECK (repricing_mode IN ('none', 'anchored', 'custom')),
    repricing_frequency TEXT CHECK (repricing_frequency IN ('annual', 'semiannual', 'quarterly', 'monthly')),
    custom_repricing_dates TEXT, -- JSON array
    lpr_basis TEXT DEFAULT 'repricing_day' CHECK (lpr_basis IN ('repricing_day', 'prev_business_day')),
    
    -- 高级参数
    anchor_mode TEXT DEFAULT 'first_disbursement' CHECK (anchor_mode IN ('first_disbursement', 'custom')),
    custom_anchor_date TEXT,
    rate_floor DECIMAL(9,5),
    rate_cap DECIMAL(9,5),
    apply_cap_floor BOOLEAN DEFAULT 0,
    
    -- 参与行和还本数据
    participants_data TEXT, -- JSON
    
    -- 计算结果
    calculation_result TEXT, -- JSON
    grand_total_interest DECIMAL(18,2),
    
    -- 审计信息
    engine_version TEXT DEFAULT 'v1.0.0',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    
    FOREIGN KEY (customer_id) REFERENCES companies (id)
);

-- Table: loan_details_monthly
CREATE TABLE loan_details_monthly (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                period_ym TEXT NOT NULL,       -- YYYYMM格式
                bank_name TEXT NOT NULL,       -- 银行名称
                credit_limit DECIMAL(14,2),   -- 授信额度（万元）
                loan_balance DECIMAL(14,2),   -- 贷款余额（万元）
                start_date DATE,               -- 授信开始日期
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: loan_products
CREATE TABLE loan_products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

-- Table: loan_terms
CREATE TABLE loan_terms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        term_in_months INTEGER NOT NULL,
        display_text TEXT NOT NULL,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

-- Table: lpr_rates
CREATE TABLE lpr_rates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            publish_date DATE UNIQUE NOT NULL,
            lpr_1y DECIMAL(5,2) NOT NULL,
            lpr_5y DECIMAL(5,2) NOT NULL,
            data_source VARCHAR(20) DEFAULT 'hardcoded',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

-- Table: monthly_metrics
CREATE TABLE monthly_metrics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                period_ym TEXT NOT NULL,       -- YYYYMM格式，如202501
                
                -- 月度7个核心指标
                new_orders DECIMAL(14,2),     -- 新增订单（万元）
                repayments DECIMAL(14,2),     -- 还款金额（万元）
                backlog_orders DECIMAL(14,2), -- 在手订单（万元）
                cash_end DECIMAL(14,2),       -- 月末现金（万元）
                ar_end DECIMAL(14,2),         -- 月末应收账款（万元）
                inv_end DECIMAL(14,2),        -- 月末存货（万元）
                elec_kwh DECIMAL(12,2),       -- 用电量（千瓦时）
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(company_id, period_ym),
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: post_loan_ap_top5
CREATE TABLE post_loan_ap_top5 (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                supplier_name TEXT NOT NULL,
                amount DECIMAL(15,1) NOT NULL DEFAULT 0,
                percentage DECIMAL(10,1) NOT NULL DEFAULT 0,
                payment_terms INTEGER,   -- 付款条款天数
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            );

-- Table: post_loan_ar_top5
CREATE TABLE post_loan_ar_top5 (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                customer_name TEXT NOT NULL,
                amount DECIMAL(15,1) NOT NULL DEFAULT 0,
                percentage DECIMAL(10,1) NOT NULL DEFAULT 0,
                aging_category TEXT,     -- <=30|31-60|61-90|>90
                is_related BOOLEAN DEFAULT FALSE,
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            );

-- Table: post_loan_bank_details
CREATE TABLE post_loan_bank_details (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                bank_name TEXT NOT NULL,
                credit_limit DECIMAL(15,1) NOT NULL DEFAULT 0,
                loan_balance DECIMAL(15,1) NOT NULL DEFAULT 0,
                start_date DATE,
                end_date DATE,
                due_within_30days DECIMAL(15,1) DEFAULT 0,
                maturity_pressure_ratio DECIMAL(10,3),
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            );

-- Table: post_loan_monitoring_reports
CREATE TABLE post_loan_monitoring_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                company_name TEXT NOT NULL,
                period_ym TEXT NOT NULL,
                period_display TEXT NOT NULL,
                
                -- 月度核心数据 (7项)
                new_orders DECIMAL(15,1) NOT NULL DEFAULT 0,
                repayments DECIMAL(15,1) NOT NULL DEFAULT 0,
                backlog_orders DECIMAL(15,1) NOT NULL DEFAULT 0,
                cash_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                ar_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                inv_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                elec_kwh INTEGER NOT NULL DEFAULT 0,
                
                -- 计算指标
                match_ratio DECIMAL(10,3),
                cash_safety DECIMAL(10,3),
                energy_change_ratio DECIMAL(10,3),
                
                -- 系统字段
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_by TEXT,
                status TEXT DEFAULT 'draft', is_quarter_end BOOLEAN DEFAULT 0, quarterly_revenue DECIMAL(15,2), quarterly_cost DECIMAL(15,2), quarterly_profit DECIMAL(15,2), quarterly_total_assets DECIMAL(15,2), quarterly_net_assets DECIMAL(15,2), quarterly_cash_flow DECIMAL(15,2), gross_margin_rate DECIMAL(10,3), asset_liability_ratio DECIMAL(10,3), cash_profit_match_ratio DECIMAL(10,3), receivable_concentration DECIMAL(10,3), payable_concentration DECIMAL(10,3), receivable_over_90_ratio DECIMAL(10,3), operating_revenue REAL DEFAULT 0, operating_cost REAL DEFAULT 0, net_profit REAL DEFAULT 0, total_assets REAL DEFAULT 0, net_assets REAL DEFAULT 0, operating_cash_flow REAL DEFAULT 0, top5_receivables TEXT, top5_payables TEXT, ap_end DECIMAL(15,1) DEFAULT NULL, sales_revenue DECIMAL(15,1) DEFAULT 0, order_backlog DECIMAL(15,1) DEFAULT 0, bank_cash DECIMAL(15,1) DEFAULT 0, power_kwh INTEGER DEFAULT 0, repay_on_time BOOLEAN DEFAULT TRUE, new_loan_amount DECIMAL(15,1) DEFAULT 0, customer_stability TEXT, supplier_stability TEXT, ar_amount DECIMAL(15,1) DEFAULT 0, inventory_amount DECIMAL(15,1) DEFAULT 0, ap_amount DECIMAL(15,1) DEFAULT 0, staff_stability TEXT, notes TEXT, bank_loans TEXT,
                
                UNIQUE(company_id, period_ym)
            );

-- Table: post_loan_profiles
CREATE TABLE post_loan_profiles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT,
                company_name TEXT NOT NULL,
                unified_social_credit_code TEXT,
                total_credit_limit REAL,
                facility_maturity_date TEXT,
                guarantee_method TEXT,
                outstanding_balance REAL,
                internal_rating TEXT,
                rating_maturity_date TEXT,
                loan_maturity_date TEXT,
                interest_rate TEXT,
                condition_1 TEXT,
                condition_2 TEXT,
                condition_3 TEXT,
                condition_4 TEXT,
                condition_5 TEXT,
                condition_6 TEXT,
                condition_7 TEXT,
                condition_8 TEXT,
                condition_9 TEXT,
                last_update_date TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            , loans_detail TEXT);

-- Table: post_loan_quarterly_data
CREATE TABLE post_loan_quarterly_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                revenue DECIMAL(15,1) DEFAULT 0,
                cost DECIMAL(15,1) DEFAULT 0,
                net_profit DECIMAL(15,1) DEFAULT 0,
                total_assets DECIMAL(15,1) DEFAULT 0,
                net_assets DECIMAL(15,1) DEFAULT 0,
                operating_cash_flow DECIMAL(15,1) DEFAULT 0,
                
                is_quarter_end BOOLEAN DEFAULT FALSE,
                quarter TEXT,
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            );

-- Table: post_loan_quarterly_payables
CREATE TABLE post_loan_quarterly_payables (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            report_id INTEGER NOT NULL,
            supplier_name TEXT NOT NULL,
            amount DECIMAL(15,2) NOT NULL DEFAULT 0,
            percentage DECIMAL(10,3),
            payment_terms INTEGER DEFAULT 30,
            sort_order INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
        );

-- Table: post_loan_quarterly_receivables
CREATE TABLE post_loan_quarterly_receivables (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            report_id INTEGER NOT NULL,
            customer_name TEXT NOT NULL,
            amount DECIMAL(15,2) NOT NULL DEFAULT 0,
            percentage DECIMAL(10,3),
            aging_0_30 DECIMAL(15,2) DEFAULT 0,
            aging_31_60 DECIMAL(15,2) DEFAULT 0,
            aging_61_90 DECIMAL(15,2) DEFAULT 0,
            aging_over_90 DECIMAL(15,2) DEFAULT 0,
            is_related BOOLEAN DEFAULT 0,
            sort_order INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
        );

-- Table: postloan_report
CREATE TABLE postloan_report (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                period_ym TEXT NOT NULL,              -- YYYYMM格式
                report_text TEXT,                     -- 报告正文
                report_json TEXT,                     -- 结构化报告数据
                prompt_version TEXT DEFAULT 'v2.2',  -- 提示词版本
                payload_snapshot_json TEXT,          -- 完整输入数据快照
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: postloan_summary
CREATE TABLE postloan_summary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                period_ym TEXT NOT NULL,       -- YYYYMM格式
                match_ratio DECIMAL(5,2),     -- 匹配度（%）
                cash_buffer DECIMAL(5,2),     -- 现金缓冲（月）
                due_ratio DECIMAL(5,2),       -- 到期比例（%）
                energy_mom DECIMAL(5,2),      -- 用电量环比（%）
                risk_light TEXT,              -- 风险灯号（Green/Yellow/Red）
                highlights_json TEXT,         -- 重点关注事项JSON
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: quarterly_finance
CREATE TABLE quarterly_finance (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                quarter TEXT NOT NULL,         -- YYYYQ格式，如2025Q1
                revenue DECIMAL(14,2),        -- 营业收入（万元）
                cogs DECIMAL(14,2),           -- 营业成本（万元）
                net_profit DECIMAL(14,2),     -- 净利润（万元）
                total_assets DECIMAL(14,2),   -- 总资产（万元）
                net_assets DECIMAL(14,2),     -- 净资产（万元）
                ocf DECIMAL(14,2),            -- 经营现金流（万元）
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(company_id, quarter),
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: status_options
CREATE TABLE status_options (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

-- Table: tasks
CREATE TABLE tasks (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            quadrant INTEGER NOT NULL CHECK (quadrant IN (1, 2, 3, 4)),
            status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
            related_company_id TEXT,
            details TEXT,
            due_date DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completed_at TIMESTAMP, is_archived INTEGER DEFAULT 0, temp_hidden INTEGER DEFAULT 0,
            FOREIGN KEY (related_company_id) REFERENCES companies(id)
        );

-- Table: top5_ap
CREATE TABLE top5_ap (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                quarter TEXT NOT NULL,                    -- YYYYQ格式
                counterparty_name_or_alias TEXT NOT NULL, -- 对手方名称或别名
                amount DECIMAL(14,2) NOT NULL,           -- 金额（万元）
                share_pct DECIMAL(5,2),                  -- 占比（%）
                pay_term INTEGER,                        -- 付款条款（天数）
                is_overdue BOOLEAN DEFAULT 0,           -- 是否逾期
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: top5_ar
CREATE TABLE top5_ar (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id TEXT NOT NULL,
                quarter TEXT NOT NULL,                    -- YYYYQ格式
                counterparty_name_or_alias TEXT NOT NULL, -- 对手方名称或别名
                amount DECIMAL(14,2) NOT NULL,           -- 金额（万元）
                share_pct DECIMAL(5,2),                  -- 占比（%）
                aging_bucket TEXT CHECK(aging_bucket IN ('0-90天', '91-180天', '181-365天', '365天以上')), -- 四档账龄标签
                is_related BOOLEAN DEFAULT 0,           -- 是否关联方
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
            );

-- Table: users
CREATE TABLE users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP
            );

