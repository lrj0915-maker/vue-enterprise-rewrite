# -*- coding: utf-8 -*-
# =====================================================
# 企业服务系统 - 核心后端文件 (main.py)
# 架构师简报遵循版本: V12.0
# 创建日期: 2025-08-12
# 描述: 单一后端文件，彻底解决路径和导入问题
# =====================================================

import os
import sys
import sqlite3
import uuid
import re
import json
import pandas as pd
from datetime import datetime, timedelta
from pathlib import Path
from flask import Flask, jsonify, send_from_directory, request, send_file, Response, redirect, url_for, session
from flask_cors import CORS
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
import requests

# 设置控制台输出编码为UTF-8，解决Windows环境下emoji显示问题
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

# --- 原则一：后端路径的绝对健壮性 ---
# 基于 __file__ 构建统一的项目根目录，确保路径的唯一性和正确性
BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "enterprise_service.db"
DATABASE_PATH = DB_PATH  # 统一数据库路径变量
FRONTEND_FOLDER = BASE_DIR / "frontend"

# --- Flask应用初始化 ---
# 使用Flask标准的静态文件服务功能，同时托管HTML和所有CSS/JS文件
app = Flask(__name__, static_folder=str(FRONTEND_FOLDER), static_url_path='')
app.config['SECRET_KEY'] = 'your-secret-key-change-this-in-production'  # 用于session加密
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=30)  # 记住我功能：30天

CORS(app)  # 启用CORS支持

# --- 登录管理器初始化 ---
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'serve_login'  # 未登录时重定向到登录页
login_manager.login_message = '请先登录'

# --- 辅助函数 ---
def create_response(data, message, code=200):
    """统一的API响应格式创建函数"""
    return jsonify({
        "status": "success" if code < 400 else "error",
        "data": data,
        "message": message
    }), code

# --- 用户模型类 ---
class User(UserMixin):
    def __init__(self, id, username, role):
        self.id = id
        self.username = username
        self.role = role

    def is_admin(self):
        return self.role == 'admin'

@login_manager.user_loader
def load_user(user_id):
    """Flask-Login需要的用户加载函数"""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('SELECT id, username, role FROM users WHERE id = ?', (user_id,))
    user_data = cursor.fetchone()
    conn.close()

    if user_data:
        return User(user_data[0], user_data[1], user_data[2])
    return None

# --- 权限检查装饰器 ---
def admin_required(f):
    """管理员权限检查装饰器"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or not current_user.is_admin():
            return create_response(None, "需要管理员权限", 403)
        return f(*args, **kwargs)
    return decorated_function

# --- 前端服务接口 ---
@app.route('/')
@login_required
def serve_index():
    """服务主页HTML文件 - 需要登录"""
    return send_from_directory(app.static_folder, 'index_unified_cockpit.html')

@app.route('/login')
def serve_login():
    """服务登录页面"""
    # 如果已登录，重定向到首页
    if current_user.is_authenticated:
        return redirect(url_for('serve_index'))
    return send_from_directory(app.static_folder, 'login.html')

@app.route('/api/login', methods=['POST'])
def api_login():
    """登录API - 验证用户名密码"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        remember = data.get('remember', False)

        if not username or not password:
            return create_response(None, "用户名和密码不能为空", 400)

        # 查询用户
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('SELECT id, username, password_hash, role FROM users WHERE username = ?', (username,))
        user_data = cursor.fetchone()

        if not user_data:
            conn.close()
            return create_response(None, "用户名或密码错误", 401)

        # 验证密码
        if not check_password_hash(user_data[2], password):
            conn.close()
            return create_response(None, "用户名或密码错误", 401)

        # 更新最后登录时间
        cursor.execute('UPDATE users SET last_login = ? WHERE id = ?',
                      (datetime.now(), user_data[0]))
        conn.commit()
        conn.close()

        # 创建用户对象并登录
        user = User(user_data[0], user_data[1], user_data[3])
        login_user(user, remember=remember)

        return create_response({
            'username': user.username,
            'role': user.role
        }, "登录成功", 200)

    except Exception as e:
        return create_response(None, f"登录失败: {str(e)}", 500)

@app.route('/api/logout', methods=['GET', 'POST'])
@login_required
def api_logout():
    """登出API"""
    logout_user()
    return create_response(None, "已退出登录", 200)

@app.route('/api/me', methods=['GET'])
@login_required
def api_current_user():
    """获取当前登录用户信息"""
    return create_response({
        'id': current_user.id,
        'username': current_user.username,
        'role': current_user.role,
        'is_admin': current_user.is_admin()
    }, "获取用户信息成功", 200)

# --- 新闻聚合服务代理 ---
NEWSNOW_SERVICE_URL = "http://localhost:3000"

@app.route('/news')
@app.route('/news/')
def serve_news_index():
    """服务新闻聚合主页"""
    return send_from_directory(app.static_folder, 'news/index.html')

@app.route('/news/<path:path>')
def proxy_news_static(path):
    """代理新闻聚合静态资源"""
    # 优先从本地静态文件serve
    try:
        return send_from_directory(os.path.join(app.static_folder, 'news'), path)
    except:
        pass

    # 如果本地没有，尝试从newsnow服务获取
    try:
        url = f"{NEWSNOW_SERVICE_URL}/{path}"
        resp = requests.get(url, timeout=5)
        return Response(resp.content, status=resp.status_code, content_type=resp.headers.get('content-type'))
    except Exception as e:
        return jsonify({"error": str(e)}), 404

@app.route('/icons/<path:path>')
@app.route('/swx.js')
def proxy_newsnow_assets(path='swx.js'):
    """代理newsnow的icons和其他资源"""
    try:
        if path == 'swx.js':
            url = f"{NEWSNOW_SERVICE_URL}/swx.js"
        else:
            url = f"{NEWSNOW_SERVICE_URL}/icons/{path}"
        resp = requests.get(url, timeout=5)
        return Response(resp.content, status=resp.status_code, content_type=resp.headers.get('content-type'))
    except Exception as e:
        return jsonify({"error": str(e)}), 404

@app.route('/news-api/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE'])
def proxy_news_api(path):
    """代理新闻聚合API请求到newsnow服务"""
    try:
        url = f"{NEWSNOW_SERVICE_URL}/api/{path}"

        # 转发请求
        if request.method == 'GET':
            resp = requests.get(url, params=request.args, timeout=10)
        elif request.method == 'POST':
            resp = requests.post(url, json=request.get_json(), timeout=10)
        elif request.method == 'PUT':
            resp = requests.put(url, json=request.get_json(), timeout=10)
        elif request.method == 'DELETE':
            resp = requests.delete(url, timeout=10)

        return Response(resp.content, status=resp.status_code, content_type=resp.headers.get('content-type'))
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/s/<path:path>', methods=['GET', 'POST'])
@app.route('/api/s', methods=['GET', 'POST'])
def proxy_newsnow_sources(path=''):
    """代理newsnow的新闻源API请求"""
    try:
        if path:
            url = f"{NEWSNOW_SERVICE_URL}/api/s/{path}"
        else:
            url = f"{NEWSNOW_SERVICE_URL}/api/s"

        if request.method == 'GET':
            resp = requests.get(url, params=request.args, timeout=10)
        else:
            resp = requests.post(url, json=request.get_json(), timeout=10)

        return Response(resp.content, status=resp.status_code, content_type=resp.headers.get('content-type'))
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/enable-login', methods=['GET'])
def proxy_enable_login():
    """代理newsnow的登录配置API"""
    try:
        url = f"{NEWSNOW_SERVICE_URL}/api/enable-login"
        resp = requests.get(url, timeout=5)
        return Response(resp.content, status=resp.status_code, content_type=resp.headers.get('content-type'))
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- 核心API接口 ---
@app.route('/api/companies/list', methods=['GET'])
def get_companies_list():
    """获取客户列表API - 核心接口1，自动过滤已删除客户"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 只查询未删除的客户（软删除过滤）
        cursor.execute("""
            SELECT id, company_name, unified_social_credit_code, legal_representative,
                   registered_address, legal_rep_phone, business_scope
            FROM companies
            WHERE is_deleted = 0
            ORDER BY company_name
        """)
        companies = cursor.fetchall()
        conn.close()

        companies_list = []
        for company in companies:
            companies_list.append({
                'id': company[0],
                'company_name': company[1],
                'unified_social_credit_code': company[2],
                'legal_representative': company[3],
                'registered_address': company[4],
                'legal_representative_phone': company[5],
                'business_scope': company[6]
            })

        return create_response(companies_list, "获取客户列表成功")
    except Exception as e:
        return create_response(None, f"后端错误: {str(e)}", 500)

@app.route('/api/companies/<company_id>', methods=['GET', 'PUT', 'DELETE'])
def company_data_api(company_id):
    """公司数据API - 支持GET获取、PUT更新和DELETE删除"""
    if request.method == 'GET':
        return get_company_details(company_id)
    elif request.method == 'PUT':
        return update_company_data(company_id)
    elif request.method == 'DELETE':
        return delete_company(company_id)

def get_company_details(company_id):
    """获取单个公司详情API - 整合所有相关数据（基础信息 + 贷后数据）"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取公司基础信息 - 查询所有字段以支持各种业务模块
        cursor.execute("SELECT * FROM companies WHERE id = ?", (company_id,))
        company_data = cursor.fetchone()
        
        if not company_data:
            conn.close()
            return create_response(None, f"未找到企业数据: {company_id}", 404)

        # 获取companies表的列名
        cursor.execute("PRAGMA table_info(companies)")
        company_columns = [column[1] for column in cursor.fetchall()]
        
        # 将基础公司数据转换为字典
        company_info = dict(zip(company_columns, company_data))
        
        # 尝试获取贷后管理数据并整合
        cursor.execute("SELECT * FROM post_loan_profiles WHERE company_id = ?", (company_id,))
        post_loan_data = cursor.fetchone()
        
        if post_loan_data:
            # 获取post_loan_profiles表的列名
            cursor.execute("PRAGMA table_info(post_loan_profiles)")
            post_loan_columns = [column[1] for column in cursor.fetchall()]
            
            # 将贷后数据转换为字典并整合到公司信息中
            post_loan_dict = dict(zip(post_loan_columns, post_loan_data))
            
            # 整合贷后特定字段到公司信息中（避免重复字段冲突）
            post_loan_fields = [
                'total_credit_limit', 'facility_maturity_date', 'guarantee_method',
                'outstanding_balance', 'internal_rating', 'rating_maturity_date',
                'loan_maturity_date', 'interest_rate', 'condition_1', 'condition_2',
                'condition_3', 'condition_4', 'condition_5', 'condition_6',
                'condition_7', 'condition_8', 'condition_9', 'last_update_date',
                'loans_detail'
            ]
            
            for field in post_loan_fields:
                if field in post_loan_dict:
                    company_info[field] = post_loan_dict[field]
            
            print(f"✅ 已整合公司 {company_id} 的贷后管理数据")
        else:
            print(f"ℹ️ 公司 {company_id} 没有贷后管理数据")
        
        # 获取贷后监测报告数据并整合
        cursor.execute("""
            SELECT * FROM post_loan_monitoring_reports 
            WHERE company_id = ? 
            ORDER BY period_ym DESC 
            LIMIT 12
        """, (company_id,))
        monitoring_reports = cursor.fetchall()
        
        if monitoring_reports:
            # 获取监测报告表的列名
            cursor.execute("PRAGMA table_info(post_loan_monitoring_reports)")
            monitoring_columns = [column[1] for column in cursor.fetchall()]
            
            # 转换为字典列表
            reports_list = []
            for report in monitoring_reports:
                report_dict = dict(zip(monitoring_columns, report))
                reports_list.append(report_dict)
            
            # 获取关联数据
            latest_report_id = reports_list[0]['id'] if reports_list else None
            monitoring_data = {
                'reports': reports_list,
                'bank_details': [],
                'ar_top5': [],
                'ap_top5': [],
                'quarterly_data': []
            }
            
            if latest_report_id:
                # 获取银行明细
                cursor.execute("SELECT * FROM post_loan_bank_details WHERE report_id = ?", (latest_report_id,))
                bank_results = cursor.fetchall()
                if bank_results:
                    cursor.execute("PRAGMA table_info(post_loan_bank_details)")
                    bank_columns = [column[1] for column in cursor.fetchall()]
                    monitoring_data['bank_details'] = [dict(zip(bank_columns, row)) for row in bank_results]
                
                # 获取应收账款Top5
                cursor.execute("SELECT * FROM post_loan_ar_top5 WHERE report_id = ? ORDER BY amount DESC", (latest_report_id,))
                ar_results = cursor.fetchall()
                if ar_results:
                    cursor.execute("PRAGMA table_info(post_loan_ar_top5)")
                    ar_columns = [column[1] for column in cursor.fetchall()]
                    monitoring_data['ar_top5'] = [dict(zip(ar_columns, row)) for row in ar_results]
                
                # 获取应付账款Top5
                cursor.execute("SELECT * FROM post_loan_ap_top5 WHERE report_id = ? ORDER BY amount DESC", (latest_report_id,))
                ap_results = cursor.fetchall()
                if ap_results:
                    cursor.execute("PRAGMA table_info(post_loan_ap_top5)")
                    ap_columns = [column[1] for column in cursor.fetchall()]
                    monitoring_data['ap_top5'] = [dict(zip(ap_columns, row)) for row in ap_results]
                
                # 获取季度数据
                cursor.execute("SELECT * FROM post_loan_quarterly_data WHERE report_id = ?", (latest_report_id,))
                quarterly_results = cursor.fetchall()
                if quarterly_results:
                    cursor.execute("PRAGMA table_info(post_loan_quarterly_data)")
                    quarterly_columns = [column[1] for column in cursor.fetchall()]
                    monitoring_data['quarterly_data'] = [dict(zip(quarterly_columns, row)) for row in quarterly_results]
            
            # 整合监测数据到公司信息
            company_info['post_loan_monitoring'] = monitoring_data
            print(f"✅ 已整合公司 {company_id} 的贷后监测数据 ({len(reports_list)}个报告)")
        else:
            # 创建空的监测数据结构
            company_info['post_loan_monitoring'] = {
                'reports': [],
                'bank_details': [],
                'ar_top5': [],
                'ap_top5': [],
                'quarterly_data': []
            }
            print(f"ℹ️ 公司 {company_id} 没有贷后监测数据")
        
        conn.close()
        return create_response(company_info, "获取企业详情成功")

    except Exception as e:
        print(f"❌ 获取企业详情失败: {e}")
        import traceback
        traceback.print_exc()
        return create_response(None, f"获取企业详情失败: {str(e)}", 500)

@app.route('/api/companies/<company_id>/missing-fields', methods=['GET'])
def get_company_missing_fields(company_id):
    """检查公司信息缺失字段API - 合同放款业务模块专用"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 获取公司的所有字段数据
        cursor.execute("""
            SELECT id, company_name, company_short_name, bank_account_number,
                   unified_social_credit_code, legal_representative, registered_address,
                   business_scope, legal_rep_phone, finance_contact_phone,
                   loan_purpose, contract_amount, guarantor_name, guarantor_address,
                   loan_term_months, total_credit_limit,
                   single_loan_amount, current_disbursement_amount
            FROM companies WHERE id = ?
        """, (company_id,))

        company_data = cursor.fetchone()
        conn.close()

        if not company_data:
            return create_response(None, f"未找到企业数据: {company_id}", 404)

        # 定义必要字段及其显示信息
        required_fields = {
            'company_name': {'display_name': '企业名称', 'index': 1},
            'company_short_name': {'display_name': '企业简称', 'index': 2},
            'bank_account_number': {'display_name': '银行账户号码', 'index': 3},
            'unified_social_credit_code': {'display_name': '统一社会信用代码', 'index': 4},
            'legal_representative': {'display_name': '法定代表人', 'index': 5},
            'registered_address': {'display_name': '注册地址', 'index': 6},
            'business_scope': {'display_name': '经营范围', 'index': 7},
            'legal_rep_phone': {'display_name': '法人联系电话', 'index': 8},
            'finance_contact_phone': {'display_name': '财务联系电话', 'index': 9},
            'loan_purpose': {'display_name': '贷款用途', 'index': 10},
            'contract_amount': {'display_name': '合同金额', 'index': 11},
            'guarantor_name': {'display_name': '担保人姓名', 'index': 12},
            'guarantor_address': {'display_name': '担保人地址', 'index': 13},
            'loan_term_months': {'display_name': '贷款期限(月)', 'index': 15},
            'total_credit_limit': {'display_name': '总授信额度', 'index': 16},
            'single_loan_amount': {'display_name': '单笔贷款金额', 'index': 17},
            'current_disbursement_amount': {'display_name': '本次放款金额', 'index': 18}
        }

        # 检查缺失字段
        missing_fields = []
        for field_name, field_info in required_fields.items():
            field_value = company_data[field_info['index']]
            if field_value is None or str(field_value).strip() == '':
                missing_fields.append({
                    'field_name': field_name,
                    'display_name': field_info['display_name'],
                    'input_type': 'number' if field_name in ['contract_amount', 'loan_term_months', 'total_credit_limit', 'single_loan_amount', 'current_disbursement_amount'] else 'text',
                    'placeholder': f'请输入{field_info["display_name"]}',
                    'description': f'{field_info["display_name"]}是生成合同文档的必要信息'
                })

        return create_response({
            'missing_fields': missing_fields,
            'total_missing': len(missing_fields)
        }, f"检查完成，发现{len(missing_fields)}个缺失字段")

    except Exception as e:
        return create_response(None, f"检查缺失字段失败: {str(e)}", 500)

@app.route('/api/business-modules', methods=['GET'])
def get_business_modules():
    """获取业务模块列表API - 核心接口2"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("""
            SELECT module_name, display_name, icon, description
            FROM business_modules
            WHERE is_active = 1
            ORDER BY sort_order
        """)
        data = [dict(row) for row in cursor.fetchall()]
        conn.close()
        return create_response(data, "获取业务模块成功")
    except Exception as e:
        return create_response(None, f"后端错误: {str(e)}", 500)

@app.route('/api/companies/<company_id>/full-data', methods=['GET'])
def get_company_full_data(company_id):
    """获取公司完整数据API - 合同支用模块数据展示专用"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 获取公司完整数据
        cursor.execute("SELECT * FROM companies WHERE id = ?", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, f"未找到公司数据: {company_id}", 404)

        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]

        # 构建完整数据字典
        full_data = dict(zip(columns, company_data))

        # 按分组组织数据
        organized_data = {
            "basic_info": {
                "company_name": full_data.get('company_name'),
                "company_short_name": full_data.get('company_short_name'),
                "unified_social_credit_code": full_data.get('unified_social_credit_code'),
                "legal_representative": full_data.get('legal_representative'),
                "registered_address": full_data.get('registered_address'),
                "business_scope": full_data.get('business_scope'),
                "industry_category": full_data.get('industry_category')
            },
            "contact_info": {
                "legal_rep_phone": full_data.get('legal_rep_phone'),
                "finance_contact_phone": full_data.get('finance_contact_phone'),
                "finance_supervisor_name": full_data.get('finance_supervisor_name')
            },
            "financial_info": {
                "registered_capital": full_data.get('registered_capital'),
                "financial_data_1": full_data.get('financial_data_1'),
                "financial_data_2": full_data.get('financial_data_2')
            },
            "contract_info": {
                "loan_purpose": full_data.get('loan_purpose'),
                "contract_amount": full_data.get('contract_amount'),
                "contract_amount_in_wan": full_data.get('contract_amount_in_wan'),
                "loan_term_months": full_data.get('loan_term_months'),
                "guarantor_name": full_data.get('guarantor_name'),
                "guarantor_address": full_data.get('guarantor_address'),
                "total_credit_limit": full_data.get('total_credit_limit'),
                "single_loan_amount": full_data.get('single_loan_amount'),
                "current_disbursement_amount": full_data.get('current_disbursement_amount'),
                "contract_type": full_data.get('contract_type'),
                "contract_number": full_data.get('contract_number'),
                "interest_rate": full_data.get('interest_rate')
            },
            "other_info": {
                "bank_account_number": full_data.get('bank_account_number'),
                "business_description": full_data.get('business_description'),
                "organization_code_suffix": full_data.get('organization_code_suffix'),
                "credit_start_date": full_data.get('credit_start_date'),
                "credit_end_date": full_data.get('credit_end_date')
            }
        }

        conn.close()

        return create_response({
            "company_id": company_id,
            "full_data": full_data,
            "organized_data": organized_data
        }, "获取公司完整数据成功")

    except Exception as e:
        return create_response(None, f"获取公司完整数据失败: {str(e)}", 500)

@app.route('/api/companies/<company_id>/supplement-info', methods=['POST'])
def save_company_supplement_info(company_id):
    """保存公司补充信息API - 合同放款业务模块专用"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 构建动态更新SQL
        update_fields = []
        update_values = []

        # 允许更新的字段列表（移除核心公司标识字段以防止数据损坏）
        allowed_fields = [
            # 移除核心标识字段：'company_name', 'company_short_name', 'unified_social_credit_code', 'legal_representative', 'registered_address'
            'bank_account_number', 'business_scope', 'legal_rep_phone', 'finance_contact_phone',
            'loan_purpose', 'contract_amount', 'guarantor_name', 'guarantor_address',
            'loan_term_months', 'total_credit_limit', 'interest_rate',
            'single_loan_amount', 'current_disbursement_amount', 'registered_capital',
            'industry_category', 'financial_data_1', 'financial_data_2',
            'contract_type', 'contract_number', 'finance_supervisor_name'
        ]

        for field_name, field_value in data.items():
            if field_name in allowed_fields and field_value is not None and str(field_value).strip() != '':
                update_fields.append(f"{field_name} = ?")
                update_values.append(field_value)

        if not update_fields:
            return create_response(None, "没有有效的更新字段", 400)

        # 添加更新时间和公司ID
        update_fields.append("updated_at = ?")
        update_values.append(datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
        update_values.append(company_id)

        # 执行更新
        update_sql = f"UPDATE companies SET {', '.join(update_fields)} WHERE id = ?"
        cursor.execute(update_sql, update_values)

        if cursor.rowcount == 0:
            conn.close()
            return create_response(None, f"未找到企业数据: {company_id}", 404)

        conn.commit()
        conn.close()

        return create_response({
            'updated_fields': len(update_fields) - 1,  # 减去updated_at字段
            'company_id': company_id
        }, f"成功更新{len(update_fields) - 1}个字段")

    except Exception as e:
        return create_response(None, f"保存补充信息失败: {str(e)}", 500)

@app.route('/api/companies/<company_id>/auto-save', methods=['POST'])
def auto_save_company_data(company_id):
    """统一自动保存API - 支持公司信息和贷后监测数据"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        from datetime import datetime
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

        # 检查是否为贷后监测数据保存
        if 'post_loan_monitoring' in data:
            monitoring_data = data['post_loan_monitoring']
            period_ym = monitoring_data.get('period_ym')
            
            if not period_ym:
                conn.close()
                return create_response(None, "贷后监测数据缺少period_ym字段", 400)

            # 检查是否已存在记录
            cursor.execute('''
                SELECT id FROM post_loan_monitoring_reports 
                WHERE company_id = ? AND period_ym = ?
            ''', (company_id, period_ym))
            existing = cursor.fetchone()

            # 获取公司名称
            cursor.execute("SELECT company_name FROM companies WHERE id = ?", (company_id,))
            company = cursor.fetchone()
            company_name = company[0] if company else f"Company_{company_id}"

            # 准备监测数据字段
            monitoring_fields = {
                'company_name': company_name,
                'period_display': monitoring_data.get('period_display', period_ym),
                # 月度必填数据
                'sales_revenue': monitoring_data.get('sales_revenue', 0),
                'order_backlog': monitoring_data.get('order_backlog', 0),
                'bank_cash': monitoring_data.get('bank_cash', 0),
                'power_kwh': monitoring_data.get('power_kwh', 0),
                'repay_on_time': monitoring_data.get('repay_on_time', True),
                'new_loan_amount': monitoring_data.get('new_loan_amount', 0),
                'customer_stability': monitoring_data.get('customer_stability', ''),
                'supplier_stability': monitoring_data.get('supplier_stability', ''),
                # 处理实际回款字段映射
                'repayments': monitoring_data.get('actual_collection', 0),  # actual_collection -> repayments
                # 处理应收/存货字段映射  
                'ar_end': monitoring_data.get('accounts_receivable', 0),    # accounts_receivable -> ar_end
                'inv_end': monitoring_data.get('inventory', 0),             # inventory -> inv_end
                # 季度数据
                'ar_amount': monitoring_data.get('ar_amount', 0),
                'inventory_amount': monitoring_data.get('inventory_amount', 0),
                'ap_amount': monitoring_data.get('ap_amount', 0),
                'quarterly_cost': monitoring_data.get('quarterly_cost', 0),
                'staff_stability': monitoring_data.get('staff_stability', ''),
                'notes': monitoring_data.get('notes', ''),
                # 季度财务指标
                'quarterly_revenue': monitoring_data.get('quarterly_revenue', 0),
                'quarterly_profit': monitoring_data.get('quarterly_profit', 0),
                'quarterly_total_assets': monitoring_data.get('quarterly_total_assets', 0),
                'quarterly_net_assets': monitoring_data.get('quarterly_net_assets', 0),
                'quarterly_cash_flow': monitoring_data.get('quarterly_cash_flow', 0),
                # 供应链Top5数据
                'top5_receivables': monitoring_data.get('top5_receivables', '[]') if isinstance(monitoring_data.get('top5_receivables'), str) else json.dumps(monitoring_data.get('top5_receivables', []), ensure_ascii=False),
                'top5_payables': monitoring_data.get('top5_payables', '[]') if isinstance(monitoring_data.get('top5_payables'), str) else json.dumps(monitoring_data.get('top5_payables', []), ensure_ascii=False),
                # 银行贷款数据处理
                'bank_loans': monitoring_data.get('bank_loans', '[]') if isinstance(monitoring_data.get('bank_loans'), str) else json.dumps(monitoring_data.get('bank_loans', []), ensure_ascii=False)
            }

            if existing:
                # 更新现有记录
                update_fields = []
                update_values = []
                for field, value in monitoring_fields.items():
                    update_fields.append(f"{field} = ?")
                    update_values.append(value)
                
                update_fields.append("updated_at = ?")
                update_values.append(now)
                update_values.append(existing[0])  # id

                update_sql = f"""
                    UPDATE post_loan_monitoring_reports SET
                    {', '.join(update_fields)}
                    WHERE id = ?
                """
                cursor.execute(update_sql, update_values)
            else:
                # 插入新记录
                field_names = list(monitoring_fields.keys())
                field_names.extend(['company_id', 'period_ym', 'created_at', 'updated_at', 'created_by'])
                field_values = list(monitoring_fields.values())
                field_values.extend([company_id, period_ym, now, now, 'api'])
                
                placeholders = ', '.join(['?' for _ in field_names])
                insert_sql = f"""
                    INSERT INTO post_loan_monitoring_reports ({', '.join(field_names)})
                    VALUES ({placeholders})
                """
                cursor.execute(insert_sql, field_values)

            conn.commit()
            conn.close()

            return create_response({
                'monitoring_saved': True,
                'period_ym': period_ym,
                'company_id': company_id,
                'saved_at': now,
                'mode': 'update' if existing else 'insert'
            }, f"贷后监测数据自动保存成功 - {period_ym}")

        # 传统字段保存逻辑
        field_name = data.get('field_name')
        field_value = data.get('field_value')

        if not field_name:
            conn.close()
            return create_response(None, "字段名不能为空", 400)

        # 安全的字段白名单（排除核心标识字段）
        safe_fields = [
            'business_scope', 'legal_rep_phone', 'finance_contact_phone', 'finance_supervisor_name',
            'loan_purpose', 'contract_amount', 'contract_amount_in_wan', 'loan_term_months',
            'guarantor_name', 'guarantor_address', 'total_credit_limit',
            'single_loan_amount', 'current_disbursement_amount', 'registered_capital',
            'financial_data_1', 'financial_data_2', 'business_description',
            'bank_account_number', 'organization_code_suffix', 'credit_start_date',
            'credit_end_date', 'industry_category',
            # 协定存款协议信息字段（可编辑）
            'agreement_number', 'party_a_name', 'party_b_name', 'agreement_date', 'contract_type',
            'deposit_agreement_number', 'bank_name', 'deposit_agreement_date', 'deposit_contract_type',
            # 存款相关字段
            'deposit_amount', 'deposit_term_months', 'deposit_interest_rate', 
            'deposit_start_date', 'deposit_end_date', 'deposit_type'
        ]

        if field_name not in safe_fields:
            conn.close()
            return create_response(None, f"字段 '{field_name}' 不允许修改", 403)

        # 执行更新
        update_sql = f"UPDATE companies SET {field_name} = ?, updated_at = ? WHERE id = ?"
        cursor.execute(update_sql, (field_value, now, company_id))

        if cursor.rowcount == 0:
            conn.close()
            return create_response(None, f"未找到企业数据: {company_id}", 404)

        conn.commit()
        conn.close()

        return create_response({
            'field_name': field_name,
            'field_value': field_value,
            'company_id': company_id,
            'saved_at': now
        }, f"字段 '{field_name}' 自动保存成功")

    except Exception as e:
        return create_response(None, f"自动保存失败: {str(e)}", 500)

# --- 四象限待办事项API接口 ---
@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    """获取所有需要显示的待办事项（实现隔日归档逻辑）"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()

        # 实现隔日归档逻辑：只显示未归档且未临时隐藏的任务
        cursor.execute("""
            SELECT t.id, t.title, t.quadrant, t.status, t.related_company_id,
                   t.details, t.due_date, t.created_at, t.completed_at,
                   c.company_name
            FROM tasks t
            LEFT JOIN companies c ON t.related_company_id = c.id
            WHERE t.is_archived = 0 AND (t.temp_hidden IS NULL OR t.temp_hidden = 0)
            ORDER BY t.quadrant, t.created_at DESC
        """)

        tasks = []
        for row in cursor.fetchall():
            task = dict(row)
            # 确保日期格式正确
            if task['due_date']:
                task['due_date'] = task['due_date']
            if task['created_at']:
                task['created_at'] = task['created_at']
            if task['completed_at']:
                task['completed_at'] = task['completed_at']
            tasks.append(task)

        conn.close()
        return create_response(tasks, "获取待办事项成功")
    except Exception as e:
        return create_response(None, f"获取待办事项失败: {str(e)}", 500)

@app.route('/api/tasks', methods=['POST'])
def create_task():
    """创建一个新的待办事项"""
    try:

        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)

        # 验证必需字段
        if not data.get('title'):
            return create_response(None, "任务标题不能为空", 400)

        quadrant = data.get('quadrant', 1)
        if quadrant not in [1, 2, 3, 4]:
            return create_response(None, "象限值必须是1-4之间的整数", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 生成新的任务ID
        task_id = str(uuid.uuid4())

        cursor.execute("""
            INSERT INTO tasks (id, title, quadrant, status, related_company_id, details, due_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            task_id,
            data['title'],
            quadrant,
            data.get('status', 'pending'),
            data.get('related_company_id'),
            data.get('details'),
            data.get('due_date')
        ))

        conn.commit()
        conn.close()

        return create_response({'id': task_id}, "任务创建成功", 201)
    except Exception as e:
        return create_response(None, f"创建任务失败: {str(e)}", 500)

@app.route('/api/tasks/<task_id>', methods=['GET'])
def get_task(task_id):
    """获取单个任务的详细信息"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()

        cursor.execute("""
            SELECT t.id, t.title, t.quadrant, t.status, t.related_company_id,
                   t.details, t.due_date, t.created_at, t.completed_at,
                   c.company_name
            FROM tasks t
            LEFT JOIN companies c ON t.related_company_id = c.id
            WHERE t.id = ?
        """, (task_id,))

        row = cursor.fetchone()
        if not row:
            conn.close()
            return create_response(None, "任务不存在", 404)

        task = dict(row)
        conn.close()
        return create_response(task, "获取任务详情成功")
    except Exception as e:
        return create_response(None, f"获取任务详情失败: {str(e)}", 500)

@app.route('/api/tasks/<task_id>', methods=['PUT'])
def update_task(task_id):
    """更新一个任务的详细信息（实现自动保存）"""
    try:

        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 首先检查任务是否存在
        cursor.execute("SELECT id FROM tasks WHERE id = ?", (task_id,))
        if not cursor.fetchone():
            conn.close()
            return create_response(None, "任务不存在", 404)

        # 构建更新语句
        update_fields = []
        update_values = []

        if 'title' in data:
            update_fields.append("title = ?")
            update_values.append(data['title'])

        if 'quadrant' in data:
            if data['quadrant'] not in [1, 2, 3, 4]:
                conn.close()
                return create_response(None, "象限值必须是1-4之间的整数", 400)
            update_fields.append("quadrant = ?")
            update_values.append(data['quadrant'])

        if 'status' in data:
            if data['status'] not in ['pending', 'completed']:
                conn.close()
                return create_response(None, "状态值必须是pending或completed", 400)
            update_fields.append("status = ?")
            update_values.append(data['status'])

        if 'related_company_id' in data:
            update_fields.append("related_company_id = ?")
            update_values.append(data['related_company_id'])

        if 'details' in data:
            update_fields.append("details = ?")
            update_values.append(data['details'])

        if 'due_date' in data:
            update_fields.append("due_date = ?")
            update_values.append(data['due_date'])

        if not update_fields:
            conn.close()
            return create_response(None, "没有提供要更新的字段", 400)

        # 执行更新
        update_values.append(task_id)
        cursor.execute(f"""
            UPDATE tasks
            SET {', '.join(update_fields)}
            WHERE id = ?
        """, update_values)

        conn.commit()
        conn.close()

        return create_response(None, "任务更新成功")
    except Exception as e:
        return create_response(None, f"更新任务失败: {str(e)}", 500)

@app.route('/api/tasks/<task_id>/toggle', methods=['PUT'])
def toggle_task_status(task_id):
    """切换任务的临时隐藏状态（新需求：勾选后临时隐藏，不是永久完成）"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 首先确保temp_hidden字段存在
        cursor.execute("PRAGMA table_info(tasks)")
        columns = [col[1] for col in cursor.fetchall()]
        if 'temp_hidden' not in columns:
            cursor.execute("ALTER TABLE tasks ADD COLUMN temp_hidden INTEGER DEFAULT 0")
            conn.commit()

        # 获取当前任务的临时隐藏状态
        cursor.execute("SELECT temp_hidden FROM tasks WHERE id = ?", (task_id,))
        row = cursor.fetchone()

        if not row:
            conn.close()
            return create_response(None, "任务不存在", 404)

        current_temp_hidden = row[0] if row[0] is not None else 0

        # 切换临时隐藏状态
        new_temp_hidden = 1 if current_temp_hidden == 0 else 0
        
        cursor.execute("""
            UPDATE tasks
            SET temp_hidden = ?
            WHERE id = ?
        """, (new_temp_hidden, task_id))

        conn.commit()
        conn.close()

        status_text = "临时隐藏" if new_temp_hidden == 1 else "显示"
        return create_response({
            'id': task_id,
            'temp_hidden': new_temp_hidden,
            'status_text': status_text
        }, f"任务已{status_text}")
    except Exception as e:
        return create_response(None, f"切换任务状态失败: {str(e)}", 500)

@app.route('/api/tasks/<task_id>/archive', methods=['POST'])
def archive_completed_task(task_id):
    """将已完成的任务归档到历史记录表"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 首先检查任务是否存在且已完成
        cursor.execute("""
            SELECT id, title, quadrant, status, completed_at, related_company_id,
                   description, due_date, created_at
            FROM tasks WHERE id = ? AND status = 'completed'
        """, (task_id,))

        task_data = cursor.fetchone()
        if not task_data:
            conn.close()
            return create_response(None, "任务不存在或未完成", 404)

        # 创建历史记录表（如果不存在）
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS task_history (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                quadrant INTEGER NOT NULL,
                description TEXT,
                related_company_id TEXT,
                due_date TEXT,
                created_at TEXT NOT NULL,
                completed_at TEXT NOT NULL,
                archived_at TEXT NOT NULL
            )
        """)

        # 将任务数据插入历史记录表
        archived_at = datetime.now().isoformat()
        cursor.execute("""
            INSERT INTO task_history
            (id, title, quadrant, description, related_company_id, due_date,
             created_at, completed_at, archived_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            task_data[0],  # id
            task_data[1],  # title
            task_data[2],  # quadrant
            task_data[6],  # description
            task_data[5],  # related_company_id
            task_data[7],  # due_date
            task_data[8],  # created_at
            task_data[4],  # completed_at
            archived_at    # archived_at
        ))

        # 从主任务表中删除已归档的任务
        cursor.execute("DELETE FROM tasks WHERE id = ?", (task_id,))

        conn.commit()
        conn.close()

        return create_response({
            'task_id': task_id,
            'archived_at': archived_at
        }, "任务已成功归档")

    except Exception as e:
        return create_response(None, f"任务归档失败: {str(e)}", 500)

@app.route('/api/tasks/<task_id>', methods=['DELETE'])
def delete_task(task_id):
    """永久删除指定的任务"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 首先检查任务是否存在
        cursor.execute("SELECT title FROM tasks WHERE id = ?", (task_id,))
        task_data = cursor.fetchone()

        if not task_data:
            conn.close()
            return create_response(None, "任务不存在", 404)

        # 删除任务
        cursor.execute("DELETE FROM tasks WHERE id = ?", (task_id,))

        conn.commit()
        conn.close()

        return create_response({
            'task_id': task_id,
            'deleted_title': task_data[0]
        }, "任务已成功删除")

    except Exception as e:
        return create_response(None, f"删除任务失败: {str(e)}", 500)

# --- 协定存款业务模块API接口 ---

@app.route('/api/modules/deposit-services/generate', methods=['POST'])
def generate_deposit_agreement():
    """生成协定存款合同API - 完整实现版本"""
    try:
        from docx import Document
        from docx.enum.text import WD_COLOR_INDEX

        # 获取请求参数
        data = request.get_json()
        company_id = data.get('company_id')
        deposit_amount = data.get('deposit_amount', 1000)  # 默认1000万元

        if not company_id:
            return create_response(None, "缺少必需参数: company_id", 400)

        # 获取客户数据
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        cursor.execute("""
            SELECT id, company_name, company_short_name, bank_account_number,
                   unified_social_credit_code, legal_representative, registered_address
            FROM companies WHERE id = ?
        """, (company_id,))

        company_data = cursor.fetchone()
        if not company_data:
            conn.close()
            return create_response(None, f"未找到企业数据: {company_id}", 404)

        # 转换为字典格式
        company_info = {
            'id': company_data[0],
            'company_name': company_data[1],
            'company_short_name': company_data[2],
            'bank_account_number': company_data[3],
            'unified_social_credit_code': company_data[4],
            'legal_representative': company_data[5],
            'registered_address': company_data[6]
        }

        conn.close()

        # 获取用户输入的业务参数
        user_params = {}
        try:
            conn = sqlite3.connect(DATABASE_PATH)
            cursor = conn.cursor()
            cursor.execute("""
                SELECT
                    bank_account_number,
                    deposit_amount,
                    deposit_amount_chinese,
                    notification_period
                FROM deposit_business_params
                WHERE company_id = ?
            """, (company_info['id'],))

            result = cursor.fetchone()
            if result:
                user_params = {
                    'bank_account_number': result[0] or company_info['bank_account_number'],
                    'deposit_amount': result[1],
                    'deposit_amount_chinese': result[2],
                    'notification_period': result[3] or '5个工作日'
                }
            conn.close()
        except Exception as e:
            print(f"⚠️ 获取用户业务参数失败: {e}")
            user_params = {}

        # 生成动态内容
        now = datetime.now()
        next_year = now.replace(year=now.year + 1)

        # 准备完整的数据字典 - 基于第三步确认的字段映射
        complete_data = {
            # 核心企业信息
            'company_name': company_info['company_name'],
            'company_short_name': company_info['company_short_name'],
            'bank_account_number': user_params.get('bank_account_number', company_info['bank_account_number']),

            # 日期信息
            'current_date': f"{now.year}年{now.month}月{now.day}日",
            'next_year_date': f"{next_year.year}年{next_year.month}月{next_year.day}日",
            'year': str(now.year),

            # 业务参数（用户输入优先，否则使用默认值）
            'deposit_amount_chinese': user_params.get('deposit_amount_chinese', '壹仟万'),
            'notification_period': user_params.get('notification_period', '5个工作日')
        }

        # 调试信息：确认数据完整性
        print(f"📋 协定存款合同数据准备:")
        print(f"  - 公司名称: {complete_data['company_name']}")
        print(f"  - 公司简称: {complete_data['company_short_name']}")
        print(f"  - 银行账号: {complete_data['bank_account_number']}")
        print(f"  - 存款额度: {complete_data['deposit_amount_chinese']}")
        print(f"  - 通知期限: {complete_data['notification_period']}")
        print(f"  - 合同开始日期: {now.year}年{now.month}月{now.day}日")
        print(f"  - 合同结束日期: {next_year.year}年{next_year.month}月{next_year.day}日")

        # 按照MD文件标准实现Word文档格式保留替换
        def replace_text_preserve_format(paragraph, old_text, new_text):
            """在段落中替换文本，完全保持原始格式 - 严格按照MD文件标准"""
            if old_text not in paragraph.text:
                return False

            # 方法1：尝试在单个run中替换
            for run in paragraph.runs:
                if old_text in run.text:
                    # 🔑 关键：只修改run.text，保持run.font等所有格式属性
                    run.text = run.text.replace(old_text, new_text)
                    # 🎨 只添加黄色高亮标记，不改变任何其他格式
                    run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                    print(f"    ✅ 单run替换成功: '{old_text}' → '{new_text}'")
                    return True

            # 方法2：处理跨run的文本（如果单个run替换失败）
            full_text = paragraph.text
            if old_text in full_text:
                print(f"    🔄 尝试跨run替换: '{old_text}' → '{new_text}'")
                # 清空所有run的文本
                for run in paragraph.runs:
                    run.text = ""

                # 在第一个run中设置替换后的完整文本
                if paragraph.runs:
                    paragraph.runs[0].text = full_text.replace(old_text, new_text)
                    paragraph.runs[0].font.highlight_color = WD_COLOR_INDEX.YELLOW
                    print(f"    ✅ 跨run替换成功")
                    return True

            return False

        def batch_replace_preserve_format(doc, replacements):
            """批量替换文档中的多个占位符，保持格式 - 严格按照MD文件标准"""
            replacement_count = 0
            found_placeholders = []
            missed_placeholders = []

            print(f"🔍 开始协定存款合同字段替换...")
            print(f"📋 待替换字段数量: {len(replacements)}")

            # 处理段落中的文本
            for i, paragraph in enumerate(doc.paragraphs):
                if paragraph.text.strip():
                    for old_text, new_text in replacements.items():
                        if old_text in paragraph.text:
                            print(f"📄 段落 {i+1} 发现占位符: '{old_text}'")
                            if replace_text_preserve_format(paragraph, old_text, str(new_text)):
                                replacement_count += 1
                                found_placeholders.append(old_text)

            # 处理表格中的文本
            for table_idx, table in enumerate(doc.tables):
                for row_idx, row in enumerate(table.rows):
                    for cell_idx, cell in enumerate(row.cells):
                        for paragraph in cell.paragraphs:
                            if paragraph.text.strip():
                                for old_text, new_text in replacements.items():
                                    if old_text in paragraph.text:
                                        print(f"📊 表格 {table_idx+1} 发现占位符: '{old_text}'")
                                        if replace_text_preserve_format(paragraph, old_text, str(new_text)):
                                            replacement_count += 1
                                            found_placeholders.append(old_text)

            # 检查未找到的占位符
            for old_text in replacements.keys():
                if old_text not in found_placeholders:
                    missed_placeholders.append(old_text)

            print(f"📊 字段替换统计:")
            print(f"  ✅ 成功替换: {replacement_count} 个字段")
            print(f"  🎯 找到的占位符: {len(set(found_placeholders))} 个")
            print(f"  ⚠️ 未找到的占位符: {len(missed_placeholders)} 个")

            if missed_placeholders:
                print(f"❌ 未找到的占位符列表:")
                for placeholder in missed_placeholders:
                    print(f"  - '{placeholder}'")

            return replacement_count

        # 智能处理通知期限字段
        notification_number = complete_data['notification_period']
        # 提取数字部分
        import re
        number_match = re.search(r'\d+', notification_number)
        notification_num = number_match.group() if number_match else '5'

        # 准备替换映射 - 基于第三步确认的精确占位符分析
        replacements = {
            # ✅ 核心业务字段（双花括号格式） - 4个字段
            '{{company_short_name}}': f"{complete_data['company_short_name']}协定",  # 生成完整合同编号
            '{{company_name}}': complete_data['company_name'],
            '{{bank_account_number}}': complete_data['bank_account_number'],
            '{{bank_account_number}}_': complete_data['bank_account_number'],  # 不包含下划线

            # ✅ 日期字段（空格敏感匹配） - 2个字段
            '     年    月    日': f"  {now.year}   年  {now.month}  月  {now.day}  日",    # 5+4+4空格格式
            '    年    月    日': f"    {next_year.year}年   {next_year.month} 月  {next_year.day}  日",  # 4+4+4空格格式

            # ✅ 业务参数字段（完整文本匹配） - 3个字段
            '伍拾           万': complete_data['deposit_amount_chinese'],  # 11个空格替换
            '【】个工作日内': f"【{notification_num}】个工作日内",  # 方括号内填数字
        }

        # ⚠️ 保持原样的字段（3个签字日期字段）- 不在replacements中，保持原样
        # '　年　月　日' - 生效日期，用户手动填写
        # '　年 月　日' - 甲方签字日期
        # '年　月　日' - 乙方签字日期

        # 调试信息：显示所有替换映射
        print(f"🔄 准备执行的字段替换映射:")
        for i, (old_text, new_text) in enumerate(replacements.items(), 1):
            print(f"  {i}. '{old_text}' → '{new_text}'")

        # 加载模板文档
        template_path = BASE_DIR / "templates" / "deposit_services" / "协定存款合同_template.docx"
        if not template_path.exists():
            return create_response(None, f"模板文件不存在: {template_path}", 404)

        doc = Document(template_path)

        # 执行格式保留替换
        replacement_count = batch_replace_preserve_format(doc, replacements)

        # 保存生成的文档 - 修复：使用标准output路径
        module_name = "deposit_services"
        company_name = company_info['company_name']
        output_dir = BASE_DIR / "output" / module_name / company_name
        output_dir.mkdir(parents=True, exist_ok=True)

        timestamp = now.strftime("%Y%m%d_%H%M%S")
        output_filename = f"{company_info['company_short_name']}_协定存款合同_{timestamp}.docx"
        output_path = output_dir / output_filename

        doc.save(output_path)

        # 返回处理结果
        summary = {
            'company_name': company_info['company_name'],
            'company_short_name': company_info['company_short_name'],
            'total_replacements': replacement_count,
            'output_path': str(output_path),
            'file_size': output_path.stat().st_size,
            'filename': output_filename,
            'download_url': f"/api/modules/deposit-services/download-generated/{output_filename}?company_name={company_info['company_name']}",
            'output_directory': str(output_dir)
        }

        return create_response(summary, "协定存款合同生成成功")

    except Exception as e:
        import traceback
        print(f"❌ 生成协定存款合同失败: {str(e)}")
        print(f"📋 错误详情: {traceback.format_exc()}")
        return create_response(None, f"生成失败: {str(e)}", 500)


@app.route('/api/modules/deposit-services/download-generated/<filename>', methods=['GET'])
def download_generated_deposit_file(filename):
    """下载生成的协定存款合同文件"""
    try:
        company_name = request.args.get('company_name')
        if not company_name:
            return create_response(None, "缺少company_name参数", 400)

        # 修复：在标准output目录下查找文件
        module_name = "deposit_services"
        file_path = BASE_DIR / "output" / module_name / company_name / filename

        print(f"🔍 查找下载文件: {file_path}")
        print(f"📁 文件是否存在: {file_path.exists()}")

        if not file_path.exists():
            # 如果标准路径不存在，尝试在旧的test_output目录中查找（向后兼容）
            alt_file_path = BASE_DIR / "test_output" / filename
            print(f"🔍 尝试旧路径（向后兼容）: {alt_file_path}")

            if alt_file_path.exists():
                file_path = alt_file_path
            else:
                return create_response(None, f"文件不存在: {filename}", 404)

        return send_file(file_path, as_attachment=True, download_name=filename)

    except Exception as e:
        import traceback
        print(f"❌ 下载文件失败: {str(e)}")
        print(f"📋 错误详情: {traceback.format_exc()}")
        return create_response(None, f"下载失败: {str(e)}", 500)

@app.route('/api/modules/deposit-services/download-template', methods=['GET'])
def download_deposit_template():
    """下载单个协定存款模板文件"""
    try:
        filename = request.args.get('filename')
        if not filename:
            return create_response(None, "缺少filename参数", 400)

        template_dir = BASE_DIR / "templates" / "deposit_services"
        file_path = template_dir / filename

        if not file_path.exists():
            return create_response(None, f"文件不存在: {filename}", 404)

        return send_from_directory(template_dir, filename, as_attachment=True)

    except Exception as e:
        return create_response(None, f"下载失败: {str(e)}", 500)

@app.route('/api/modules/deposit-services/download-all', methods=['GET'])
def download_all_deposit_templates():
    """下载所有协定存款模板文件（打包为zip）"""
    try:
        import zipfile
        import tempfile

        template_dir = BASE_DIR / "templates" / "deposit_services"

        if not template_dir.exists():
            return create_response(None, "模板目录不存在", 404)

        # 创建临时zip文件
        with tempfile.NamedTemporaryFile(delete=False, suffix='.zip') as tmp_file:
            with zipfile.ZipFile(tmp_file.name, 'w', zipfile.ZIP_DEFLATED) as zipf:
                for file_path in template_dir.glob('*'):
                    if file_path.is_file():
                        zipf.write(file_path, file_path.name)

            # 返回zip文件
            return send_from_directory(
                Path(tmp_file.name).parent,
                Path(tmp_file.name).name,
                as_attachment=True,
                download_name='协定存款模板文件.zip'
            )

    except Exception as e:
        return create_response(None, f"打包下载失败: {str(e)}", 500)

# =====================================================
# 协定存款业务参数管理API
# =====================================================

@app.route('/api/modules/deposit-services/business-params/<company_id>', methods=['GET'])
def get_deposit_business_params(company_id):
    """获取企业的协定存款业务参数"""
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()

        # 查询业务参数
        cursor.execute("""
            SELECT
                bank_account_number,
                deposit_amount,
                deposit_amount_chinese,
                notification_period
            FROM deposit_business_params
            WHERE company_id = ?
        """, (company_id,))

        result = cursor.fetchone()
        conn.close()

        if result:
            data = {
                'bank_account_number': result[0],
                'deposit_amount': result[1],
                'deposit_amount_chinese': result[2],
                'notification_period': result[3]
            }
            return create_response(data, "业务参数获取成功")
        else:
            return create_response({}, "未找到业务参数")

    except Exception as e:
        return create_response(None, f"获取业务参数失败: {str(e)}", 500)

@app.route('/api/modules/deposit-services/business-params', methods=['POST'])
def save_deposit_business_params():
    """保存企业的协定存款业务参数"""
    try:
        data = request.get_json()
        company_id = data.get('company_id')
        field_name = data.get('field_name')
        field_value = data.get('field_value')

        if not company_id or not field_name:
            return create_response(None, "缺少必要参数", 400)

        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()

        # 检查记录是否存在
        cursor.execute("SELECT id FROM deposit_business_params WHERE company_id = ?", (company_id,))
        existing = cursor.fetchone()

        if existing:
            # 更新现有记录
            update_sql = f"UPDATE deposit_business_params SET {field_name} = ?, updated_at = CURRENT_TIMESTAMP WHERE company_id = ?"
            cursor.execute(update_sql, (field_value, company_id))
        else:
            # 创建新记录
            import uuid
            record_id = str(uuid.uuid4())
            cursor.execute("""
                INSERT INTO deposit_business_params (id, company_id, {})
                VALUES (?, ?, ?)
            """.format(field_name), (record_id, company_id, field_value))

        conn.commit()
        conn.close()

        return create_response(None, "业务参数保存成功")

    except Exception as e:
        return create_response(None, f"保存业务参数失败: {str(e)}", 500)

@app.route('/api/documents/generate_deposit_document', methods=['POST'])
def generate_deposit_document():
    """生成协定存款文档API - 对标其他模块，返回JSON响应"""
    try:
        data = request.get_json()
        company_name = data.get('company_name')
        document_type = data.get('document_type')

        if not company_name:
            return create_response(None, "缺少公司名称", 400)

        if not document_type:
            return create_response(None, "缺少文档类型", 400)

        print(f"📄 [协定存款] 开始生成文档: {document_type} for {company_name}")

        # 生成单个文档
        generated_files = generate_deposit_documents_unified(company_name, [document_type])

        if generated_files:
            # 使用标准路径格式
            module_name = "deposit_services"
            absolute_output_path = os.path.abspath(f"output/{module_name}/{company_name}")

            print(f"🎉 [协定存款] 文档生成成功！")
            print(f"📊 [协定存款] 生成文件数: {len(generated_files)}")
            print(f"📁 [协定存款] 输出路径: {absolute_output_path}")

            return create_response({
                "generated_files": generated_files,
                "output_path": absolute_output_path,
                "file_count": len(generated_files),
                "module_name": module_name,
                "company_name": company_name
            }, f"协定存款文档生成成功，共生成{len(generated_files)}个文件")
        else:
            return create_response(None, "文档生成失败", 500)

    except Exception as e:
        print(f"❌ [协定存款] 生成文档失败: {str(e)}")
        print(f"📋 错误详情: {traceback.format_exc()}")
        # 添加更详细的错误信息
        import traceback
        error_details = traceback.format_exc()
        print(f"📋 [协定存款] 完整错误堆栈: {error_details}")
        return create_response(None, f"生成文档失败: {str(e)}", 500)

def get_company_by_name(company_name):
    """根据公司名称获取公司信息 - 协定存款模块专用"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        cursor.execute("""
            SELECT id, company_name, company_short_name, bank_account_number,
                   unified_social_credit_code, legal_representative, registered_address,
                   business_scope, legal_rep_phone, registered_capital
            FROM companies WHERE company_name = ?
        """, (company_name,))

        company_data = cursor.fetchone()
        conn.close()

        if not company_data:
            print(f"❌ [协定存款] 未找到公司: {company_name}")
            return None

        # 转换为字典格式
        company_info = {
            'id': company_data[0],
            'company_name': company_data[1],
            'company_short_name': company_data[2],
            'bank_account_number': company_data[3],
            'unified_social_credit_code': company_data[4],
            'legal_representative': company_data[5],
            'registered_address': company_data[6],
            'business_scope': company_data[7],
            'legal_rep_phone': company_data[8],
            'registered_capital': company_data[9]
        }

        print(f"✅ [协定存款] 成功获取公司信息: {company_name}")
        return company_info

    except Exception as e:
        print(f"❌ [协定存款] 获取公司信息失败: {str(e)}")
        return None

def generate_deposit_documents_unified(company_name, document_types=None):
    """统一的协定存款文档生成函数 - 对标其他模块"""
    try:
        from pathlib import Path
        import shutil

        print(f"📄 [协定存款] 开始生成文档，公司: {company_name}")

        # 如果没有指定文档类型，生成所有文档
        if document_types is None:
            document_types = ['deposit-agreement', 'business-application', 'authorization-letter']

        # 获取公司信息（用于协定存款协议的数据替换）
        company_info = get_company_by_name(company_name)
        if not company_info:
            print(f"❌ [协定存款] 未找到公司: {company_name}")
            return []

        # 创建输出目录
        module_name = "deposit_services"
        output_dir = Path(f"output/{module_name}/{company_name}")
        output_dir.mkdir(parents=True, exist_ok=True)

        print(f"📁 [协定存款] 输出目录: {output_dir}")

        generated_files = []

        for document_type in document_types:
            try:
                if document_type == 'deposit-agreement':
                    # 协定存款协议需要数据替换
                    filename = generate_deposit_agreement_with_data_unified(company_info, output_dir)
                elif document_type == 'business-application':
                    # 一般业务申请书直接复制
                    filename = generate_static_deposit_document(company_name, output_dir, '一般业务申请书.pdf')
                elif document_type == 'authorization-letter':
                    # 授权书直接复制
                    filename = generate_static_deposit_document(company_name, output_dir, '授权书.pdf')
                else:
                    print(f"❌ [协定存款] 不支持的文档类型: {document_type}")
                    continue

                if filename:
                    generated_files.append(filename)
                    print(f"✅ [协定存款] 成功生成: {filename}")
                else:
                    print(f"❌ [协定存款] 生成失败: {document_type}")

            except Exception as e:
                print(f"❌ [协定存款] 生成 {document_type} 失败: {str(e)}")
                continue

        print(f"📊 [协定存款] 处理完成，成功生成 {len(generated_files)} 个文件")
        return generated_files

    except Exception as e:
        print(f"❌ [协定存款] 文档生成失败: {str(e)}")
        return []

def generate_static_document(company_name, document_type, template_filename):
    """生成静态文档（直接复制模板）"""
    try:
        from pathlib import Path
        import shutil

        # 模板路径
        template_path = Path(f"templates/deposit_services/{template_filename}")
        if not template_path.exists():
            return create_response(None, f"模板文件不存在: {template_filename}", 404)

        # 创建输出目录 - 修复：使用标准路径格式
        module_name = "deposit_services"
        output_dir = Path(f"output/{module_name}/{company_name}")
        output_dir.mkdir(parents=True, exist_ok=True)

        # 输出文件路径
        file_extension = template_path.suffix
        document_display_name = {
            'business-application': '一般业务申请书',
            'authorization-letter': '授权书'
        }.get(document_type, document_type)

        output_filename = f"{company_name}_{document_display_name}{file_extension}"
        output_path = output_dir / output_filename

        # 复制文件
        shutil.copy2(str(template_path), str(output_path))

        print(f"✅ [协定存款] {document_display_name}生成成功: {output_path}")

        # 返回文件
        return send_file(str(output_path), as_attachment=True, download_name=output_filename)

    except Exception as e:
        print(f"❌ [协定存款] 生成{document_display_name}失败: {str(e)}")
        raise e

def generate_deposit_agreement_with_data_unified(company_info, output_dir):
    """生成协定存款协议（数据替换版本）"""
    try:
        from docx import Document
        from docx.enum.text import WD_COLOR_INDEX
        from pathlib import Path

        print(f"📄 [协定存款] 开始生成协议，公司: {company_info.get('company_name', 'Unknown')}")

        # 模板路径
        template_path = Path("templates/deposit_services/协定存款合同_template.docx")
        if not template_path.exists():
            print(f"❌ [协定存款] 协议模板文件不存在: {template_path}")
            return None

        print(f"✅ [协定存款] 模板文件存在: {template_path}")

        # 输出文件路径
        output_filename = f"{company_info['company_name']}_协定存款协议.docx"
        output_path = output_dir / output_filename

        print(f"📁 [协定存款] 输出路径: {output_path}")

        # 加载模板文档
        doc = Document(str(template_path))
        print(f"✅ [协定存款] 模板文档加载成功")

        # 准备替换数据 - 修复：处理None值
        def safe_str(value):
            """安全转换为字符串，处理None值"""
            if value is None:
                return ''
            return str(value).strip()

        replacements = {
            '{{公司名称}}': safe_str(company_info.get('company_name')),
            '{{统一社会信用代码}}': safe_str(company_info.get('unified_social_credit_code')),
            '{{法定代表人}}': safe_str(company_info.get('legal_representative')),
            '{{注册地址}}': safe_str(company_info.get('registered_address')),
            '{{法人联系电话}}': safe_str(company_info.get('legal_rep_phone')),
            '{{注册资本}}': safe_str(company_info.get('registered_capital')),
            '{{银行账号}}': safe_str(company_info.get('bank_account_number')),
            '{{经营范围}}': safe_str(company_info.get('business_scope'))
        }

        print(f"📋 [协定存款] 准备替换数据:")
        for placeholder, value in replacements.items():
            status = "✅ 有数据" if value else "⚠️ 空值"
            print(f"  {placeholder}: {value[:50]}{'...' if len(value) > 50 else ''} ({status})")

        # 执行替换 - 遵循MD文档第6.1节"Word模板格式保留替换模式"
        replacement_count = 0

        for paragraph in doc.paragraphs:
            for run in paragraph.runs:
                # 处理普通占位符
                for placeholder, value in replacements.items():
                    if placeholder in run.text:
                        run.text = run.text.replace(placeholder, value)
                        replacement_count += 1

        # 处理表格中的替换
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    for paragraph in cell.paragraphs:
                        for run in paragraph.runs:
                            # 处理普通占位符
                            for placeholder, value in replacements.items():
                                if placeholder in run.text:
                                    run.text = run.text.replace(placeholder, value)
                                    replacement_count += 1

        # 保存文档
        doc.save(str(output_path))

        print(f"✅ [协定存款] 协议生成成功: {output_path}, 替换次数: {replacement_count}")
        return output_filename

    except Exception as e:
        print(f"❌ [协定存款] 生成协议失败: {str(e)}")
        return None

def generate_static_deposit_document(company_name, output_dir, template_filename):
    """生成静态协定存款文档（直接复制模板）- 统一函数"""
    try:
        import shutil
        from pathlib import Path

        # 模板路径
        template_path = Path(f"templates/deposit_services/{template_filename}")
        if not template_path.exists():
            print(f"❌ [协定存款] 模板文件不存在: {template_path}")
            return None

        # 输出文件路径
        file_extension = template_path.suffix
        document_display_name = template_filename.replace('.pdf', '').replace('.docx', '')
        output_filename = f"{company_name}_{document_display_name}{file_extension}"
        output_path = output_dir / output_filename

        # 复制文件
        shutil.copy2(str(template_path), str(output_path))

        print(f"✅ [协定存款] {document_display_name}生成成功: {output_path}")
        return output_filename

    except Exception as e:
        print(f"❌ [协定存款] 生成静态文档失败: {str(e)}")
        return None

# --- 【银企直联】模块专属API接口 ---
@app.route('/api/modules/yingqi-zhilian/generate', methods=['POST'])
def generate_yingqi_zhilian():
    """【银企直联】模块文档生成API"""
    try:
        # 获取请求数据
        request_data = request.get_json()
        if not request_data:
            return create_response(None, "请求数据不能为空", 400)

        company_name = request_data.get('company_name')
        if not company_name:
            return create_response(None, "公司名称不能为空", 400)

        print(f"🏦 [银企直联] 开始生成文档，公司: {company_name}")

        # 获取公司数据
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 添加调试信息：查看数据库中的所有公司
        cursor.execute("SELECT company_name FROM companies")
        all_companies = cursor.fetchall()
        print(f"🔍 [银企直联调试] 数据库中的所有公司: {[c[0] for c in all_companies]}")

        cursor.execute("SELECT * FROM companies WHERE company_name = ?", (company_name,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            print(f"❌ [银企直联调试] 未找到公司数据: {company_name}")
            return create_response(None, f"未找到公司数据: {company_name}", 404)

        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))

        print(f"✅ [银企直联调试] 找到公司数据: {company_dict.get('company_name', 'N/A')}")
        print(f"📊 [银企直联调试] 公司数据字段: {list(company_dict.keys())}")

        # 准备完整数据
        complete_data = prepare_yingqi_zhilian_data(company_dict, conn)

        # 处理模板并生成文档
        output_files = process_yingqi_zhilian_templates(complete_data)

        conn.close()

        if output_files:
            # 修复路径格式：使用绝对路径和正确的模块名称
            module_name = "yingqi_zhilian"
            absolute_output_path = os.path.abspath(f"output/{module_name}/{company_name}")

            print(f"🎉 [银企直联] 文档生成成功！")
            print(f"📊 [银企直联] 生成文件数: {len(output_files)}")
            print(f"📁 [银企直联] 输出路径: {absolute_output_path}")

            return create_response({
                "generated_files": output_files,
                "output_path": absolute_output_path,
                "file_count": len(output_files),
                "module_name": module_name,
                "company_name": company_name
            }, f"银企直联文档生成成功，共生成{len(output_files)}个文件")
        else:
            return create_response(None, "文档生成失败", 500)

    except Exception as e:
        print(f"❌ [银企直联] 文档生成失败: {e}")
        return create_response(None, f"文档生成失败: {str(e)}", 500)

# --- 【客户评级】模块专属API接口 ---
@app.route('/api/modules/client-rating/details', methods=['GET'])
def get_client_rating_details():
    """获取客户评级详情"""
    try:
        company_id = request.args.get('company_id')
        if not company_id:
            return create_response(None, "缺少必要参数: company_id", 400)
        
        print(f"📊 [客户评级] 获取详情: company_id={company_id}")
        
        # 从数据库获取公司信息
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM companies WHERE id = ?", (company_id,))
        company_data = cursor.fetchone()
        
        if not company_data:
            conn.close()
            return create_response(None, "未找到指定的公司", 404)
        
        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))
        conn.close()
        
        # 构造返回数据，包含模板需要的5个字段
        response_data = {
            'company_info': {
                'company_name': company_dict.get('company_name', ''),
                'main_business_category': company_dict.get('main_business_category', ''),
                'rating_model_type': company_dict.get('rating_model_type', ''),
                'audit_info_text': company_dict.get('audit_info_text', ''),
                'audit_compliance_text': company_dict.get('audit_compliance_text', '')
            },
            'audit_records': [],  # 审计记录，可以后续扩展
            'template_fields': {
                'company_name': company_dict.get('company_name', ''),
                'main_business_category': company_dict.get('main_business_category', ''),
                'rating_model_type': company_dict.get('rating_model_type', ''),
                'audit_info_text': company_dict.get('audit_info_text', ''),
                'audit_compliance_text': company_dict.get('audit_compliance_text', '')
            }
        }
        
        return create_response(response_data, "获取客户评级详情成功")
        
    except Exception as e:
        print(f"❌ [客户评级] 获取详情失败: {e}")
        return create_response(None, f"获取数据失败: {str(e)}", 500)

@app.route('/api/modules/client-rating/generate-report', methods=['POST'])
def generate_client_rating_report():
    """生成客户评级报告"""
    try:
        from docx import Document
        from docx.enum.text import WD_COLOR_INDEX
        
        data = request.get_json()
        
        # 验证必填字段
        required_fields = ['company_id', 'company_name', 'main_business_category', 'rating_model_type']
        for field in required_fields:
            if not data.get(field):
                return create_response(None, f"缺少必填字段: {field}", 400)
        
        print(f"📄 [客户评级] 生成报告: {data['company_name']}")
        
        # 查找模板文件
        template_dir = BASE_DIR / "templates" / "client_rating"
        template_file = template_dir / "信用评级申报核查表_template.docx"
        if not template_file.exists():
            # 尝试备用模板名称
            template_file = template_dir / "信用评级申报核查表.docx"
            if not template_file.exists():
                return create_response(None, "模板文件不存在", 500)
        
        # 打开模板文档
        doc = Document(str(template_file))
        
        # 准备替换数据
        replacements = {
            '{{company_name}}': data.get('company_name', ''),
            '{{main_business_category}}': data.get('main_business_category', ''),
            '{{rating_model_type}}': data.get('rating_model_type', ''),
            '{{audit_info_text}}': data.get('audit_info_text', ''),
            '{{audit_compliance_text}}': data.get('audit_compliance_text', '')
        }
        
        # 替换文档中的占位符
        for paragraph in doc.paragraphs:
            for key, value in replacements.items():
                if key in paragraph.text:
                    # 保持格式的替换
                    for run in paragraph.runs:
                        if key in run.text:
                            run.text = run.text.replace(key, value)
                            # 标黄处理（根据MD文档要求）
                            run.font.highlight_color = WD_COLOR_INDEX.YELLOW
        
        # 处理表格中的占位符
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    for paragraph in cell.paragraphs:
                        for key, value in replacements.items():
                            if key in paragraph.text:
                                for run in paragraph.runs:
                                    if key in run.text:
                                        run.text = run.text.replace(key, value)
                                        run.font.highlight_color = WD_COLOR_INDEX.YELLOW
        
        # 生成输出文件
        output_dir = BASE_DIR / "output" / "client_rating" / data['company_name']
        output_dir.mkdir(parents=True, exist_ok=True)
        
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        output_filename = f"{data['company_name']}_评级报告_{timestamp}.docx"
        output_path = output_dir / output_filename
        
        # 保存文档
        doc.save(str(output_path))
        
        # 更新数据库中的信息
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        update_query = """
            UPDATE companies 
            SET main_business_category = ?,
                rating_model_type = ?,
                audit_info_text = ?,
                audit_compliance_text = ?
            WHERE id = ?
        """
        
        cursor.execute(update_query, (
            data.get('main_business_category'),
            data.get('rating_model_type'),
            data.get('audit_info_text'),
            data.get('audit_compliance_text'),
            data['company_id']
        ))
        
        conn.commit()
        conn.close()
        
        print(f"✅ [客户评级] 报告生成成功: {output_filename}")
        
        return create_response({
            'filename': output_filename,
            'path': str(output_path),
            'download_url': f'/api/modules/client-rating/download/{output_filename}?company_name={data["company_name"]}'
        }, "评级报告生成成功")
        
    except Exception as e:
        print(f"❌ [客户评级] 生成报告失败: {e}")
        return create_response(None, f"生成报告失败: {str(e)}", 500)

@app.route('/api/modules/client-rating/download/<filename>', methods=['GET'])
def download_client_rating_report(filename):
    """下载客户评级报告"""
    try:
        company_name = request.args.get('company_name')
        if not company_name:
            return create_response(None, "缺少公司名称参数", 400)

        file_path = BASE_DIR / "output" / "client_rating" / company_name / filename

        if not file_path.exists():
            return create_response(None, "文件不存在", 404)

        print(f"📥 [客户评级] 下载文件: {filename}")
        return send_file(str(file_path), as_attachment=True, download_name=filename)

    except Exception as e:
        print(f"❌ [客户评级] 下载失败: {e}")
        return create_response(None, f"下载失败: {str(e)}", 500)

# --- 【额度重检】模块专属API接口 ---
@app.route('/api/modules/quota-review/details', methods=['GET'])
def get_quota_review_details():
    """获取额度重检详情"""
    try:
        company_id = request.args.get('company_id')
        if not company_id:
            return create_response(None, "缺少必要参数: company_id", 400)

        print(f"🔍 [额度重检] 获取详情: company_id={company_id}")

        # 从数据库获取公司信息
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM companies WHERE id = ?", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, "未找到指定的公司", 404)

        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))
        conn.close()

        # 构造返回数据（基本信息）
        response_data = {
            'company_info': {
                'company_name': company_dict.get('company_name', ''),
                'credit_code': company_dict.get('credit_code', ''),
                'establishment_date': company_dict.get('establishment_date', ''),
                'registered_capital': company_dict.get('registered_capital', '')
            }
        }

        return create_response(response_data, "获取额度重检详情成功")

    except Exception as e:
        print(f"❌ [额度重检] 获取详情失败: {e}")
        return create_response(None, f"获取数据失败: {str(e)}", 500)

@app.route('/api/modules/quota-review/generate', methods=['POST'])
def generate_quota_review_report():
    """生成额度重检报告（预留接口）"""
    try:
        data = request.get_json()

        # 验证必填字段
        if not data.get('company_id'):
            return create_response(None, "缺少必填字段: company_id", 400)

        print(f"📄 [额度重检] 生成报告请求: company_id={data['company_id']}")

        # 目前返回开发中提示
        return create_response(None, "额度重检报告生成功能正在开发中", 501)

    except Exception as e:
        print(f"❌ [额度重检] 生成报告失败: {e}")
        return create_response(None, f"生成报告失败: {str(e)}", 500)

# --- 【产品准入】模块专属API接口 ---
@app.route('/api/modules/product-admission/details', methods=['GET'])
def get_product_admission_details():
    """获取产品准入详情"""
    try:
        company_id = request.args.get('company_id')
        if not company_id:
            return create_response(None, "缺少必要参数: company_id", 400)

        print(f"🎯 [产品准入] 获取详情: company_id={company_id}")

        # 从数据库获取公司信息
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM companies WHERE id = ?", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, "未找到指定的公司", 404)

        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))
        conn.close()

        # 构造返回数据（基本信息）
        response_data = {
            'company_info': {
                'company_name': company_dict.get('company_name', ''),
                'credit_code': company_dict.get('credit_code', ''),
                'establishment_date': company_dict.get('establishment_date', ''),
                'registered_capital': company_dict.get('registered_capital', '')
            }
        }

        return create_response(response_data, "获取产品准入详情成功")

    except Exception as e:
        print(f"❌ [产品准入] 获取详情失败: {e}")
        return create_response(None, f"获取数据失败: {str(e)}", 500)

@app.route('/api/modules/product-admission/generate', methods=['POST'])
def generate_product_admission_report():
    """生成产品准入报告（预留接口）"""
    try:
        data = request.get_json()

        # 验证必填字段
        if not data.get('company_id'):
            return create_response(None, "缺少必填字段: company_id", 400)

        print(f"📄 [产品准入] 生成报告请求: company_id={data['company_id']}")

        # 目前返回开发中提示
        return create_response(None, "产品准入报告生成功能正在开发中", 501)

    except Exception as e:
        print(f"❌ [产品准入] 生成报告失败: {e}")
        return create_response(None, f"生成报告失败: {str(e)}", 500)

# --- 【合同支用】模块专属API接口 ---
@app.route('/api/modules/contract-disbursement/generate', methods=['POST'])
def generate_contract_disbursement():
    """【合同支用】模块文档生成API"""
    try:
        # 获取请求数据
        request_data = request.get_json()
        if not request_data:
            return create_response(None, "请求数据不能为空", 400)
        
        company_name = request_data.get('company_name')
        if not company_name:
            return create_response(None, "公司名称不能为空", 400)
        
        print(f"📄 [合同支用] 开始生成文档，公司: {company_name}")
        
        # 获取公司数据
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("SELECT * FROM companies WHERE company_name = ?", (company_name,))
        company_data = cursor.fetchone()
        
        if not company_data:
            conn.close()
            print(f"❌ [合同支用] 未找到公司数据: {company_name}")
            return create_response(None, f"未找到公司数据: {company_name}", 404)
        
        # 获取字段名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))
        
        print(f"✅ [合同支用] 找到公司数据: {company_dict.get('company_name', 'N/A')}")
        
        # 准备完整数据
        complete_data = prepare_contract_disbursement_data(company_dict, conn)
        
        # 处理模板并生成文档
        output_files = process_contract_disbursement_templates(complete_data)
        
        conn.close()
        
        if output_files:
            # 使用绝对路径和正确的模块名称
            module_name = "contract_disbursement"
            absolute_output_path = os.path.abspath(f"output/{module_name}/{company_name}")
            
            print(f"🎉 [合同支用] 文档生成成功！")
            print(f"📊 [合同支用] 生成文件数: {len(output_files)}")
            print(f"📁 [合同支用] 输出路径: {absolute_output_path}")
            
            return create_response({
                "generated_files": output_files,
                "output_path": absolute_output_path,
                "file_count": len(output_files),
                "module_name": module_name,
                "company_name": company_name
            }, f"合同支用文档生成成功，共生成{len(output_files)}个文件")
        else:
            return create_response(None, "文档生成失败", 500)
    
    except Exception as e:
        print(f"❌ [合同支用] 文档生成失败: {e}")
        return create_response(None, f"文档生成失败: {str(e)}", 500)

# 合同支用模块的数据处理函数
def prepare_contract_disbursement_data(company_data, conn):
    """准备合同支用模块的完整数据"""
    print(f"📊 [数据准备] 开始准备合同支用数据...")
    print(f"📊 [数据准备] 输入公司数据: {company_data.get('company_name', 'N/A')}")
    
    # 获取合同支用业务数据
    business_data = get_contract_disbursement_business_data(company_data)
    
    # 合并数据：优先保留原始公司数据，只补充业务数据
    complete_data = company_data.copy()
    
    # 只添加不存在的业务字段，不覆盖公司核心信息
    for key, value in business_data.items():
        if key not in complete_data or complete_data[key] is None or complete_data[key] == '':
            complete_data[key] = value
    
    print(f"📊 [数据准备] 数据准备完成，总字段数: {len(complete_data)}")
    return complete_data

def get_contract_disbursement_business_data(company_data=None):
    """获取合同支用业务数据"""
    current_date = datetime.now()
    
    # 基础业务数据
    business_data = {
        # 日期信息 - 修复占位符替换不完整问题
        'current_date': current_date.strftime('%Y年%m月%d日'),
        'current_year': current_date.strftime('%Y'),
        'current_month': current_date.strftime('%m'),
        'current_day': current_date.strftime('%d'),
        'signature_date': current_date.strftime('%Y年%m月%d日'),
        'approval_date': current_date.strftime('%Y年%m月%d日'),
        
        # 申请日期字段 - 修复信贷业务申请书日期占位符问题
        'application_year': current_date.strftime('%Y'),
        'application_month': current_date.strftime('%m'),
        'application_day': current_date.strftime('%d'),
        
        # 信贷业务申请书必需字段
        'organization_code_suffix': '统一社会信用代码',
        'company_establish_date': '2020年01月15日',
        'finance_supervisor_name': '财务主管',
        'finance_contact_phone': '028-12345678',
        'financial_data_1': '5000',  # 总资产（万元）
        'financial_data_2': '3000',  # 净资产（万元）
        'loan_term_description': '12个月',
        
        # 合同支用特有字段
        'loan_purpose': '用于日常经营周转',
        'contract_type': '流动资金贷款合同',
        'contract_number': f'HTU{current_date.strftime("%Y%m%d")}001',
        'loan_product_type': '流动资金贷款',
        'loan_term_months': 12,
        'interest_rate': 4.35,
        'guarantee_method': '信用担保',
        
        # 金额相关 - 用户未填写时保持空白，不自动填充默认值
        'contract_amount': '',
        'contract_amount_in_wan': '',
        'contract_amount_chinese': '',  # 用户填写后自动生成大写
        'total_credit_limit': '',
        'single_loan_amount': '',
        'current_disbursement_amount': '',
        
        # 期限相关
        'credit_start_date': current_date.strftime('%Y-%m-%d'),
        'credit_end_date': (current_date.replace(year=current_date.year + 1)).strftime('%Y-%m-%d'),
        
        # 其他业务字段
        'agreement_number': f'XY{current_date.strftime("%Y%m%d")}001',
        'bank_name': '建设银行',
        'currency_name': '人民币',
        'loan_term_display': '12个月'
    }
    
    # 如果有公司数据，补充银行账号等字段 - 修复银行账号字段缺失问题
    if company_data:
        # 使用完整公司名称而非简称 - 修复公司名称使用简称问题
        company_name = company_data.get('company_name', '')
        business_data['company_full_name'] = company_name
        
        # 条件落实情况表需要的公司名称拆分字段
        # 例如："成都中科卓尔智能科技集团有限公司" -> "成都" + "中科卓尔" + "智能科技集团有限公司"  
        if company_name:
            # 简单的城市提取（如果公司名以城市名开头）
            cities = ['成都', '北京', '上海', '深圳', '广州', '杭州', '南京', '武汉', '重庆', '西安']
            city_found = None
            for city in cities:
                if company_name.startswith(city):
                    city_found = city
                    break
            
            if city_found:
                business_data['company_address_city'] = city_found
                remaining_name = company_name[len(city_found):]
                # 尝试分离简称和后缀
                if '有限公司' in remaining_name:
                    parts = remaining_name.split('有限公司')
                    business_data['company_short_name'] = parts[0]
                    business_data['company_name_suffix'] = '有限公司' + ''.join(parts[1:])
                elif '科技' in remaining_name:
                    # 如果包含科技，以科技为分界点
                    tech_index = remaining_name.find('科技')
                    business_data['company_short_name'] = remaining_name[:tech_index + 2]  # 包含'科技'
                    business_data['company_name_suffix'] = remaining_name[tech_index + 2:]
                else:
                    business_data['company_short_name'] = remaining_name
                    business_data['company_name_suffix'] = ''
            else:
                # 如果没有找到城市，使用完整公司名称
                business_data['company_address_city'] = ''
                business_data['company_short_name'] = company_name
                business_data['company_name_suffix'] = ''
        
        # 银行账号字段
        bank_account = company_data.get('bank_account_number', '')
        business_data['disbursement_account'] = bank_account  # 贷款发放账户（匹配模板字段名）
        business_data['repayment_account'] = bank_account  # 资金回笼账户
    
    return business_data

def process_contract_disbursement_templates(data):
    """处理合同支用模板文件"""
    from pathlib import Path
    
    # 模板目录
    template_dir = Path("templates/contract_disbursement")
    if not template_dir.exists():
        print(f"❌ [合同支用] 模板目录不存在: {template_dir}")
        return []
    
    # 输出目录
    company_name = data['company_name']
    module_name = "contract_disbursement"
    output_dir = Path(f"output/{module_name}/{company_name}")
    output_dir.mkdir(parents=True, exist_ok=True)
    
    print(f"📁 [合同支用] 输出目录: {output_dir}")
    
    # 查找占位符版本模板文件
    template_files = []
    for pattern in ['*_占位符版本.docx', '*_占位符版本.xlsx', '*_占位符版本.xlsm']:
        template_files.extend(template_dir.glob(pattern))
    
    print(f"📄 [合同支用] 找到 {len(template_files)} 个模板文件")
    
    generated_files = []
    
    for template_path in template_files:
        try:
            # 生成输出文件名（去掉_占位符版本后缀）
            output_filename = template_path.name.replace('_占位符版本', '')
            output_path = output_dir / output_filename
            
            print(f"🔄 [合同支用] 处理: {template_path.name}")
            
            # 根据文件类型处理
            if template_path.suffix == '.docx':
                process_contract_disbursement_docx(template_path, output_path, data)
            elif template_path.suffix in ['.xlsx', '.xlsm']:
                process_contract_disbursement_xlsx(template_path, output_path, data)
            
            generated_files.append(output_filename)
            print(f"✅ [合同支用] 成功生成: {output_filename}")
            
        except Exception as e:
            print(f"❌ [合同支用] 处理模板失败 {template_path.name}: {e}")
    
    print(f"📊 [合同支用] 处理完成，成功生成 {len(generated_files)} 个文件")
    return generated_files

def process_contract_disbursement_docx(template_path, output_path, data):
    """处理Word模板"""
    from docx import Document
    
    doc = Document(template_path)
    
    # 处理段落
    for paragraph in doc.paragraphs:
        for run in paragraph.runs:
            text = run.text
            # 替换占位符
            for key, value in data.items():
                placeholder = f"{{{{{key}}}}}"
                if placeholder in text:
                    text = text.replace(placeholder, str(value) if value is not None else "")
            run.text = text
    
    # 处理表格
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        text = run.text
                        for key, value in data.items():
                            placeholder = f"{{{{{key}}}}}"
                            if placeholder in text:
                                text = text.replace(placeholder, str(value) if value is not None else "")
                        run.text = text
    
    doc.save(output_path)

def process_contract_disbursement_xlsx(template_path, output_path, data):
    """处理Excel模板"""
    import openpyxl
    
    workbook = openpyxl.load_workbook(template_path, keep_vba=True if template_path.suffix == '.xlsm' else False)
    
    for sheet_name in workbook.sheetnames:
        sheet = workbook[sheet_name]
        for row in sheet.iter_rows():
            for cell in row:
                if cell.value and isinstance(cell.value, str):
                    text = cell.value
                    for key, value in data.items():
                        placeholder = f"{{{{{key}}}}}"
                        if placeholder in text:
                            text = text.replace(placeholder, str(value) if value is not None else "")
                    cell.value = text
    
    workbook.save(output_path)









# 银企直联模块的数据处理函数
def prepare_yingqi_zhilian_data(company_data, conn):
    """准备银企直联模块的完整数据 - 增强调试版本"""
    print(f"📊 [数据准备] 开始准备银企直联数据...")
    print(f"📊 [数据准备] 输入公司数据: {company_data.get('company_name', 'N/A')}")

    # 获取银企直联业务数据
    business_data = get_yingqi_zhilian_business_data(company_data)

    # 合并数据：优先保留原始公司数据，只补充业务数据
    complete_data = company_data.copy()

    # 只添加不存在的业务字段，不覆盖公司核心信息
    for key, value in business_data.items():
        if key not in complete_data or complete_data[key] is None or complete_data[key] == '':
            complete_data[key] = value

    # 验证关键字段
    key_fields = ['company_name', 'company_short_name', 'unified_social_credit_code', 'legal_representative', 'registered_address']
    print(f"📊 [数据准备] 验证关键字段:")
    for field in key_fields:
        value = complete_data.get(field, 'N/A')
        print(f"   - {field}: {value}")

    print(f"📊 [数据准备] 数据准备完成，总字段数: {len(complete_data)}")
    return complete_data

def get_yingqi_zhilian_business_data(company_data=None):
    """获取银企直联业务数据"""
    current_date = datetime.now()

    # 基础业务数据
    business_data = {
        # 日期信息
        'application_date': current_date.strftime('%Y年%m月%d日'),

        # 银企直联特有字段
        'annual_fee': '100,000元/年',

        # 业务描述字段（用于模板填充）
        'company_description_1': '国家高新技术企业、省级"专精特新"企业，是在中科院光电',
        'company_description_2': '所科技',
        'company_description_3': '成果转化支持下成立的',
        'company_type': '硬科技',
        'company_background': '公司。创始人杨伟博士曾承担国家02专项（光刻机镜头研发）、载人航天工程等多个国家重大项目。公司由中银',
        'investor_info': '国际领投的',
        'financing_info': 'A+轮上亿元股权融资即将完成，并已将我行设为基本户、代发薪行及本轮融资的唯一收款账户，是我',
        'bank_relationship_1': '行核心',
        'bank_relationship_2': '战略客户。',
        'business_need_1': '公司即将获得A+轮融资款，后续将产生',
        'fund_scale': '较大',
        'business_need_2': '的资金结算需求，同时为未来',
        'investment_plan': '预计',
        'investment_amount': '总投资2亿元的',
        'investment_project': '固投项目',
        'payment_scenario': '进行供应商付款等场景，',
        'service_name': '开通银企直',
        'service_purpose': '联是提升其资金管理效率、巩固我行主办行地位的必要手段。',
        'to_be_filled': ''
    }

    return business_data

def process_interest_calculation_template(template_path, output_path, data):
    """处理付息通知书Word模板 - 增强版支持分段数据表格插入"""
    from docx import Document
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.shared import Pt
    from docx.oxml.ns import qn
    
    try:
        doc = Document(template_path)
        
        # 获取分段数据用于特殊处理
        segments = data.get('segments', [])
        participants_data = data.get('participants_data', [])
        
        print(f"🔧 [付息通知书] 开始处理模板，分段数据: {len(segments)} 条")
        print(f"🔍 [参与行调试] 参与行数据: {participants_data}")
        if segments:
            print(f"🔍 [分段调试] 第一个分段数据: {segments[0]}")
        else:
            print(f"🔍 [分段调试] 分段数据为空")
        
        # 处理段落中的占位符
        for paragraph in doc.paragraphs:
            for run in paragraph.runs:
                text = run.text
                # 替换一般占位符
                for key, value in data.items():
                    if key not in ['segments', 'participants_data']:  # 分段数据单独处理
                        placeholder = f"{{{{{key}}}}}"
                        if placeholder in text:
                            text = text.replace(placeholder, str(value) if value is not None else "")
                run.text = text
        
        # 【新增功能】在"划至我行"后插入利息计算明细表格
        success = insert_interest_calculation_table_after_text(doc, segments, participants_data)
        if success:
            print(f"✅ [付息通知书] 成功在'划至我行'后插入利息计算表格")
        
        # 移除或替换模板中已有的分段数据表格
        tables_to_remove = []
        for i, table in enumerate(doc.tables):
            table_text = ""
            for row in table.rows:
                for cell in row.cells:
                    table_text += cell.text + " "
            
            # 检查是否为分段数据相关的表格
            if any(placeholder in table_text for placeholder in ['{{segment_start_date}}', '{{segment_end_date}}', 'segment']):
                print(f"🗑️ 发现旧的分段数据表格，将移除")
                tables_to_remove.append(table)
            else:
                # 处理普通表格的占位符
                for row_idx, row in enumerate(table.rows):
                    for cell_idx, cell in enumerate(row.cells):
                        for paragraph in cell.paragraphs:
                            for run in paragraph.runs:
                                text = run.text
                                for key, value in data.items():
                                    if key not in ['segments', 'participants_data']:  # 分段数据已单独处理
                                        placeholder = f"{{{{{key}}}}}"
                                        if placeholder in text:
                                            text = text.replace(placeholder, str(value) if value is not None else "")
                                run.text = text
        
        # 移除旧的分段数据表格
        for table in tables_to_remove:
            table._element.getparent().remove(table._element)
        
        # 保存文档
        doc.save(output_path)
        print(f"✅ [付息通知书] 成功生成: {output_path}")
        print(f"✅ [付息通知书] 分段数据已正确替换: {len(segments)} 个分段")
        return True
        
    except Exception as e:
        print(f"❌ [付息通知书] 处理模板失败: {e}")
        import traceback
        traceback.print_exc()
        return False

def insert_interest_calculation_table_after_text(doc, segments, participants_data, insert_after_text="划至我行"):
    """在Word文档的指定文本后插入利息计算明细表格"""
    try:
        print(f"🔍 查找插入位置：'{insert_after_text}'")
        
        # 查找包含"划至我行"的段落
        target_paragraph = None
        for para in doc.paragraphs:
            if insert_after_text in para.text:
                target_paragraph = para
                print(f"✅ 找到目标段落: {para.text}")
                break
        
        if not target_paragraph:
            print(f"❌ 未找到包含'{insert_after_text}'的段落")
            return False
        
        # 在目标段落后添加空行
        new_paragraph = doc.add_paragraph()
        target_paragraph._element.addnext(new_paragraph._element)
        
        # 先创建表格（表格应该在参与行小计之前）
        if segments:
            # 表格列数：9列（段起、段止、天数、段本金、年利率、段息(未取整)、段息、LPR日期、LPR值）
            table = doc.add_table(rows=1, cols=9)
            # 设置表格样式 - 添加边框
            table.style = 'Table Grid'
            
            # 设置表头
            header_cells = table.rows[0].cells
            headers = ['段起', '段止', '天数', '段本金', '年利率', '段息(未取整)', '段息', 'LPR日期', 'LPR值']
            
            for i, header_text in enumerate(headers):
                header_cells[i].text = header_text
                # 设置表头样式（加粗）
                for paragraph in header_cells[i].paragraphs:
                    for run in paragraph.runs:
                        run.bold = True
                        # 暂时禁用字体设置避免错误
                        # run.font.name = '宋体'  # 设置中文字体
                        # run.font.size = Pt(10.5)  # 设置字体大小与Word默认一致
                        # run._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
            
            # 添加数据行
            for i, segment in enumerate(segments):
                row_cells = table.add_row().cells
                
                print(f"🔍 [表格调试] 分段 {i+1} 原始数据: {segment}")
                
                # 格式化数据
                start_date = segment.get('start', '')
                end_date = segment.get('end', '')
                days = segment.get('days', 0)
                principal = segment.get('principal', 0)
                annual_rate = segment.get('annual_rate', 0)
                interest_unrounded = segment.get('interest_unrounded', segment.get('interest', 0))
                interest = segment.get('interest', 0)
                lpr_date = segment.get('lpr_date', '')
                lpr_value = segment.get('lpr_value', 0)
                
                print(f"🔍 [表格调试] 分段 {i+1} 格式化后: start={start_date}, end={end_date}, days={days}, principal={principal}, rate={annual_rate}, lpr_date={lpr_date}, lpr_value={lpr_value}")
                
                # 按照前端格式填充数据
                row_data = [
                    start_date,
                    end_date,
                    str(days),
                    f"¥{principal:,.2f}",
                    f"{annual_rate * 100:.4f}%" if isinstance(annual_rate, (int, float)) else str(annual_rate),
                    f"{interest_unrounded:.6f}",  # 段息(未取整)：纯数字，不加货币符号
                    f"¥{interest:,.2f}",
                    lpr_date,
                    f"{lpr_value * 100:.2f}%" if isinstance(lpr_value, (int, float)) and lpr_value <= 1 else str(lpr_value)
                ]
                
                for i, data in enumerate(row_data):
                    row_cells[i].text = data
                    # TODO: 字体设置导致表格数据无法显示，暂时禁用
                    # # 设置数据行字体样式（设置字体前需要确保有run）
                    # for paragraph in row_cells[i].paragraphs:
                    #     if paragraph.runs:
                    #         for run in paragraph.runs:
                    #             run.font.name = '宋体'  # 设置中文字体
                    #             run.font.size = Pt(10.5)  # 设置字体大小与Word默认一致
                    #             run._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
                    #     else:
                    #         # 如果没有run，创建一个
                    #         run = paragraph.add_run()
                    #         run.font.name = '宋体'
                    #         run.font.size = Pt(10.5)
            
            # 将表格移动到正确位置
            new_paragraph._element.addnext(table._element)
            
            print(f"✅ 成功插入利息计算表格，共 {len(segments)} 行数据")
        else:
            print("⚠️ 没有分段数据，跳过表格创建")
        
        # 用户要求：不显示参与行小计
        print("✅ 表格插入完成，跳过参与行小计显示")
            
        return True
            
    except Exception as e:
        print(f"❌ 插入利息计算表格失败: {e}")
        import traceback
        traceback.print_exc()
        return False

def process_yingqi_zhilian_templates(data):
    """处理银企直联模板文件"""

    # 模板目录
    template_dir = Path("templates/yingqi_zhilian")

    # 输出目录
    company_name = data['company_name']
    module_name = "yingqi_zhilian"  # 银企直联模块
    output_dir = Path(f"output/{module_name}/{company_name}")
    output_dir.mkdir(parents=True, exist_ok=True)

    print(f"📁 [银企直联路径设置] 输出目录: {output_dir}")
    print(f"📁 [银企直联路径设置] 绝对路径: {output_dir.absolute()}")

    # 查找模板文件
    template_files = []
    for pattern in ['*_template.docx', '*_template.xlsx', '*_template.xlsm']:
        template_files.extend(template_dir.glob(pattern))

    print(f"📄 [银企直联模板处理] 找到 {len(template_files)} 个模板文件")

    generated_files = []

    print(f"📋 [银企直联模板处理] 开始处理 {len(template_files)} 个模板文件")

    # 处理每个模板文件
    for template_path in template_files:
        # 生成输出文件名（去掉_template后缀）
        output_filename = template_path.name.replace('_template', '')
        output_path = output_dir / output_filename

        print(f"🔄 [银企直联模板处理] 处理: {template_path.name} -> {output_filename}")

        # 填充模板
        if fill_yingqi_zhilian_template(template_path, output_path, data):
            generated_files.append(output_filename)
            print(f"✅ [银企直联模板处理] 成功生成: {output_filename}")
        else:
            print(f"❌ [银企直联模板处理] 生成失败: {output_filename}")

    print(f"📊 [银企直联模板处理] 处理完成，成功生成 {len(generated_files)} 个文件")
    return generated_files

def fill_yingqi_zhilian_template(template_path, output_path, data):
    """填充银企直联模板文件 - 修复版本：增加详细错误处理"""
    try:
        print(f"🔄 [银企直联文档生成] 开始处理模板: {template_path.name}")
        print(f"📁 [银企直联文档生成] 输出路径: {output_path}")

        if template_path.suffix.lower() == '.docx':
            result = fill_yingqi_zhilian_docx(template_path, output_path, data)
            print(f"📄 [银企直联文档生成] Word文档处理结果: {result}")
            return result
        elif template_path.suffix.lower() in ['.xlsx', '.xlsm']:
            result = fill_yingqi_zhilian_xlsx(template_path, output_path, data)
            print(f"📊 [银企直联文档生成] Excel文档处理结果: {result}")
            return result
        else:
            print(f"❌ [银企直联文档生成] 不支持的文件类型: {template_path.suffix}")
            return False
    except Exception as e:
        print(f"❌ [银企直联文档生成] 处理模板失败: {template_path.name}, 错误: {e}")
        return False

def fill_yingqi_zhilian_docx(template_path, output_path, data):
    """填充银企直联Word模板 - 修复版本：增加详细错误处理"""
    try:
        from docx import Document

        print(f"📄 [银企直联Word处理] 加载模板: {template_path}")
        # 加载模板
        doc = Document(template_path)

        replacement_count = 0

        # 处理段落中的占位符
        print(f"📄 [银企直联Word处理] 处理段落...")
        for paragraph in doc.paragraphs:
            for run in paragraph.runs:
                original_text = run.text
                new_text = replace_yingqi_zhilian_placeholders(run.text, data)
                if new_text != original_text:
                    replacement_count += 1
                run.text = new_text

        # 处理表格中的占位符
        print(f"📄 [银企直联Word处理] 处理表格...")
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    for paragraph in cell.paragraphs:
                        for run in paragraph.runs:
                            original_text = run.text
                            new_text = replace_yingqi_zhilian_placeholders(run.text, data)
                            if new_text != original_text:
                                replacement_count += 1
                            run.text = new_text

        # 保存文档
        print(f"📄 [银企直联Word处理] 保存文档到: {output_path}")
        doc.save(output_path)

        print(f"✅ [银企直联Word处理] 成功处理，替换次数: {replacement_count}")
        return True
    except ImportError as e:
        print(f"❌ [银企直联Word处理] 缺少python-docx库: {e}")
        return False
    except Exception as e:
        print(f"❌ [银企直联Word处理] 处理失败: {e}")
        return False

def fill_yingqi_zhilian_xlsx(template_path, output_path, data):
    """填充银企直联Excel模板 - 修复版本：增加详细错误处理"""
    try:
        import openpyxl

        print(f"📊 [银企直联Excel处理] 加载模板: {template_path}")
        # 加载模板
        workbook = openpyxl.load_workbook(template_path)

        replacement_count = 0

        # 处理所有工作表
        print(f"📊 [银企直联Excel处理] 处理工作表: {workbook.sheetnames}")
        for sheet_name in workbook.sheetnames:
            sheet = workbook[sheet_name]

            for row in sheet.iter_rows():
                for cell in row:
                    if cell.value is not None:
                        original_value = str(cell.value)
                        new_value = replace_yingqi_zhilian_placeholders(original_value, data)
                        if new_value != original_value:
                            replacement_count += 1
                        cell.value = new_value

        # 保存工作簿
        print(f"📊 [银企直联Excel处理] 保存工作簿到: {output_path}")
        workbook.save(output_path)

        print(f"✅ [银企直联Excel处理] 成功处理，替换次数: {replacement_count}")
        return True
    except ImportError as e:
        print(f"❌ [银企直联Excel处理] 缺少openpyxl库: {e}")
        return False
    except Exception as e:
        print(f"❌ [银企直联Excel处理] 处理失败: {e}")
        return False

def replace_yingqi_zhilian_placeholders(text, data):
    """替换银企直联模板中的占位符 - 增强调试版本"""
    if not text or not isinstance(text, str):
        return text

    # 银企直联占位符映射
    placeholders = {
        '{{company_name}}': data.get('company_name', ''),
        '{{company_short_name}}': data.get('company_short_name', ''),  # 添加公司简称
        '{{unified_social_credit_code}}': data.get('unified_social_credit_code', ''),  # 添加统一社会信用代码
        '{{registered_address}}': data.get('registered_address', ''),
        '{{legal_representative}}': data.get('legal_representative', ''),
        '{{application_date}}': data.get('application_date', ''),
        '{{annual_fee}}': data.get('annual_fee', ''),
        '{{to_be_filled}}': data.get('to_be_filled', ''),
        '{{company_description_1}}': data.get('company_description_1', ''),
        '{{company_description_2}}': data.get('company_description_2', ''),
        '{{company_description_3}}': data.get('company_description_3', ''),
        '{{company_type}}': data.get('company_type', ''),
        '{{company_background}}': data.get('company_background', ''),
        '{{investor_info}}': data.get('investor_info', ''),
        '{{financing_info}}': data.get('financing_info', ''),
        '{{bank_relationship_1}}': data.get('bank_relationship_1', ''),
        '{{bank_relationship_2}}': data.get('bank_relationship_2', ''),
        '{{business_need_1}}': data.get('business_need_1', ''),
        '{{fund_scale}}': data.get('fund_scale', ''),
        '{{business_need_2}}': data.get('business_need_2', ''),
        '{{investment_plan}}': data.get('investment_plan', ''),
        '{{investment_amount}}': data.get('investment_amount', ''),
        '{{investment_project}}': data.get('investment_project', ''),
        '{{payment_scenario}}': data.get('payment_scenario', ''),
        '{{service_name}}': data.get('service_name', ''),
        '{{service_purpose}}': data.get('service_purpose', '')
    }

    # 执行替换并记录调试信息
    result = text
    replacements_made = []

    for placeholder, value in placeholders.items():
        if placeholder in result:
            old_result = result
            result = result.replace(placeholder, str(value))
            if old_result != result:
                replacements_made.append(f"{placeholder} -> {value}")

    # 如果有替换发生，记录调试信息
    if replacements_made:
        print(f"🔄 [占位符替换] 在文本中进行了 {len(replacements_made)} 次替换:")
        for replacement in replacements_made:
            print(f"   - {replacement}")

    return result

# --- 任务管理优化功能 ---

def init_task_management_optimization():
    """初始化任务管理优化功能"""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 创建已完成任务归档表
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS completed_tasks_archive (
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
        )
    ''')

    # 为现有tasks表添加归档状态字段（如果不存在）
    try:
        cursor.execute('ALTER TABLE tasks ADD COLUMN is_archived INTEGER DEFAULT 0')
    except sqlite3.OperationalError:
        # 字段已存在，忽略错误
        pass

    conn.commit()
    conn.close()
    print("✅ 任务管理优化功能初始化完成")

def archive_completed_tasks():
    """归档已完成的任务（第二天自动执行）"""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 获取昨天及之前完成的任务
    yesterday = (datetime.now() - timedelta(days=1)).date()

    cursor.execute('''
        SELECT id, title, quadrant, related_company_id, details, due_date, created_at, completed_at
        FROM tasks
        WHERE status = 'completed'
        AND is_archived = 0
        AND DATE(completed_at) <= ?
    ''', (yesterday,))

    completed_tasks = cursor.fetchall()

    if completed_tasks:
        # 将已完成任务移动到归档表
        for task in completed_tasks:
            task_id, title, quadrant, company_id, details, due_date, created_at, completed_at = task
            completion_day = datetime.fromisoformat(completed_at).date()

            # 插入到归档表
            archive_id = str(uuid.uuid4())
            cursor.execute('''
                INSERT INTO completed_tasks_archive
                (id, original_task_id, title, quadrant, related_company_id, details,
                 due_date, created_at, completed_at, completion_day)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (archive_id, task_id, title, quadrant, company_id, details,
                  due_date, created_at, completed_at, completion_day))

            # 标记原任务为已归档
            cursor.execute('UPDATE tasks SET is_archived = 1 WHERE id = ?', (task_id,))

        conn.commit()
        print(f"✅ 已归档 {len(completed_tasks)} 个已完成任务")
    else:
        print("📝 没有需要归档的已完成任务")

    conn.close()

@app.route('/api/tasks/archive-completed', methods=['POST'])
def api_archive_completed_tasks():
    """手动触发归档已完成任务的API"""
    try:
        archive_completed_tasks()
        return create_response(None, "已完成任务归档成功")
    except Exception as e:
        return create_response(None, f"归档失败: {str(e)}", 500)

@app.route('/api/tasks/history', methods=['GET'])
def get_task_history():
    """获取历史任务API"""
    try:
        # 获取查询参数
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        quadrant = request.args.get('quadrant')

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 构建查询条件
        where_conditions = []
        params = []

        if start_date:
            where_conditions.append('completion_day >= ?')
            params.append(start_date)

        if end_date:
            where_conditions.append('completion_day <= ?')
            params.append(end_date)

        if quadrant:
            where_conditions.append('quadrant = ?')
            params.append(int(quadrant))

        where_clause = ' AND '.join(where_conditions) if where_conditions else '1=1'

        # 查询历史任务
        query = f'''
            SELECT id, title, quadrant, completion_day, completed_at, details,
                   (SELECT company_name FROM companies WHERE id = related_company_id) as company_name
            FROM completed_tasks_archive
            WHERE {where_clause}
            ORDER BY completion_day DESC, completed_at DESC
        '''

        cursor.execute(query, params)
        tasks = cursor.fetchall()

        # 转换为字典格式
        task_list = []
        for task in tasks:
            task_list.append({
                'id': task[0],
                'title': task[1],
                'quadrant': task[2],
                'completion_day': task[3],
                'completed_at': task[4],
                'details': task[5],
                'company_name': task[6]
            })

        conn.close()
        return create_response(task_list, f"获取历史任务成功，共 {len(task_list)} 条记录")

    except Exception as e:
        return create_response(None, f"获取历史任务失败: {str(e)}", 500)

@app.route('/api/tasks/statistics', methods=['GET'])
def get_task_statistics():
    """获取任务统计数据API"""
    try:
        # 获取查询参数
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 构建日期条件
        date_condition = '1=1'
        params = []

        if start_date and end_date:
            date_condition = 'completion_day BETWEEN ? AND ?'
            params = [start_date, end_date]
        elif start_date:
            date_condition = 'completion_day >= ?'
            params = [start_date]
        elif end_date:
            date_condition = 'completion_day <= ?'
            params = [end_date]

        # 按日期统计完成任务数量
        cursor.execute(f'''
            SELECT completion_day, COUNT(*) as task_count
            FROM completed_tasks_archive
            WHERE {date_condition}
            GROUP BY completion_day
            ORDER BY completion_day DESC
        ''', params)

        daily_stats = [{'date': row[0], 'count': row[1]} for row in cursor.fetchall()]

        # 按象限统计
        cursor.execute(f'''
            SELECT quadrant, COUNT(*) as task_count
            FROM completed_tasks_archive
            WHERE {date_condition}
            GROUP BY quadrant
            ORDER BY quadrant
        ''', params)

        quadrant_stats = [{'quadrant': row[0], 'count': row[1]} for row in cursor.fetchall()]

        # 总体统计
        cursor.execute(f'''
            SELECT
                COUNT(*) as total_tasks,
                AVG(CASE WHEN quadrant = 1 THEN 1.0 ELSE 0.0 END) * 100 as urgent_important_ratio,
                COUNT(DISTINCT completion_day) as active_days
            FROM completed_tasks_archive
            WHERE {date_condition}
        ''', params)

        overall_stats = cursor.fetchone()

        conn.close()

        statistics = {
            'daily_stats': daily_stats,
            'quadrant_stats': quadrant_stats,
            'overall_stats': {
                'total_tasks': overall_stats[0],
                'urgent_important_ratio': round(overall_stats[1], 2) if overall_stats[1] else 0,
                'active_days': overall_stats[2]
            }
        }

        return create_response(statistics, "获取任务统计成功")

    except Exception as e:
        return create_response(None, f"获取任务统计失败: {str(e)}", 500)

# --- 批量导入功能 ---
def validate_unified_social_credit_code(code):
    """验证统一社会信用代码格式"""
    if not code or len(str(code).strip()) != 18:
        return False
    # 简单格式验证：18位字母数字组合
    pattern = r'^[0-9A-HJ-NPQRTUWXY]{2}[0-9]{6}[0-9A-HJ-NPQRTUWXY]{10}$'
    return bool(re.match(pattern, str(code).strip().upper()))

def validate_phone_number(phone):
    """验证电话号码格式"""
    if not phone:
        return True  # 允许空值
    phone_str = str(phone).strip()
    # 验证11位手机号码
    pattern = r'^1[3-9]\d{9}$'
    return bool(re.match(pattern, phone_str))

def validate_date_format(date_str):
    """验证日期格式 YYYY-MM-DD"""
    if not date_str:
        return True  # 允许空值
    try:
        datetime.strptime(str(date_str).strip(), '%Y-%m-%d')
        return True
    except ValueError:
        return False

def process_excel_data(file_path):
    """处理Excel文件数据"""
    try:
        # 读取Excel文件的"数据录入"工作表
        df = pd.read_excel(file_path, sheet_name='数据录入')

        # 字段映射：Excel列名 -> 数据库字段名
        field_mapping = {
            '企业名称': 'company_name',
            '统一社会信用代码': 'unified_social_credit_code',
            '企业简称': 'company_short_name',
            '法定代表人': 'legal_representative',
            '注册地址': 'registered_address',
            '注册资本(万元)': 'registered_capital',
            '经营范围': 'business_scope',
            '行业分类': 'industry_category',
            '法人联系电话': 'legal_rep_phone',
            '财务联系电话': 'finance_contact_phone',
            '财务主管姓名': 'finance_supervisor_name',
            '银行账户号码': 'bank_account_number',
            '总资产(万元)': 'financial_data_1',
            '净资产(万元)': 'financial_data_2',
            '贷款用途': 'loan_purpose',
            '合同金额(万元)': 'contract_amount',
            '贷款期限(月)': 'loan_term_months',
            '担保人姓名': 'guarantor_name',
            '担保人地址': 'guarantor_address',
            '总授信额度(万元)': 'total_credit_limit',
            '单笔贷款金额(万元)': 'single_loan_amount',
            '当前支用金额(万元)': 'current_disbursement_amount',
            '业务描述': 'business_description',
            '组织机构代码后缀': 'organization_code_suffix',
            '授信开始日期': 'credit_start_date',
            '授信结束日期': 'credit_end_date',
            '存款基点调整': 'deposit_basis_points'
        }

        # 必填字段
        required_fields = ['企业名称', '统一社会信用代码', '法定代表人', '注册地址']

        processed_data = []
        errors = []

        for index, row in df.iterrows():
            # 跳过空行
            if pd.isna(row['企业名称']) and pd.isna(row['统一社会信用代码']):
                continue

            row_data = {}
            row_errors = []

            # 验证必填字段
            for field in required_fields:
                if pd.isna(row[field]) or str(row[field]).strip() == '':
                    row_errors.append(f"第{index+2}行：{field}为必填字段")

            # 处理所有字段
            for excel_col, db_field in field_mapping.items():
                value = row[excel_col] if excel_col in row and not pd.isna(row[excel_col]) else None

                if value is not None:
                    value = str(value).strip()
                    if value == '':
                        value = None

                # 特殊验证
                if db_field == 'unified_social_credit_code' and value:
                    if not validate_unified_social_credit_code(value):
                        row_errors.append(f"第{index+2}行：统一社会信用代码格式不正确")

                if db_field in ['legal_rep_phone', 'finance_contact_phone'] and value:
                    if not validate_phone_number(value):
                        row_errors.append(f"第{index+2}行：{excel_col}格式不正确")

                if db_field in ['credit_start_date', 'credit_end_date'] and value:
                    if not validate_date_format(value):
                        row_errors.append(f"第{index+2}行：{excel_col}日期格式不正确，应为YYYY-MM-DD")

                row_data[db_field] = value

            if row_errors:
                errors.extend(row_errors)
            else:
                # 添加系统字段
                row_data['id'] = str(uuid.uuid4())
                row_data['created_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                row_data['updated_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                processed_data.append(row_data)

        return processed_data, errors

    except Exception as e:
        return [], [f"Excel文件处理错误: {str(e)}"]

@app.route('/api/companies/batch-import', methods=['POST'])
def batch_import_companies():
    """批量导入企业数据API"""
    try:
        # 检查是否有文件上传
        if 'file' not in request.files:
            return create_response(None, "没有上传文件", 400)

        file = request.files['file']
        if file.filename == '':
            return create_response(None, "没有选择文件", 400)

        # 检查文件类型
        if not file.filename.lower().endswith(('.xlsx', '.xls')):
            return create_response(None, "只支持Excel文件格式(.xlsx, .xls)", 400)

        # 保存上传的文件
        filename = secure_filename(file.filename)
        upload_path = BASE_DIR / 'temp' / filename
        upload_path.parent.mkdir(exist_ok=True)
        file.save(str(upload_path))

        try:
            # 处理Excel数据
            processed_data, errors = process_excel_data(str(upload_path))

            if errors:
                return create_response({
                    'errors': errors,
                    'imported_count': 0,
                    'skipped_count': 0
                }, '数据验证失败', 400)

            if not processed_data:
                return create_response({
                    'errors': [],
                    'imported_count': 0,
                    'skipped_count': 0
                }, '没有有效的数据可导入', 400)

            # 连接数据库
            conn = sqlite3.connect(DB_PATH)
            cursor = conn.cursor()

            imported_count = 0
            skipped_count = 0
            error_count = 0
            import_errors = []
            success_list = []
            skip_list = []
            error_list = []

            for row_data in processed_data:
                try:
                    company_name = row_data.get('company_name', '未知企业')

                    # 检查是否已存在相同的统一社会信用代码
                    cursor.execute(
                        "SELECT id FROM companies WHERE unified_social_credit_code = ?",
                        (row_data['unified_social_credit_code'],)
                    )
                    existing = cursor.fetchone()

                    if existing:
                        skipped_count += 1
                        skip_list.append(f"{company_name} (统一社会信用代码已存在)")
                        continue

                    # 构建插入SQL
                    fields = list(row_data.keys())
                    placeholders = ', '.join(['?' for _ in fields])
                    sql = f"INSERT INTO companies ({', '.join(fields)}) VALUES ({placeholders})"

                    cursor.execute(sql, list(row_data.values()))
                    imported_count += 1
                    success_list.append(company_name)

                except Exception as e:
                    error_count += 1
                    error_list.append(f"{company_name}: {str(e)}")

            conn.commit()
            conn.close()

            return create_response({
                'success_count': imported_count,
                'skip_count': skipped_count,
                'error_count': error_count,
                'total_count': len(processed_data),
                'success_list': success_list,
                'skip_list': skip_list,
                'error_list': error_list,
                'errors': import_errors  # 保持向后兼容
            }, f'批量导入完成，成功导入 {imported_count} 条记录')

        finally:
            # 清理临时文件
            if upload_path.exists():
                upload_path.unlink()

    except Exception as e:
        return create_response(None, f"批量导入失败: {str(e)}", 500)

@app.route('/api/companies/download-template', methods=['GET'])
def download_template():
    """下载批量导入模板"""
    try:
        # 首先尝试 .xlsx 文件
        template_path = BASE_DIR / 'templates' / 'contract_disbursement' / '数据库公司信息填充.xlsx'
        if not template_path.exists():
            # 如果不存在，尝试 .xlsm 文件
            template_path = BASE_DIR / 'templates' / 'contract_disbursement' / '数据库公司信息填充.xlsm'

        if not template_path.exists():
            return create_response(None, "模板文件不存在", 404)

        # 根据文件扩展名确定MIME类型
        if template_path.suffix == '.xlsm':
            mimetype = 'application/vnd.ms-excel.sheet.macroEnabled.12'
            download_name = '企业信息批量导入模板.xlsm'
        else:
            mimetype = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            download_name = '企业信息批量导入模板.xlsx'

        return send_file(
            str(template_path),
            as_attachment=True,
            download_name=download_name,
            mimetype=mimetype
        )
    except Exception as e:
        return create_response(None, f"下载模板失败: {str(e)}", 500)

def delete_company(company_id):
    """软删除指定客户 - 遵循MD文档的数据安全保护标准"""
    try:
        from datetime import datetime

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 首先检查客户是否存在且未被删除
        cursor.execute("SELECT company_name FROM companies WHERE id = ? AND is_deleted = 0", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, "客户不存在或已被删除", 404)

        company_name = company_data[0]

        # 获取删除原因（如果提供）
        request_data = request.get_json() or {}
        delete_reason = request_data.get('delete_reason', '用户删除操作')

        # 执行软删除操作
        deleted_at = datetime.now().isoformat()
        cursor.execute("""
            UPDATE companies
            SET is_deleted = 1, deleted_at = ?, delete_reason = ?
            WHERE id = ?
        """, (deleted_at, delete_reason, company_id))

        conn.commit()
        conn.close()

        return create_response({
            'company_id': company_id,
            'deleted_name': company_name,
            'deleted_at': deleted_at
        }, f"客户「{company_name}」已移至回收站")

    except Exception as e:
        # 添加详细的错误日志输出
        import traceback
        error_details = traceback.format_exc()
        print(f"❌ 删除客户失败 - 客户ID: {company_id}")
        print(f"❌ 错误详情: {error_details}")
        return create_response(None, f"删除客户失败: {str(e)}", 500)

def update_company_data(company_id):
    """更新公司数据 - 支持在线编辑功能"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "无效的请求数据", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 允许更新的字段 - 与批量导入模板完全一致，遵循MD文档的安全字段白名单标准
        allowed_fields = [
            # 基本信息字段
            'company_name', 'company_short_name', 'unified_social_credit_code',
            'legal_representative', 'registered_address', 'registered_capital',
            'business_scope', 'industry_category',

            # 联系信息字段
            'legal_rep_phone', 'finance_contact_phone', 'finance_supervisor_name',
            'bank_account_number',

            # 财务信息字段
            'financial_data_1', 'financial_data_2',

            # 贷款信息字段
            'loan_purpose', 'contract_amount', 'loan_term_months',
            'total_credit_limit', 'single_loan_amount',

            # 担保信息字段
            'guarantor_name', 'guarantor_address'
        ]

        # 构建更新SQL
        update_fields = []
        update_values = []

        for field_name, field_value in data.items():
            if field_name in allowed_fields:
                update_fields.append(f"{field_name} = ?")
                update_values.append(field_value)

        if not update_fields:
            conn.close()
            return create_response(None, "没有有效的更新字段", 400)

        update_values.append(company_id)
        sql = f"UPDATE companies SET {', '.join(update_fields)} WHERE id = ?"

        cursor.execute(sql, update_values)

        if cursor.rowcount == 0:
            conn.close()
            return create_response(None, "企业不存在", 404)

        conn.commit()
        conn.close()

        return create_response({'company_id': company_id}, "企业信息更新成功")

    except Exception as e:
        # 添加详细的错误日志输出
        import traceback
        error_details = traceback.format_exc()
        print(f"❌ 更新企业信息失败 - 客户ID: {company_id}")
        print(f"❌ 错误详情: {error_details}")
        return create_response(None, f"更新企业信息失败: {str(e)}", 500)

@app.route('/api/companies/batch-delete', methods=['POST'])
def batch_delete_companies():
    """批量删除客户"""
    try:
        data = request.get_json()
        if not data or 'customer_ids' not in data:
            return create_response(None, "无效的请求数据", 400)

        customer_ids = data['customer_ids']
        if not customer_ids:
            return create_response(None, "客户ID列表不能为空", 400)

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        success_count = 0
        error_count = 0
        success_list = []
        error_list = []

        for customer_id in customer_ids:
            try:
                # 检查客户是否存在
                cursor.execute("SELECT company_name FROM companies WHERE id = ?", (customer_id,))
                company_data = cursor.fetchone()

                if not company_data:
                    error_count += 1
                    error_list.append(f"客户ID {customer_id}: 不存在")
                    continue

                company_name = company_data[0]

                # 执行删除
                cursor.execute("DELETE FROM companies WHERE id = ?", (customer_id,))

                if cursor.rowcount > 0:
                    success_count += 1
                    success_list.append(company_name)
                else:
                    error_count += 1
                    error_list.append(f"{company_name}: 删除失败")

            except Exception as e:
                error_count += 1
                error_list.append(f"客户ID {customer_id}: {str(e)}")

        conn.commit()
        conn.close()

        return create_response({
            'success_count': success_count,
            'error_count': error_count,
            'total_count': len(customer_ids),
            'success_list': success_list,
            'error_list': error_list
        }, f"批量删除完成，成功删除 {success_count} 个客户")

    except Exception as e:
        return create_response(None, f"批量删除失败: {str(e)}", 500)

@app.route('/api/companies/recycle-bin', methods=['GET'])
def get_recycle_bin_companies():
    """获取回收站客户列表"""
    try:
        from datetime import datetime, timedelta

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 查询回收站中的客户（7天内的已删除客户）
        seven_days_ago = (datetime.now() - timedelta(days=7)).isoformat()
        cursor.execute("""
            SELECT id, company_name, unified_social_credit_code, legal_representative,
                   deleted_at, delete_reason
            FROM companies
            WHERE is_deleted = 1 AND deleted_at > ?
            ORDER BY deleted_at DESC
        """, (seven_days_ago,))

        recycle_data = cursor.fetchall()
        conn.close()

        recycle_list = []
        for item in recycle_data:
            recycle_list.append({
                'id': item[0],
                'company_name': item[1],
                'unified_social_credit_code': item[2],
                'legal_representative': item[3],
                'deleted_at': item[4],
                'delete_reason': item[5]
            })

        return create_response(recycle_list, f"获取回收站数据成功，共 {len(recycle_list)} 条记录")

    except Exception as e:
        return create_response(None, f"获取回收站数据失败: {str(e)}", 500)

@app.route('/api/companies/<company_id>/restore', methods=['POST'])
def restore_company(company_id):
    """恢复已删除的客户"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 检查客户是否在回收站中
        cursor.execute("SELECT company_name FROM companies WHERE id = ? AND is_deleted = 1", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, "客户不在回收站中", 404)

        company_name = company_data[0]

        # 恢复客户
        cursor.execute("""
            UPDATE companies
            SET is_deleted = 0, deleted_at = NULL, delete_reason = NULL
            WHERE id = ?
        """, (company_id,))

        conn.commit()
        conn.close()

        return create_response({
            'company_id': company_id,
            'restored_name': company_name
        }, f"客户「{company_name}」已成功恢复")

    except Exception as e:
        return create_response(None, f"恢复客户失败: {str(e)}", 500)

@app.route('/api/companies/<company_id>/permanent', methods=['DELETE'])
def permanent_delete_company(company_id):
    """永久删除客户"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 检查客户是否在回收站中
        cursor.execute("SELECT company_name FROM companies WHERE id = ? AND is_deleted = 1", (company_id,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, "客户不在回收站中", 404)

        company_name = company_data[0]

        # 永久删除客户
        cursor.execute("DELETE FROM companies WHERE id = ?", (company_id,))

        conn.commit()
        conn.close()

        return create_response({
            'company_id': company_id,
            'deleted_name': company_name
        }, f"客户「{company_name}」已永久删除")

    except Exception as e:
        return create_response(None, f"永久删除客户失败: {str(e)}", 500)

@app.route('/api/companies/cleanup-recycle-bin', methods=['POST'])
def cleanup_recycle_bin():
    """清理过期的回收站数据"""
    try:
        from datetime import datetime, timedelta

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 查找超过7天的已删除客户
        seven_days_ago = (datetime.now() - timedelta(days=7)).isoformat()
        cursor.execute("""
            SELECT id, company_name FROM companies
            WHERE is_deleted = 1 AND deleted_at <= ?
        """, (seven_days_ago,))

        expired_customers = cursor.fetchall()

        if not expired_customers:
            conn.close()
            return create_response({'cleaned_count': 0}, "没有过期的回收站数据")

        # 永久删除过期客户
        cursor.execute("DELETE FROM companies WHERE is_deleted = 1 AND deleted_at <= ?", (seven_days_ago,))
        cleaned_count = cursor.rowcount

        conn.commit()
        conn.close()

        expired_names = [customer[1] for customer in expired_customers]

        return create_response({
            'cleaned_count': cleaned_count,
            'cleaned_customers': expired_names
        }, f"已清理 {cleaned_count} 个过期的回收站客户")

    except Exception as e:
        return create_response(None, f"清理回收站失败: {str(e)}", 500)

def init_recycle_bin_cleanup():
    """初始化回收站清理机制 - 系统启动时执行一次清理检查"""
    try:
        from datetime import datetime, timedelta

        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 查找超过7天的已删除客户
        seven_days_ago = (datetime.now() - timedelta(days=7)).isoformat()
        cursor.execute("""
            SELECT COUNT(*) FROM companies
            WHERE is_deleted = 1 AND deleted_at <= ?
        """, (seven_days_ago,))

        expired_count = cursor.fetchone()[0]

        if expired_count > 0:
            # 自动清理过期数据
            cursor.execute("DELETE FROM companies WHERE is_deleted = 1 AND deleted_at <= ?", (seven_days_ago,))
            cleaned_count = cursor.rowcount
            conn.commit()
            print(f"🧹 自动清理了 {cleaned_count} 个过期的回收站客户")
        else:
            print("✅ 回收站清理检查完成，无过期数据")

        conn.close()

    except Exception as e:
        print(f"⚠️ 回收站清理检查失败: {str(e)}")

# ================================
# LPR数据管理模块
# ================================

def init_lpr_database():
    """初始化LPR数据库表"""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 创建LPR数据表
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS lpr_rates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            publish_date DATE UNIQUE NOT NULL,
            lpr_1y DECIMAL(5,2) NOT NULL,
            lpr_5y DECIMAL(5,2) NOT NULL,
            data_source VARCHAR(20) DEFAULT 'hardcoded',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 创建索引提高查询性能
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_lpr_publish_date ON lpr_rates(publish_date)')
    
    conn.commit()
    conn.close()
    print("LPR数据库表初始化完成")

def migrate_hardcoded_lpr_data():
    """将硬编码LPR数据迁移到数据库"""
    # 硬编码历史数据 (2019-08-20 至 2025-08-20)
    LPR_CALENDAR = [
        ("2019-08-20", 4.25, 4.85), ("2019-09-20", 4.20, 4.85), ("2019-10-21", 4.20, 4.85),
        ("2019-11-20", 4.15, 4.80), ("2019-12-20", 4.15, 4.80), ("2020-01-20", 4.15, 4.80),
        ("2020-02-20", 4.05, 4.75), ("2020-03-20", 4.05, 4.75), ("2020-04-20", 3.85, 4.65),
        ("2020-05-20", 3.85, 4.65), ("2020-06-22", 3.85, 4.65), ("2020-07-20", 3.85, 4.65),
        ("2020-08-20", 3.85, 4.65), ("2020-09-21", 3.85, 4.65), ("2020-10-20", 3.85, 4.65),
        ("2020-11-20", 3.85, 4.65), ("2020-12-21", 3.85, 4.65), ("2021-01-20", 3.85, 4.65),
        ("2021-02-22", 3.85, 4.65), ("2021-03-22", 3.85, 4.65), ("2021-04-20", 3.85, 4.65),
        ("2021-05-20", 3.85, 4.65), ("2021-06-21", 3.85, 4.65), ("2021-07-20", 3.85, 4.65),
        ("2021-08-20", 3.85, 4.65), ("2021-09-22", 3.85, 4.65), ("2021-10-20", 3.85, 4.65),
        ("2021-11-22", 3.85, 4.65), ("2021-12-20", 3.80, 4.65), ("2022-01-20", 3.70, 4.60),
        ("2022-02-21", 3.70, 4.60), ("2022-03-21", 3.70, 4.60), ("2022-04-20", 3.70, 4.60),
        ("2022-05-20", 3.70, 4.45), ("2022-06-20", 3.70, 4.45), ("2022-07-20", 3.70, 4.45),
        ("2022-08-22", 3.65, 4.30), ("2022-09-20", 3.65, 4.30), ("2022-10-20", 3.65, 4.30),
        ("2022-11-21", 3.65, 4.30), ("2022-12-20", 3.65, 4.30), ("2023-01-20", 3.65, 4.30),
        ("2023-02-20", 3.65, 4.30), ("2023-03-20", 3.65, 4.30), ("2023-04-20", 3.65, 4.30),
        ("2023-05-22", 3.65, 4.30), ("2023-06-20", 3.55, 4.20), ("2023-07-20", 3.55, 4.20),
        ("2023-08-21", 3.45, 4.20), ("2023-09-20", 3.45, 4.20), ("2023-10-20", 3.45, 4.20),
        ("2023-11-20", 3.45, 4.20), ("2023-12-20", 3.45, 4.20), ("2024-01-22", 3.45, 4.20),
        ("2024-02-20", 3.45, 3.95), ("2024-03-20", 3.45, 3.95), ("2024-04-22", 3.45, 3.95),
        ("2024-05-20", 3.45, 3.95), ("2024-06-20", 3.45, 3.95), ("2024-07-22", 3.35, 3.85),
        ("2024-08-20", 3.35, 3.85), ("2024-09-20", 3.35, 3.85), ("2024-10-21", 3.10, 3.60),
        ("2024-11-20", 3.10, 3.60), ("2024-12-20", 3.10, 3.60), ("2025-01-20", 3.10, 3.60),
        ("2025-02-20", 3.10, 3.60), ("2025-03-20", 3.10, 3.60), ("2025-04-21", 3.10, 3.60),
        ("2025-05-20", 3.10, 3.60), ("2025-06-20", 3.10, 3.60), ("2025-07-20", 3.00, 3.85),
        ("2025-08-20", 3.00, 3.50)
    ]
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 检查是否已有数据
    cursor.execute('SELECT COUNT(*) FROM lpr_rates')
    count = cursor.fetchone()[0]
    
    if count > 0:
        print(f"LPR数据表已有 {count} 条记录，跳过迁移")
        conn.close()
        return
    
    # 批量插入历史数据
    migrated_count = 0
    for date_str, lpr1y, lpr5y in LPR_CALENDAR:
        try:
            cursor.execute('''
                INSERT INTO lpr_rates (publish_date, lpr_1y, lpr_5y, data_source)
                VALUES (?, ?, ?, 'hardcoded')
            ''', (date_str, lpr1y, lpr5y))
            migrated_count += 1
        except sqlite3.IntegrityError:
            # 跳过重复日期
            continue
    
    conn.commit()
    conn.close()
    print(f"硬编码LPR数据迁移完成，共迁移 {migrated_count} 条记录")

def get_lpr_rate_by_effective_date(lpr_term, target_date):
    """
    【新LPR规则】根据生效日期规则查询LPR利率
    
    LPR生效规则：
    - 每月20日公布，21日生效
    - 有效期：当月21日至下月20日
    - 超出最新期自动延续
    
    Args:
        lpr_term: "1Y" 或 "5Y+"
        target_date: 目标查询日期 (date对象)
    
    Returns:
        tuple: (effective_lpr_date, lpr_value_used)
    """
    # 1. 确定目标日期所在的LPR有效期
    if target_date.day >= 21:
        # 21日及以后，使用当月公布的LPR（当月20日公布）
        effective_month = target_date
    else:
        # 21日之前，使用上月公布的LPR（上月20日公布）
        if target_date.month == 1:
            effective_month = target_date.replace(year=target_date.year - 1, month=12)
        else:
            effective_month = target_date.replace(month=target_date.month - 1)
    
    # 2. 计算对应的公布日期（该有效月的20日）
    try:
        publish_date = effective_month.replace(day=20)
    except ValueError:
        # 处理2月等特殊月份
        import calendar
        last_day = calendar.monthrange(effective_month.year, effective_month.month)[1]
        if last_day < 20:
            # 该月不足20天，使用该月最后一天
            publish_date = effective_month.replace(day=last_day)
        else:
            publish_date = effective_month.replace(day=20)
    
    # 3. 从数据库查询对应的LPR数据
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 查找小于等于公布日期的最新记录（支持延续逻辑）
    cursor.execute('''
        SELECT publish_date, lpr_1y, lpr_5y 
        FROM lpr_rates 
        WHERE publish_date <= ?
        ORDER BY publish_date DESC
        LIMIT 1
    ''', (publish_date.strftime('%Y-%m-%d'),))
    
    result = cursor.fetchone()
    conn.close()
    
    if not result:
        raise ValueError(f"LPR数据库中未找到 {publish_date} 及之前的数据")
    
    # 4. 返回生效日期和LPR值
    actual_publish_date = result[0]
    if lpr_term == '1Y':
        lpr_value = float(result[1])
    elif lpr_term == '5Y+':
        lpr_value = float(result[2])
    else:
        raise ValueError(f"无效的LPR期限: {lpr_term}")
    
    # 计算实际生效日期
    actual_publish_date_obj = datetime.strptime(actual_publish_date, '%Y-%m-%d').date()
    if actual_publish_date_obj.day == 20:
        # 标准情况：20日公布，21日生效
        try:
            effective_date = actual_publish_date_obj.replace(day=21)
        except ValueError:
            # 月份不足21天的情况，使用下月1日
            if actual_publish_date_obj.month == 12:
                effective_date = actual_publish_date_obj.replace(year=actual_publish_date_obj.year + 1, month=1, day=1)
            else:
                effective_date = actual_publish_date_obj.replace(month=actual_publish_date_obj.month + 1, day=1)
    else:
        # 非标准情况，使用公布日期作为参考
        effective_date = actual_publish_date_obj
    
    return actual_publish_date, lpr_value / 100.0  # 转换为小数

def get_lpr_rate_from_db(lpr_term, base_date, lpr_basis='repricing_day'):
    """
    【兼容接口】从数据库获取LPR利率 - 保持向后兼容
    现在内部调用新的生效日期规则查询
    """
    from datetime import datetime, date, timedelta
    
    # 转换日期格式
    if isinstance(base_date, str):
        base_date = datetime.strptime(base_date, '%Y-%m-%d').date()
    elif isinstance(base_date, datetime):
        base_date = base_date.date()
    
    # 处理前一工作日基准
    if lpr_basis == 'prev_business_day':
        adjusted_date = base_date - timedelta(days=1)
        while adjusted_date.weekday() >= 5:  # 避开周末
            adjusted_date -= timedelta(days=1)
    else:
        adjusted_date = base_date
    
    # 调用新的生效日期规则查询
    lpr_date_used, lpr_value_used = get_lpr_rate_by_effective_date(lpr_term, adjusted_date)
    
    return lpr_date_used, lpr_value_used

def update_lpr_from_akshare():
    """使用AKShare获取最新LPR数据并更新数据库"""
    try:
        import akshare as ak
        import pandas as pd
        from datetime import datetime
        
        print("📡 正在从AKShare获取最新LPR数据...")
        
        # 获取LPR数据
        lpr_data = ak.macro_china_lpr()
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取数据库中最新的日期
        cursor.execute('SELECT MAX(publish_date) FROM lpr_rates')
        latest_date_result = cursor.fetchone()[0]
        latest_date_in_db = datetime.strptime(latest_date_result, '%Y-%m-%d').date() if latest_date_result else None
        
        new_records_count = 0
        updated_records_count = 0
        
        # 遍历AKShare数据，更新数据库
        for idx, row in lpr_data.iterrows():
            trade_date = row['TRADE_DATE']
            
            # 转换为date对象
            if hasattr(trade_date, 'date'):
                trade_date = trade_date.date()
            elif hasattr(trade_date, 'strftime'):
                trade_date = datetime.strptime(trade_date.strftime('%Y-%m-%d'), '%Y-%m-%d').date()
            
            lpr_1y = float(row['LPR1Y'])
            lpr_5y = float(row['LPR5Y'])
            
            # 只处理有效的LPR数据（不为NaN）
            if pd.isna(lpr_1y) or pd.isna(lpr_5y):
                continue
            
            # 检查记录是否已存在
            cursor.execute('SELECT id, lpr_1y, lpr_5y FROM lpr_rates WHERE publish_date = ?', 
                          (trade_date.strftime('%Y-%m-%d'),))
            existing_record = cursor.fetchone()
            
            if existing_record:
                # 检查是否需要更新
                existing_lpr1y, existing_lpr5y = float(existing_record[1]), float(existing_record[2])
                if abs(existing_lpr1y - lpr_1y) > 0.001 or abs(existing_lpr5y - lpr_5y) > 0.001:
                    cursor.execute('''
                        UPDATE lpr_rates 
                        SET lpr_1y = ?, lpr_5y = ?, data_source = 'akshare', updated_at = CURRENT_TIMESTAMP
                        WHERE publish_date = ?
                    ''', (lpr_1y, lpr_5y, trade_date.strftime('%Y-%m-%d')))
                    updated_records_count += 1
            else:
                # 插入新记录
                cursor.execute('''
                    INSERT INTO lpr_rates (publish_date, lpr_1y, lpr_5y, data_source)
                    VALUES (?, ?, ?, 'akshare')
                ''', (trade_date.strftime('%Y-%m-%d'), lpr_1y, lpr_5y))
                new_records_count += 1
        
        conn.commit()
        conn.close()
        
        print(f"✅ LPR数据更新完成:")
        print(f"   📊 新增记录: {new_records_count} 条")
        print(f"   🔄 更新记录: {updated_records_count} 条")
        
        return {
            'success': True,
            'new_records': new_records_count,
            'updated_records': updated_records_count,
            'message': f'成功从AKShare更新LPR数据，新增{new_records_count}条，更新{updated_records_count}条'
        }
        
    except ImportError:
        error_msg = "AKShare库未安装，请运行: pip install akshare"
        print(f"❌ {error_msg}")
        return {'success': False, 'message': error_msg}
    except Exception as e:
        error_msg = f"从AKShare更新LPR数据失败: {str(e)}"
        print(f"❌ {error_msg}")
        return {'success': False, 'message': error_msg}

# ================================
# LPR数据管理API接口
# ================================

@app.route('/api/lpr/rates', methods=['GET'])
def get_lpr_rates():
    """获取LPR历史数据API"""
    try:
        # 获取查询参数
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        limit = request.args.get('limit', '100')
        
        try:
            limit = int(limit)
            if limit > 1000:
                limit = 1000
        except ValueError:
            limit = 100
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 构建查询条件
        where_conditions = []
        params = []
        
        if start_date:
            where_conditions.append('publish_date >= ?')
            params.append(start_date)
        
        if end_date:
            where_conditions.append('publish_date <= ?')
            params.append(end_date)
        
        where_clause = ' AND '.join(where_conditions) if where_conditions else '1=1'
        
        # 执行查询
        query = f'''
            SELECT publish_date, lpr_1y, lpr_5y, data_source, created_at, updated_at
            FROM lpr_rates
            WHERE {where_clause}
            ORDER BY publish_date DESC
            LIMIT ?
        '''
        params.append(limit)
        
        cursor.execute(query, params)
        records = cursor.fetchall()
        conn.close()
        
        # 转换为JSON格式
        lpr_data = []
        for record in records:
            lpr_data.append({
                'publish_date': record[0],
                'lpr_1y': float(record[1]),
                'lpr_5y': float(record[2]),
                'data_source': record[3],
                'created_at': record[4],
                'updated_at': record[5]
            })
        
        return create_response({
            'data': lpr_data,
            'count': len(lpr_data),
            'query_params': {
                'start_date': start_date,
                'end_date': end_date,
                'limit': limit
            }
        }, f"获取LPR数据成功，共{len(lpr_data)}条记录")
        
    except Exception as e:
        return create_response(None, f"获取LPR数据失败: {str(e)}", 500)

@app.route('/api/lpr/update', methods=['POST'])
def update_lpr_data():
    """更新LPR数据API - 从AKShare获取最新数据"""
    try:
        print("🔄 开始更新LPR数据...")
        result = update_lpr_from_akshare()
        
        if result['success']:
            return create_response(result, result['message'])
        else:
            return create_response(None, result['message'], 500)
            
    except Exception as e:
        return create_response(None, f"更新LPR数据失败: {str(e)}", 500)

@app.route('/api/lpr/migrate', methods=['POST'])
def migrate_lpr_data():
    """LPR数据迁移API - 将硬编码数据迁移到数据库"""
    try:
        print("🔄 开始迁移硬编码LPR数据...")
        migrate_hardcoded_lpr_data()
        
        # 统计迁移后的数据
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('SELECT COUNT(*) FROM lpr_rates')
        total_count = cursor.fetchone()[0]
        conn.close()
        
        return create_response({
            'total_records': total_count
        }, f"LPR数据迁移完成，数据库中共有{total_count}条记录")
        
    except Exception as e:
        return create_response(None, f"迁移LPR数据失败: {str(e)}", 500)

@app.route('/api/lpr/status', methods=['GET'])
def get_lpr_status():
    """获取LPR数据状态API"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 统计总记录数
        cursor.execute('SELECT COUNT(*) FROM lpr_rates')
        total_count = cursor.fetchone()[0]
        
        # 按数据源统计
        cursor.execute('''
            SELECT data_source, COUNT(*) 
            FROM lpr_rates 
            GROUP BY data_source
        ''')
        source_stats = dict(cursor.fetchall())
        
        # 获取日期范围
        cursor.execute('SELECT MIN(publish_date), MAX(publish_date) FROM lpr_rates')
        date_range = cursor.fetchone()
        
        # 获取最新记录
        cursor.execute('''
            SELECT publish_date, lpr_1y, lpr_5y, data_source
            FROM lpr_rates
            ORDER BY publish_date DESC
            LIMIT 1
        ''')
        latest_record = cursor.fetchone()
        
        conn.close()
        
        status_info = {
            'total_records': total_count,
            'source_statistics': source_stats,
            'date_range': {
                'earliest': date_range[0],
                'latest': date_range[1]
            },
            'latest_record': {
                'publish_date': latest_record[0],
                'lpr_1y': float(latest_record[1]),
                'lpr_5y': float(latest_record[2]),
                'data_source': latest_record[3]
            } if latest_record else None
        }
        
        return create_response(status_info, "获取LPR数据状态成功")
        
    except Exception as e:
        return create_response(None, f"获取LPR数据状态失败: {str(e)}", 500)

# ================================
# 利息计算引擎 API 接口
# ================================

def get_lpr_rate_for_anchor_date(lpr_term, anchor_date, repricing_date, lpr_basis='repricing_day'):
    """
    【修复】根据锚点追溯规则获取LPR利率
    核心修复：每期首段利率必须追溯最近一次锚定日对应的LPR公布值 ± spread
    
    Args:
        lpr_term: "1Y" 或 "5Y+"
        anchor_date: 锚定日期（首次放款日）
        repricing_date: 重定价日期
        lpr_basis: "repricing_day" 或 "prev_business_day"
    
    Returns:
        tuple: (lpr_date_used, lpr_value_used)
    """
    from datetime import datetime, date, timedelta
    
    # 转换日期格式
    if isinstance(anchor_date, str):
        anchor_date = datetime.strptime(anchor_date, '%Y-%m-%d').date()
    if isinstance(repricing_date, str):
        repricing_date = datetime.strptime(repricing_date, '%Y-%m-%d').date()
    
    # 确定基准日期：找到最近一次锚对应月日的LPR公布日
    anchor_month, anchor_day = anchor_date.month, anchor_date.day
    
    # 从重定价日向前找最近一次锚定日（同月同日）
    target_anchor_year = repricing_date.year
    if repricing_date.month < anchor_month or (repricing_date.month == anchor_month and repricing_date.day < anchor_day):
        target_anchor_year -= 1
        
    # 构造目标锚日期
    try:
        target_anchor = date(target_anchor_year, anchor_month, anchor_day)
    except ValueError:
        # 处理2月29日等特殊情况
        import calendar
        last_day = calendar.monthrange(target_anchor_year, anchor_month)[1]
        target_anchor = date(target_anchor_year, anchor_month, min(anchor_day, last_day))
    
    # 如果目标锚日期晚于重定价日期，再往前推一年
    if target_anchor > repricing_date:
        target_anchor_year -= 1
        try:
            target_anchor = date(target_anchor_year, anchor_month, anchor_day)
        except ValueError:
            last_day = calendar.monthrange(target_anchor_year, anchor_month)[1]
            target_anchor = date(target_anchor_year, anchor_month, min(anchor_day, last_day))
    
    # 根据LPR基准类型调整查询日期
    if lpr_basis == 'prev_business_day':
        query_date = target_anchor - timedelta(days=1)
        while query_date.weekday() >= 5:  # 避开周末
            query_date -= timedelta(days=1)
    else:
        query_date = target_anchor
    
    return get_lpr_rate(lpr_term, query_date, 'repricing_day')

def get_lpr_rate(lpr_term, base_date, lpr_basis='repricing_day'):
    """
    根据LPR期限、基准日期和基准类型获取LPR利率
    【已升级】优先使用数据库查询，失败时回退到硬编码数据
    
    Args:
        lpr_term: "1Y" 或 "5Y+"
        base_date: 基准日期 (datetime.date 或 字符串)
        lpr_basis: "repricing_day" 或 "prev_business_day"
    
    Returns:
        tuple: (lpr_date_used, lpr_value_used)
    """
    try:
        # 优先尝试使用数据库查询
        return get_lpr_rate_from_db(lpr_term, base_date, lpr_basis)
    except Exception as db_error:
        print(f"⚠️ 数据库LPR查询失败，回退到硬编码数据: {db_error}")
        # 回退到原硬编码逻辑
        return get_lpr_rate_fallback(lpr_term, base_date, lpr_basis)

def get_lpr_rate_fallback(lpr_term, base_date, lpr_basis='repricing_day'):
    """
    LPR硬编码数据回退查询 - 保留原逻辑作为备用
    """
    from datetime import datetime, date, timedelta
    
    # 硬编码历史数据（保留作为备用）
    LPR_CALENDAR_FALLBACK = [
        ("2019-08-20", 4.25, 4.85), ("2019-09-20", 4.20, 4.85), ("2019-10-21", 4.20, 4.85),
        ("2019-11-20", 4.15, 4.80), ("2019-12-20", 4.15, 4.80), ("2020-01-20", 4.15, 4.80),
        ("2020-02-20", 4.05, 4.75), ("2020-03-20", 4.05, 4.75), ("2020-04-20", 3.85, 4.65),
        ("2020-05-20", 3.85, 4.65), ("2020-06-22", 3.85, 4.65), ("2020-07-20", 3.85, 4.65),
        ("2020-08-20", 3.85, 4.65), ("2020-09-21", 3.85, 4.65), ("2020-10-20", 3.85, 4.65),
        ("2020-11-20", 3.85, 4.65), ("2020-12-21", 3.85, 4.65), ("2021-01-20", 3.85, 4.65),
        ("2021-02-22", 3.85, 4.65), ("2021-03-22", 3.85, 4.65), ("2021-04-20", 3.85, 4.65),
        ("2021-05-20", 3.85, 4.65), ("2021-06-21", 3.85, 4.65), ("2021-07-20", 3.85, 4.65),
        ("2021-08-20", 3.85, 4.65), ("2021-09-22", 3.85, 4.65), ("2021-10-20", 3.85, 4.65),
        ("2021-11-22", 3.85, 4.65), ("2021-12-20", 3.80, 4.65), ("2022-01-20", 3.70, 4.60),
        ("2022-02-21", 3.70, 4.60), ("2022-03-21", 3.70, 4.60), ("2022-04-20", 3.70, 4.60),
        ("2022-05-20", 3.70, 4.45), ("2022-06-20", 3.70, 4.45), ("2022-07-20", 3.70, 4.45),
        ("2022-08-22", 3.65, 4.30), ("2022-09-20", 3.65, 4.30), ("2022-10-20", 3.65, 4.30),
        ("2022-11-21", 3.65, 4.30), ("2022-12-20", 3.65, 4.30), ("2023-01-20", 3.65, 4.30),
        ("2023-02-20", 3.65, 4.30), ("2023-03-20", 3.65, 4.30), ("2023-04-20", 3.65, 4.30),
        ("2023-05-22", 3.65, 4.30), ("2023-06-20", 3.55, 4.20), ("2023-07-20", 3.55, 4.20),
        ("2023-08-21", 3.45, 4.20), ("2023-09-20", 3.45, 4.20), ("2023-10-20", 3.45, 4.20),
        ("2023-11-20", 3.45, 4.20), ("2023-12-20", 3.45, 4.20), ("2024-01-22", 3.45, 4.20),
        ("2024-02-20", 3.45, 3.95), ("2024-03-20", 3.45, 3.95), ("2024-04-22", 3.45, 3.95),
        ("2024-05-20", 3.45, 3.95), ("2024-06-20", 3.45, 3.95), ("2024-07-22", 3.35, 3.85),
        ("2024-08-20", 3.35, 3.85), ("2024-09-20", 3.35, 3.85), ("2024-10-21", 3.10, 3.60),
        ("2024-11-20", 3.10, 3.60), ("2024-12-20", 3.10, 3.60), ("2025-01-20", 3.10, 3.60),
        ("2025-02-20", 3.10, 3.60), ("2025-03-20", 3.10, 3.60), ("2025-04-21", 3.10, 3.60),
        ("2025-05-20", 3.10, 3.60), ("2025-06-20", 3.10, 3.60), ("2025-07-20", 3.00, 3.85),
        ("2025-08-20", 3.00, 3.50)
    ]
    
    # 转换日期格式
    if isinstance(base_date, str):
        base_date = datetime.strptime(base_date, '%Y-%m-%d').date()
    elif isinstance(base_date, datetime):
        base_date = base_date.date()
    
    # 处理前一工作日基准
    if lpr_basis == 'prev_business_day':
        adjusted_date = base_date - timedelta(days=1)
        while adjusted_date.weekday() >= 5:  # 5=Saturday, 6=Sunday
            adjusted_date -= timedelta(days=1)
    else:
        adjusted_date = base_date
    
    # 查找最近的LPR记录
    target_lpr_record = None
    for record in LPR_CALENDAR_FALLBACK:
        record_date = datetime.strptime(record[0], '%Y-%m-%d').date()
        if record_date <= adjusted_date:
            target_lpr_record = record
        else:
            break
    
    if not target_lpr_record:
        raise ValueError(f"LPR数据超出日历范围: {adjusted_date}")
    
    # 获取对应期限的LPR值
    lpr_date_used = target_lpr_record[0]
    if lpr_term == '1Y':
        lpr_value_used = target_lpr_record[1]
    elif lpr_term == '5Y+':
        lpr_value_used = target_lpr_record[2]
    else:
        raise ValueError(f"无效的LPR期限: {lpr_term}")
    
    return lpr_date_used, lpr_value_used / 100.0  # 转换为小数

from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, date, timedelta
import calendar
import json

def calculate_interest_segments(global_params, participants):
    """【v1.1.0-tranche】核心利息计算引擎 - 支持Tranche（子贷）模式"""
    # 检测数据格式并路由到相应的计算引擎
    if is_tranche_format(participants):
        return calculate_tranche_interest_segments(global_params, participants)
    else:
        return calculate_legacy_interest_segments(global_params, participants)

def is_tranche_format(participants):
    """检测是否为新Tranche格式"""
    for participant in participants:
        if 'tranches' in participant:
            return True
    return False

def calculate_legacy_interest_segments(global_params, participants):
    """【v1.0.3-anchor】旧版核心利息计算引擎 - 合同锚回溯 + T-1工作日模式"""
    # 解析全局参数
    start_date = datetime.strptime(global_params['start_date'], '%Y-%m-%d').date()
    end_date = datetime.strptime(global_params['end_date'], '%Y-%m-%d').date()
    
    if start_date > end_date:
        raise ValueError("起息日不能晚于结息日")
    
    # 计算每个参与行的利息（使用新的无重叠算法）
    participant_results = []
    participant_subtotals = []  # 用于DECIMAL精度汇总
    
    for participant in participants:
        segments = calculate_participant_segments(
            participant, global_params, start_date, end_date
        )
        
        subtotal = sum(Decimal(str(seg['interest'])) for seg in segments)
        participant_results.append({
            'name': participant['name'],
            'subtotal_interest': float(subtotal),
            'segments': segments
        })
        participant_subtotals.append(subtotal)
    
    # 【D修复】合计金额一致性：直接量化小计之和
    grand_total_decimal = sum(participant_subtotals)
    grand_total_final = grand_total_decimal.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    # 生成断点列表（用于返回）
    effective_sequence = generate_effective_start_sequence(global_params, participants, start_date, end_date)
    # 移除结束边界日期（end_date + 1）
    breakpoints_for_return = [bp for bp in effective_sequence if bp <= end_date]
    
    result = {
        'participants': participant_results,
        'grand_total_interest': float(grand_total_final),
        'breakpoints': [bp.strftime('%Y-%m-%d') for bp in sorted(breakpoints_for_return)],
        'engine_version': 'v1.1.1-lpr-change-detection'
    }
    
    # 【E新增】自检断言：运行期保障
    validate_segments_consistency(result, start_date, end_date)
    
    return result

def generate_effective_start_sequence(global_params, participants, start_date, end_date):
    """【v1.1.1】构造有效起始日序列E - 支持新增提款+LPR变化断点"""
    E = {start_date}  # 起息日
    print(f"[断点生成] 起息日: {start_date}")
    
    # 添加所有还本日期
    for participant in participants:
        for repayment in participant.get('repayments', []):
            repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d').date()
            if start_date <= repayment_date <= end_date:
                E.add(repayment_date)
                print(f"[断点生成] 还本日: {repayment_date}")
                
        # 【v1.1.1新增】添加新增提款日期（替代原子贷模式）
        for drawdown in participant.get('drawdowns', []):
            drawdown_date = datetime.strptime(drawdown['date'], '%Y-%m-%d').date()
            if start_date < drawdown_date <= end_date:  # 新增提款不包含起息日
                E.add(drawdown_date)
                print(f"[断点生成] 新增提款: {drawdown_date}, 金额: {drawdown['amount']}")
    
    # 添加重定价和LPR变化断点 (仅LPR模式)
    if global_params['rate_mode'] == 'lpr_spread':
        lpr_term = global_params.get('lpr_term', '5Y+')
        repricing_mode = global_params.get('repricing_mode', 'anchored')
        repricing_frequency = global_params.get('repricing_frequency', 'annual')
        
        # 【修复】年度重定价时不添加LPR变化断点
        if repricing_mode == 'anchored' and repricing_frequency == 'annual':
            print(f"[断点生成] 年度重定价模式，跳过LPR变化断点检测")
        else:
            # 【v1.1.1核心】21日LPR变化断点检测（仅非年度重定价模式）
            lpr_change_dates = generate_lpr_effective_dates(start_date, end_date, lpr_term)
            E.update(lpr_change_dates)
            print(f"[断点生成] LPR变化断点: {[d.strftime('%Y-%m-%d') for d in sorted(lpr_change_dates)]}")
        
        # 合同重定价断点
        if repricing_mode == 'anchored':
            repricing_dates = generate_anchored_repricing_dates(global_params, start_date, end_date)
            E.update(repricing_dates)
            print(f"[断点生成] 合同重定价: {[d.strftime('%Y-%m-%d') for d in sorted(repricing_dates)]}")
                                
        elif repricing_mode == 'custom':
            custom_dates = global_params.get('custom_repricing_dates', [])
            for date_str in custom_dates:
                date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
                if start_date < date_obj <= end_date:
                    E.add(date_obj)
                    print(f"[断点生成] 自定义重定价: {date_obj}")
    
    # 添加结束边界 end_date + 1
    E.add(end_date + timedelta(days=1))
    
    sorted_breakpoints = sorted(E)
    print(f"[断点生成] 最终断点序列: {[d.strftime('%Y-%m-%d') for d in sorted_breakpoints if d <= end_date]}")
    
    return sorted_breakpoints

def generate_segments_from_sequence(E, start_date, end_date):
    """【v1.0.2新增】从有效起始日序列E构造无重叠段"""
    segments = []
    
    for i in range(len(E) - 1):
        seg_start = E[i]
        seg_end = min(E[i + 1] - timedelta(days=1), end_date)
        
        if seg_start <= seg_end:
            days = (seg_end - seg_start).days + 1
            segments.append({
                'start': seg_start,
                'end': seg_end,
                'days': days
            })
    
    return segments

def generate_lpr_effective_dates(start_date, end_date, lpr_term='5Y+'):
    """【v1.1.1】LPR变化检测断点生成 - 仅在LPR发生变化时添加21日断点"""
    lpr_effective_dates = set()
    
    # 生成计息期间内所有可能的21日，并检查LPR是否变化
    current = start_date.replace(day=1)  # 从起息月的第一天开始
    end_month = end_date.replace(day=28) + timedelta(days=4)  # 确保覆盖结息月
    end_month = end_month - timedelta(days=end_month.day-1)  # 结息月第一天
    
    prev_lpr_value = None  # 记录上一期LPR值
    
    while current <= end_month:
        # 生成该月的21日
        try:
            effective_date = current.replace(day=21)
            
            # 只检查在计息期间内的生效日
            if start_date <= effective_date <= end_date:
                # 检查该月是否有LPR变化
                publish_date = current.replace(day=20)  # 20日公布，21日生效
                
                try:
                    # 获取当月公布的LPR值
                    current_lpr_date, current_lpr_value = get_lpr_rate(lpr_term, publish_date, 'repricing_day')
                    
                    if prev_lpr_value is not None and current_lpr_value != prev_lpr_value:
                        # LPR发生变化，添加21日断点
                        lpr_effective_dates.add(effective_date)
                        print(f"[LPR变化检测] {effective_date}: {prev_lpr_value}% → {current_lpr_value}%，添加断点")
                    elif prev_lpr_value is None:
                        # 首次检测，记录初始值但不添加断点
                        print(f"[LPR变化检测] 初始值 {effective_date}: {current_lpr_value}%")
                    else:
                        print(f"[LPR变化检测] {effective_date}: {current_lpr_value}% (无变化，跳过)")
                    
                    prev_lpr_value = current_lpr_value
                    
                except Exception as e:
                    print(f"[LPR变化检测] 获取LPR失败 {publish_date}: {e}")
                
        except ValueError:
            # 处理2月等没有21日的月份，跳过
            pass
            
        # 移动到下一个月
        if current.month == 12:
            current = current.replace(year=current.year + 1, month=1)
        else:
            current = current.replace(month=current.month + 1)
    
    return lpr_effective_dates

def generate_anchored_repricing_dates(global_params, start_date, end_date):
    """【v1.0.3-anchor修复】生成按锚定规则的重定价日期 - 覆盖整个计息期间"""
    dates = set()
    
    # 确定锚日期 - 使用首次放款日的月/日
    disbursement_date = datetime.strptime(global_params['disbursement_date'], '%Y-%m-%d').date()
    anchor_month, anchor_day = disbursement_date.month, disbursement_date.day
    
    # 生成重定价日期 - 扩大搜索范围，确保覆盖整个计息期间
    frequency = global_params.get('repricing_frequency', 'annual')
    if frequency == 'annual':
        months_step = 12
    elif frequency == 'semiannual':
        months_step = 6
    elif frequency == 'quarterly':
        months_step = 3
    elif frequency == 'monthly':
        months_step = 1
    else:
        months_step = 12
    
    # 从start_date年份之前开始搜索，确保不遗漏重定价日
    search_start_year = start_date.year - 1
    search_end_year = end_date.year + 1
    
    for year in range(search_start_year, search_end_year + 1):
        try:
            # 尝试创建重定价日期
            repricing_date = date(year, anchor_month, anchor_day)
        except ValueError:
            # 月末日期回滚处理（如2月29日在非闰年）
            last_day = calendar.monthrange(year, anchor_month)[1]
            repricing_date = date(year, anchor_month, min(anchor_day, last_day))
        
        # 检查是否在目标区间内 (start_date < repricing_date <= end_date)
        if start_date < repricing_date <= end_date:
            dates.add(repricing_date)
    
    return dates

def get_year_lpr_dates(year):
    """获取指定年份的LPR发布日期"""
    lpr_dates = []
    try:
        # 从数据库获取指定年份的LPR发布日期
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            SELECT publish_date FROM lpr_rates 
            WHERE strftime('%Y', publish_date) = ? 
            ORDER BY publish_date
        ''', (str(year),))
        records = cursor.fetchall()
        conn.close()
        
        for record in records:
            lpr_dates.append(datetime.strptime(record[0], '%Y-%m-%d').date())
    except Exception as e:
        print(f"获取{year}年LPR发布日期失败: {e}")
        # 回退到硬编码的关键日期
        if year == 2025:
            lpr_dates.append(date(2025, 2, 20))  # 2025年2月LPR发布日
    
    return lpr_dates

def calculate_participant_segments(participant, global_params, start_date, end_date):
    """【v1.1.1】基于新增提款+LPR变化断点的参与行分段计算"""
    # 生成有效起始日序列E
    E = generate_effective_start_sequence(global_params, [participant], start_date, end_date)
    
    # 从E序列构造无重叠段框架
    segment_frames = generate_segments_from_sequence(E, start_date, end_date)
    
    # 【v1.1.1新增】生成断点分类集合
    repricing_dates = set()
    lpr_change_dates = set()
    
    if global_params['rate_mode'] == 'lpr_spread':
        lpr_term = global_params.get('lpr_term', '5Y+')
        repricing_mode = global_params.get('repricing_mode', 'anchored')
        repricing_frequency = global_params.get('repricing_frequency', 'annual')
        
        # 合同重定价断点
        if repricing_mode == 'anchored':
            repricing_dates = generate_anchored_repricing_dates(global_params, start_date, end_date)
        elif repricing_mode == 'custom':
            custom_dates = global_params.get('custom_repricing_dates', [])
            for date_str in custom_dates:
                date_obj = datetime.strptime(date_str, '%Y-%m-%d').date()
                if start_date < date_obj <= end_date:
                    repricing_dates.add(date_obj)
        
        # 【修复】年度重定价时不添加LPR变化断点
        if repricing_mode == 'anchored' and repricing_frequency == 'annual':
            print(f"[参与行分段] 年度重定价模式，跳过LPR变化断点检测")
        else:
            # LPR变化断点（21日）- 仅非年度重定价模式
            lpr_change_dates = generate_lpr_effective_dates(start_date, end_date, lpr_term)
    
    # 初始本金
    current_principal = Decimal(str(participant['principal']))
    
    # 【v1.1.1新增】构建还本和新增提款字典
    repayments = {}
    for repayment in participant.get('repayments', []):
        repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d').date()
        if start_date <= repayment_date <= end_date:
            repayments[repayment_date] = Decimal(str(repayment['amount']))
    
    drawdowns = {}
    for drawdown in participant.get('drawdowns', []):
        drawdown_date = datetime.strptime(drawdown['date'], '%Y-%m-%d').date()
        drawdowns[drawdown_date] = Decimal(str(drawdown['amount']))
    
    segments = []
    
    # 按段框架计算利息
    for frame in segment_frames:
        seg_start = frame['start']
        seg_end = frame['end']
        days = frame['days']
        
        # 处理还本（在段开始日生效）
        if seg_start in repayments:
            repayment_amount = repayments[seg_start]
            if current_principal < repayment_amount:
                raise ValueError(f"还本金额超过可用本金: {repayment_amount} > {current_principal}")
            current_principal -= repayment_amount
            print(f"[本金变化] {seg_start} 还本 {repayment_amount}, 剩余本金 {current_principal}")
            
            if current_principal < 0:
                raise ValueError(f"还本后本金为负: {current_principal}")
        
        # 【v1.1.1新增】处理新增提款（提款在段开始时生效）
        if seg_start in drawdowns:
            drawdown_amount = drawdowns[seg_start]
            current_principal += drawdown_amount
            print(f"[本金变化] {seg_start} 新增提款 {drawdown_amount}, 新本金 {current_principal}")
        
        # 如果本金为0，跳过此段
        if current_principal <= 0:
            continue
        
        # 【v1.1.1核心】利率确定（区分合同重定价vs21日LPR变化）
        annual_rate, lpr_date_used, lpr_value_used = determine_segment_rate_v103_anchor(
            seg_start, global_params, repricing_dates, lpr_change_dates
        )
        
        # 计算利息
        interest_unrounded = current_principal * Decimal(str(annual_rate)) * Decimal(str(days)) / Decimal('360')
        interest = interest_unrounded.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        
        segments.append({
            'start': seg_start.strftime('%Y-%m-%d'),
            'end': seg_end.strftime('%Y-%m-%d'),
            'days': days,
            'principal': float(current_principal),
            'annual_rate': annual_rate,
            'lpr_date_used': lpr_date_used,
            'lpr_value_used': lpr_value_used,
            'interest_unrounded': float(interest_unrounded),
            'interest': float(interest)
        })
    
    return segments

def determine_segment_rate_v103_anchor(seg_start, global_params, repricing_dates=set(), lpr_change_dates=set()):
    """【v1.1.1】区分合同重定价vs21日LPR变化的利率确定逻辑"""
    rate_mode = global_params['rate_mode']
    
    if rate_mode == 'fixed':
        annual_rate = global_params['fixed_rate']
        return annual_rate, None, None
    
    elif rate_mode == 'lpr_spread':
        lpr_term = global_params['lpr_term']
        spread_bps = global_params['spread_bps']
        disbursement_date = global_params['disbursement_date']
        
        # 【v1.1.1核心】判断段开始日类型并应用相应的LPR查询规则
        if seg_start in repricing_dates:
            # 合同重定价触发：使用T-1工作日的LPR
            t1_date = get_previous_business_day(seg_start)
            lpr_date_used, lpr_value_used = get_lpr_rate(lpr_term, t1_date, 'prev_business_day')
            rate_type = "合同重定价(T-1)"
            print(f"[利率确定] {seg_start} {rate_type}: T-1={t1_date}, LPR={lpr_value_used}%")
            
        elif seg_start in lpr_change_dates:
            # 21日LPR变化触发：使用该期公布LPR（不做T-1）
            # 21日生效，对应20日公布
            publish_date = seg_start.replace(day=20)
            lpr_date_used, lpr_value_used = get_lpr_rate(lpr_term, publish_date, 'repricing_day')
            rate_type = "21日LPR变化"
            print(f"[利率确定] {seg_start} {rate_type}: 公布日={publish_date}, LPR={lpr_value_used}%")
            
        else:
            # 其他情况：新增提款、还本等，使用当前有效LPR
            lpr_date_used, lpr_value_used = get_lpr_rate_for_anchor_date(
                lpr_term, disbursement_date, seg_start, 'repricing_day'
            )
            rate_type = "沿用当前利率"
            print(f"[利率确定] {seg_start} {rate_type}: LPR={lpr_value_used}%")
        
        # 计算最终利率
        spread = Decimal(str(spread_bps)) / Decimal('10000')
        # LPR已经是小数格式(如0.035表示3.5%)，直接使用
        annual_rate = Decimal(str(lpr_value_used)) + spread
        
        # 应用利率上下限
        if global_params.get('apply_cap_floor', False):
            rate_floor = global_params.get('rate_floor')
            rate_cap = global_params.get('rate_cap')
            if rate_floor is not None:
                annual_rate = max(annual_rate, Decimal(str(rate_floor)))
            if rate_cap is not None:
                annual_rate = min(annual_rate, Decimal(str(rate_cap)))
        
        # 执行利率保留5位小数
        annual_rate = annual_rate.quantize(Decimal('0.00001'), rounding=ROUND_HALF_UP)
        
        return float(annual_rate), lpr_date_used, lpr_value_used  # 返回小数格式
    
    else:
        raise ValueError(f"无效的利率模式: {rate_mode}")

def get_previous_business_day(date_obj):
    """获取前一个工作日（周末回退至周五）"""
    if date_obj.weekday() == 5:  # Saturday
        return date_obj - timedelta(days=1)
    elif date_obj.weekday() == 6:  # Sunday
        return date_obj - timedelta(days=2)
    else:
        return date_obj

def get_lpr_rate_direct(lpr_term, target_date):
    """直接查找指定日期的LPR利率"""
    target_lpr_record = None
    for record in LPR_CALENDAR:
        record_date = datetime.strptime(record[0], '%Y-%m-%d').date()
        if record_date <= target_date:
            target_lpr_record = record
        else:
            break
    
    if not target_lpr_record:
        raise ValueError(f"LPR数据超出日历范围: {target_date}")
    
    lpr_date_used = target_lpr_record[0]
    if lpr_term == '1Y':
        lpr_value_used = target_lpr_record[1]
    elif lpr_term == '5Y+':
        lpr_value_used = target_lpr_record[2]
    else:
        raise ValueError(f"无效的LPR期限: {lpr_term}")
    
    return lpr_date_used, lpr_value_used / 100.0  # 转换为小数

def validate_segments_consistency(result, start_date, end_date):
    """【v1.0.2新增】自检断言：确保天数和边界一致性，失败则500+调试信息"""
    try:
        expected_total_days = (end_date - start_date).days + 1
        
        for participant in result['participants']:
            segments = participant['segments']
            
            if not segments:
                continue
                
            # 断言1：Σ seg.days == (end_date - start_date) + 1
            actual_total_days = sum(seg['days'] for seg in segments)
            if actual_total_days != expected_total_days:
                debug_info = {
                    'participant': participant['name'],
                    'expected_days': expected_total_days,
                    'actual_days': actual_total_days,
                    'segments': [
                        {
                            'start': seg['start'],
                            'end': seg['end'], 
                            'days': seg['days']
                        } for seg in segments
                    ],
                    'breakpoints': result['breakpoints']
                }
                raise ValueError(f"天数一致性断言失败: Σdays={actual_total_days} != expected={expected_total_days}, debug_info={debug_info}")
            
            # 断言2：对任意相邻段：next.start == prev.end + 1
            for i in range(len(segments) - 1):
                current_end = datetime.strptime(segments[i]['end'], '%Y-%m-%d').date()
                next_start = datetime.strptime(segments[i+1]['start'], '%Y-%m-%d').date()
                
                if next_start != current_end + timedelta(days=1):
                    debug_info = {
                        'participant': participant['name'],
                        'segment_index': i,
                        'current_segment': {
                            'start': segments[i]['start'],
                            'end': segments[i]['end']
                        },
                        'next_segment': {
                            'start': segments[i+1]['start'],
                            'end': segments[i+1]['end']
                        },
                        'breakpoints': result['breakpoints']
                    }
                    raise ValueError(f"边界一致性断言失败: next.start={next_start} != prev.end+1={current_end + timedelta(days=1)}, debug_info={debug_info}")
                    
    except Exception as e:
        # 将断言失败转化为500错误，携带调试信息
        raise RuntimeError(f"Interest Engine v1.0.3 自检断言失败: {str(e)}")

@app.route('/api/interest/compute', methods=['POST'])
def compute_interest():
    """利息计算API - 行内还本架构硬校验版"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error_code": "missing_data", "message": "请求数据不能为空"}), 400
        
        # 调试日志
        has_participants = 'participants' in data and len(data.get('participants', [])) > 0
        has_top_principal = 'principal' in data
        print(f"[IE-API] recv: participants={has_participants}, top_principal={has_top_principal}")
        
        # 架构冲突验证：多行模式不得有顶层principal/repayments
        if has_participants:
            if 'principal' in data:
                print("[IE-API] err: mixed_top_level_and_participants - principal")
                return jsonify({
                    "error_code": "mixed_top_level_and_participants", 
                    "message": "when participants[] present, top-level principal/repayments are not allowed",
                    "field_path": "principal"
                }), 400
            
            if 'repayments' in data:
                print("[IE-API] err: mixed_top_level_and_participants - repayments")
                return jsonify({
                    "error_code": "mixed_top_level_and_participants", 
                    "message": "when participants[] present, top-level principal/repayments are not allowed",
                    "field_path": "repayments"
                }), 400
        
        # 基础验证
        if not data.get('start_date'):
            print("[IE-API] err: missing start_date")
            return jsonify({"error_code": "missing_field", "field_path": "start_date", "message": "缺少起息日"}), 400
        
        if not data.get('end_date'):
            print("[IE-API] err: missing end_date") 
            return jsonify({"error_code": "missing_field", "field_path": "end_date", "message": "缺少结息日"}), 400
        
        try:
            start_date = datetime.strptime(data['start_date'], '%Y-%m-%d')
            end_date = datetime.strptime(data['end_date'], '%Y-%m-%d')
        except ValueError:
            print("[IE-API] err: invalid date format")
            return jsonify({"error_code": "invalid_field", "field_path": "start_date/end_date", "message": "日期格式必须为YYYY-MM-DD"}), 400
        
        if start_date >= end_date:
            print("[IE-API] err: invalid date range")
            return jsonify({"error_code": "invalid_field", "field_path": "start_date/end_date", "message": "起息日必须早于结息日"}), 400
        
        # 利率模式验证：Tranche模式跳过全局利率参数验证
        if not has_participants:
            # 传统模式需要全局利率参数
            if not data.get('rate_mode') or data['rate_mode'] not in ['fixed', 'lpr_spread']:
                print(f"[IE-API] err: invalid rate_mode={data.get('rate_mode')}")
                return jsonify({"error_code": "invalid_field", "field_path": "rate_mode", "message": "利率模式必须为fixed或lpr_spread"}), 400
            
            if data['rate_mode'] == 'fixed':
                if not data.get('fixed_rate') or data['fixed_rate'] <= 0:
                    print("[IE-API] err: invalid fixed_rate")
                    return jsonify({"error_code": "invalid_field", "field_path": "fixed_rate", "message": "固定利率必须大于0"}), 400
            
            elif data['rate_mode'] == 'lpr_spread':
                if data.get('lpr_term') not in ['1Y', '5Y+']:
                    print(f"[IE-API] err: invalid lpr_term={data.get('lpr_term')}")
                    return jsonify({"error_code": "invalid_field", "field_path": "lpr_term", "message": "LPR期限必须为1Y或5Y+"}), 400
                
                if not isinstance(data.get('spread_bps'), int):
                    print(f"[IE-API] err: spread_bps not integer={data.get('spread_bps')}")
                    return jsonify({"error_code": "invalid_field", "field_path": "spread_bps", "message": "spread_bps必须为整数"}), 400
                
                if not data.get('disbursement_date'):
                    print("[IE-API] err: missing disbursement_date")
                    return jsonify({"error_code": "invalid_field", "field_path": "disbursement_date", "message": "LPR模式下disbursement_date必填"}), 400
        else:
            # Tranche模式：利率参数在各tranche中验证，这里只检查全局参数
            print("[IE-API] Tranche mode detected, skipping global rate validation")
        
        # 参与行模式验证
        if has_participants:
            participants = data['participants']
            for i, participant in enumerate(participants):
                if not participant.get('name') or participant['name'].strip() == '':
                    print(f"[IE-API] err: participant {i} missing name")
                    return jsonify({
                        "error_code": "invalid_field", 
                        "field_path": f"participants[{i}].name", 
                        "message": "参与行名称不能为空"
                    }), 400
                
                # 检查是否为tranche模式
                if 'tranches' in participant:
                    # Tranche模式：验证将在引擎中进行，这里简单检查
                    print(f"[IE-API] participant {i} using tranche mode")
                    if not participant['tranches']:
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"participants[{i}].tranches", 
                            "message": "tranches不能为空"
                        }), 400
                    continue
                
                # 传统模式验证
                if not isinstance(participant.get('principal'), (int, float)) or participant['principal'] <= 0:
                    print(f"[IE-API] err: participant {i} invalid principal")
                    return jsonify({
                        "error_code": "invalid_field", 
                        "field_path": f"participants[{i}].principal", 
                        "message": "参与行本金必须大于0"
                    }), 400
                
                # 验证还本记录
                repayments = participant.get('repayments', [])
                if not isinstance(repayments, list):
                    print(f"[IE-API] err: participant {i} repayments not array")
                    return jsonify({
                        "error_code": "invalid_field", 
                        "field_path": f"participants[{i}].repayments", 
                        "message": "还本记录必须是数组"
                    }), 400
                
                total_repayment = 0
                for j, repayment in enumerate(repayments):
                    if not repayment.get('date'):
                        print(f"[IE-API] err: participant {i} repayment {j} missing date")
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"participants[{i}].repayments[{j}].date", 
                            "message": "还本日期不能为空"
                        }), 400
                    
                    try:
                        repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d')
                        if repayment_date <= start_date or repayment_date > end_date:
                            print(f"[IE-API] err: participant {i} repayment {j} date out of range")
                            return jsonify({
                                "error_code": "invalid_field", 
                                "field_path": f"participants[{i}].repayments[{j}].date", 
                                "message": "还本日期必须在(start_date, end_date]区间内"
                            }), 400
                    except ValueError:
                        print(f"[IE-API] err: participant {i} repayment {j} invalid date format")
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"participants[{i}].repayments[{j}].date", 
                            "message": "还本日期格式必须为YYYY-MM-DD"
                        }), 400
                    
                    amount = repayment.get('amount')
                    if not isinstance(amount, (int, float)) or amount <= 0:
                        print(f"[IE-API] err: participant {i} repayment {j} invalid amount")
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"participants[{i}].repayments[{j}].amount", 
                            "message": "还本金额必须大于0"
                        }), 400
                    
                    total_repayment += amount
                
                # 检查累计还本不能超过本金
                if total_repayment > participant['principal']:
                    print(f"[IE-API] err: participant {i} total repayment exceeds principal")
                    return jsonify({
                        "error_code": "invalid_field", 
                        "field_path": f"participants[{i}].repayments", 
                        "message": f"累计还本({total_repayment})不能超过本金({participant['principal']})"
                    }), 400
        
        # 单行模式验证
        elif has_top_principal:
            if not isinstance(data.get('principal'), (int, float)) or data['principal'] <= 0:
                print("[IE-API] err: invalid top-level principal")
                return jsonify({"error_code": "invalid_field", "field_path": "principal", "message": "本金必须大于0"}), 400
            
            repayments = data.get('repayments', [])
            if repayments and isinstance(repayments, list):
                total_repayment = 0
                for i, repayment in enumerate(repayments):
                    if not repayment.get('date'):
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"repayments[{i}].date", 
                            "message": "还本日期不能为空"
                        }), 400
                    
                    try:
                        repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d')
                        if repayment_date <= start_date or repayment_date > end_date:
                            return jsonify({
                                "error_code": "invalid_field", 
                                "field_path": f"repayments[{i}].date", 
                                "message": "还本日期必须在(start_date, end_date]区间内"
                            }), 400
                    except ValueError:
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"repayments[{i}].date", 
                            "message": "还本日期格式必须为YYYY-MM-DD"
                        }), 400
                    
                    amount = repayment.get('amount')
                    if not isinstance(amount, (int, float)) or amount <= 0:
                        return jsonify({
                            "error_code": "invalid_field", 
                            "field_path": f"repayments[{i}].amount", 
                            "message": "还本金额必须大于0"
                        }), 400
                    
                    total_repayment += amount
                
                if total_repayment > data['principal']:
                    return jsonify({
                        "error_code": "invalid_field", 
                        "field_path": "repayments", 
                        "message": f"累计还本({total_repayment})不能超过本金({data['principal']})"
                    }), 400
        else:
            print("[IE-API] err: no principal source")
            return jsonify({"error_code": "missing_field", "field_path": "principal", "message": "必须提供principal或participants"}), 400
        
        # 检查是否为Tranche模式
        is_tranche_mode = has_participants and any('tranches' in p for p in data['participants'])
        
        if is_tranche_mode:
            print("[IE-API] calc start: tranche mode detected")
        else:
            print(f"[IE-API] calc start: mode={data.get('rate_mode', 'unknown')}")
        
        # 转换为旧格式以兼容现有计算引擎
        if has_participants:
            if is_tranche_mode:
                # Tranche模式：不传递全局利率参数，每个tranche有自己的rate_params
                result = calculate_interest_segments(
                    {'start_date': data['start_date'], 'end_date': data['end_date']},
                    data['participants']
                )
            else:
                # 传统多行模式：使用全局利率参数
                result = calculate_interest_segments(
                    {'rate_mode': data['rate_mode'], 'start_date': data['start_date'], 'end_date': data['end_date'],
                     'fixed_rate': data.get('fixed_rate'), 'lpr_term': data.get('lpr_term'),
                     'spread_bps': data.get('spread_bps'), 'disbursement_date': data.get('disbursement_date'),
                     'lpr_basis': data.get('lpr_basis', 'repricing_day'),
                     'repricing_mode': data.get('repricing_mode', 'anchored'),
                     'repricing_frequency': data.get('repricing_frequency', 'annual')},
                    data['participants']
                )
        else:
            # 单行模式转换为participants格式
            single_participant = {
                'name': '参与行A',
                'principal': data['principal'],
                'repayments': data.get('repayments', [])
            }
            result = calculate_interest_segments(
                {'rate_mode': data['rate_mode'], 'start_date': data['start_date'], 'end_date': data['end_date'],
                 'fixed_rate': data.get('fixed_rate'), 'lpr_term': data.get('lpr_term'),
                 'spread_bps': data.get('spread_bps'), 'disbursement_date': data.get('disbursement_date'),
                 'lpr_basis': data.get('lpr_basis', 'repricing_day'),
                 'repricing_mode': data.get('repricing_mode', 'anchored'),
                 'repricing_frequency': data.get('repricing_frequency', 'annual')},
                [single_participant]
            )
        
        print(f"[IE-API] calc ok: total={result.get('grand_total_interest', 0):.2f}")
        return create_response(result, "利息计算成功")
    
    except ValueError as e:
        print(f"[IE-API] ValueError: {str(e)}")
        return jsonify({"error_code": "calculation_error", "message": str(e)}), 400
    except Exception as e:
        print(f"[IE-API] Exception: {str(e)}")
        return jsonify({"error_code": "internal_error", "message": f"计算失败: {str(e)}"}), 500

@app.route('/api/interest/prefill', methods=['GET'])
def get_interest_prefill():
    """获取利息计算预填数据"""
    try:
        customer_id = request.args.get('customer_id')
        if not customer_id:
            return create_response(None, "客户ID不能为空", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取最近的计算记录
        cursor.execute('''
            SELECT * FROM interest_calculations 
            WHERE customer_id = ? 
            ORDER BY created_at DESC 
            LIMIT 1
        ''', (customer_id,))
        
        result = cursor.fetchone()
        conn.close()
        
        if result:
            # 转换为字典格式
            columns = [desc[0] for desc in cursor.description]
            data = dict(zip(columns, result))
            
            # 解析JSON字段
            if data.get('participants_data'):
                data['participants_data'] = json.loads(data['participants_data'])
            if data.get('custom_repricing_dates'):
                data['custom_repricing_dates'] = json.loads(data['custom_repricing_dates'])
            
            return create_response(data, "获取预填数据成功")
        else:
            return create_response({}, "未找到预填数据")
    
    except Exception as e:
        return create_response(None, f"获取预填数据失败: {str(e)}", 500)

@app.route('/api/interest/prefill', methods=['POST'])
def save_interest_prefill():
    """保存利息计算数据"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        customer_id = data.get('customer_id')
        if not customer_id:
            return create_response(None, "客户ID不能为空", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 准备数据
        calculation_id = data.get('id') or str(__import__('uuid').uuid4())
        
        # JSON字段处理
        participants_data = json.dumps(data.get('participants_data', []))
        custom_repricing_dates = json.dumps(data.get('custom_repricing_dates', []))
        calculation_result = json.dumps(data.get('calculation_result', {}))
        
        # 插入或更新数据
        cursor.execute('''
            INSERT OR REPLACE INTO interest_calculations (
                id, customer_id, calculation_name, start_date, end_date, day_count,
                rate_mode, fixed_rate, lpr_term, spread_bps, disbursement_date,
                repricing_mode, repricing_frequency, custom_repricing_dates, lpr_basis,
                anchor_mode, custom_anchor_date, rate_floor, rate_cap, apply_cap_floor,
                participants_data, calculation_result, grand_total_interest,
                engine_version, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ''', (
            calculation_id, customer_id, data.get('calculation_name'),
            data.get('start_date'), data.get('end_date'), data.get('day_count', 'ACT/360'),
            data.get('rate_mode'), data.get('fixed_rate'), data.get('lpr_term'), 
            data.get('spread_bps'), data.get('disbursement_date'),
            data.get('repricing_mode', 'anchored'), data.get('repricing_frequency'),
            custom_repricing_dates, data.get('lpr_basis', 'repricing_day'),
            data.get('anchor_mode', 'first_disbursement'), data.get('custom_anchor_date'),
            data.get('rate_floor'), data.get('rate_cap'), data.get('apply_cap_floor', False),
            participants_data, calculation_result, data.get('grand_total_interest'),
            'v1.0.0'
        ))
        
        conn.commit()
        conn.close()
        
        return create_response({'id': calculation_id}, "保存成功")
    
    except Exception as e:
        return create_response(None, f"保存失败: {str(e)}", 500)

# ================================
# 利息计算批量导入API
# ================================

@app.route('/api/interest/download-template', methods=['GET'])
def download_interest_template():
    """下载利息计算模板"""
    try:
        import io
        import xlsxwriter
        
        # 创建Excel文件
        output = io.BytesIO()
        workbook = xlsxwriter.Workbook(output, {'in_memory': True})
        
        # 样式定义
        header_format = workbook.add_format({
            'bold': True,
            'bg_color': '#4472C4',
            'font_color': 'white',
            'border': 1,
            'align': 'center'
        })
        
        example_format = workbook.add_format({
            'bg_color': '#F2F2F2',
            'border': 1
        })
        
        # Sheet1: 数据录入
        data_sheet = workbook.add_worksheet('数据录入')
        
        # 设置列宽
        data_sheet.set_column('A:A', 20)  # customer_name
        data_sheet.set_column('B:C', 12)  # dates
        data_sheet.set_column('D:D', 15)  # principal
        data_sheet.set_column('E:E', 15)  # rate_mode
        data_sheet.set_column('F:F', 12)  # fixed_rate
        data_sheet.set_column('G:H', 12)  # lpr fields
        data_sheet.set_column('I:I', 15)  # disbursement_date
        data_sheet.set_column('J:K', 50)  # JSON fields
        
        # 表头
        headers = [
            '客户名称\n(customer_name)', '起息日\n(start_date)', '结息日\n(end_date)', 
            '本金-万元\n(principal)', '利率模式\n(rate_mode)', '固定利率\n(fixed_rate)', 
            'LPR期限\n(lpr_term)', '点差BP\n(spread_bps)', '放款日期\n(disbursement_date)',
            '还本计划JSON\n(repayments)', '新增提款JSON\n(drawdowns)'
        ]
        
        for col, header in enumerate(headers):
            data_sheet.write(0, col, header, header_format)
        
        # 示例数据
        examples = [
            ['华为技术有限公司', '2024-01-15', '2024-12-31', 1000, 'fixed', 0.034, '', '', '', '', ''],
            ['腾讯科技', '2024-02-01', '2024-12-31', 500, 'lpr_spread', '', '1Y', -60, '2024-02-01', '[{"date":"2024-06-01","amount":2000000}]', ''],
            ['阿里巴巴', '2024-03-01', '2024-12-31', 800, 'lpr_spread', '', '5Y+', 40, '2024-03-01', '', '[{"date":"2024-05-01","amount":1000000}]']
        ]
        
        for row, example in enumerate(examples, 1):
            for col, value in enumerate(example):
                data_sheet.write(row, col, value, example_format)
        
        # Sheet2: 字段说明
        help_sheet = workbook.add_worksheet('字段说明')
        help_sheet.set_column('A:A', 20)
        help_sheet.set_column('B:B', 40)
        help_sheet.set_column('C:C', 60)
        
        help_headers = ['字段名', '说明', '示例/备注']
        for col, header in enumerate(help_headers):
            help_sheet.write(0, col, header, header_format)
        
        help_data = [
            ['customer_name', '客户名称（必填）', '华为技术有限公司'],
            ['start_date', '起息日（必填）', '2024-01-15，格式：YYYY-MM-DD'],
            ['end_date', '结息日（必填）', '2024-12-31，格式：YYYY-MM-DD'],
            ['principal', '本金-万元（必填）', '1000，以万元为单位'],
            ['rate_mode', '利率模式（必填）', 'fixed=固定利率，lpr_spread=LPR+点差'],
            ['fixed_rate', '固定利率', '0.034，当rate_mode=fixed时必填，小数形式'],
            ['lpr_term', 'LPR期限', '1Y或5Y+，当rate_mode=lpr_spread时必填'],
            ['spread_bps', '点差BP', '-60，当rate_mode=lpr_spread时必填，可正可负'],
            ['disbursement_date', '放款日期', '2024-01-15，LPR模式时必填，用于锚定重定价'],
            ['repayments', '还本计划JSON', '[{"date":"2024-06-01","amount":2000000}]'],
            ['drawdowns', '新增提款JSON', '[{"date":"2024-05-01","amount":1000000}]']
        ]
        
        for row, data in enumerate(help_data, 1):
            for col, value in enumerate(data):
                help_sheet.write(row, col, value)
        
        # Sheet3: JSON示例
        json_sheet = workbook.add_worksheet('JSON格式示例')
        json_sheet.set_column('A:A', 20)
        json_sheet.set_column('B:B', 80)
        
        json_sheet.write(0, 0, 'JSON类型', header_format)
        json_sheet.write(0, 1, '格式示例', header_format)
        
        json_examples = [
            ['还本计划', '[{"date":"2024-06-15","amount":5000000},{"date":"2024-12-15","amount":3000000}]'],
            ['新增提款', '[{"date":"2024-03-15","amount":2000000},{"date":"2024-06-15","amount":1500000}]'],
            ['复合示例', '可以在同一笔放款中同时包含还本和新增提款']
        ]
        
        for row, data in enumerate(json_examples, 1):
            for col, value in enumerate(data):
                json_sheet.write(row, col, value)
        
        workbook.close()
        output.seek(0)
        
        return send_file(
            io.BytesIO(output.read()),
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name='利息计算批量导入模板.xlsx'
        )
        
    except Exception as e:
        return create_response(None, f"模板生成失败: {str(e)}", 500)

@app.route('/api/interest/batch-calculate', methods=['POST'])
def batch_calculate_interest():
    """Excel批量利息计算API"""
    try:
        # 检查文件上传
        if 'file' not in request.files:
            return create_response(None, "未找到上传文件", 400)
        
        file = request.files['file']
        if file.filename == '':
            return create_response(None, "未选择文件", 400)
        
        # 验证文件类型
        if not file.filename.lower().endswith(('.xlsx', '.xls')):
            return create_response(None, "文件格式错误，请上传Excel文件", 400)
        
        # 读取Excel文件
        try:
            df = pd.read_excel(file, sheet_name='数据录入')
            if df.empty:
                return create_response(None, "Excel文件中没有数据，请检查'数据录入'工作表", 400)
            print(f"📊 成功读取Excel文件，共{len(df)}行数据")
        except Exception as e:
            error_msg = str(e)
            if "No sheet named" in error_msg:
                return create_response(None, "Excel文件中未找到'数据录入'工作表，请使用标准模板", 400)
            return create_response(None, f"Excel文件读取失败: {error_msg}", 400)
        
        # 数据验证和处理
        success_list = []
        error_list = []
        total_interest = 0
        
        for index, row in df.iterrows():
            row_number = index + 2  # Excel行号（从第2行开始）
            
            try:
                # 数据验证和清洗
                validation_result = validate_batch_row(row, row_number)
                if validation_result['errors']:
                    error_list.extend(validation_result['errors'])
                    continue
                
                # 构建计算请求数据
                calc_data = build_calculation_request(validation_result['data'])
                
                # 调用现有的利息计算引擎
                calc_result = calculate_interest_core(calc_data)
                
                # 记录成功结果
                success_item = {
                    'row_number': row_number,
                    'customer_name': validation_result['data']['customer_name'],
                    'start_date': validation_result['data']['start_date'],
                    'end_date': validation_result['data']['end_date'],
                    'principal': validation_result['data']['principal'] * 10000,  # 转换为元
                    'interest': calc_result.get('grand_total_interest', 0),
                    'engine_version': calc_result.get('engine_version', 'v1.0.0')
                }
                success_list.append(success_item)
                total_interest += success_item['interest']
                
            except Exception as e:
                error_list.append({
                    'row_number': row_number,
                    'error': f"计算失败: {str(e)}"
                })
        
        # 构建响应数据
        result_data = {
            'total_calculations': len(df),
            'success_count': len(success_list),
            'error_count': len(error_list),
            'total_interest': total_interest,
            'success_list': success_list,
            'error_list': error_list
        }
        
        return create_response(result_data, f"批量计算完成：成功{len(success_list)}条，失败{len(error_list)}条")
        
    except Exception as e:
        return create_response(None, f"批量计算失败: {str(e)}", 500)

def validate_batch_row(row, row_number):
    """验证单行数据"""
    errors = []
    data = {}
    
    try:
        # 必填字段验证
        customer_name = str(row.get('客户名称', '')).strip()
        if not customer_name or customer_name == 'nan':
            errors.append({'row_number': row_number, 'error': '客户名称不能为空'})
            return {'errors': errors, 'data': None}
        data['customer_name'] = customer_name
        
        # 日期字段验证
        try:
            start_date = pd.to_datetime(row.get('起息日')).strftime('%Y-%m-%d')
            end_date = pd.to_datetime(row.get('结息日')).strftime('%Y-%m-%d')
            data['start_date'] = start_date
            data['end_date'] = end_date
            
            if pd.to_datetime(start_date) >= pd.to_datetime(end_date):
                errors.append({'row_number': row_number, 'error': '起息日必须早于结息日'})
        except:
            errors.append({'row_number': row_number, 'error': '日期格式错误，请使用YYYY-MM-DD格式'})
        
        # 本金验证
        try:
            principal = float(row.get('本金-万元', 0))
            if principal <= 0:
                errors.append({'row_number': row_number, 'error': '本金必须大于0'})
            data['principal'] = principal
        except:
            errors.append({'row_number': row_number, 'error': '本金格式错误，请输入数字'})
        
        # 利率模式验证
        rate_mode = str(row.get('利率模式', '')).strip().lower()
        if rate_mode not in ['fixed', 'lpr_spread']:
            errors.append({'row_number': row_number, 'error': '利率模式只能是fixed或lpr_spread'})
        data['rate_mode'] = rate_mode
        
        # 固定利率验证
        if rate_mode == 'fixed':
            try:
                fixed_rate = float(row.get('固定利率', 0))
                if fixed_rate <= 0:
                    errors.append({'row_number': row_number, 'error': '固定利率模式下，固定利率必须大于0'})
                data['fixed_rate'] = fixed_rate
            except:
                errors.append({'row_number': row_number, 'error': '固定利率格式错误'})
        
        # LPR+点差验证
        elif rate_mode == 'lpr_spread':
            lpr_term = str(row.get('LPR期限', '')).strip()
            if lpr_term not in ['1Y', '5Y+']:
                errors.append({'row_number': row_number, 'error': 'LPR期限只能是1Y或5Y+'})
            data['lpr_term'] = lpr_term
            
            try:
                spread_bps = int(row.get('点差BP', 0))
                data['spread_bps'] = spread_bps
            except:
                errors.append({'row_number': row_number, 'error': '点差必须是整数'})
            
            try:
                disbursement_date = pd.to_datetime(row.get('放款日期')).strftime('%Y-%m-%d')
                data['disbursement_date'] = disbursement_date
            except:
                errors.append({'row_number': row_number, 'error': 'LPR模式下放款日期不能为空'})
        
        # JSON字段验证（可选）
        repayments_json = str(row.get('还本计划JSON', '')).strip()
        if repayments_json and repayments_json != 'nan':
            try:
                import json
                repayments = json.loads(repayments_json)
                if isinstance(repayments, list):
                    data['repayments'] = repayments
            except:
                errors.append({'row_number': row_number, 'error': '还本计划JSON格式错误'})
        
        drawdowns_json = str(row.get('新增提款JSON', '')).strip()
        if drawdowns_json and drawdowns_json != 'nan':
            try:
                import json
                drawdowns = json.loads(drawdowns_json)
                if isinstance(drawdowns, list):
                    data['drawdowns'] = drawdowns
            except:
                errors.append({'row_number': row_number, 'error': '新增提款JSON格式错误'})
        
    except Exception as e:
        errors.append({'row_number': row_number, 'error': f'数据处理错误: {str(e)}'})
    
    return {'errors': errors, 'data': data if not errors else None}

def build_calculation_request(data):
    """构建计算请求数据"""
    calc_data = {
        'start_date': data['start_date'],
        'end_date': data['end_date'],
        'rate_mode': data['rate_mode']
    }
    
    # 利率参数
    if data['rate_mode'] == 'fixed':
        calc_data['fixed_rate'] = data['fixed_rate']
    else:
        calc_data['lpr_term'] = data['lpr_term']
        calc_data['spread_bps'] = data['spread_bps']
        calc_data['disbursement_date'] = data['disbursement_date']
        calc_data['lpr_basis'] = 'repricing_day'
        calc_data['repricing_mode'] = 'anchored'
        calc_data['repricing_frequency'] = 'annual'
    
    # 本金和还本数据
    calc_data['principal'] = data['principal'] * 10000  # 万元转元
    calc_data['repayments'] = data.get('repayments', [])
    
    # 新增提款处理（转为参与行结构）
    drawdowns = data.get('drawdowns', [])
    if drawdowns:
        # 为了支持新增提款，需要使用参与行模式
        calc_data['participants'] = [{
            'name': data['customer_name'],
            'principal': data['principal'] * 10000,
            'repayments': data.get('repayments', []),
            'drawdowns': drawdowns
        }]
        # 移除顶层的principal和repayments
        calc_data.pop('principal', None)
        calc_data.pop('repayments', None)
    
    return calc_data

def calculate_interest_core(data):
    """调用核心利息计算引擎"""
    # 重用现有的利息计算逻辑
    # 这里调用与 /api/interest/compute 相同的计算引擎
    
    # 数据验证
    start_date = data['start_date']
    end_date = data['end_date']
    rate_mode = data['rate_mode']
    
    # 根据数据结构选择计算引擎
    if 'participants' in data:
        # 多参与行模式（包含新增提款）
        result = calculate_interest_segments_multi_participant(data)
    else:
        # 单一模式
        result = calculate_interest_segments_single(data)
    
    return result

def calculate_interest_segments_single(data):
    """单一贷款利息计算"""
    # 简化版本的利息计算，实际应该调用完整的计算引擎
    start_date = datetime.strptime(data['start_date'], '%Y-%m-%d').date()
    end_date = datetime.strptime(data['end_date'], '%Y-%m-%d').date()
    principal = data['principal']
    
    days = (end_date - start_date).days + 1  # 含首含尾
    
    if data['rate_mode'] == 'fixed':
        annual_rate = data['fixed_rate']
    else:
        # LPR模式简化计算，实际应该查询LPR数据
        base_lpr = 0.032  # 假设的LPR基准利率
        annual_rate = base_lpr + (data['spread_bps'] / 10000)
    
    # 简单的利息计算（实际应该考虑还本等复杂情况）
    interest = principal * annual_rate * days / 360
    
    return {
        'grand_total_interest': round(interest, 2),
        'engine_version': 'batch-v1.0.0',
        'segments': [{
            'start': data['start_date'],
            'end': data['end_date'],
            'days': days,
            'principal': principal,
            'annual_rate': annual_rate,
            'interest': round(interest, 2)
        }]
    }

def calculate_interest_segments_multi_participant(data):
    """多参与行利息计算（简化版）"""
    total_interest = 0
    participants_result = []
    
    for participant in data['participants']:
        # 简化的参与行计算
        single_data = {
            'start_date': data['start_date'],
            'end_date': data['end_date'],
            'rate_mode': data['rate_mode'],
            'principal': participant['principal']
        }
        
        # 复制利率参数
        if data['rate_mode'] == 'fixed':
            single_data['fixed_rate'] = data['fixed_rate']
        else:
            single_data['lpr_term'] = data['lpr_term']
            single_data['spread_bps'] = data['spread_bps']
            single_data['disbursement_date'] = data['disbursement_date']
        
        result = calculate_interest_segments_single(single_data)
        total_interest += result['grand_total_interest']
        
        participants_result.append({
            'name': participant['name'],
            'subtotal_interest': result['grand_total_interest'],
            'segments': result['segments']
        })
    
    return {
        'grand_total_interest': round(total_interest, 2),
        'engine_version': 'batch-multi-v1.0.0',
        'participants': participants_result
    }


# ================================
# Tranche（子贷）利息计算引擎 v1.1.0-tranche
# ================================

def calculate_tranche_interest_segments(global_params, participants):
    """【v1.1.0-tranche】Tranche（子贷）利息计算引擎 - 支持多子贷独立计息"""
    # 解析全局参数
    start_date = datetime.strptime(global_params['start_date'], '%Y-%m-%d').date()
    end_date = datetime.strptime(global_params['end_date'], '%Y-%m-%d').date()
    
    if start_date > end_date:
        raise ValueError("起息日不能晚于结息日")
    
    # 验证并应用还本分配策略
    participants = validate_and_apply_tranche_repayment_allocation(participants)
    
    # 验证tranche数据模型
    validate_tranche_data_model(participants, start_date, end_date)
    
    # 第1步：汇总全局有效起始日序列 E
    E = generate_tranche_global_breakpoints(global_params, participants, start_date, end_date)
    
    # 第2步：生成全局分段
    global_segments = generate_global_segments_from_breakpoints(E, start_date, end_date)
    
    # 第3步：每个参与行的tranche独立计息
    participant_results = []
    participant_subtotals = []  # 用于DECIMAL精度汇总
    
    for participant in participants:
        participant_total = Decimal('0')
        tranche_results = []
        
        for tranche in participant['tranches']:
            tranche_segments = calculate_tranche_segments(
                tranche, participant, global_params, global_segments, start_date, end_date
            )
            
            tranche_subtotal = sum(Decimal(str(seg['interest'])) for seg in tranche_segments)
            participant_total += tranche_subtotal
            
            tranche_results.append({
                'tranche_id': tranche['tranche_id'],
                'subtotal_interest': float(tranche_subtotal),
                'segments': tranche_segments
            })
        
        participant_results.append({
            'name': participant['name'],
            'subtotal_interest': float(participant_total),
            'tranches': tranche_results
        })
        participant_subtotals.append(participant_total)
    
    # 计算总计
    grand_total_decimal = sum(participant_subtotals)
    grand_total_final = grand_total_decimal.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    
    # 生成断点列表（用于返回，移除结束边界）
    breakpoints_for_return = [bp for bp in E if bp <= end_date]
    
    result = {
        'participants': participant_results,
        'grand_total_interest': float(grand_total_final),
        'breakpoints': [bp.strftime('%Y-%m-%d') for bp in sorted(breakpoints_for_return)],
        'engine_version': 'v1.1.0-tranche'
    }
    
    # 自检断言：确保天数和边界一致性
    validate_tranche_segments_consistency(result, start_date, end_date)
    
    return result

def validate_tranche_data_model(participants, start_date, end_date):
    """验证Tranche数据模型"""
    seen_tranche_ids = set()
    
    for participant in participants:
        if not participant.get('name'):
            raise ValueError("参与行名称不能为空")
        
        if not participant.get('tranches'):
            raise ValueError(f"参与行 '{participant['name']}' 必须包含至少一个tranche")
        
        for tranche in participant['tranches']:
            # 验证tranche基本字段
            if not tranche.get('tranche_id'):
                raise ValueError(f"参与行 '{participant['name']}' 的tranche缺少tranche_id")
            
            tranche_id = tranche['tranche_id']
            if tranche_id in seen_tranche_ids:
                raise ValueError(f"tranche_id '{tranche_id}' 重复")
            seen_tranche_ids.add(tranche_id)
            
            if not isinstance(tranche.get('principal'), (int, float)) or tranche['principal'] <= 0:
                raise ValueError(f"tranche '{tranche_id}' 本金必须大于0")
            
            if not tranche.get('disbursement_date'):
                raise ValueError(f"tranche '{tranche_id}' 缺少disbursement_date")
            
            # 验证disbursement_date：允许历史放款，但不能晚于结息日
            disbursement_date = datetime.strptime(tranche['disbursement_date'], '%Y-%m-%d').date()
            if disbursement_date > end_date:
                raise ValueError(f"tranche '{tranche_id}' 的disbursement_date不能晚于结息日{end_date}")
            
            # 验证利率参数
            rate_params = tranche.get('rate_params', {})
            if not rate_params.get('rate_mode'):
                raise ValueError(f"tranche '{tranche_id}' 缺少rate_params.rate_mode")
            
            if rate_params['rate_mode'] == 'lpr_spread':
                if not rate_params.get('lpr_term') or rate_params['lpr_term'] not in ['1Y', '5Y+']:
                    raise ValueError(f"tranche '{tranche_id}' 的lpr_term必须为1Y或5Y+")
                if not isinstance(rate_params.get('spread_bps'), int):
                    raise ValueError(f"tranche '{tranche_id}' 的spread_bps必须为整数")
            elif rate_params['rate_mode'] == 'fixed':
                if not isinstance(rate_params.get('fixed_rate'), (int, float)) or rate_params['fixed_rate'] <= 0:
                    raise ValueError(f"tranche '{tranche_id}' 的fixed_rate必须大于0")
            else:
                raise ValueError(f"tranche '{tranche_id}' 的rate_mode必须为fixed或lpr_spread")
            
            # 验证还本记录
            repayments = tranche.get('repayments', [])
            total_repayment = 0
            for repayment in repayments:
                if not repayment.get('date'):
                    raise ValueError(f"tranche '{tranche_id}' 的还本记录缺少date")
                
                repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d').date()
                if not (start_date < repayment_date <= end_date):
                    raise ValueError(f"tranche '{tranche_id}' 的还本日期必须在({start_date}, {end_date}]范围内")
                
                if not isinstance(repayment.get('amount'), (int, float)) or repayment['amount'] <= 0:
                    raise ValueError(f"tranche '{tranche_id}' 的还本金额必须大于0")
                
                total_repayment += repayment['amount']
            
            if total_repayment > tranche['principal']:
                raise ValueError(f"tranche '{tranche_id}' 累计还本({total_repayment})不能超过本金({tranche['principal']})")

def generate_tranche_global_breakpoints(global_params, participants, start_date, end_date):
    """生成Tranche模式的全局断点序列"""
    E = {start_date}  # 起息日
    
    # 添加所有子贷的首次放款日（如果在计息期间内）
    for participant in participants:
        for tranche in participant['tranches']:
            disbursement_date = datetime.strptime(tranche['disbursement_date'], '%Y-%m-%d').date()
            if start_date <= disbursement_date <= end_date:
                E.add(disbursement_date)
    
    # 添加重定价日期（基于各子贷自己的锚点）
    if global_params.get('repricing_mode') == 'anchored':
        for participant in participants:
            for tranche in participant['tranches']:
                if tranche['rate_params'].get('rate_mode') == 'lpr_spread':
                    disbursement_date = datetime.strptime(tranche['disbursement_date'], '%Y-%m-%d').date()
                    anchor_month, anchor_day = disbursement_date.month, disbursement_date.day
                    
                    # 查找锚点对应的重定价日期
                    for year in range(start_date.year, end_date.year + 1):
                        try:
                            repricing_date = date(year, anchor_month, anchor_day)
                        except ValueError:
                            # 处理2月29日等特殊情况
                            last_day = calendar.monthrange(year, anchor_month)[1]
                            repricing_date = date(year, anchor_month, min(anchor_day, last_day))
                        
                        # 只添加在计息期间内且不是首贷年份的重定价日
                        if (start_date < repricing_date <= end_date and 
                            repricing_date.year > disbursement_date.year):
                            E.add(repricing_date)
    
    # 添加所有还本日期
    for participant in participants:
        for tranche in participant['tranches']:
            for repayment in tranche.get('repayments', []):
                repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d').date()
                if start_date <= repayment_date <= end_date:
                    E.add(repayment_date)
    
    # 添加结息日+1
    E.add(end_date + timedelta(days=1))
    
    return sorted(E)

def generate_global_segments_from_breakpoints(E, start_date, end_date):
    """从断点序列生成全局分段"""
    segments = []
    
    for i in range(len(E) - 1):
        seg_start = E[i]
        seg_end = min(E[i + 1] - timedelta(days=1), end_date)
        
        if seg_start <= seg_end:
            days = (seg_end - seg_start).days + 1
            segments.append({
                'start': seg_start,
                'end': seg_end,
                'days': days
            })
    
    return segments

def calculate_tranche_segments(tranche, participant, global_params, global_segments, start_date, end_date):
    """计算单个tranche在全局分段中的利息"""
    tranche_segments = []
    tranche_id = tranche['tranche_id']
    disbursement_date = datetime.strptime(tranche['disbursement_date'], '%Y-%m-%d').date()
    current_principal = Decimal(str(tranche['principal']))
    
    # 处理还本映射
    repayments = {}
    for repayment in tranche.get('repayments', []):
        repayment_date = datetime.strptime(repayment['date'], '%Y-%m-%d').date()
        if start_date <= repayment_date <= end_date:
            repayments[repayment_date] = Decimal(str(repayment['amount']))
    
    # 确定重定价日期集合
    repricing_dates = set()
    if (global_params.get('repricing_mode') == 'anchored' and 
        tranche['rate_params'].get('rate_mode') == 'lpr_spread'):
        anchor_month, anchor_day = disbursement_date.month, disbursement_date.day
        for year in range(start_date.year, end_date.year + 1):
            try:
                repricing_date = date(year, anchor_month, anchor_day)
            except ValueError:
                last_day = calendar.monthrange(year, anchor_month)[1]
                repricing_date = date(year, anchor_month, min(anchor_day, last_day))
            
            if (start_date < repricing_date <= end_date and 
                repricing_date.year > disbursement_date.year):
                repricing_dates.add(repricing_date)
    
    for seg in global_segments:
        seg_start = seg['start']
        seg_end = seg['end']
        days = seg['days']
        
        # 检查tranche是否在此段存续
        if seg_start < disbursement_date:
            # tranche还未开始
            continue
        
        # 处理段开始日的还本
        if seg_start in repayments:
            repayment_amount = repayments[seg_start]
            current_principal -= repayment_amount
        
        if current_principal <= 0:
            continue
        
        # 确定利率
        annual_rate, lpr_date_used, lpr_value_used = determine_tranche_segment_rate(
            seg_start, tranche, global_params, repricing_dates, disbursement_date
        )
        
        # 计算利息
        interest_unrounded = current_principal * Decimal(str(annual_rate)) * Decimal(str(days)) / Decimal('360')
        interest = interest_unrounded.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        
        tranche_segments.append({
            'start': seg_start.strftime('%Y-%m-%d'),
            'end': seg_end.strftime('%Y-%m-%d'),
            'days': days,
            'principal': float(current_principal),
            'annual_rate': annual_rate,
            'lpr_date_used': lpr_date_used,
            'lpr_value_used': lpr_value_used,
            'interest_unrounded': float(interest_unrounded),
            'interest': float(interest)
        })
    
    return tranche_segments

def determine_tranche_segment_rate(seg_start, tranche, global_params, repricing_dates, disbursement_date):
    """确定tranche段的利率"""
    rate_params = tranche['rate_params']
    
    if rate_params['rate_mode'] == 'fixed':
        annual_rate = rate_params['fixed_rate']
        return annual_rate, None, None
    
    elif rate_params['rate_mode'] == 'lpr_spread':
        lpr_term = rate_params['lpr_term']
        spread_bps = rate_params['spread_bps']
        
        # 判断是否为重定价日
        if seg_start in repricing_dates:
            # 重定价日：使用T-1工作日的LPR
            base_date = get_previous_business_day(seg_start)
            lpr_date_used, lpr_value_used = get_lpr_rate_from_db(lpr_term, base_date)
        else:
            # 非重定价日：使用锚回溯逻辑
            lpr_date_used, lpr_value_used = get_lpr_rate_for_anchor_date(
                lpr_term, disbursement_date, seg_start, 'repricing_day'
            )
        
        # 计算最终利率
        spread = Decimal(str(spread_bps)) / Decimal('10000')
        annual_rate = Decimal(str(lpr_value_used)) + spread
        
        # 应用利率上下限（如果设置）
        if global_params.get('apply_cap_floor', False):
            rate_floor = global_params.get('rate_floor')
            rate_cap = global_params.get('rate_cap')
            if rate_floor is not None:
                annual_rate = max(annual_rate, Decimal(str(rate_floor)))
            if rate_cap is not None:
                annual_rate = min(annual_rate, Decimal(str(rate_cap)))
        
        # 执行利率保留5位小数
        annual_rate = annual_rate.quantize(Decimal('0.00001'), rounding=ROUND_HALF_UP)
        
        return float(annual_rate), lpr_date_used, lpr_value_used
    
    else:
        raise ValueError(f"无效的利率模式: {rate_params['rate_mode']}")

def validate_tranche_segments_consistency(result, start_date, end_date):
    """验证Tranche分段一致性"""
    try:
        expected_total_days = (end_date - start_date).days + 1
        
        for participant in result['participants']:
            for tranche in participant['tranches']:
                segments = tranche['segments']
                
                if not segments:
                    continue
                    
                # 断言1：对任意相邻段：next.start == prev.end + 1
                for i in range(len(segments) - 1):
                    current_end = datetime.strptime(segments[i]['end'], '%Y-%m-%d').date()
                    next_start = datetime.strptime(segments[i+1]['start'], '%Y-%m-%d').date()
                    
                    if next_start != current_end + timedelta(days=1):
                        debug_info = {
                            'participant': participant['name'],
                            'tranche_id': tranche['tranche_id'],
                            'segment_index': i,
                            'current_segment': {'start': segments[i]['start'], 'end': segments[i]['end']},
                            'next_segment': {'start': segments[i+1]['start'], 'end': segments[i+1]['end']},
                            'breakpoints': result['breakpoints']
                        }
                        raise ValueError(f"Tranche边界一致性断言失败: next.start={next_start} != prev.end+1={current_end + timedelta(days=1)}, debug_info={debug_info}")
                        
    except Exception as e:
        raise RuntimeError(f"Interest Engine v1.1.0-tranche 自检断言失败: {str(e)}")


# ================================
# 还本分配策略算法 v1.1.0-tranche
# ================================

def allocate_repayment_to_tranches(participant, repayment_date, repayment_amount, allocation_strategy='pro_rata'):
    """
    【v1.1.0-tranche】还本分配策略算法 - 将参与行级别还本分配到各子贷
    
    Args:
        participant: 参与行数据（包含多个tranches）
        repayment_date: 还本日期
        repayment_amount: 还本总金额
        allocation_strategy: 分配策略 ('pro_rata', 'fifo', 'lifo', 'explicit')
    
    Returns:
        dict: {tranche_id: allocated_amount}
    """
    active_tranches = []
    
    # 找出在还本日期时仍存续的子贷
    for tranche in participant.get('tranches', []):
        disbursement_date = datetime.strptime(tranche['disbursement_date'], '%Y-%m-%d').date()
        if isinstance(repayment_date, str):
            repayment_date_obj = datetime.strptime(repayment_date, '%Y-%m-%d').date()
        else:
            repayment_date_obj = repayment_date
            
        if disbursement_date <= repayment_date_obj:
            # 计算该子贷在还本日期时的剩余本金
            remaining_principal = Decimal(str(tranche['principal']))
            
            # 扣减之前的还本
            for prev_repayment in tranche.get('repayments', []):
                prev_date = datetime.strptime(prev_repayment['date'], '%Y-%m-%d').date()
                if prev_date <= repayment_date_obj:
                    remaining_principal -= Decimal(str(prev_repayment['amount']))
            
            if remaining_principal > 0:
                active_tranches.append({
                    'tranche_id': tranche['tranche_id'],
                    'remaining_principal': remaining_principal,
                    'disbursement_date': disbursement_date,
                    'tranche': tranche
                })
    
    if not active_tranches:
        raise ValueError(f"还本日期 {repayment_date} 时没有存续的子贷")
    
    allocation_result = {}
    remaining_amount = Decimal(str(repayment_amount))
    
    if allocation_strategy == 'pro_rata':
        # 按比例分配：根据各子贷剩余本金比例分配
        total_remaining = sum(t['remaining_principal'] for t in active_tranches)
        
        for i, tranche_info in enumerate(active_tranches):
            if i == len(active_tranches) - 1:
                # 最后一个子贷分配剩余金额（避免精度问题）
                allocated = remaining_amount
            else:
                ratio = tranche_info['remaining_principal'] / total_remaining
                allocated = (Decimal(str(repayment_amount)) * ratio).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
                remaining_amount -= allocated
            
            allocation_result[tranche_info['tranche_id']] = float(allocated)
    
    elif allocation_strategy == 'fifo':
        # 先进先出：按放款日期顺序分配
        sorted_tranches = sorted(active_tranches, key=lambda x: x['disbursement_date'])
        
        for tranche_info in sorted_tranches:
            available_principal = tranche_info['remaining_principal']
            allocated = min(remaining_amount, available_principal)
            
            allocation_result[tranche_info['tranche_id']] = float(allocated)
            remaining_amount -= allocated
            
            if remaining_amount <= 0:
                break
    
    elif allocation_strategy == 'lifo':
        # 后进先出：按放款日期倒序分配
        sorted_tranches = sorted(active_tranches, key=lambda x: x['disbursement_date'], reverse=True)
        
        for tranche_info in sorted_tranches:
            available_principal = tranche_info['remaining_principal']
            allocated = min(remaining_amount, available_principal)
            
            allocation_result[tranche_info['tranche_id']] = float(allocated)
            remaining_amount -= allocated
            
            if remaining_amount <= 0:
                break
    
    elif allocation_strategy == 'explicit':
        # 显式分配：需要在参与行数据中明确指定各子贷分配金额
        explicit_allocation = participant.get('repayment_explicit_allocation', {})
        date_key = repayment_date if isinstance(repayment_date, str) else repayment_date.strftime('%Y-%m-%d')
        
        if date_key not in explicit_allocation:
            raise ValueError(f"显式分配策略需要在 repayment_explicit_allocation['{date_key}'] 中指定分配明细")
        
        allocation_detail = explicit_allocation[date_key]
        for tranche_id, amount in allocation_detail.items():
            # 验证子贷是否存在且有足够本金
            tranche_info = next((t for t in active_tranches if t['tranche_id'] == tranche_id), None)
            if not tranche_info:
                raise ValueError(f"子贷 {tranche_id} 在还本日期 {date_key} 时不存在或已无剩余本金")
            
            if Decimal(str(amount)) > tranche_info['remaining_principal']:
                raise ValueError(f"子贷 {tranche_id} 显式分配金额 {amount} 超过剩余本金 {tranche_info['remaining_principal']}")
            
            allocation_result[tranche_id] = float(amount)
            remaining_amount -= Decimal(str(amount))
    
    else:
        raise ValueError(f"不支持的分配策略: {allocation_strategy}")
    
    # 验证分配总额
    total_allocated = sum(Decimal(str(amount)) for amount in allocation_result.values())
    if abs(total_allocated - Decimal(str(repayment_amount))) > Decimal('0.01'):
        raise ValueError(f"分配总额 {total_allocated} 与还本金额 {repayment_amount} 不匹配")
    
    return allocation_result

def apply_repayment_allocation_to_participant(participant):
    """
    【v1.1.0-tranche】对参与行应用还本分配策略
    将participant级别的repayments分配到各个tranche中
    
    Args:
        participant: 参与行数据
    
    Returns:
        participant: 更新后的参与行数据（各tranche包含分配后的repayments）
    """
    if 'repayments' not in participant or not participant['repayments']:
        return participant
    
    allocation_strategy = participant.get('repayment_allocation', 'pro_rata')
    
    # 为每个还本日期计算分配
    for repayment in participant['repayments']:
        repayment_date = repayment['date']
        repayment_amount = repayment['amount']
        
        # 计算分配结果
        allocation = allocate_repayment_to_tranches(
            participant, repayment_date, repayment_amount, allocation_strategy
        )
        
        # 将分配结果添加到对应的tranche中
        for tranche in participant['tranches']:
            tranche_id = tranche['tranche_id']
            if tranche_id in allocation:
                allocated_amount = allocation[tranche_id]
                
                # 初始化repayments数组（如果不存在）
                if 'repayments' not in tranche:
                    tranche['repayments'] = []
                
                # 添加分配的还本记录
                tranche['repayments'].append({
                    'date': repayment_date,
                    'amount': allocated_amount,
                    'allocation_source': 'participant_level',
                    'allocation_strategy': allocation_strategy
                })
    
    # 移除participant级别的repayments（已分配到tranche级别）
    participant.pop('repayments', None)
    
    return participant

def validate_and_apply_tranche_repayment_allocation(participants):
    """
    【v1.1.0-tranche】验证并应用tranche还本分配策略
    
    Args:
        participants: 参与行列表
    
    Returns:
        participants: 处理后的参与行列表
    """
    processed_participants = []
    
    for participant in participants:
        if 'tranches' not in participant:
            # 非tranche模式，直接保留
            processed_participants.append(participant)
            continue
        
        # 检查是否有participant级别的repayments需要分配
        if participant.get('repayments'):
            # 应用分配策略
            participant = apply_repayment_allocation_to_participant(participant)
        
        # 验证所有tranche的repayments合规性
        for tranche in participant['tranches']:
            tranche_repayments = tranche.get('repayments', [])
            total_repayment = sum(r['amount'] for r in tranche_repayments)
            
            if total_repayment > tranche['principal']:
                raise ValueError(f"子贷 {tranche['tranche_id']} 累计还本 {total_repayment} 超过本金 {tranche['principal']}")
        
        processed_participants.append(participant)
    
    return processed_participants

# ================================
# 利息计算模块文档生成API
# ================================

@app.route('/api/modules/interest-calculation/generate', methods=['POST'])
def generate_interest_calculation_document():
    """利息计算模块 - 生成付息通知书 - 优化版"""
    try:
        # 获取请求数据
        request_data = request.get_json()
        company_name = request_data.get('company_name')
        segments = request_data.get('segments', [])
        
        # 计算总利息（从分段数据中汇总）
        grand_total_interest = 0
        if segments:
            for segment in segments:
                interest = segment.get('interest', 0)
                if isinstance(interest, (int, float)):
                    grand_total_interest += interest
        
        # 如果前端有提供，则使用前端的值
        if request_data.get('grand_total_interest'):
            grand_total_interest = request_data.get('grand_total_interest', grand_total_interest)
        
        # 【调试】打印前端发送的数据格式
        print(f"🔍 [数据调试] 公司名称: {company_name}")
        print(f"🔍 [数据调试] 总利息: {grand_total_interest}")
        print(f"🔍 [数据调试] 分段数据数量: {len(segments)}")
        if segments:
            print(f"🔍 [数据调试] 第一个分段数据结构:")
            for key, value in segments[0].items():
                print(f"    {key}: {value} (类型: {type(value).__name__})")
            print(f"🔍 [数据调试] 最后一个分段数据结构:")
            for key, value in segments[-1].items():
                print(f"    {key}: {value} (类型: {type(value).__name__})")

        if not company_name:
            return create_response(None, "缺少公司名称参数", 400)

        if not segments:
            return create_response(None, "缺少利息计算分段数据", 400)

        # 连接数据库获取公司信息
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 检查公司数据
        cursor.execute("SELECT * FROM companies WHERE company_name = ?", (company_name,))
        company_data = cursor.fetchone()

        if not company_data:
            conn.close()
            return create_response(None, f"公司 '{company_name}' 在数据库中不存在", 404)

        # 获取列名
        cursor.execute("PRAGMA table_info(companies)")
        columns = [column[1] for column in cursor.fetchall()]
        company_dict = dict(zip(columns, company_data))

        conn.close()

        # 获取当前日期用于支付日期生成
        current_date = datetime.now()
        current_month = current_date.month
        current_year = current_date.year
        
        # 支付时间为当前月的21日和19日
        payment_date_21 = f"{current_year}年{current_month:02d}月21日"
        payment_date_19 = f"{current_year}年{current_month:02d}月19日"

        # 从数据库获取真实合同信息（用户输入的数据）
        contract_type = company_dict.get('contract_type', '')
        contract_number = company_dict.get('contract_number', '')
        
        # 如果合同类型为空，设置默认值或从请求数据中获取
        if not contract_type:
            # 优先从请求数据中获取用户选择的合同类型
            contract_type = request_data.get('contract_type', '流动资金贷款合同')
        
        # 如果合同号为空，从请求数据中获取或设置默认值
        if not contract_number:
            contract_number = request_data.get('contract_number', '')
        
        # 获取用户自定义的付息期间（如果有的话）
        custom_payment_period = request_data.get('payment_period', '')
        
        # 准备计息期间数据
        start_date = ""
        end_date = ""
        total_days = 0
        payment_period = custom_payment_period  # 优先使用用户输入
        
        if segments:
            start_date = segments[0].get('start', '')
            end_date = segments[-1].get('end', '')
            total_days = sum(segment.get('days', 0) for segment in segments)
            
            # 如果用户没有自定义付息期间，则根据结息日期计算
            if not payment_period and end_date:
                try:
                    end_date_obj = datetime.strptime(end_date, '%Y-%m-%d')
                    payment_period = f"{end_date_obj.year}年{end_date_obj.month}月"
                except:
                    payment_period = f"{current_year}年{current_month}月"
            elif not payment_period:
                payment_period = f"{current_year}年{current_month}月"
        
        # 构造参与行数据（用于表格汇总显示）
        participants_data = request_data.get('participants_data', [])
        if not participants_data and segments:
            # 如果没有提供参与行数据，从total_interest创建默认数据
            participants_data = [{
                'name': '参与行A',
                'subtotal_interest': grand_total_interest
            }]

        template_data = {
            'company_name': company_dict.get('company_name', ''),
            'contract_type': contract_type,
            'contract_number': contract_number,
            'payment_date_21': payment_date_21,
            'payment_date_19': payment_date_19,
            'notice_date': current_date.strftime('%Y年%m月%d日'),
            'total_interest': f"{grand_total_interest:,.2f}",
            'payment_period': payment_period,  # 使用新的格式：2025年9月
            'start_date': start_date,
            'end_date': end_date,
            'days': str(total_days),
            'segments': segments,  # 利息计算分段结果
            'participants_data': participants_data,  # 参与行数据用于表格显示
            'grand_total_interest': grand_total_interest
        }

        # 处理模板文件 - 使用标准占位符版本
        template_path = BASE_DIR / 'templates' / 'interest_calculation' / '付息通知书.docx'
        
        if not template_path.exists():
            return create_response(None, f"模板文件不存在: {template_path}", 404)

        # 创建输出目录
        output_dir = BASE_DIR / 'output' / 'interest_calculation' / company_name
        output_dir.mkdir(parents=True, exist_ok=True)
        
        # 生成文件名
        timestamp = current_date.strftime('%Y%m%d_%H%M%S')
        output_filename = f"付息通知书_{company_name}_{timestamp}.docx"
        output_path = output_dir / output_filename

        # 处理Word文档
        success = process_interest_calculation_template(template_path, output_path, template_data)
        
        if success:
            return create_response({
                'file_count': 1,
                'output_path': str(output_path),
                'download_url': f"/api/modules/interest-calculation/download/{output_filename}?company_name={company_name}"
            }, f"付息通知书生成成功")
        else:
            return create_response(None, "文档生成失败", 500)

    except Exception as e:
        return create_response(None, f"生成付息通知书失败: {str(e)}", 500)

# ================================
# 贷后管理模块 API
# ================================

@app.route('/api/post-loan/profile/<company_id>', methods=['GET'])
def get_post_loan_profile(company_id):
    """获取公司贷后档案API - 合并companies表的行业信息"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 获取贷后档案数据
        cursor.execute('''
            SELECT * FROM post_loan_profiles WHERE company_id = ?
        ''', (company_id,))

        result = cursor.fetchone()

        if not result:
            conn.close()
            return create_response(None, f"未找到公司 {company_id} 的贷后档案", 404)

        # 构建贷后档案数据
        columns = [
            'id', 'company_id', 'company_name', 'unified_social_credit_code',
            'total_credit_limit', 'facility_maturity_date', 'guarantee_method',
            'outstanding_balance', 'internal_rating', 'rating_maturity_date',
            'loan_maturity_date', 'interest_rate', 'condition_1', 'condition_2',
            'condition_3', 'condition_4', 'condition_5', 'condition_6',
            'condition_7', 'condition_8', 'condition_9', 'last_update_date',
            'created_at', 'updated_at', 'loans_detail'
        ]

        profile_data = dict(zip(columns, result))

        # 从companies表获取行业信息并合并
        cursor.execute('''
            SELECT industry, industry_code, enterprise_scale, industry_category, business_scope
            FROM companies
            WHERE id = ?
        ''', (company_id,))

        company_industry = cursor.fetchone()
        conn.close()

        if company_industry:
            # 合并行业信息到返回数据中
            profile_data['industry'] = company_industry[0] or company_industry[3]  # industry 或 industry_category
            profile_data['industry_code'] = company_industry[1]
            profile_data['enterprise_scale'] = company_industry[2]
            profile_data['industry_category'] = company_industry[3]
            profile_data['business_scope'] = company_industry[4]
        else:
            # 如果没有找到对应的公司数据，设置默认值
            profile_data['industry'] = None
            profile_data['industry_code'] = None
            profile_data['enterprise_scale'] = None
            profile_data['industry_category'] = None
            profile_data['business_scope'] = None

        return create_response(profile_data, "获取贷后档案成功")
        
    except Exception as e:
        print(f"❌ 获取贷后档案失败: {e}")
        import traceback
        traceback.print_exc()
        return create_response(None, f"获取贷后档案失败: {str(e)}", 500)

@app.route('/api/post-loan/profile', methods=['POST'])
def create_post_loan_profile():
    """创建新的贷后档案API"""
    try:
        data = request.get_json()
        company_id = data.get('company_id')
        
        if not company_id:
            return create_response(None, "缺少company_id参数", 400)
            
        # 检查公司是否存在
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("SELECT company_name FROM companies WHERE id = ?", (company_id,))
        company = cursor.fetchone()
        
        if not company:
            conn.close()
            return create_response(None, f"公司ID {company_id} 不存在", 404)
        
        company_name = company[0]
        
        # 检查是否已存在档案
        cursor.execute("SELECT id FROM post_loan_profiles WHERE company_id = ?", (company_id,))
        existing = cursor.fetchone()
        
        if existing:
            conn.close()
            return create_response(None, "该公司的贷后档案已存在", 409)
        
        # 创建新档案
        from datetime import datetime
        now = datetime.now().isoformat()
        
        cursor.execute('''
            INSERT INTO post_loan_profiles (
                company_id, company_name, unified_social_credit_code,
                total_credit_limit, facility_maturity_date, guarantee_method,
                outstanding_balance, internal_rating, rating_maturity_date,
                loan_maturity_date, interest_rate, condition_1, condition_2,
                condition_3, condition_4, condition_5, condition_6,
                condition_7, condition_8, condition_9, last_update_date,
                created_at, updated_at, loans_detail
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            company_id, company_name, data.get('unified_social_credit_code', ''),
            data.get('total_credit_limit', 0), data.get('facility_maturity_date', ''),
            data.get('guarantee_method', ''), data.get('outstanding_balance', 0),
            data.get('internal_rating', ''), data.get('rating_maturity_date', ''),
            data.get('loan_maturity_date', ''), data.get('interest_rate', 0),
            '', '', '', '', '', '', '', '', '', now, now, now, ''
        ))
        
        profile_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return create_response({
            "id": profile_id,
            "company_id": company_id,
            "company_name": company_name,
            "message": "贷后档案创建成功"
        }, "贷后档案创建成功")
        
    except Exception as e:
        print(f"❌ 创建贷后档案失败: {e}")
        import traceback
        traceback.print_exc()
        return create_response(None, f"创建贷后档案失败: {str(e)}", 500)

@app.route('/api/post-loan/import-csv', methods=['POST'])
def import_post_loan_csv():
    """导入贷后管理CSV文件API"""
    try:
        # 调用已有的导入函数
        success = import_post_loan_data_from_csv()
        
        if success:
            return create_response({"imported": True}, "CSV数据导入成功")
        else:
            return create_response(None, "CSV数据导入失败", 500)
            
    except Exception as e:
        print(f"❌ API导入CSV失败: {e}")
        return create_response(None, f"API导入CSV失败: {str(e)}", 500)

# 服务器启动
# ================================

def import_post_loan_data_from_csv():
    """从CSV文件导入贷后管理数据到数据库"""
    try:
        import csv
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 创建post_loan_profiles表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS post_loan_profiles (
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
            )
        ''')
        
        conn.commit()
        print("✅ post_loan_profiles表创建成功")
        
        # 检查CSV文件是否存在
        csv_file_path = BASE_DIR / 'templates' / '贷后' / 'post_loan_import_template_segmented.csv'
        
        if not csv_file_path.exists():
            print(f"⚠️ CSV文件不存在: {csv_file_path}")
            conn.close()
            return False
            
        # 读取CSV文件并导入数据
        with open(csv_file_path, 'r', encoding='utf-8-sig') as csvfile:
            reader = csv.DictReader(csvfile)
            
            for row in reader:
                company_name = row.get('company_name', '').strip()
                if not company_name:
                    continue
                    
                # 通过company_name查找对应的company_id
                cursor.execute("SELECT id FROM companies WHERE company_name = ?", (company_name,))
                company_result = cursor.fetchone()
                company_id = company_result[0] if company_result else None
                
                # 检查是否已存在该公司的记录
                cursor.execute("SELECT id FROM post_loan_profiles WHERE company_name = ?", (company_name,))
                existing_record = cursor.fetchone()
                
                if existing_record:
                    # 更新现有记录
                    cursor.execute('''
                        UPDATE post_loan_profiles SET
                        company_id = ?, unified_social_credit_code = ?, total_credit_limit = ?,
                        facility_maturity_date = ?, guarantee_method = ?, outstanding_balance = ?,
                        internal_rating = ?, rating_maturity_date = ?, loan_maturity_date = ?,
                        interest_rate = ?, condition_1 = ?, condition_2 = ?, condition_3 = ?,
                        condition_4 = ?, condition_5 = ?, condition_6 = ?, condition_7 = ?,
                        condition_8 = ?, condition_9 = ?, last_update_date = ?,
                        updated_at = CURRENT_TIMESTAMP
                        WHERE company_name = ?
                    ''', (
                        company_id, row.get('unified_social_credit_code'), 
                        float(row.get('total_credit_limit', 0)) if row.get('total_credit_limit') else None,
                        row.get('facility_maturity_date'), row.get('guarantee_method'),
                        float(row.get('outstanding_balance', 0)) if row.get('outstanding_balance') else None,
                        row.get('internal_rating'), row.get('rating_maturity_date'),
                        row.get('loan_maturity_date'), row.get('interest_rate'),
                        row.get('condition_1'), row.get('condition_2'), row.get('condition_3'),
                        row.get('condition_4'), row.get('condition_5'), row.get('condition_6'),
                        row.get('condition_7'), row.get('condition_8'), row.get('condition_9'),
                        row.get('last_update_date'), company_name
                    ))
                    print(f"✅ 更新记录: {company_name}")
                else:
                    # 插入新记录
                    cursor.execute('''
                        INSERT INTO post_loan_profiles (
                            company_id, company_name, unified_social_credit_code, total_credit_limit,
                            facility_maturity_date, guarantee_method, outstanding_balance,
                            internal_rating, rating_maturity_date, loan_maturity_date,
                            interest_rate, condition_1, condition_2, condition_3,
                            condition_4, condition_5, condition_6, condition_7,
                            condition_8, condition_9, last_update_date
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ''', (
                        company_id, company_name, row.get('unified_social_credit_code'),
                        float(row.get('total_credit_limit', 0)) if row.get('total_credit_limit') else None,
                        row.get('facility_maturity_date'), row.get('guarantee_method'),
                        float(row.get('outstanding_balance', 0)) if row.get('outstanding_balance') else None,
                        row.get('internal_rating'), row.get('rating_maturity_date'),
                        row.get('loan_maturity_date'), row.get('interest_rate'),
                        row.get('condition_1'), row.get('condition_2'), row.get('condition_3'),
                        row.get('condition_4'), row.get('condition_5'), row.get('condition_6'),
                        row.get('condition_7'), row.get('condition_8'), row.get('condition_9'),
                        row.get('last_update_date')
                    ))
                    print(f"✅ 新增记录: {company_name}")
        
        conn.commit()
        conn.close()
        print("🎉 CSV数据导入完成")
        return True
        
    except Exception as e:
        print(f"❌ 导入CSV数据失败: {e}")
        import traceback
        traceback.print_exc()
        return False

def import_multi_loans_csv():
    """从多行贷款CSV文件导入贷后管理数据"""
    try:
        import csv
        import json
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 检查多笔贷款CSV模板文件是否存在
        csv_file_path = BASE_DIR / 'templates' / '贷后' / 'post_loan_multi_loans_template.csv'
        
        if not csv_file_path.exists():
            print(f"⚠️ 多笔贷款CSV文件不存在: {csv_file_path}")
            conn.close()
            return False
        
        # 用于按公司分组贷款数据
        companies_loans = {}
        companies_basic_info = {}
        
        # 读取CSV文件并按公司分组
        with open(csv_file_path, 'r', encoding='utf-8-sig') as csvfile:
            reader = csv.DictReader(csvfile)
            
            for row in reader:
                company_name = row.get('company_name', '').strip()
                unified_social_credit_code = row.get('unified_social_credit_code', '').strip()
                
                if not company_name:
                    continue
                    
                # 贷款数据
                loan_data = {
                    'loan_id': f"LN{len(companies_loans.get(company_name, [])) + 1:03d}",
                    'loan_name': row.get('loan_name', '').strip(),
                    'amount': float(row.get('loan_amount', 0)) if row.get('loan_amount') else 0,
                    'start_date': row.get('start_date', '').strip(),
                    'maturity_date': row.get('maturity_date', '').strip(),
                    'interest_rate': float(row.get('interest_rate', 0)) if row.get('interest_rate') else 0,
                    'status': 'active'
                }
                
                # 按公司分组贷款
                if company_name not in companies_loans:
                    companies_loans[company_name] = []
                companies_loans[company_name].append(loan_data)
                
                # 保存公司基础信息
                if company_name not in companies_basic_info:
                    companies_basic_info[company_name] = {
                        'unified_social_credit_code': unified_social_credit_code,
                        'total_credit_limit': float(row.get('total_credit_limit', 0)) if row.get('total_credit_limit') else None,
                        'facility_maturity_date': row.get('facility_maturity_date', '').strip(),
                        'guarantee_method': row.get('guarantee_method', '').strip(),
                        'internal_rating': row.get('internal_rating', '').strip(),
                        'rating_maturity_date': row.get('rating_maturity_date', '').strip(),
                        'last_update_date': row.get('last_update_date', '').strip()
                    }
        
        # 处理每个公司的数据
        for company_name, loans in companies_loans.items():
            basic_info = companies_basic_info[company_name]
            
            # 获取company_id
            cursor.execute("SELECT id FROM companies WHERE company_name = ?", (company_name,))
            company_result = cursor.fetchone()
            company_id = company_result[0] if company_result else None
            
            # 构建JSON格式的贷款数据
            loans_json = json.dumps({'loans': loans}, ensure_ascii=False)
            
            # 检查是否已存在该公司的记录
            cursor.execute("SELECT id FROM post_loan_profiles WHERE company_name = ?", (company_name,))
            existing_record = cursor.fetchone()
            
            if existing_record:
                # 更新现有记录，包括loans_detail字段
                cursor.execute('''
                    UPDATE post_loan_profiles SET
                    company_id = ?, unified_social_credit_code = ?, total_credit_limit = ?,
                    facility_maturity_date = ?, guarantee_method = ?,
                    internal_rating = ?, rating_maturity_date = ?,
                    last_update_date = ?, loans_detail = ?,
                    updated_at = CURRENT_TIMESTAMP
                    WHERE company_name = ?
                ''', (
                    company_id, basic_info['unified_social_credit_code'], 
                    basic_info['total_credit_limit'], basic_info['facility_maturity_date'],
                    basic_info['guarantee_method'], basic_info['internal_rating'],
                    basic_info['rating_maturity_date'], basic_info['last_update_date'],
                    loans_json, company_name
                ))
                print(f"✅ 更新多笔贷款记录: {company_name} (共{len(loans)}笔贷款)")
            else:
                # 插入新记录
                cursor.execute('''
                    INSERT INTO post_loan_profiles (
                        company_id, company_name, unified_social_credit_code, total_credit_limit,
                        facility_maturity_date, guarantee_method, internal_rating, rating_maturity_date,
                        last_update_date, loans_detail, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ''', (
                    company_id, company_name, basic_info['unified_social_credit_code'],
                    basic_info['total_credit_limit'], basic_info['facility_maturity_date'],
                    basic_info['guarantee_method'], basic_info['internal_rating'],
                    basic_info['rating_maturity_date'], basic_info['last_update_date'],
                    loans_json
                ))
                print(f"✅ 新增多笔贷款记录: {company_name} (共{len(loans)}笔贷款)")
        
        conn.commit()
        conn.close()
        print(f"🎉 多笔贷款CSV数据导入完成，共处理{len(companies_loans)}个客户")
        return True
        
    except Exception as e:
        print(f"❌ 导入多笔贷款CSV数据失败: {e}")
        import traceback
        traceback.print_exc()
        return False

def init_post_loan_task_scheduler():
    """初始化贷后管理任务调度系统"""
    try:
        print("🔔 初始化贷后管理任务调度系统...")
        
        # 检查并创建提醒任务
        create_post_loan_reminder_tasks()
        
        print("✅ 贷后管理任务调度系统初始化完成")
    except Exception as e:
        print(f"❌ 贷后管理任务调度系统初始化失败: {e}")

def create_post_loan_reminder_tasks():
    """创建贷后管理提醒任务"""
    try:
        from datetime import datetime, timedelta
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取所有有效的贷后档案
        cursor.execute('''
            SELECT company_id, company_name, facility_maturity_date, 
                   rating_maturity_date, loan_maturity_date
            FROM post_loan_profiles
            WHERE facility_maturity_date IS NOT NULL 
               OR rating_maturity_date IS NOT NULL 
               OR loan_maturity_date IS NOT NULL
        ''')
        
        profiles = cursor.fetchall()
        today = datetime.now().date()
        task_count = 0
        
        for profile in profiles:
            company_id, company_name, facility_date, rating_date, loan_date = profile
            
            # 检查各种到期日期并创建提醒任务
            date_types = [
                (facility_date, '授信到期', 'facility'),
                (rating_date, '评级到期', 'rating'), 
                (loan_date, '贷款到期', 'loan')
            ]
            
            for date_str, reminder_type, category in date_types:
                if not date_str:
                    continue
                    
                try:
                    due_date = datetime.strptime(date_str, '%Y-%m-%d').date()
                    days_until = (due_date - today).days
                    
                    # 只为30天内到期或已逾期的项目创建任务
                    if days_until <= 30:
                        # 检查是否已存在相同的提醒任务
                        cursor.execute('''
                            SELECT COUNT(*) FROM tasks 
                            WHERE title LIKE ? AND related_company_id = ? AND status != 'completed'
                        ''', (f'{reminder_type}提醒%{company_name}%', company_id))
                        
                        existing_count = cursor.fetchone()[0]
                        
                        if existing_count == 0:
                            # 确定任务象限
                            if days_until <= 0:
                                quadrant = 1  # 已逾期 - 重要且紧急
                                urgency = f"已逾期{abs(days_until)}天"
                            elif days_until <= 7:
                                quadrant = 1  # 7天内到期 - 重要且紧急
                                urgency = f"{days_until}天后到期"
                            elif days_until <= 30:
                                quadrant = 2  # 30天内到期 - 重要不紧急
                                urgency = f"{days_until}天后到期"
                            
                            # 格式化日期为YYYYMMDD格式用于显示
                            formatted_date = datetime.strptime(date_str, '%Y-%m-%d').strftime('%Y%m%d')
                            task_title = f"{reminder_type}提醒-{company_name} {formatted_date}"
                            task_details = f"""
{reminder_type}日期: {date_str}
紧急程度: {urgency}
客户名称: {company_name}
系统自动生成的贷后管理提醒任务
                            """.strip()
                            
                            # 创建任务
                            task_id = str(uuid.uuid4())
                            created_at = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                            
                            cursor.execute('''
                                INSERT INTO tasks (
                                    id, title, details, quadrant, status, 
                                    due_date, related_company_id, created_at
                                ) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)
                            ''', (
                                task_id, task_title, task_details, quadrant,
                                date_str, company_id, created_at
                            ))
                            
                            task_count += 1
                            print(f"📝 创建提醒任务: {task_title} ({urgency})")
                            
                except ValueError as e:
                    print(f"⚠️ 日期格式错误: {date_str} - {e}")
                    continue
        
        conn.commit()
        conn.close()
        
        if task_count > 0:
            print(f"✅ 成功创建 {task_count} 个贷后提醒任务")
        else:
            print("📋 暂无需要创建的贷后提醒任务")
            
    except Exception as e:
        print(f"❌ 创建贷后提醒任务失败: {e}")

# --- 客户评级模块API接口 ---

@app.route('/api/client-rating/generate-document', methods=['POST'])
def generate_client_rating_document():
    """生成客户评级文档API - 按照最重要的MD.md要求实现"""
    try:
        from docx import Document
        from docx.enum.text import WD_COLOR_INDEX
        
        # 获取请求参数
        data = request.get_json()
        company_id = data.get('customer_id')  # 前端使用customer_id
        rating_trigger_type = data.get('rating_trigger_type')  # 1或2
        template_type = data.get('template_type', 'rating-report')
        
        if not company_id:
            return create_response(None, "缺少必需参数: customer_id", 400)
        
        if not rating_trigger_type:
            return create_response(None, "缺少必需参数: rating_trigger_type", 400)
        
        print(f"📋 开始生成客户评级文档:")
        print(f"  - 客户ID: {company_id}")
        print(f"  - 评级触发类型: {rating_trigger_type}")
        print(f"  - 模板类型: {template_type}")
        
        # 获取客户数据
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, company_name, industry_description, enterprise_scale, 
                   registered_capital, registered_address
            FROM companies WHERE id = ?
        """, (company_id,))
        
        company_data = cursor.fetchone()
        if not company_data:
            conn.close()
            return create_response(None, f"未找到企业数据: {company_id}", 404)
        
        # 转换为字典格式
        company_info = {
            'id': company_data[0],
            'company_name': company_data[1],  # 修复：字段名应该是company_name
            'industry_description': company_data[2] or '未设置',
            'enterprise_nature': company_data[3],
            'registered_capital': company_data[4],
            'registered_address': company_data[5]
        }
        
        conn.close()
        
        # 处理评级触发类型
        rating_type_text = ""
        if rating_trigger_type == "1":
            rating_type_text = "触发重检更新"
        elif rating_trigger_type == "2":
            rating_type_text = "到期重检更新"
        else:
            return create_response(None, "评级触发类型必须为1或2", 400)
        
        print(f"📊 客户信息:")
        print(f"  - 企业名称: {company_info['company_name']}")
        print(f"  - 所属行业: {company_info['industry_description']}")
        print(f"  - 评级类型: {rating_type_text}")
        
        # 准备替换数据
        replacement_data = {
            'rating_trigger_type': rating_type_text,
            'industry_description': company_info['industry_description']
        }
        
        # 模板文件路径 - 按照最重要MD规范
        template_path = BASE_DIR / "templates" / "client_rating" / "信用评级申报信息核查表_占位符版本.docx"
        
        if not template_path.exists():
            return create_response(None, f"模板文件不存在: {template_path}", 404)
        
        # 加载模板文档
        print(f"📄 加载模板: {template_path.name}")
        doc = Document(template_path)
        
        # 执行占位符替换 - 遵循第11章规范
        replacements_made = 0
        
        # 处理表格中的占位符
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    for paragraph in cell.paragraphs:
                        for run in paragraph.runs:
                            original_text = run.text
                            
                            # 替换占位符 - 遵循第11章精确标黄标准
                            for placeholder, value in replacement_data.items():
                                placeholder_pattern = f"{{{{{placeholder}}}}}"
                                if placeholder_pattern in original_text:
                                    # 处理空值情况
                                    if not value or str(value).strip() == '' or value == '未设置':
                                        # 空值保持占位符并标黄
                                        run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                                        print(f"⚠️ 字段 {placeholder} 值为空，保持占位符标黄")
                                    else:
                                        # 有值则替换并标黄替换内容
                                        run.text = original_text.replace(placeholder_pattern, str(value))
                                        run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                                        print(f"✅ 替换 {placeholder_pattern} → {value} (已标黄)")
                                        replacements_made += 1
        
        # 处理段落中的占位符 - 遵循第11章精确标黄标准
        for paragraph in doc.paragraphs:
            for run in paragraph.runs:
                original_text = run.text
                
                for placeholder, value in replacement_data.items():
                    placeholder_pattern = f"{{{{{placeholder}}}}}"
                    if placeholder_pattern in original_text:
                        # 处理空值情况
                        if not value or str(value).strip() == '' or value == '未设置':
                            # 空值保持占位符并标黄
                            run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                            print(f"⚠️ 字段 {placeholder} 值为空，保持占位符标黄")
                        else:
                            # 有值则替换并标黄替换内容
                            run.text = original_text.replace(placeholder_pattern, str(value))
                            run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                            print(f"✅ 替换 {placeholder_pattern} → {value} (已标黄)")
                            replacements_made += 1
        
        # 🔧 修复：按照最重要的MD.md第12.1.1章标准文件命名格式
        # 格式: [文档类型]_[公司简称]_[生成日期].[扩展名]
        now = datetime.now()
        # 提取公司简称（如果有的话，否则使用全名）
        company_short_name = company_info.get('company_short_name') or company_info['company_name']
        output_filename = f"信用评级申报信息核查表_{company_short_name}_{now.strftime('%Y%m%d')}.docx"
        
        # 🔧 修复：按照最重要的MD.md第12.1.1章标准路径规范
        # 标准格式: output/[模块名称]/[公司名称]/
        module_output_dir = BASE_DIR / "output" / "client_rating" / company_info['company_name']
        module_output_dir.mkdir(parents=True, exist_ok=True)
        
        output_path = module_output_dir / output_filename
        
        # 保存文档
        doc.save(output_path)
        
        # 获取文件大小
        file_size = output_path.stat().st_size
        
        print(f"✅ 客户评级文档生成成功:")
        print(f"  - 执行了 {replacements_made} 次占位符替换")
        print(f"  - 文件保存到: {output_path}")
        print(f"  - 文件大小: {file_size} 字节")
        
        # 返回成功结果
        result = {
            'document_name': '信用评级申报信息核查表',
            'output_path': str(output_path),
            'file_size': file_size,
            'generated_at': now.isoformat(),
            'company_name': company_info['company_name'],
            'rating_trigger_type': rating_type_text,
            'replacements_made': replacements_made
        }
        
        return create_response(result, "客户评级文档生成成功", 200)
        
    except Exception as e:
        print(f"❌ 生成客户评级文档失败: {str(e)}")
        import traceback
        traceback.print_exc()
        return create_response(None, f"文档生成失败: {str(e)}", 500)

def init_post_loan_monitoring_module():
    """初始化贷后监测报告模块"""
    try:
        print("📊 初始化贷后监测报告模块...")
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 1. 创建主报告表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS post_loan_monitoring_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                company_id INTEGER NOT NULL,
                company_name TEXT NOT NULL,
                period_ym TEXT NOT NULL,
                period_display TEXT NOT NULL,
                
                -- 月度核心数据 (8项原有)
                new_orders DECIMAL(15,1) NOT NULL DEFAULT 0,
                repayments DECIMAL(15,1) NOT NULL DEFAULT 0,
                backlog_orders DECIMAL(15,1) NOT NULL DEFAULT 0,
                cash_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                ar_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                inv_end DECIMAL(15,1) NOT NULL DEFAULT 0,
                elec_kwh INTEGER NOT NULL DEFAULT 0,
                
                -- 新增数据录入字段 (8项必填)
                sales_revenue DECIMAL(15,1) DEFAULT 0,      -- 本月销售收入
                order_backlog DECIMAL(15,1) DEFAULT 0,      -- 在手订单总额  
                bank_cash DECIMAL(15,1) DEFAULT 0,          -- 月底银行存款
                power_kwh INTEGER DEFAULT 0,                -- 本月总用电量
                repay_on_time BOOLEAN DEFAULT TRUE,         -- 本月是否按时还款
                new_loan_amount DECIMAL(15,1) DEFAULT 0,    -- 本月新增借款金额
                customer_stability TEXT,                    -- 前五大客户稳定性
                supplier_stability TEXT,                    -- 前五大供应商稳定性
                
                -- 季度补充数据 (6项)
                ar_amount DECIMAL(15,1) DEFAULT 0,          -- 期末应收账款
                inventory_amount DECIMAL(15,1) DEFAULT 0,   -- 期末存货  
                ap_amount DECIMAL(15,1) DEFAULT 0,          -- 期末应付账款
                quarterly_cost DECIMAL(15,1) DEFAULT 0,     -- 本季度营业成本
                staff_stability TEXT,                       -- 核心人才稳定性
                notes TEXT,                                 -- 重大事项简述
                
                -- 计算指标
                match_ratio DECIMAL(10,3),
                cash_safety DECIMAL(10,3),
                energy_change_ratio DECIMAL(10,3),
                
                -- 佐证留痕（可选）
                evidence_contracts TEXT,     -- 合同/验收/发票抽查情况
                evidence_payment_flows TEXT, -- 回款流水穿行情况
                
                -- 系统字段
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_by TEXT,
                status TEXT DEFAULT 'draft',
                
                UNIQUE(company_id, period_ym)
            )
        """)
        
        # 2. 创建银行明细表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS post_loan_bank_details (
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
            )
        """)
        
        # 3. 创建季度数据表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS post_loan_quarterly_data (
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
            )
        """)
        
        # 4. 创建应收账款Top5表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS post_loan_ar_top5 (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                customer_name TEXT NOT NULL,
                amount DECIMAL(15,1) NOT NULL DEFAULT 0,
                percentage DECIMAL(10,1) NOT NULL DEFAULT 0,
                aging_category TEXT,     -- <=30|31-60|61-90|>90
                is_related BOOLEAN DEFAULT FALSE,
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            )
        """)
        
        # 5. 创建应付账款Top5表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS post_loan_ap_top5 (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                
                supplier_name TEXT NOT NULL,
                amount DECIMAL(15,1) NOT NULL DEFAULT 0,
                percentage DECIMAL(10,1) NOT NULL DEFAULT 0,
                payment_terms INTEGER,   -- 付款条款天数
                
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                
                FOREIGN KEY (report_id) REFERENCES post_loan_monitoring_reports(id) ON DELETE CASCADE
            )
        """)
        
        # 创建索引
        indexes = [
            "CREATE INDEX IF NOT EXISTS idx_post_loan_reports_company_period ON post_loan_monitoring_reports(company_id, period_ym)",
            "CREATE INDEX IF NOT EXISTS idx_post_loan_reports_period ON post_loan_monitoring_reports(period_ym)",
            "CREATE INDEX IF NOT EXISTS idx_post_loan_bank_report ON post_loan_bank_details(report_id)",
            "CREATE INDEX IF NOT EXISTS idx_post_loan_quarterly_report ON post_loan_quarterly_data(report_id)",
            "CREATE INDEX IF NOT EXISTS idx_post_loan_ar_top5_report ON post_loan_ar_top5(report_id)",
            "CREATE INDEX IF NOT EXISTS idx_post_loan_ap_top5_report ON post_loan_ap_top5(report_id)"
        ]
        
        for index_sql in indexes:
            cursor.execute(index_sql)
        
        conn.commit()
        conn.close()
        
        print("✅ 贷后监测报告表创建成功")
        
    except Exception as e:
        print(f"⚠️ 贷后监测报告模块初始化警告: {e}")

def init_customer_access_module():
    """初始化客户访问模块 - 客户填写贷后监测报告"""
    try:
        print("🔑 初始化客户访问模块...")
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 1. 创建客户访问令牌表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customer_access_tokens (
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
            )
        """)
        
        # 2. 创建客户提交数据表（待审核）
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customer_pending_reports (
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
            )
        """)
        
        # 3. 创建审核操作日志表
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customer_review_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pending_report_id INTEGER NOT NULL,
                action TEXT NOT NULL,  -- approve/reject/request_modify
                operator TEXT NOT NULL,
                operator_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                notes TEXT,
                old_data TEXT,
                new_data TEXT,
                FOREIGN KEY (pending_report_id) REFERENCES customer_pending_reports(id)
            )
        """)
        
        conn.commit()
        conn.close()
        
        print("✅ 客户访问模块表创建成功")
        
    except Exception as e:
        print(f"⚠️ 客户访问模块初始化警告: {e}")

def init_industry_data_migration():
    """初始化行业数据迁移 - 统一行业信息存储"""
    try:
        print("🔄 检查行业数据迁移...")
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 检查是否需要迁移
        try:
            cursor.execute("SELECT COUNT(*) FROM companies WHERE industry_description IS NOT NULL")
            has_industry_description = cursor.fetchone()[0] > 0
        except sqlite3.OperationalError:
            # 字段不存在，需要创建和迁移
            has_industry_description = False
        
        if not has_industry_description:
            print("📊 执行行业数据迁移...")
            
            # 1. 添加字段
            try:
                cursor.execute("ALTER TABLE companies ADD COLUMN industry_description TEXT")
                print("✅ 添加 industry_description 字段")
            except sqlite3.OperationalError:
                pass  # 字段已存在
            
            # 2. 迁移数据
            cursor.execute("""
                UPDATE companies 
                SET industry_description = (
                    CASE 
                        WHEN industry IS NOT NULL AND industry != '' THEN industry
                        WHEN industry_category IS NOT NULL AND industry_category != '' THEN industry_category
                        ELSE '待完善'
                    END
                ),
                updated_at = ?
            """, (datetime.now().strftime('%Y-%m-%d %H:%M:%S'),))
            
            migrated_count = cursor.rowcount
            print(f"✅ 行业数据迁移完成，更新了 {migrated_count} 条记录")
        else:
            print("✅ 行业数据已是最新状态")
        
        conn.commit()
        conn.close()
        
    except Exception as e:
        print(f"⚠️ 行业数据迁移警告: {e}")

# ====================================================
# 新闻解读模块数据库初始化
# ====================================================

def init_user_system():
    """初始化用户系统：创建users表并创建默认管理员"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()

        # 创建users表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP
            )
        ''')

        # 检查是否已有用户
        cursor.execute('SELECT COUNT(*) FROM users')
        user_count = cursor.fetchone()[0]

        # 如果没有用户，创建默认管理员和测试用户
        if user_count == 0:
            print("\n" + "="*50)
            print("🔐 首次启动：创建默认账户")
            print("="*50)

            # 创建默认管理员 (用户名: admin, 密码: admin123)
            admin_password = 'admin123'
            admin_password_hash = generate_password_hash(admin_password)

            cursor.execute('''
                INSERT INTO users (username, password_hash, role)
                VALUES (?, ?, ?)
            ''', ('admin', admin_password_hash, 'admin'))

            print(f"✅ 默认管理员已创建")
            print(f"   用户名: admin")
            print(f"   密码: {admin_password}")
            print(f"   角色: 管理员 (全功能访问)")

            # 创建测试普通用户 (用户名: testuser, 密码: test123)
            user_password = 'test123'
            user_password_hash = generate_password_hash(user_password)

            cursor.execute('''
                INSERT INTO users (username, password_hash, role)
                VALUES (?, ?, ?)
            ''', ('testuser', user_password_hash, 'user'))

            print(f"✅ 测试用户已创建")
            print(f"   用户名: testuser")
            print(f"   密码: {user_password}")
            print(f"   角色: 普通用户 (仅新闻访问)")
            print(f"\n⚠️  请登录后立即修改密码！")
            print("="*50 + "\n")

        conn.commit()
        conn.close()
        print("🔐 用户系统初始化完成")

    except Exception as e:
        print(f"❌ 用户系统初始化失败: {str(e)}")

def init_news_module():
    """初始化新闻解读模块数据库表"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 创建新闻解读表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS daily_news_digest (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                news_date DATE NOT NULL,
                news_type TEXT NOT NULL,  -- 'finance' or 'trending'
                title TEXT NOT NULL,
                summary TEXT NOT NULL,    -- AI总结的一句话
                content TEXT,             -- 完整新闻内容
                highlights TEXT,          -- JSON格式的关键点提炼
                original_url TEXT,
                ranking INTEGER NOT NULL, -- 排序位置 1-5
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(news_date, news_type, ranking)
            )
        ''')
        
        # 检查并添加新字段（如果表已存在但缺少新字段）
        cursor.execute("PRAGMA table_info(daily_news_digest)")
        columns = [column[1] for column in cursor.fetchall()]
        
        if 'content' not in columns:
            cursor.execute('ALTER TABLE daily_news_digest ADD COLUMN content TEXT')
            print("✅ 添加content字段成功")
            
        if 'highlights' not in columns:
            cursor.execute('ALTER TABLE daily_news_digest ADD COLUMN highlights TEXT')
            print("✅ 添加highlights字段成功")
        
        print("✅ 新闻解读模块表创建成功")
        conn.commit()
        conn.close()
        
    except Exception as e:
        print(f"⚠️ 新闻解读模块初始化失败: {e}")

# ====================================================
# 新闻解读模块 API 接口
# ====================================================

@app.route('/api/news/today', methods=['GET'])
def get_today_news():
    """获取今日新闻解读 - 实时爬取财联社新闻"""
    try:
        # 导入爬虫模块
        import sys
        import os

        # 添加core目录到Python路径
        core_path = os.path.join(os.path.dirname(__file__), 'core')
        if core_path not in sys.path:
            sys.path.insert(0, core_path)

        from news_crawler import NewsImageCrawler

        # 创建爬虫实例（无需数据库）
        crawler = NewsImageCrawler(DB_PATH)

        # 实时爬取新闻
        news_list = crawler.crawl_vipttg_news()

        if not news_list:
            return create_response({
                'finance_news': [],
                'trending_news': [],
                'last_update': datetime.now().strftime('%H:%M'),
                'news_date': datetime.now().strftime('%Y-%m-%d')
            }, "暂无新闻数据")

        # 格式化数据（只保留财联社新闻，移除微博热搜）
        # 去重逻辑：遇到重复标题时，总是用后来的替换（因为爬虫先返回列表页图片，后返回详情页高清图）
        news_dict = {}

        for news in news_list:
            clean_title = news.get('clean_title', '')
            if not clean_title:
                continue

            # 总是用新的替换旧的（后来的通常是从详情页获取的高清图）
            news_dict[clean_title] = news

        # 转换为列表并格式化
        finance_list = []
        for clean_title, news in news_dict.items():
            # 获取图片URL（原图和缩略图）
            image_url = news.get('image_url', '')
            thumbnail_url = ''

            # 如果有原图，生成缩略图URL
            if image_url and 'pictrs/image/' in image_url:
                # 缩略图：添加 ?format=webp&thumbnail=256 参数
                thumbnail_url = f"{image_url}?format=webp&thumbnail=256"

            finance_list.append({
                'title': news.get('title', ''),
                'summary': clean_title,
                'content': clean_title,
                'highlights': '',
                'ranking': len(finance_list) + 1,
                'updated_at': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                'original_url': news.get('link', ''),
                'image_url': image_url,  # 原图URL
                'thumbnail_url': thumbnail_url  # 缩略图URL
            })

            # 只取前10条
            if len(finance_list) >= 10:
                break

        return create_response({
            'finance_news': finance_list,
            'trending_news': [],  # 不再提供微博热搜
            'last_update': datetime.now().strftime('%H:%M'),
            'news_date': datetime.now().strftime('%Y-%m-%d')
        }, "获取今日新闻成功")

    except Exception as e:
        print(f"获取新闻失败: {str(e)}")
        return create_response(None, f"获取新闻失败: {str(e)}", 500)

@app.route('/api/news/refresh-images', methods=['POST'])
def refresh_news_images():
    """刷新新闻配图 - 触发爬虫更新"""
    try:
        # 导入爬虫模块
        import sys
        import os
        
        # 添加core目录到Python路径
        core_path = os.path.join(os.path.dirname(__file__), 'core')
        if core_path not in sys.path:
            sys.path.insert(0, core_path)
        
        from news_crawler import NewsImageCrawler
        
        # 创建爬虫实例
        crawler = NewsImageCrawler(DB_PATH)
        
        # 执行爬取
        success = crawler.update_news_images()
        
        if success:
            return create_response({'updated': True}, "新闻配图更新成功")
        else:
            return create_response({'updated': False}, "新闻配图更新失败", 400)
            
    except Exception as e:
        return create_response(None, f"刷新新闻配图失败: {str(e)}", 500)

@app.route('/api/news/update', methods=['POST'])
def update_news():
    """更新新闻数据 - 供数据更新脚本调用"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        news_type = data.get('news_type')  # 'finance' or 'trending'
        news_items = data.get('news_items', [])
        news_date = data.get('news_date', datetime.now().strftime('%Y-%m-%d'))
        
        if not news_type or not news_items:
            return create_response(None, "缺少必要参数", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 删除当日同类型的旧数据
        cursor.execute('''
            DELETE FROM daily_news_digest 
            WHERE news_date = ? AND news_type = ?
        ''', (news_date, news_type))
        
        # 插入新数据
        for i, item in enumerate(news_items[:5], 1):  # 只取前5条
            cursor.execute('''
                INSERT INTO daily_news_digest 
                (news_date, news_type, title, summary, content, highlights, ranking, updated_at) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                news_date, 
                news_type, 
                item['title'], 
                item['summary'],
                item.get('content', ''),  # 完整内容
                item.get('highlights', ''),  # 关键点提炼
                i, 
                datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            ))
        
        conn.commit()
        conn.close()
        
        return create_response({
            'updated_count': len(news_items[:5]),
            'news_type': news_type,
            'news_date': news_date
        }, f"{news_type}新闻更新成功")
        
    except Exception as e:
        return create_response(None, f"更新新闻失败: {str(e)}", 500)

# ====================================================
# 贷后监测报告 API 接口
# ====================================================

@app.route('/api/postloan-monitoring/company-profile/<company_id>', methods=['GET'])
def get_company_profile(company_id):
    """读取公司档案信息 - 优先从company_profile获取，补充companies基础信息"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        # 左连接获取完整信息
        cursor.execute("""
            SELECT 
                c.id as company_id,
                c.company_name,
                c.industry_category,
                cp.industry,
                cp.controller,
                cp.business,
                cp.upstream,
                cp.downstream,
                cp.our_bank_limit,
                cp.our_bank_balance,
                cp.updated_at
            FROM companies c
            LEFT JOIN company_profile cp ON c.id = cp.company_id
            WHERE c.id = ?
        """, (company_id,))
        
        row = cursor.fetchone()
        conn.close()
        
        if not row:
            return create_response(None, f"未找到公司 {company_id}", 404)
        
        profile_data = dict(row)
        # 如果扩展档案为空，使用基础信息
        if not profile_data.get('industry'):
            profile_data['industry'] = profile_data.get('industry_category')
            
        return create_response(profile_data, "获取公司档案成功")
    except Exception as e:
        return create_response(None, f"获取公司档案失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/monthly-metrics', methods=['POST'])
def save_monthly_metrics():
    """写入/更新月度7核心指标数据"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        # 验证必需字段
        required_fields = ['company_id', 'period_ym']
        for field in required_fields:
            if not data.get(field):
                return create_response(None, f"缺少必需字段: {field}", 400)
        
        # 验证period_ym格式（YYYYMM）
        period_ym = data['period_ym']
        if len(period_ym) != 6 or not period_ym.isdigit():
            return create_response(None, "period_ym格式错误，应为YYYYMM", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 使用REPLACE语句
        cursor.execute("""
            REPLACE INTO monthly_metrics (
                company_id, period_ym, new_orders, repayments, backlog_orders,
                cash_end, ar_end, inv_end, elec_kwh
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data['company_id'], data['period_ym'],
            data.get('new_orders'), data.get('repayments'), data.get('backlog_orders'),
            data.get('cash_end'), data.get('ar_end'), data.get('inv_end'), data.get('elec_kwh')
        ))
        
        conn.commit()
        conn.close()
        
        return create_response({"success": True}, "月度指标数据保存成功")
    except Exception as e:
        return create_response(None, f"保存月度指标失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/monthly-metrics/<company_id>/<period_ym>', methods=['GET'])
def get_monthly_metrics(company_id, period_ym):
    """读取指定期间的月度7核心指标"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT * FROM monthly_metrics
            WHERE company_id = ? AND period_ym = ?
        """, (company_id, period_ym))
        
        row = cursor.fetchone()
        conn.close()
        
        if not row:
            return create_response(None, f"未找到 {company_id} 在 {period_ym} 的月度数据", 404)
        
        return create_response(dict(row), "获取月度指标成功")
    except Exception as e:
        return create_response(None, f"获取月度指标失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/loan-details', methods=['POST'])
def save_loan_details():
    """写入银行贷款明细数据（支持批量）"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        # 支持批量保存
        loan_details = data if isinstance(data, list) else [data]
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        for detail in loan_details:
            cursor.execute("""
                INSERT OR REPLACE INTO loan_details_monthly (
                    company_id, period_ym, bank_name, credit_limit, loan_balance, start_date
                ) VALUES (?, ?, ?, ?, ?, ?)
            """, (
                detail['company_id'], detail['period_ym'], detail['bank_name'],
                detail.get('credit_limit'), detail.get('loan_balance'), detail.get('start_date')
            ))
        
        conn.commit()
        conn.close()
        
        return create_response({"success": True, "count": len(loan_details)}, "银行贷款明细保存成功")
    except Exception as e:
        return create_response(None, f"保存银行贷款明细失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/loan-details/<company_id>/<period_ym>', methods=['GET'])
def get_loan_details(company_id, period_ym):
    """读取指定期间的银行贷款明细"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT * FROM loan_details_monthly
            WHERE company_id = ? AND period_ym = ?
            ORDER BY credit_limit DESC
        """, (company_id, period_ym))
        
        rows = cursor.fetchall()
        conn.close()
        
        details = [dict(row) for row in rows]
        return create_response(details, f"获取银行贷款明细成功，共{len(details)}条记录")
    except Exception as e:
        return create_response(None, f"获取银行贷款明细失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/quarterly-finance', methods=['POST'])
def save_quarterly_finance():
    """写入季度6项财务数据"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        required_fields = ['company_id', 'quarter']
        for field in required_fields:
            if not data.get(field):
                return create_response(None, f"缺少必需字段: {field}", 400)
        
        # 验证quarter格式（YYYYQ1/Q2/Q3/Q4）
        quarter = data['quarter']
        if not (len(quarter) == 6 and quarter[4] == 'Q' and quarter[5] in '1234'):
            return create_response(None, "quarter格式错误，应为YYYYQn", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            REPLACE INTO quarterly_finance (
                company_id, quarter, revenue, cogs, net_profit, total_assets, net_assets, ocf
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data['company_id'], data['quarter'],
            data.get('revenue'), data.get('cogs'), data.get('net_profit'),
            data.get('total_assets'), data.get('net_assets'), data.get('ocf')
        ))
        
        conn.commit()
        conn.close()
        
        return create_response({"success": True}, "季度财务数据保存成功")
    except Exception as e:
        return create_response(None, f"保存季度财务数据失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/quarterly-finance/<company_id>/<quarter>', methods=['GET'])
def get_quarterly_finance(company_id, quarter):
    """读取指定季度的6项财务数据"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT * FROM quarterly_finance
            WHERE company_id = ? AND quarter = ?
        """, (company_id, quarter))
        
        row = cursor.fetchone()
        conn.close()
        
        if not row:
            return create_response(None, f"未找到 {company_id} 在 {quarter} 的季度财务数据", 404)
        
        return create_response(dict(row), "获取季度财务数据成功")
    except Exception as e:
        return create_response(None, f"获取季度财务数据失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/top5-ar', methods=['POST'])
def save_top5_ar():
    """写入Top5应收账款数据（支持批量）"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        # 支持批量保存
        ar_records = data if isinstance(data, list) else [data]
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        for record in ar_records:
            # 验证账龄标签
            aging_bucket = record.get('aging_bucket')
            if aging_bucket and aging_bucket not in ['0-90天', '91-180天', '181-365天', '365天以上']:
                return create_response(None, f"账龄标签错误，应为四档之一: {aging_bucket}", 400)
                
            cursor.execute("""
                INSERT OR REPLACE INTO top5_ar (
                    company_id, quarter, counterparty_name_or_alias, amount, 
                    share_pct, aging_bucket, is_related
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                record['company_id'], record['quarter'], record['counterparty_name_or_alias'],
                record['amount'], record.get('share_pct'), record.get('aging_bucket'),
                record.get('is_related', 0)
            ))
        
        conn.commit()
        conn.close()
        
        return create_response({"success": True, "count": len(ar_records)}, "Top5应收账款数据保存成功")
    except Exception as e:
        return create_response(None, f"保存Top5应收账款失败: {str(e)}", 500)

@app.route('/api/postloan-monitoring/top5-ap', methods=['POST'])
def save_top5_ap():
    """写入Top5应付账款数据（支持批量）"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        # 支持批量保存
        ap_records = data if isinstance(data, list) else [data]
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        for record in ap_records:
            cursor.execute("""
                INSERT OR REPLACE INTO top5_ap (
                    company_id, quarter, counterparty_name_or_alias, amount, 
                    share_pct, pay_term, is_overdue
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                record['company_id'], record['quarter'], record['counterparty_name_or_alias'],
                record['amount'], record.get('share_pct'), record.get('pay_term'),
                record.get('is_overdue', 0)
            ))
        
        conn.commit()
        conn.close()
        
        return create_response({"success": True, "count": len(ap_records)}, "Top5应付账款数据保存成功")
    except Exception as e:
        return create_response(None, f"保存Top5应付账款失败: {str(e)}", 500)

def period_ym_to_quarter(period_ym):
    """将YYYYMM转换为YYYYQn格式"""
    year = period_ym[:4]
    month = int(period_ym[4:6])
    quarter_num = (month - 1) // 3 + 1
    return f"{year}Q{quarter_num}"

@app.route('/api/postloan-monitoring/ai-payload/<company_id>/<period_ym>', methods=['GET'])
def get_ai_payload(company_id, period_ym):
    """聚合接口：组装AI分析所需的完整payload数据"""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        
        # 构建AI payload
        payload = {
            "internal": {
                "profile": {}
            },
            "monthly": {},
            "quarterly": {},
            "banking": [],
            "top5": {
                "ar": [],
                "ap": []
            }
        }
        
        # 1. 获取公司档案信息 -> internal.profile
        cursor.execute("""
            SELECT 
                c.id as company_id,
                c.company_name,
                c.industry_category,
                cp.industry,
                cp.controller,
                cp.business,
                cp.upstream,
                cp.downstream,
                cp.our_bank_limit,
                cp.our_bank_balance
            FROM companies c
            LEFT JOIN company_profile cp ON c.id = cp.company_id
            WHERE c.id = ?
        """, (company_id,))
        
        profile_row = cursor.fetchone()
        if profile_row:
            profile_data = dict(profile_row)
            payload["internal"]["profile"] = {
                "company_name": profile_data['company_name'],
                "industry": profile_data.get('industry') or profile_data.get('industry_category'),
                "controller": profile_data.get('controller'),
                "business": profile_data.get('business'),
                "upstream": profile_data.get('upstream'),
                "downstream": profile_data.get('downstream'),
                "our_bank_limit": float(profile_data['our_bank_limit']) if profile_data.get('our_bank_limit') else None,
                "our_bank_balance": float(profile_data['our_bank_balance']) if profile_data.get('our_bank_balance') else None
            }
        
        # 2. 获取月度7核心指标
        cursor.execute("""
            SELECT * FROM monthly_metrics
            WHERE company_id = ? AND period_ym = ?
        """, (company_id, period_ym))
        
        monthly_row = cursor.fetchone()
        if monthly_row:
            monthly_data = dict(monthly_row)
            # 转换数字类型
            for key in ['new_orders', 'repayments', 'backlog_orders', 'cash_end', 'ar_end', 'inv_end', 'elec_kwh']:
                if monthly_data.get(key) is not None:
                    monthly_data[key] = float(monthly_data[key])
            payload["monthly"] = monthly_data
        
        # 3. 获取对应季度的6项财务数据
        quarter = period_ym_to_quarter(period_ym)
        cursor.execute("""
            SELECT * FROM quarterly_finance
            WHERE company_id = ? AND quarter = ?
        """, (company_id, quarter))
        
        quarterly_row = cursor.fetchone()
        if quarterly_row:
            quarterly_data = dict(quarterly_row)
            # 转换数字类型
            for key in ['revenue', 'cogs', 'net_profit', 'total_assets', 'net_assets', 'ocf']:
                if quarterly_data.get(key) is not None:
                    quarterly_data[key] = float(quarterly_data[key])
            payload["quarterly"] = quarterly_data
        
        # 4. 获取银行明细
        cursor.execute("""
            SELECT * FROM loan_details_monthly
            WHERE company_id = ? AND period_ym = ?
            ORDER BY credit_limit DESC
        """, (company_id, period_ym))
        
        banking_rows = cursor.fetchall()
        payload["banking"] = []
        for row in banking_rows:
            bank_data = dict(row)
            # 转换数字类型
            for key in ['credit_limit', 'loan_balance']:
                if bank_data.get(key) is not None:
                    bank_data[key] = float(bank_data[key])
            payload["banking"].append(bank_data)
        
        # 5. 获取Top5应收账款
        cursor.execute("""
            SELECT * FROM top5_ar
            WHERE company_id = ? AND quarter = ?
            ORDER BY amount DESC LIMIT 5
        """, (company_id, quarter))
        
        ar_rows = cursor.fetchall()
        payload["top5"]["ar"] = []
        for row in ar_rows:
            ar_data = dict(row)
            if ar_data.get('amount') is not None:
                ar_data['amount'] = float(ar_data['amount'])
            if ar_data.get('share_pct') is not None:
                ar_data['share_pct'] = float(ar_data['share_pct'])
            payload["top5"]["ar"].append(ar_data)
        
        # 6. 获取Top5应付账款
        cursor.execute("""
            SELECT * FROM top5_ap
            WHERE company_id = ? AND quarter = ?
            ORDER BY amount DESC LIMIT 5
        """, (company_id, quarter))
        
        ap_rows = cursor.fetchall()
        payload["top5"]["ap"] = []
        for row in ap_rows:
            ap_data = dict(row)
            if ap_data.get('amount') is not None:
                ap_data['amount'] = float(ap_data['amount'])
            if ap_data.get('share_pct') is not None:
                ap_data['share_pct'] = float(ap_data['share_pct'])
            payload["top5"]["ap"].append(ap_data)
        
        conn.close()
        
        return create_response(payload, f"获取AI分析数据成功，对应季度：{quarter}")
        
    except Exception as e:
        return create_response(None, f"获取AI分析数据失败: {str(e)}", 500)

@app.route('/api/post-loan-monitoring/reports', methods=['GET'])
def get_postloan_monitoring_reports():
    """获取贷后监测报告列表"""
    try:
        company_id = request.args.get('company_id')
        if not company_id:
            return create_response(None, "缺少必需参数: company_id", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取该公司的所有贷后监测报告
        cursor.execute("""
            SELECT * FROM post_loan_monitoring_reports 
            WHERE company_id = ? 
            ORDER BY period_ym DESC
        """, (company_id,))
        
        reports = cursor.fetchall()
        conn.close()
        
        if reports:
            # 转换为字典格式
            columns = [description[0] for description in cursor.description]
            reports_data = [dict(zip(columns, row)) for row in reports]
            return create_response(reports_data, "获取贷后监测报告成功")
        else:
            return create_response([], "暂无贷后监测报告数据")
            
    except Exception as e:
        print(f"❌ 获取贷后监测报告失败: {str(e)}")
        return create_response(None, f"获取报告失败: {str(e)}", 500)

@app.route('/api/post-loan-monitoring/data', methods=['GET'])
def get_postloan_monitoring_data():
    """获取贷后监测数据（用于数据录入弹窗回显）"""
    try:
        company_id = request.args.get('company_id')
        period = request.args.get('period')
        
        if not company_id:
            return create_response(None, "缺少必需参数: company_id", 400)
        if not period:
            return create_response(None, "缺少必需参数: period", 400)
        
        # 转换period格式 (202509 -> 2025-09)
        if len(period) == 6:
            period_display = f"{period[:4]}-{period[4:]}"
        else:
            period_display = period
            
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 优先查询正式报告表，如果没有则查询审查通过的待审核报告
        cursor.execute("""
            SELECT * FROM post_loan_monitoring_reports 
            WHERE company_id = ? AND period_ym = ?
            ORDER BY created_at DESC LIMIT 1
        """, (company_id, period))
        
        report = cursor.fetchone()
        
        if report:
            # 获取列名
            columns = [description[0] for description in cursor.description]
            report_data = dict(zip(columns, report))
            
            # 字段映射：数据库字段名 -> 前端期望字段名
            # 数据库存储: sales_revenue, bank_cash, order_backlog, etc.
            # 前端期望: new_orders, cash_end, backlog_orders, etc.
            mapped_data = {
                'id': report_data.get('id'),
                'company_id': report_data.get('company_id'),
                'period_ym': report_data.get('period_ym'),
                'period_display': report_data.get('period_display'),
                # 映射核心字段
                'sales_revenue': report_data.get('sales_revenue', 0),
                'new_orders': report_data.get('new_orders', 0),
                'repayments': report_data.get('repayments', 0),
                'backlog_orders': report_data.get('order_backlog', 0),
                'cash_end': report_data.get('cash_end', 0),
                'ar_end': report_data.get('ar_end', 0),
                'ap_end': report_data.get('ap_end', 0),
                'inv_end': report_data.get('inv_end', 0),
                'elec_kwh': report_data.get('elec_kwh', 0),
                # 映射季度字段
                'operating_revenue': report_data.get('quarterly_revenue', 0),
                'operating_cost': report_data.get('quarterly_cost', 0), 
                'net_profit': report_data.get('quarterly_profit', 0),
                'total_assets': report_data.get('quarterly_total_assets', 0),
                'net_assets': report_data.get('quarterly_net_assets', 0),
                'operating_cash_flow': report_data.get('quarterly_cash_flow', 0),
                # 兼容原字段名
                'sales_revenue': report_data.get('sales_revenue', 0),
                'order_backlog': report_data.get('order_backlog', 0),
                'bank_cash': report_data.get('bank_cash', 0),
                'quarterly_revenue': report_data.get('quarterly_revenue', 0),
                'quarterly_cost': report_data.get('quarterly_cost', 0),
                'quarterly_profit': report_data.get('quarterly_profit', 0),
                'quarterly_total_assets': report_data.get('quarterly_total_assets', 0),
                'quarterly_net_assets': report_data.get('quarterly_net_assets', 0),
                'quarterly_cash_flow': report_data.get('quarterly_cash_flow', 0)
            }
            
            # 解析JSON字段
            try:
                mapped_data['bank_loans'] = json.loads(report_data.get('bank_loans', '[]')) if report_data.get('bank_loans') else []
            except:
                mapped_data['bank_loans'] = []
                
            try:
                mapped_data['top5_receivables'] = json.loads(report_data.get('top5_receivables', '[]')) if report_data.get('top5_receivables') else []
            except:
                mapped_data['top5_receivables'] = []
                
            try:
                mapped_data['top5_payables'] = json.loads(report_data.get('top5_payables', '[]')) if report_data.get('top5_payables') else []
            except:
                mapped_data['top5_payables'] = []
                
            conn.close()
            return create_response(mapped_data, "获取贷后监测数据成功")
        else:
            # 查询审查通过的待审核报告
            cursor.execute("""
                SELECT * FROM customer_pending_reports 
                WHERE company_id = ? AND period_ym = ? AND review_status = 'approved'
                ORDER BY reviewed_at DESC LIMIT 1
            """, (company_id, period))
            
            pending_report = cursor.fetchone()
            
            if pending_report:
                # 获取列名
                columns = [description[0] for description in cursor.description]
                report_data = dict(zip(columns, pending_report))
                
                # 解析JSON字段并统一字段名
                try:
                    bank_loans_data = report_data.get('bank_loans_data', '[]')
                    bank_loans = json.loads(bank_loans_data) if bank_loans_data else []
                    # 统一字段名：同时提供两种字段名以保证兼容性
                    report_data['bank_loans'] = bank_loans
                    report_data['bank_loans_data'] = bank_loans
                except:
                    report_data['bank_loans'] = []
                    report_data['bank_loans_data'] = []
                    
                try:
                    receivables_data = report_data.get('receivables_top5', '[]')
                    report_data['top5_receivables'] = json.loads(receivables_data) if receivables_data else []
                except:
                    report_data['top5_receivables'] = []
                    
                try:
                    payables_data = report_data.get('payables_top5', '[]')
                    report_data['top5_payables'] = json.loads(payables_data) if payables_data else []
                except:
                    report_data['top5_payables'] = []
                
                conn.close()
                return create_response(report_data, "获取审查通过的贷后监测数据成功")
            
            # 返回空数据结构
            conn.close()
            empty_data = {
                'company_id': company_id,
                'period_ym': period,
                'period_display': period_display,
                # 月度必填8项
                'sales_revenue': 0,
                'repayments': 0,
                'order_backlog': 0,
                'bank_cash': 0,
                'ar_end': 0,
                'ap_end': 0,
                'inv_end': 0,
                'elec_kwh': 0,
                # 季度财务6项
                'quarterly_revenue': 0,
                'quarterly_cost': 0,
                'quarterly_profit': 0,
                'quarterly_total_assets': 0,
                'quarterly_net_assets': 0,
                'quarterly_cash_flow': 0,
                # 关联数据
                'bank_loans': [],
                'top5_receivables': [],
                'top5_payables': []
            }
            return create_response(empty_data, "未找到数据，返回空数据结构")
            
    except Exception as e:
        print(f"❌ 获取贷后监测数据失败: {str(e)}")
        return create_response(None, f"获取数据失败: {str(e)}", 500)

@app.route('/api/post-loan-monitoring/data', methods=['POST'])
def save_postloan_monitoring_data():
    """保存贷后监测数据（用于数据录入弹窗保存）"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据为空", 400)
            
        company_id = data.get('company_id')
        period = data.get('period')
        
        if not company_id:
            return create_response(None, "缺少必需参数: company_id", 400)
        if not period:
            return create_response(None, "缺少必需参数: period", 400)
        
        # 转换period格式
        if len(period) == 6:
            period_ym = period
            period_display = f"{period[:4]}-{period[4:]}"
        else:
            period_ym = period.replace('-', '')
            period_display = period
            
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取公司名称
        cursor.execute("SELECT company_name FROM companies WHERE id = ?", (company_id,))
        company = cursor.fetchone()
        company_name = company[0] if company else f"Company_{company_id}"
        
        # 检查是否已存在记录
        cursor.execute("""
            SELECT id FROM post_loan_monitoring_reports 
            WHERE company_id = ? AND period_ym = ?
        """, (company_id, period_ym))
        
        existing = cursor.fetchone()
        
        # 准备数据
        from datetime import datetime
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        # 字段映射：前端字段名 -> 数据库字段名
        # 前端发送: new_orders, cash_end, ar_end, ap_end, inv_end, elec_kwh, etc.
        # 数据库期望: sales_revenue, bank_cash, ar_end, ap_end, inv_end, elec_kwh, etc.
        
        # 处理银行贷款数据
        bank_loans = data.get('bank_loans', [])
        if isinstance(bank_loans, list):
            bank_loans_json = json.dumps(bank_loans, ensure_ascii=False)
        else:
            bank_loans_json = bank_loans
            
        # 处理Top5数据
        top5_receivables = data.get('top5_receivables', [])
        if isinstance(top5_receivables, list):
            top5_receivables_json = json.dumps(top5_receivables, ensure_ascii=False)
        else:
            top5_receivables_json = top5_receivables
            
        top5_payables = data.get('top5_payables', [])
        if isinstance(top5_payables, list):
            top5_payables_json = json.dumps(top5_payables, ensure_ascii=False)
        else:
            top5_payables_json = top5_payables
        
        if existing:
            # 更新现有记录 - 先获取现有数据
            cursor.execute("""
                SELECT quarterly_revenue, quarterly_cost, quarterly_profit,
                       quarterly_total_assets, quarterly_net_assets, quarterly_cash_flow,
                       bank_loans, top5_receivables, top5_payables
                FROM post_loan_monitoring_reports 
                WHERE id = ?
            """, (existing[0],))
            
            existing_data = cursor.fetchone()
            
            # 只在前端提供数据时更新，否则保留现有数据
            update_quarterly_revenue = data.get('quarterly_revenue') if 'quarterly_revenue' in data else existing_data[0]
            update_quarterly_cost = data.get('quarterly_cost') if 'quarterly_cost' in data else existing_data[1]
            update_quarterly_profit = data.get('quarterly_profit') if 'quarterly_profit' in data else existing_data[2]
            update_quarterly_total_assets = data.get('quarterly_total_assets') if 'quarterly_total_assets' in data else existing_data[3]
            update_quarterly_net_assets = data.get('quarterly_net_assets') if 'quarterly_net_assets' in data else existing_data[4]
            update_quarterly_cash_flow = data.get('quarterly_cash_flow') if 'quarterly_cash_flow' in data else existing_data[5]
            
            # 银行数据和Top5数据也只在前端提供时更新
            update_bank_loans = bank_loans_json if 'bank_loans' in data else existing_data[6]
            update_top5_receivables = top5_receivables_json if 'top5_receivables' in data else existing_data[7]
            update_top5_payables = top5_payables_json if 'top5_payables' in data else existing_data[8]
            
            cursor.execute("""
                UPDATE post_loan_monitoring_reports SET
                company_name = ?, period_display = ?,
                sales_revenue = ?, new_orders = ?, repayments = ?, order_backlog = ?, cash_end = ?,
                ar_end = ?, ap_end = ?, inv_end = ?, elec_kwh = ?,
                quarterly_revenue = ?, quarterly_cost = ?, quarterly_profit = ?,
                quarterly_total_assets = ?, quarterly_net_assets = ?, quarterly_cash_flow = ?,
                bank_loans = ?, top5_receivables = ?, top5_payables = ?,
                updated_at = ?
                WHERE id = ?
            """, (
                company_name, period_display,
                data.get('sales_revenue', 0), data.get('new_orders', 0), data.get('repayments', 0), 
                data.get('backlog_orders', 0), data.get('cash_end', 0),
                data.get('ar_end', 0), data.get('ap_end', 0), 
                data.get('inv_end', 0), data.get('elec_kwh', 0),
                update_quarterly_revenue, update_quarterly_cost, 
                update_quarterly_profit, update_quarterly_total_assets,
                update_quarterly_net_assets, update_quarterly_cash_flow,
                update_bank_loans, update_top5_receivables, update_top5_payables,
                now, existing[0]
            ))
            message = "贷后监测数据更新成功"
        else:
            # 插入新记录
            cursor.execute("""
                INSERT INTO post_loan_monitoring_reports 
                (company_id, company_name, period_ym, period_display,
                 sales_revenue, new_orders, repayments, order_backlog, cash_end,
                 ar_end, ap_end, inv_end, elec_kwh,
                 quarterly_revenue, quarterly_cost, quarterly_profit,
                 quarterly_total_assets, quarterly_net_assets, quarterly_cash_flow,
                 bank_loans, top5_receivables, top5_payables,
                 created_at, updated_at, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                company_id, company_name, period_ym, period_display,
                data.get('sales_revenue', 0), data.get('new_orders', 0), data.get('repayments', 0),
                data.get('backlog_orders', 0), data.get('cash_end', 0),
                data.get('ar_end', 0), data.get('ap_end', 0),
                data.get('inv_end', 0), data.get('elec_kwh', 0),
                data.get('quarterly_revenue', 0), data.get('quarterly_cost', 0),
                data.get('quarterly_profit', 0), data.get('quarterly_total_assets', 0),
                data.get('quarterly_net_assets', 0), data.get('quarterly_cash_flow', 0),
                bank_loans_json, top5_receivables_json, top5_payables_json,
                now, now, 'admin'
            ))
            message = "贷后监测数据保存成功"
        
        conn.commit()
        conn.close()
        
        return create_response({
            'company_id': company_id,
            'period_ym': period_ym,
            'period_display': period_display,
            'saved_at': now
        }, message)
        
    except Exception as e:
        print(f"❌ 保存贷后监测数据失败: {str(e)}")
        return create_response(None, f"保存数据失败: {str(e)}", 500)

@app.route('/api/post-loan-monitoring/save-data', methods=['POST'])
def save_postloan_monitoring_data_v2():
    """保存贷后监测数据（前端专用API路径）"""
    return save_postloan_monitoring_data()

@app.route('/api/postloan-monitoring/generate-report', methods=['POST'])
def generate_postloan_report():
    """生成贷后监测报告（预留AI接入，当前保存审计数据）"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据不能为空", 400)
        
        company_id = data.get('company_id')
        period_ym = data.get('period_ym')
        
        if not company_id or not period_ym:
            return create_response(None, "缺少必需参数: company_id, period_ym", 400)
        
        # 获取AI payload数据 - 直接调用数据逻辑而不是API端点
        try:
            # 重复payload聚合逻辑，避免调用API端点函数
            quarter = period_ym_to_quarter(period_ym)
            
            conn = sqlite3.connect(DB_PATH)
            cursor = conn.cursor()
            
            # 获取公司基础信息和扩展档案
            cursor.execute('SELECT company_name, industry_category FROM companies WHERE id = ?', (company_id,))
            company_data = cursor.fetchone()
            if not company_data:
                return create_response(None, "公司不存在", 404)
            
            company_name, industry_category = company_data
            
            cursor.execute('SELECT * FROM company_profile WHERE company_id = ?', (company_id,))
            profile_row = cursor.fetchone()
            
            profile = {
                "company_name": company_name,
                "industry": industry_category or "",
                "controller": profile_row[2] if profile_row else None,
                "business": profile_row[3] if profile_row else None,
                "upstream": profile_row[4] if profile_row else None,
                "downstream": profile_row[5] if profile_row else None,
                "our_bank_limit": profile_row[6] if profile_row else None,
                "our_bank_balance": profile_row[7] if profile_row else None
            }
            
            # 获取月度、季度、Top5数据
            cursor.execute('SELECT * FROM monthly_metrics WHERE company_id = ? AND period_ym = ?', (company_id, period_ym))
            monthly_data = cursor.fetchone()
            
            cursor.execute('SELECT * FROM quarterly_finance WHERE company_id = ? AND quarter = ?', (company_id, quarter))
            quarterly_data = cursor.fetchone()
            
            payload_data = {
                "internal": {"profile": profile},
                "monthly": dict(zip([d[0] for d in cursor.description], monthly_data)) if monthly_data else {},
                "quarterly": dict(zip([d[0] for d in cursor.description], quarterly_data)) if quarterly_data else {},
                "banking": [],  # 这里简化，实际项目中需要实现
                "top5": {"ar": [], "ap": []}  # 这里简化，实际项目中需要实现
            }
            
            conn.close()
            
        except Exception as e:
            return create_response(None, f"获取数据失败: {str(e)}", 500)
        
        # TODO: 这里接入固定提示词v2.2和AI分析
        # 目前先返回基础结构化数据，为AI接入做准备
        report_data = {
            "company_name": payload_data["internal"]["profile"].get("company_name", "未知公司"),
            "period": period_ym,
            "quarter": period_ym_to_quarter(period_ym),
            "analysis_status": "待接入AI分析",
            "risk_level": "待分析",
            "summary": "报告生成功能已就绪，等待AI接入...",
            "data_completeness": {
                "profile": bool(payload_data["internal"]["profile"].get("company_name")),
                "monthly": bool(payload_data["monthly"]),
                "quarterly": bool(payload_data["quarterly"]),
                "banking": len(payload_data["banking"]) > 0,
                "top5_ar": len(payload_data["top5"]["ar"]) > 0,
                "top5_ap": len(payload_data["top5"]["ap"]) > 0
            }
        }
        
        # 保存报告和审计数据到数据库
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            INSERT INTO postloan_report (
                company_id, period_ym, report_json, prompt_version, payload_snapshot_json
            ) VALUES (?, ?, ?, ?, ?)
        """, (
            company_id, period_ym,
            json.dumps(report_data, ensure_ascii=False),
            'v2.2',
            json.dumps(payload_data, ensure_ascii=False)
        ))
        
        report_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return create_response({
            "report_id": report_id,
            "report_data": report_data,
            "payload_preview": {
                "profile": payload_data["internal"]["profile"],
                "monthly_count": len([k for k,v in payload_data["monthly"].items() if v is not None]) if payload_data["monthly"] else 0,
                "quarterly_count": len([k for k,v in payload_data["quarterly"].items() if v is not None]) if payload_data["quarterly"] else 0,
                "banking_count": len(payload_data["banking"]),
                "top5_ar_count": len(payload_data["top5"]["ar"]),
                "top5_ap_count": len(payload_data["top5"]["ap"])
            }
        }, "贷后监测报告数据已准备完成，等待AI接入")
        
    except Exception as e:
        return create_response(None, f"生成报告失败: {str(e)}", 500)

# =====================================================
# 客户在线填写API接口
# =====================================================

@app.route('/customer/<company_id>/<token>')
def serve_customer_form(company_id, token):
    """为客户提供数据填写页面"""
    try:
        # 验证token有效性
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT expires_at, status, company_name, report_type 
            FROM customer_access_tokens 
            WHERE token = ? AND company_id = ?
        """, (token, company_id))
        
        token_info = cursor.fetchone()
        conn.close()
        
        if not token_info:
            return "<h1>访问链接无效</h1><p>请联系银行获取正确的填写链接</p>", 404
            
        expires_at, status, company_name, report_type = token_info
        
        # 检查是否过期
        if datetime.now() > datetime.fromisoformat(expires_at):
            return "<h1>链接已过期</h1><p>请联系银行获取新的填写链接</p>", 403
            
        # 检查状态
        if status not in ['active', 'used']:
            return "<h1>链接已失效</h1><p>请联系银行处理</p>", 403
            
        # 返回客户填写页面
        return send_from_directory('frontend/customer', 'customer-report.html')
        
    except Exception as e:
        return f"<h1>系统错误</h1><p>{str(e)}</p>", 500

@app.route('/api/customer-form/<company_id>/<token>', methods=['GET'])
def get_customer_form_data(company_id, token):
    """获取客户表单数据"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 验证token
        cursor.execute("""
            SELECT expires_at, status, company_name, report_type, period_ym 
            FROM customer_access_tokens 
            WHERE token = ? AND company_id = ?
        """, (token, company_id))
        
        token_info = cursor.fetchone()
        if not token_info:
            return create_response(None, "无效的访问token", 403)
        
        expires_at, status, company_name, report_type, period_ym = token_info
        
        # 检查token状态
        if datetime.now() > datetime.fromisoformat(expires_at):
            return create_response(None, "链接已过期", 403)
        
        if status not in ['active', 'used']:
            return create_response(None, "链接已失效", 403)
        
        # 检查是否已有待审核的数据
        cursor.execute("""
            SELECT monthly_data, quarterly_data, bank_loans_data, 
                   receivables_top5, payables_top5, review_status
            FROM customer_pending_reports 
            WHERE company_id = ? AND period_ym = ? AND token = ?
            ORDER BY submitted_at DESC LIMIT 1
        """, (company_id, period_ym, token))
        
        existing_data = cursor.fetchone()
        conn.close()
        
        response_data = {
            "company_name": company_name,
            "period_ym": period_ym,
            "report_type": report_type,
            "existing_data": {
                "monthly_data": json.loads(existing_data[0]) if existing_data and existing_data[0] else {},
                "quarterly_data": json.loads(existing_data[1]) if existing_data and existing_data[1] else {},
                "bank_loans_data": json.loads(existing_data[2]) if existing_data and existing_data[2] else [],
                "receivables_top5": json.loads(existing_data[3]) if existing_data and existing_data[3] else [],
                "payables_top5": json.loads(existing_data[4]) if existing_data and existing_data[4] else [],
                "review_status": existing_data[5] if existing_data else None
            } if existing_data else None
        }
        
        return create_response(response_data, "获取表单数据成功")
        
    except Exception as e:
        return create_response(None, f"获取表单数据失败: {str(e)}", 500)

@app.route('/api/customer-form/submit', methods=['POST'])
def submit_customer_data():
    """客户提交数据"""
    try:
        data = request.get_json()
        company_id = data.get('company_id')
        token = data.get('token')
        form_data = data.get('form_data', {})
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 验证token
        cursor.execute("""
            SELECT expires_at, status, company_name, report_type, period_ym 
            FROM customer_access_tokens 
            WHERE token = ? AND company_id = ?
        """, (token, company_id))
        
        token_info = cursor.fetchone()
        if not token_info:
            return create_response(None, "无效的访问token", 403)
        
        expires_at, status, company_name, report_type, period_ym = token_info
        
        if datetime.now() > datetime.fromisoformat(expires_at):
            return create_response(None, "链接已过期", 403)
        
        if status not in ['active', 'used']:
            return create_response(None, "链接已失效", 403)
        
        # 更新token状态为已使用
        cursor.execute("""
            UPDATE customer_access_tokens 
            SET status = 'used', used_at = CURRENT_TIMESTAMP 
            WHERE token = ?
        """, (token,))
        
        # 获取客户端信息
        client_ip = request.remote_addr
        user_agent = request.headers.get('User-Agent', '')
        
        # 保存客户提交数据到待审核表
        cursor.execute("""
            INSERT INTO customer_pending_reports 
            (token, company_id, company_name, period_ym, report_type,
             monthly_data, quarterly_data, bank_loans_data, 
             receivables_top5, payables_top5,
             submission_ip, user_agent)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            token, company_id, company_name, period_ym, report_type,
            json.dumps(form_data.get('monthly_data', {}), ensure_ascii=False),
            json.dumps(form_data.get('quarterly_data', {}), ensure_ascii=False),
            json.dumps(form_data.get('bank_loans', []), ensure_ascii=False),
            json.dumps(form_data.get('receivables_top5', []), ensure_ascii=False),
            json.dumps(form_data.get('payables_top5', []), ensure_ascii=False),
            client_ip, user_agent
        ))
        
        pending_id = cursor.lastrowid
        
        conn.commit()
        conn.close()
        
        return create_response({
            "pending_id": pending_id,
            "company_name": company_name,
            "period_ym": period_ym,
            "report_type": report_type
        }, "数据提交成功，等待管理员审核")
        
    except Exception as e:
        return create_response(None, f"提交数据失败: {str(e)}", 500)

@app.route('/api/customer/save-draft', methods=['POST'])
def save_customer_draft():
    """客户保存草稿"""
    try:
        data = request.get_json()
        token = data.get('token')
        form_data = data.get('form_data', {})
        
        if not token:
            return create_response(None, "缺少访问token", 400)
        
        # 验证token有效性
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT company_id, company_name, period_ym, report_type 
            FROM customer_access_tokens 
            WHERE token = ? AND status IN ('active', 'used')
        """, (token,))
        
        token_info = cursor.fetchone()
        if not token_info:
            return create_response(None, "无效的访问token", 403)
        
        company_id, company_name, period_ym, report_type = token_info
        
        # 保存或更新草稿数据
        cursor.execute("""
            INSERT OR REPLACE INTO customer_pending_reports 
            (token, company_id, company_name, period_ym, report_type,
             monthly_data, quarterly_data, bank_loans_data, 
             receivables_top5, payables_top5, review_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
        """, (
            token, company_id, company_name, period_ym, report_type,
            json.dumps(form_data.get('monthly_data', {}), ensure_ascii=False),
            json.dumps(form_data.get('quarterly_data', {}), ensure_ascii=False),
            json.dumps(form_data.get('bank_loans', []), ensure_ascii=False),
            json.dumps(form_data.get('receivables_top5', []), ensure_ascii=False),
            json.dumps(form_data.get('payables_top5', []), ensure_ascii=False)
        ))
        
        conn.commit()
        conn.close()
        
        return create_response(None, "草稿保存成功")
        
    except Exception as e:
        return create_response(None, f"保存草稿失败: {str(e)}", 500)

@app.route('/api/admin/generate-customer-token/<company_id>', methods=['POST'])
def generate_customer_token(company_id):
    """管理员生成客户填写token"""
    try:
        data = request.get_json() or {}
        period_ym = data.get('period_ym')
        report_type = data.get('report_type', 'monthly')  # monthly/quarterly
        created_by = data.get('created_by', 'admin')
        
        # 如果没有指定期间，使用当前月份
        if not period_ym:
            period_ym = datetime.now().strftime('%Y-%m')
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 验证公司存在
        cursor.execute("SELECT company_name FROM companies WHERE id = ?", (company_id,))
        company = cursor.fetchone()
        
        if not company:
            return create_response(None, "公司不存在", 404)
        
        company_name = company[0]
        
        # 检查是否已有未过期的token
        cursor.execute("""
            SELECT token, expires_at FROM customer_access_tokens 
            WHERE company_id = ? AND period_ym = ? AND status = 'active'
            AND expires_at > CURRENT_TIMESTAMP
        """, (company_id, period_ym))
        
        existing_token = cursor.fetchone()
        
        if existing_token:
            customer_url = f"http://127.0.0.1:5000/customer/{company_id}/{existing_token[0]}"
            return create_response({
                "token": existing_token[0],
                "customer_url": customer_url,
                "expires_at": existing_token[1],
                "company_name": company_name,
                "period_ym": period_ym,
                "report_type": report_type,
                "is_existing": True
            }, "使用已存在的有效链接")
        
        # 生成新token
        token = str(uuid.uuid4())
        expires_at = datetime.now() + timedelta(days=7)  # 7天有效期
        
        cursor.execute("""
            INSERT INTO customer_access_tokens 
            (token, company_id, company_name, period_ym, report_type, expires_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (token, company_id, company_name, period_ym, report_type, expires_at, created_by))
        
        conn.commit()
        conn.close()
        
        # 构建客户访问链接
        customer_url = f"http://127.0.0.1:5000/customer/{company_id}/{token}"
        
        return create_response({
            "token": token,
            "customer_url": customer_url,
            "expires_at": expires_at.isoformat(),
            "company_name": company_name,
            "period_ym": period_ym,
            "report_type": report_type,
            "is_existing": False
        }, "客户填写链接生成成功")
        
    except Exception as e:
        return create_response(None, f"生成链接失败: {str(e)}", 500)

@app.route('/api/admin/pending-reports', methods=['GET'])
def get_pending_reports():
    """获取待审核的客户报告列表"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, company_name, period_ym, report_type, submitted_at, 
                   review_status, token
            FROM customer_pending_reports 
            WHERE review_status = 'pending'
            ORDER BY submitted_at DESC
        """)
        
        reports = []
        for row in cursor.fetchall():
            reports.append({
                'id': row[0],
                'company_name': row[1],
                'period_ym': row[2],
                'report_type': row[3],
                'submitted_at': row[4],
                'review_status': row[5],
                'token': row[6]
            })
        
        conn.close()
        
        return create_response({
            'reports': reports,
            'total': len(reports)
        }, "获取待审核报告列表成功")
        
    except Exception as e:
        return create_response(None, f"获取待审核报告失败: {str(e)}", 500)

@app.route('/api/customer-pending-reports', methods=['GET'])
def get_customer_pending_reports():
    """根据公司ID查询待审核报告，支持按状态过滤"""
    try:
        company_id = request.args.get('company_id')
        status = request.args.get('status', 'pending')  # 默认查询待审核状态
        
        if not company_id:
            return create_response(None, "公司ID不能为空", 400)
            
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 构建查询条件
        where_conditions = ["company_id = ?"]
        params = [company_id]
        
        if status:
            where_conditions.append("review_status = ?")
            params.append(status)
            
        query = f"""
            SELECT id, company_name, period_ym, report_type, submitted_at, 
                   review_status, token, company_id, monthly_data, quarterly_data,
                   bank_loans_data, receivables_top5, payables_top5, reviewed_at
            FROM customer_pending_reports 
            WHERE {' AND '.join(where_conditions)}
            ORDER BY {('reviewed_at' if status == 'approved' else 'submitted_at')} DESC
        """
        
        cursor.execute(query, params)
        
        reports = []
        for row in cursor.fetchall():
            reports.append({
                'id': row[0],
                'company_name': row[1],
                'period_ym': row[2],
                'report_type': row[3],
                'submitted_at': row[4],
                'review_status': row[5],
                'token': row[6],
                'company_id': row[7],
                'monthly_data': row[8],
                'quarterly_data': row[9],
                'bank_loans_data': row[10],
                'receivables_top5': row[11],
                'payables_top5': row[12],
                'reviewed_at': row[13] if len(row) > 13 else None
            })
        
        conn.close()
        
        return create_response({
            'data': reports,
            'total': len(reports)
        }, "查询待审核报告成功")
        
    except Exception as e:
        return create_response(None, f"查询待审核报告失败: {str(e)}", 500)

@app.route('/api/admin/pending-reports-list', methods=['GET'])
def get_all_pending_reports():
    """获取所有待审核报告列表"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, company_name, period_ym, report_type, submitted_at, 
                   review_status, company_id
            FROM customer_pending_reports 
            WHERE review_status = 'pending'
            ORDER BY submitted_at DESC
        """)
        
        reports = []
        for row in cursor.fetchall():
            reports.append({
                'id': row[0],
                'company_name': row[1],
                'period_ym': row[2],
                'report_type': row[3],
                'submitted_at': row[4],
                'review_status': row[5],
                'company_id': row[6]
            })
        
        conn.close()
        
        return create_response(reports, f"查询到{len(reports)}个待审核报告")
        
    except Exception as e:
        return create_response(None, f"查询待审核报告列表失败: {str(e)}", 500)

@app.route('/api/admin/approve-report/<int:report_id>', methods=['POST'])
def approve_report_simple(report_id):
    """简化的审核通过接口"""
    try:
        data = request.get_json() or {}
        reason = data.get('reason', '审核通过')
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 更新审核状态
        cursor.execute("""
            UPDATE customer_pending_reports 
            SET review_status = 'approved',
                reviewed_at = CURRENT_TIMESTAMP,
                review_notes = ?
            WHERE id = ? AND review_status = 'pending'
        """, (reason, report_id))
        
        if cursor.rowcount == 0:
            return create_response(None, "报告不存在或已审核", 404)
        
        conn.commit()
        conn.close()
        
        return create_response({'report_id': report_id}, "审核通过成功")
        
    except Exception as e:
        return create_response(None, f"审核通过失败: {str(e)}", 500)

@app.route('/api/admin/reject-report/<int:report_id>', methods=['POST'])
def reject_report_simple(report_id):
    """简化的审核拒绝接口"""
    try:
        data = request.get_json() or {}
        reason = data.get('reason', '审核拒绝')
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 更新审核状态
        cursor.execute("""
            UPDATE customer_pending_reports 
            SET review_status = 'rejected',
                reviewed_at = CURRENT_TIMESTAMP,
                review_notes = ?
            WHERE id = ? AND review_status = 'pending'
        """, (reason, report_id))
        
        if cursor.rowcount == 0:
            return create_response(None, "报告不存在或已审核", 404)
        
        conn.commit()
        conn.close()
        
        return create_response({'report_id': report_id}, "审核拒绝成功")
        
    except Exception as e:
        return create_response(None, f"审核拒绝失败: {str(e)}", 500)

@app.route('/api/admin/pending-reports/<int:report_id>', methods=['GET'])
def get_pending_report_detail(report_id):
    """获取待审核报告详情"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT * FROM customer_pending_reports 
            WHERE id = ?
        """, (report_id,))
        
        report = cursor.fetchone()
        if not report:
            return create_response(None, "报告不存在", 404)
        
        # 获取列名
        columns = [desc[0] for desc in cursor.description]
        report_dict = dict(zip(columns, report))
        
        # 解析JSON数据
        if report_dict['monthly_data']:
            report_dict['monthly_data'] = json.loads(report_dict['monthly_data'])
        if report_dict['quarterly_data']:
            report_dict['quarterly_data'] = json.loads(report_dict['quarterly_data'])
        if report_dict['bank_loans_data']:
            report_dict['bank_loans_data'] = json.loads(report_dict['bank_loans_data'])
            print(f"🏦 解析银行贷款数据: {report_dict['bank_loans_data']}")
        if report_dict['receivables_top5']:
            report_dict['receivables_top5'] = json.loads(report_dict['receivables_top5'])
            print(f"💰 解析应收账款数据: {report_dict['receivables_top5']}")
        if report_dict['payables_top5']:
            report_dict['payables_top5'] = json.loads(report_dict['payables_top5'])
            print(f"💸 解析应付账款数据: {report_dict['payables_top5']}")
        
        conn.close()
        
        return create_response(report_dict, "获取报告详情成功")
        
    except Exception as e:
        return create_response(None, f"获取报告详情失败: {str(e)}", 500)

@app.route('/api/admin/pending-reports/<int:report_id>/approve', methods=['POST'])
def approve_pending_report(report_id):
    """审核通过客户报告"""
    try:
        data = request.get_json() or {}
        reviewed_by = data.get('reviewed_by', 'admin')
        review_notes = data.get('review_notes', '')
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取待审核报告
        cursor.execute("""
            SELECT * FROM customer_pending_reports 
            WHERE id = ? AND review_status = 'pending'
        """, (report_id,))
        
        report = cursor.fetchone()
        if not report:
            return create_response(None, "报告不存在或已审核", 404)
        
        columns = [desc[0] for desc in cursor.description]
        report_dict = dict(zip(columns, report))
        
        # 解析数据并导入到正式表
        monthly_data = json.loads(report_dict['monthly_data']) if report_dict['monthly_data'] else {}
        quarterly_data = json.loads(report_dict['quarterly_data']) if report_dict['quarterly_data'] else {}
        bank_loans = json.loads(report_dict['bank_loans_data']) if report_dict['bank_loans_data'] else []
        receivables_top5 = json.loads(report_dict['receivables_top5']) if report_dict['receivables_top5'] else []
        payables_top5 = json.loads(report_dict['payables_top5']) if report_dict['payables_top5'] else []
        
        # 导入到post_loan_monitoring_reports表
        cursor.execute("""
            INSERT OR REPLACE INTO post_loan_monitoring_reports 
            (company_id, company_name, period_ym, period_display,
             sales_revenue, repayments, order_backlog, bank_cash, 
             ar_end, ap_end, inv_end, elec_kwh,
             quarterly_revenue, quarterly_cost, quarterly_profit, 
             total_assets, net_assets, operating_cash_flow,
             is_quarter_end, bank_loans, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            report_dict['company_id'], report_dict['company_name'], 
            report_dict['period_ym'], f"{report_dict['period_ym']}监测报告",
            monthly_data.get('sales_revenue', 0),
            monthly_data.get('actual_collection', 0),
            monthly_data.get('order_backlog', 0),
            monthly_data.get('bank_cash', 0),
            monthly_data.get('accounts_receivable', 0),
            monthly_data.get('accounts_payable', 0),
            monthly_data.get('inventory', 0),
            monthly_data.get('electricity_usage', 0),
            quarterly_data.get('quarterly_revenue', 0),
            quarterly_data.get('quarterly_cost', 0),
            quarterly_data.get('quarterly_profit', 0),
            quarterly_data.get('total_assets', 0),
            quarterly_data.get('net_assets', 0),
            quarterly_data.get('operating_cash_flow', 0),
            report_dict['report_type'] == 'quarterly',
            json.dumps(bank_loans, ensure_ascii=False),
            datetime.now(), datetime.now()
        ))
        
        # 如果有银行贷款数据，也要保存
        for loan in bank_loans:
            cursor.execute("""
                INSERT OR REPLACE INTO bank_credit_details 
                (company_id, period_ym, bank_name, credit_amount, loan_balance, start_date, end_date)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                report_dict['company_id'], report_dict['period_ym'],
                loan.get('bank_name', ''), 
                loan.get('credit_amount', 0),
                loan.get('loan_balance', 0),
                loan.get('start_date', ''),
                loan.get('end_date', '')
            ))
        
        # 更新审核状态
        cursor.execute("""
            UPDATE customer_pending_reports 
            SET review_status = 'approved', reviewed_at = CURRENT_TIMESTAMP,
                reviewed_by = ?, review_notes = ?
            WHERE id = ?
        """, (reviewed_by, review_notes, report_id))
        
        # 记录审核日志
        cursor.execute("""
            INSERT INTO customer_review_logs 
            (pending_report_id, action, operator, notes)
            VALUES (?, 'approve', ?, ?)
        """, (report_id, reviewed_by, review_notes))
        
        conn.commit()
        conn.close()
        
        return create_response(None, "报告审核通过，数据已导入系统")
        
    except Exception as e:
        return create_response(None, f"审核失败: {str(e)}", 500)

@app.route('/api/admin/pending-reports/<int:report_id>/reject', methods=['POST'])
def reject_pending_report(report_id):
    """拒绝客户报告"""
    try:
        data = request.get_json() or {}
        reviewed_by = data.get('reviewed_by', 'admin')
        review_notes = data.get('review_notes', '')
        
        # 允许空的拒绝原因
        review_notes = review_notes or "数据不符合要求"
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 检查报告是否存在
        cursor.execute("""
            SELECT id FROM customer_pending_reports 
            WHERE id = ? AND review_status = 'pending'
        """, (report_id,))
        
        if not cursor.fetchone():
            return create_response(None, "报告不存在或已审核", 404)
        
        # 更新审核状态
        cursor.execute("""
            UPDATE customer_pending_reports 
            SET review_status = 'rejected', reviewed_at = CURRENT_TIMESTAMP,
                reviewed_by = ?, review_notes = ?
            WHERE id = ?
        """, (reviewed_by, review_notes, report_id))
        
        # 记录审核日志
        cursor.execute("""
            INSERT INTO customer_review_logs 
            (pending_report_id, action, operator, notes)
            VALUES (?, 'reject', ?, ?)
        """, (report_id, reviewed_by, review_notes))
        
        conn.commit()
        conn.close()
        
        return create_response(None, "报告已拒绝")
        
    except Exception as e:
        return create_response(None, f"拒绝失败: {str(e)}", 500)

@app.route('/api/admin/get-previous-data/<company_id>', methods=['GET'])
def get_previous_data(company_id):
    """获取企业上一次审核通过的数据用于对比"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 查找该企业最近一次审核通过的数据
        cursor.execute("""
            SELECT form_data_json, reviewed_at 
            FROM customer_pending_reports 
            WHERE company_id = ? AND review_status = 'approved'
            ORDER BY reviewed_at DESC
            LIMIT 1
        """, (company_id,))
        
        result = cursor.fetchone()
        
        if not result:
            return create_response(None, "暂无历史数据", 404)
        
        form_data_json, reviewed_at = result
        
        try:
            # 解析JSON数据
            previous_data = json.loads(form_data_json)
            
            # 添加审核时间信息
            response_data = {
                'data': previous_data,
                'reviewed_at': reviewed_at,
                'comparison_info': {
                    'has_previous_data': True,
                    'last_review_time': reviewed_at
                }
            }
            
            conn.close()
            return create_response(response_data, "历史数据获取成功")
            
        except json.JSONDecodeError:
            conn.close()
            return create_response(None, "历史数据格式错误", 500)
        
    except Exception as e:
        if 'conn' in locals():
            conn.close()
        return create_response(None, f"获取历史数据失败: {str(e)}", 500)

# =====================================================
# 静态文件路由
# =====================================================

@app.route('/post-loan-monitoring')
def post_loan_monitoring_page():
    """贷后监测页面路由"""
    return send_from_directory(FRONTEND_FOLDER, 'post_loan_monitoring.html')

@app.route('/admin')
def admin_dashboard():
    """管理员首页路由"""
    return send_from_directory(FRONTEND_FOLDER, 'post_loan_monitoring.html')

@app.route('/admin-review')
def admin_review_page():
    """审查管理首页路由"""
    return send_from_directory(FRONTEND_FOLDER, 'admin-review.html')

@app.route('/admin-review-detail')
def admin_review_detail_page():
    """详细审查页面路由"""
    return send_from_directory(FRONTEND_FOLDER, 'admin-review-detail.html')

@app.route('/customer/css/<path:filename>')
def customer_css(filename):
    """客户CSS文件路由"""
    return send_from_directory(FRONTEND_FOLDER / 'customer' / 'css', filename)

@app.route('/customer/js/<path:filename>')
def customer_js(filename):
    """客户JS文件路由"""
    return send_from_directory(FRONTEND_FOLDER / 'customer' / 'js', filename)

@app.route('/api/health', methods=['GET'])
def health_check():
    """API健康检查端点"""
    return jsonify({
        'status': 'success',
        'message': '服务正常运行',
        'timestamp': datetime.now().isoformat(),
        'modules': {
            'post_loan_management': 'active',
            'customer_access': 'active',
            'document_generation': 'active'
        }
    })

if __name__ == '__main__':
    print("🚀 启动企业服务系统...")

    # 🔐 初始化用户系统（最优先）
    init_user_system()

    # 初始化贷后管理数据
    print("🏦 初始化贷后管理模块...")
    import_post_loan_data_from_csv()
    
    # 初始化清理任务
    try:
        init_recycle_bin_cleanup()
        init_task_management_optimization()
        
        # 执行任务自动归档（第二天自动移除已完成任务）
        archive_completed_tasks()
        
        # 初始化LPR数据库
        init_lpr_database()
        migrate_hardcoded_lpr_data()
        
        # 🏦 初始化贷后管理任务调度系统
        init_post_loan_task_scheduler()
        
        # 🔄 初始化行业数据迁移
        init_industry_data_migration()
        
        # 📊 初始化贷后监测报告模块
        init_post_loan_monitoring_module()
        
        # 📰 初始化新闻解读模块
        print("📰 初始化新闻解读模块...")
        init_news_module()
        
        # 🔑 初始化客户访问模块
        init_customer_access_module()
        
        print("系统初始化完成")
    except Exception as e:
        print(f"系统初始化警告: {e}")
    
    # 启动Flask应用
    print(f"服务器启动地址: http://localhost:5000")
    print(f"数据库路径: {DB_PATH}")
    print(f"前端文件夹: {FRONTEND_FOLDER}")
    
    app.run(debug=True, host='0.0.0.0', port=5000)

# ==================== 银行授信明细 API 接口 ====================

@app.route('/api/bank-credit-details/<company_id>/<period_ym>', methods=['GET'])
def get_bank_credit_details(company_id, period_ym):
    """获取银行授信明细"""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT bank_name, credit_amount, loan_balance, start_date, end_date
            FROM bank_credit_details 
            WHERE company_id = ? AND period_ym = ?
            ORDER BY credit_amount DESC
        """, (company_id, period_ym))
        
        results = cursor.fetchall()
        conn.close()
        
        bank_details = []
        total_credit = 0
        total_balance = 0
        
        for row in results:
            detail = {
                'bank_name': row[0],
                'credit_amount': row[1],
                'loan_balance': row[2],
                'start_date': row[3],
                'end_date': row[4]
            }
            bank_details.append(detail)
            total_credit += row[1]
            total_balance += row[2]
        
        response_data = {
            'bank_details': bank_details,
            'summary': {
                'total_credit': total_credit,
                'total_balance': total_balance,
                'usage_rate': round((total_balance / total_credit * 100), 1) if total_credit > 0 else 0
            }
        }
        
        return create_response(response_data, "获取银行授信明细成功")
        
    except Exception as e:
        return create_response(None, f"获取银行授信明细失败: {str(e)}", 500)

@app.route('/api/bank-credit-details', methods=['POST'])
def save_bank_credit_details_api():
    """保存银行授信明细API"""
    try:
        data = request.get_json()
        
        if not data or not data.get('company_id') or not data.get('period_ym'):
            return create_response(None, "缺少必要参数：公司ID或期间", 400)
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 保存银行授信明细
        save_bank_credit_details(cursor, data['company_id'], data['period_ym'], data.get('bank_credits', []))
        
        conn.commit()
        conn.close()
        
        return create_response(None, "银行授信明细保存成功")
        
    except Exception as e:
        return create_response(None, f"保存银行授信明细失败: {str(e)}", 500)

@app.route('/api/monitoring_update/<company_id>', methods=['POST'])
def monitoring_update(company_id):
    """更新监控数据API - 管理员直接更新贷后监测数据"""
    try:
        data = request.get_json()
        if not data:
            return create_response(None, "请求数据为空", 400)
            
        print(f"🔄 收到更新监控数据请求，公司ID: {company_id}")
        print(f"📊 数据内容: {json.dumps(data, ensure_ascii=False, indent=2)}")
        
        # 获取当前期间（当前年月）
        from datetime import datetime
        current_date = datetime.now()
        period_ym = current_date.strftime('%Y%m')
        period_display = current_date.strftime('%Y-%m')
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 获取公司名称
        cursor.execute("SELECT company_name FROM companies WHERE id = ?", (company_id,))
        company = cursor.fetchone()
        if not company:
            conn.close()
            return create_response(None, "公司不存在", 404)
            
        company_name = company[0]
        
        # 检查是否已存在记录
        cursor.execute("""
            SELECT id FROM post_loan_monitoring_reports 
            WHERE company_id = ? AND period_ym = ?
        """, (company_id, period_ym))
        
        existing = cursor.fetchone()
        
        # 处理JSON数据
        bank_loans_json = json.dumps(data.get('bank_loans', []), ensure_ascii=False)
        top5_receivables_json = json.dumps(data.get('top5_receivables', []), ensure_ascii=False)
        top5_payables_json = json.dumps(data.get('top5_payables', []), ensure_ascii=False)
        
        # 获取当前时间
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        
        if existing:
            # 更新现有记录
            print(f"📝 更新现有记录，ID: {existing[0]}")
            cursor.execute("""
                UPDATE post_loan_monitoring_reports SET
                company_name = ?, period_display = ?,
                sales_revenue = ?, new_orders = ?, repayments = ?, order_backlog = ?, cash_end = ?,
                ar_end = ?, ap_end = ?, inv_end = ?, elec_kwh = ?,
                quarterly_revenue = ?, quarterly_cost = ?, quarterly_profit = ?,
                quarterly_total_assets = ?, quarterly_net_assets = ?, quarterly_cash_flow = ?,
                bank_loans = ?, top5_receivables = ?, top5_payables = ?,
                updated_at = ?
                WHERE id = ?
            """, (
                company_name, period_display,
                # 核心经营指标（使用数据库字段名）
                data.get('sales_revenue', 0),
                data.get('new_orders', 0), 
                data.get('repayments', 0),
                data.get('order_backlog', 0),
                data.get('cash_end', 0),
                data.get('ar_end', 0),
                data.get('ap_end', 0),
                data.get('inv_end', 0),
                data.get('elec_kwh', 0),
                # 季度数据
                data.get('quarterly_revenue', 0),
                data.get('quarterly_cost', 0),
                data.get('quarterly_profit', 0),
                data.get('quarterly_total_assets', 0),
                data.get('quarterly_net_assets', 0),
                data.get('quarterly_cash_flow', 0),
                # JSON数据
                bank_loans_json,
                top5_receivables_json,
                top5_payables_json,
                now,
                existing[0]
            ))
        else:
            # 创建新记录
            print(f"📝 创建新记录")
            cursor.execute("""
                INSERT INTO post_loan_monitoring_reports (
                company_id, company_name, period_ym, period_display,
                sales_revenue, new_orders, repayments, order_backlog, cash_end,
                ar_end, ap_end, inv_end, elec_kwh,
                quarterly_revenue, quarterly_cost, quarterly_profit,
                quarterly_total_assets, quarterly_net_assets, quarterly_cash_flow,
                bank_loans, top5_receivables, top5_payables,
                created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                company_id, company_name, period_ym, period_display,
                # 核心经营指标
                data.get('sales_revenue', 0),
                data.get('new_orders', 0),
                data.get('repayments', 0), 
                data.get('order_backlog', 0),
                data.get('cash_end', 0),
                data.get('ar_end', 0),
                data.get('ap_end', 0),
                data.get('inv_end', 0),
                data.get('elec_kwh', 0),
                # 季度数据
                data.get('quarterly_revenue', 0),
                data.get('quarterly_cost', 0),
                data.get('quarterly_profit', 0),
                data.get('quarterly_total_assets', 0),
                data.get('quarterly_net_assets', 0),
                data.get('quarterly_cash_flow', 0),
                # JSON数据
                bank_loans_json,
                top5_receivables_json,
                top5_payables_json,
                now, now
            ))
        
        conn.commit()
        conn.close()
        
        print(f"✅ 监控数据更新成功")
        return create_response({"success": True}, "监控数据更新成功")
        
    except Exception as e:
        print(f"❌ 更新监控数据失败: {str(e)}")
        return create_response(None, f"更新监控数据失败: {str(e)}", 500)

