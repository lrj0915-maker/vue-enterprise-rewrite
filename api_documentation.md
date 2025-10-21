# API路由文档

本文档列出了企业服务系统的所有API接口。

**总计**: 107 个路由

---

## 用户认证

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /login | GET | serve_login | - |
| /api/login | POST | api_login | - |
| /api/logout | GET, POST | api_logout | - |
| /api/me | GET | api_current_user | - |
| /api/enable-login | GET | proxy_enable_login | - |

## 客户管理

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /api/companies/list | GET | get_companies_list | - |
| /api/companies/<company_id> | GET, PUT, DELETE | company_data_api | company_id |
| /api/companies/<company_id>/missing-fields | GET | get_company_missing_fields | company_id |
| /api/companies/<company_id>/full-data | GET | get_company_full_data | company_id |
| /api/companies/<company_id>/supplement-info | POST | save_company_supplement_info | company_id |
| /api/companies/<company_id>/auto-save | POST | auto_save_company_data | company_id |
| /api/modules/deposit-services/business-params/<company_id> | GET | get_deposit_business_params | company_id |
| /api/companies/batch-import | POST | batch_import_companies | - |
| /api/companies/download-template | GET | download_template | - |
| /api/companies/batch-delete | POST | batch_delete_companies | - |
| /api/companies/recycle-bin | GET | get_recycle_bin_companies | - |
| /api/companies/<company_id>/restore | POST | restore_company | company_id |
| /api/companies/<company_id>/permanent | DELETE | permanent_delete_company | company_id |
| /api/companies/cleanup-recycle-bin | POST | cleanup_recycle_bin | - |
| /api/post-loan/profile/<company_id> | GET | get_post_loan_profile | company_id |
| /api/postloan-monitoring/company-profile/<company_id> | GET | get_company_profile | company_id |
| /api/postloan-monitoring/monthly-metrics/<company_id>/<period_ym> | GET | get_monthly_metrics | company_id, period_ym |
| /api/postloan-monitoring/loan-details/<company_id>/<period_ym> | GET | get_loan_details | company_id, period_ym |
| /api/postloan-monitoring/quarterly-finance/<company_id>/<quarter> | GET | get_quarterly_finance | company_id, quarter |
| /api/postloan-monitoring/ai-payload/<company_id>/<period_ym> | GET | get_ai_payload | company_id, period_ym |
| /customer/<company_id>/<token> | GET | serve_customer_form | company_id, token |
| /api/customer-form/<company_id>/<token> | GET | get_customer_form_data | company_id, token |
| /api/admin/generate-customer-token/<company_id> | POST | generate_customer_token | company_id |
| /api/admin/get-previous-data/<company_id> | GET | get_previous_data | company_id |
| /api/bank-credit-details/<company_id>/<period_ym> | GET | get_bank_credit_details | company_id, period_ym |
| /api/monitoring_update/<company_id> | POST | monitoring_update | company_id |

## 四象限任务

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /api/tasks | GET | get_tasks | - |
| /api/tasks | POST | create_task | - |
| /api/tasks/<task_id> | GET | get_task | task_id |
| /api/tasks/<task_id> | PUT | update_task | task_id |
| /api/tasks/<task_id>/toggle | PUT | toggle_task_status | task_id |
| /api/tasks/<task_id>/archive | POST | archive_completed_task | task_id |
| /api/tasks/<task_id> | DELETE | delete_task | task_id |
| /api/tasks/archive-completed | POST | api_archive_completed_tasks | - |
| /api/tasks/history | GET | get_task_history | - |
| /api/tasks/statistics | GET | get_task_statistics | - |

## 新闻聚合

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /news | GET | serve_news_index | - |
| /news/<path:path> | GET | proxy_news_static | path |
| /news-api/<path:path> | GET, POST, PUT, DELETE | proxy_news_api | path |
| /api/news/today | GET | get_today_news | - |
| /api/news/refresh-images | POST | refresh_news_images | - |
| /api/news/update | POST | update_news | - |

## 贷后管理

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /api/post-loan/profile | POST | create_post_loan_profile | - |
| /api/post-loan/import-csv | POST | import_post_loan_csv | - |
| /api/postloan-monitoring/monthly-metrics | POST | save_monthly_metrics | - |
| /api/postloan-monitoring/loan-details | POST | save_loan_details | - |
| /api/postloan-monitoring/quarterly-finance | POST | save_quarterly_finance | - |
| /api/postloan-monitoring/top5-ar | POST | save_top5_ar | - |
| /api/postloan-monitoring/top5-ap | POST | save_top5_ap | - |
| /api/post-loan-monitoring/reports | GET | get_postloan_monitoring_reports | - |
| /api/post-loan-monitoring/data | GET | get_postloan_monitoring_data | - |
| /api/post-loan-monitoring/data | POST | save_postloan_monitoring_data | - |
| /api/post-loan-monitoring/save-data | POST | save_postloan_monitoring_data_v2 | - |
| /api/postloan-monitoring/generate-report | POST | generate_postloan_report | - |
| /post-loan-monitoring | GET | post_loan_monitoring_page | - |

## 业务模块

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| /api/modules/deposit-services/generate | POST | generate_deposit_agreement | - |
| /api/modules/deposit-services/download-generated/<filename> | GET | download_generated_deposit_file | filename |
| /api/modules/deposit-services/download-template | GET | download_deposit_template | - |
| /api/modules/deposit-services/download-all | GET | download_all_deposit_templates | - |
| /api/modules/deposit-services/business-params | POST | save_deposit_business_params | - |
| /api/modules/yingqi-zhilian/generate | POST | generate_yingqi_zhilian | - |
| /api/modules/client-rating/details | GET | get_client_rating_details | - |
| /api/modules/client-rating/generate-report | POST | generate_client_rating_report | - |
| /api/modules/client-rating/download/<filename> | GET | download_client_rating_report | filename |
| /api/modules/quota-review/details | GET | get_quota_review_details | - |
| /api/modules/quota-review/generate | POST | generate_quota_review_report | - |
| /api/modules/product-admission/details | GET | get_product_admission_details | - |
| /api/modules/product-admission/generate | POST | generate_product_admission_report | - |
| /api/modules/contract-disbursement/generate | POST | generate_contract_disbursement | - |
| /api/modules/interest-calculation/generate | POST | generate_interest_calculation_document | - |

## 其他

| 路径 | 方法 | 函数名 | 参数 |
|------|------|--------|------|
| / | GET | serve_index | - |
| /icons/<path:path> | GET | proxy_newsnow_assets | path='swx.js' |
| /api/s/<path:path> | GET, POST | proxy_newsnow_sources | path='' |
| /api/business-modules | GET | get_business_modules | - |
| /api/documents/generate_deposit_document | POST | generate_deposit_document | - |
| /api/lpr/rates | GET | get_lpr_rates | - |
| /api/lpr/update | POST | update_lpr_data | - |
| /api/lpr/migrate | POST | migrate_lpr_data | - |
| /api/lpr/status | GET | get_lpr_status | - |
| /api/interest/compute | POST | compute_interest | - |
| /api/interest/prefill | GET | get_interest_prefill | - |
| /api/interest/prefill | POST | save_interest_prefill | - |
| /api/interest/download-template | GET | download_interest_template | - |
| /api/interest/batch-calculate | POST | batch_calculate_interest | - |
| /api/client-rating/generate-document | POST | generate_client_rating_document | - |
| /api/customer-form/submit | POST | submit_customer_data | - |
| /api/customer/save-draft | POST | save_customer_draft | - |
| /api/admin/pending-reports | GET | get_pending_reports | - |
| /api/customer-pending-reports | GET | get_customer_pending_reports | - |
| /api/admin/pending-reports-list | GET | get_all_pending_reports | - |
| /api/admin/approve-report/<int:report_id> | POST | approve_report_simple | report_id |
| /api/admin/reject-report/<int:report_id> | POST | reject_report_simple | report_id |
| /api/admin/pending-reports/<int:report_id> | GET | get_pending_report_detail | report_id |
| /api/admin/pending-reports/<int:report_id>/approve | POST | approve_pending_report | report_id |
| /api/admin/pending-reports/<int:report_id>/reject | POST | reject_pending_report | report_id |
| /admin | GET | admin_dashboard | - |
| /admin-review | GET | admin_review_page | - |
| /admin-review-detail | GET | admin_review_detail_page | - |
| /customer/css/<path:filename> | GET | customer_css | filename |
| /customer/js/<path:filename> | GET | customer_js | filename |
| /api/health | GET | health_check | - |
| /api/bank-credit-details | POST | save_bank_credit_details_api | - |

