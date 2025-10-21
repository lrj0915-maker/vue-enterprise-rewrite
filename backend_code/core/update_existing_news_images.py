#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
更新现有新闻记录的图片URL
解决爬虫数据无法保存的问题
"""

import requests
from bs4 import BeautifulSoup
import re
import sqlite3
from datetime import datetime
from urllib.parse import urljoin
import logging

# 配置日志
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

def clean_title(title):
    """清理标题，移除【】符号及其内容"""
    if not title:
        return ''
    return re.sub(r'【[^】]*】', '', title).strip()

def extract_time_from_title(title):
    """从标题中提取时间"""
    match = re.match(r'^(\d{2}:\d{2})', title)
    return match.group(1) if match else None

def crawl_news_images():
    """爬取vipttg.com的新闻图片，返回标题到图片的映射"""
    target_url = "https://vipttg.com/c/cls"
    
    try:
        logger.info(f"开始爬取: {target_url}")
        
        session = requests.Session()
        session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        })
        
        response = session.get(target_url, timeout=15)
        
        if response.status_code != 200:
            logger.error(f"HTTP请求失败: {response.status_code}")
            return {}
        
        soup = BeautifulSoup(response.content, 'html.parser')
        articles = soup.select('article')
        
        if not articles:
            logger.warning("未找到新闻文章")
            return {}
        
        title_to_image = {}
        
        for article in articles:
            try:
                # 提取标题
                title = ""
                title_selectors = ['h1', 'h2', 'h3', 'h4', '.title', '.headline', '[data-title]']
                for selector in title_selectors:
                    title_elem = article.select_one(selector)
                    if title_elem:
                        title = title_elem.get_text(strip=True)
                        if title:
                            break
                
                if not title:
                    title = article.get_text(strip=True)
                
                if not title:
                    continue
                
                # 清理标题用于匹配
                clean_title_text = clean_title(title)
                
                # 提取图片
                img = article.find('img')
                if img:
                    img_src = img.get('src') or img.get('data-src') or img.get('data-original')
                    if img_src:
                        full_img_url = urljoin("https://vipttg.com", img_src)
                        # 验证图片URL
                        try:
                            img_response = session.head(full_img_url, timeout=5)
                            if img_response.status_code == 200:
                                title_to_image[clean_title_text] = full_img_url
                                logger.info(f"匹配图片: {clean_title_text[:30]}... -> {full_img_url}")
                        except:
                            pass
                            
            except Exception as e:
                logger.warning(f"处理文章失败: {e}")
                continue
        
        logger.info(f"成功提取 {len(title_to_image)} 个标题-图片映射")
        return title_to_image
        
    except Exception as e:
        logger.error(f"爬取失败: {e}")
        return {}

def update_news_images(db_path):
    """更新数据库中现有新闻的图片URL"""
    
    # 获取标题-图片映射
    title_to_image = crawl_news_images()
    
    if not title_to_image:
        logger.error("未获取到任何图片数据")
        return False
    
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        today = datetime.now().strftime('%Y-%m-%d')
        
        # 获取今日所有新闻
        cursor.execute('''
            SELECT id, title, summary FROM daily_news_digest 
            WHERE news_date = ? AND (image_url IS NULL OR image_url = '')
        ''', (today,))
        
        news_records = cursor.fetchall()
        logger.info(f"找到 {len(news_records)} 条需要更新的新闻")
        
        update_count = 0
        
        for news_id, title, summary in news_records:
            try:
                # 尝试多种匹配方式
                clean_title_text = clean_title(title)
                clean_summary_text = clean_title(summary) if summary else ""
                
                matched_image = None
                
                # 方式1: 直接匹配清理后的标题
                if clean_title_text in title_to_image:
                    matched_image = title_to_image[clean_title_text]
                # 方式2: 匹配清理后的摘要
                elif clean_summary_text in title_to_image:
                    matched_image = title_to_image[clean_summary_text]
                # 方式3: 模糊匹配（包含关系）
                else:
                    for crawled_title, img_url in title_to_image.items():
                        if len(crawled_title) > 20:  # 只对较长的标题进行模糊匹配
                            # 提取关键词进行匹配
                            key_words = crawled_title[:30]  # 取前30个字符
                            if key_words in clean_title_text or key_words in clean_summary_text:
                                matched_image = img_url
                                logger.info(f"模糊匹配成功: {clean_title_text[:30]}... -> {img_url}")
                                break
                
                if matched_image:
                    cursor.execute('''
                        UPDATE daily_news_digest 
                        SET image_url = ?, original_url = ?
                        WHERE id = ?
                    ''', (matched_image, "https://vipttg.com/c/cls", news_id))
                    
                    update_count += 1
                    logger.info(f"更新新闻图片: {clean_title_text[:50]}...")
                else:
                    logger.warning(f"未找到匹配图片: {clean_title_text[:50]}...")
                    
            except Exception as e:
                logger.error(f"更新新闻 {news_id} 失败: {e}")
                continue
        
        conn.commit()
        conn.close()
        
        logger.info(f"成功更新 {update_count} 条新闻的图片")
        return update_count > 0
        
    except Exception as e:
        logger.error(f"数据库操作失败: {e}")
        return False

def main():
    """主函数"""
    db_path = '/mnt/c/Users/123/Desktop/enterprise_service_db/enterprise_service.db'
    
    logger.info("开始更新现有新闻的图片URL...")
    
    success = update_news_images(db_path)
    
    if success:
        logger.info("✅ 新闻图片更新成功")
    else:
        logger.error("❌ 新闻图片更新失败")

if __name__ == "__main__":
    main()