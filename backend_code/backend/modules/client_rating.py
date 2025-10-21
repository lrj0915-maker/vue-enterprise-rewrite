"""
客户评级模块后端API
处理客户评级相关的所有业务逻辑
"""

from flask import Blueprint, request, jsonify
import os
import json
from datetime import datetime
from docx import Document
from docx.shared import Pt, RGBColor
import logging

# 创建蓝图
client_rating_bp = Blueprint('client_rating', __name__, url_prefix='/api/modules/client-rating')

# 配置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 模板文件路径
TEMPLATE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                            'templates', 'client_rating')
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 
                         'output', 'client_rating')

# 确保输出目录存在
os.makedirs(OUTPUT_DIR, exist_ok=True)

@client_rating_bp.route('/details', methods=['GET'])
def get_client_rating_details():
    """获取客户评级详情"""
    try:
        company_id = request.args.get('company_id')
        if not company_id:
            return jsonify({
                'status': 'error',
                'message': '缺少必要参数: company_id'
            }), 400
        
        logger.info(f"获取客户评级详情: company_id={company_id}")
        
        # 从数据库获取公司信息
        from backend.db_manager import get_company_by_id
        company = get_company_by_id(company_id)
        
        if not company:
            return jsonify({
                'status': 'error',
                'message': '未找到指定的公司'
            }), 404
        
        # 构造返回数据，包含模板需要的5个字段
        response_data = {
            'company_info': {
                'company_name': company.get('company_name', ''),
                'main_business_category': company.get('main_business_category', ''),
                'rating_model_type': company.get('rating_model_type', ''),
                'audit_info_text': company.get('audit_info_text', ''),
                'audit_compliance_text': company.get('audit_compliance_text', '')
            },
            'audit_records': [],  # 审计记录，可以后续扩展
            'template_fields': {
                'company_name': company.get('company_name', ''),
                'main_business_category': company.get('main_business_category', ''),
                'rating_model_type': company.get('rating_model_type', ''),
                'audit_info_text': company.get('audit_info_text', ''),
                'audit_compliance_text': company.get('audit_compliance_text', '')
            }
        }
        
        return jsonify({
            'status': 'success',
            'data': response_data
        })
        
    except Exception as e:
        logger.error(f"获取客户评级详情失败: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': f'获取数据失败: {str(e)}'
        }), 500

@client_rating_bp.route('/generate-report', methods=['POST'])
def generate_rating_report():
    """生成客户评级报告"""
    try:
        data = request.get_json()
        
        # 验证必填字段
        required_fields = ['company_id', 'company_name', 'main_business_category', 'rating_model_type']
        for field in required_fields:
            if not data.get(field):
                return jsonify({
                    'status': 'error',
                    'message': f'缺少必填字段: {field}'
                }), 400
        
        logger.info(f"生成评级报告: company_name={data['company_name']}")
        
        # 查找模板文件
        template_file = os.path.join(TEMPLATE_DIR, '信用评级申报核查表_template.docx')
        if not os.path.exists(template_file):
            # 尝试备用模板名称
            template_file = os.path.join(TEMPLATE_DIR, '信用评级申报核查表.docx')
            if not os.path.exists(template_file):
                return jsonify({
                    'status': 'error',
                    'message': '模板文件不存在'
                }), 500
        
        # 打开模板文档
        doc = Document(template_file)
        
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
                            run.font.highlight_color = 7  # 黄色高亮
        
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
                                        run.font.highlight_color = 7  # 黄色高亮
        
        # 生成输出文件名
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        output_filename = f"{data['company_name']}_评级报告_{timestamp}.docx"
        output_path = os.path.join(OUTPUT_DIR, output_filename)
        
        # 保存文档
        doc.save(output_path)
        
        # 更新数据库中的信息（如果需要）
        from backend.db_manager import update_company_data
        update_data = {
            'main_business_category': data.get('main_business_category'),
            'rating_model_type': data.get('rating_model_type'),
            'audit_info_text': data.get('audit_info_text'),
            'audit_compliance_text': data.get('audit_compliance_text')
        }
        update_company_data(data['company_id'], update_data)
        
        return jsonify({
            'status': 'success',
            'message': '评级报告生成成功',
            'data': {
                'filename': output_filename,
                'path': output_path,
                'download_url': f'/download/client_rating/{output_filename}'
            }
        })
        
    except Exception as e:
        logger.error(f"生成评级报告失败: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': f'生成报告失败: {str(e)}'
        }), 500

@client_rating_bp.route('/update-info', methods=['POST'])
def update_rating_info():
    """更新客户评级信息"""
    try:
        data = request.get_json()
        company_id = data.get('company_id')
        
        if not company_id:
            return jsonify({
                'status': 'error',
                'message': '缺少公司ID'
            }), 400
        
        # 更新数据库
        from backend.db_manager import update_company_data
        update_fields = {
            'main_business_category': data.get('main_business_category'),
            'rating_model_type': data.get('rating_model_type'),
            'audit_info_text': data.get('audit_info_text'),
            'audit_compliance_text': data.get('audit_compliance_text')
        }
        
        # 移除None值
        update_fields = {k: v for k, v in update_fields.items() if v is not None}
        
        if update_fields:
            update_company_data(company_id, update_fields)
        
        return jsonify({
            'status': 'success',
            'message': '信息更新成功'
        })
        
    except Exception as e:
        logger.error(f"更新评级信息失败: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': f'更新失败: {str(e)}'
        }), 500