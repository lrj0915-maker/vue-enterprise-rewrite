#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
新闻爬虫模块 - 获取新闻标题和配图
基于成功的测试结果实现
"""

import requests
from bs4 import BeautifulSoup
import re
import sqlite3
from datetime import datetime
from urllib.parse import urljoin, urlparse
import json
import logging

# 配置日志
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class NewsImageCrawler:
    def __init__(self, db_path):
        self.db_path = db_path
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.8,en-US;q=0.5,en;q=0.3',
            'Accept-Encoding': 'gzip, deflate',
            'Connection': 'keep-alive',
        })

    def clean_title(self, title):
        """清理标题，移除【】符号及其内容"""
        if not title:
            return ''
        return re.sub(r'【[^】]*】', '', title).strip()

    def extract_time_from_title(self, title):
        """从标题中提取时间"""
        match = re.match(r'^(\d{2}:\d{2})', title)
        return match.group(1) if match else None

    def crawl_vipttg_news(self):
        """爬取vipttg.com的财经新闻"""
        target_url = "https://vipttg.com/c/cls"
        
        try:
            logger.info(f"开始爬取: {target_url}")
            
            response = self.session.get(target_url, timeout=15)
            
            if response.status_code != 200:
                logger.error(f"HTTP请求失败: {response.status_code}")
                return []
            
            soup = BeautifulSoup(response.content, 'html.parser')
            
            # 查找新闻列表
            articles = soup.select('article')
            if not articles:
                logger.warning("未找到新闻文章")
                return []
            
            news_list = []
            
            for i, article in enumerate(articles[:20]):  # 限制最多处理20条新闻
                try:
                    news_data = self.extract_news_data(article, "https://vipttg.com")
                    if news_data['title'] and news_data['image_url']:
                        # 验证图片URL的可访问性
                        if self.verify_image_url(news_data['image_url']):
                            news_list.append(news_data)
                            logger.info(f"成功提取新闻 {i+1}: {news_data['clean_title'][:50]}...")
                        else:
                            logger.warning(f"图片不可访问，跳过新闻: {news_data['clean_title'][:50]}...")
                except Exception as e:
                    logger.warning(f"提取新闻 {i+1} 失败: {e}")
                    continue
            
            logger.info(f"成功爬取 {len(news_list)} 条新闻")
            return news_list
            
        except Exception as e:
            logger.error(f"爬取失败: {e}")
            return []

    def select_best_image_by_size(self, image_list):
        """通过检查图片Content-Length选择最大的图片"""
        try:
            best_image = None
            max_size = 0

            for img in image_list:
                try:
                    response = self.session.head(img['url'], timeout=5)
                    content_length = int(response.headers.get('Content-Length', 0))

                    logger.info(f"  {img['uuid'][:8]}...{img['ext']}: {content_length} bytes")

                    if content_length > max_size:
                        max_size = content_length
                        best_image = img['url']

                except Exception as e:
                    logger.warning(f"  无法获取 {img['uuid'][:8]} 的大小: {e}")
                    continue

            if best_image:
                logger.info(f"选择最大图片 ({max_size} bytes): {best_image}")
                return best_image

            return None

        except Exception as e:
            logger.warning(f"按尺寸选择图片失败: {e}")
            return None

    def get_highres_image_from_detail(self, detail_url):
        """从详情页获取高清图片URL - 智能选择最清晰的图片"""
        try:
            logger.info(f"访问详情页获取高清图: {detail_url}")
            response = self.session.get(detail_url, timeout=10)

            if response.status_code != 200:
                return None

            # 使用正则表达式提取所有 pictrs/image/ 图片URL（包括带参数的）
            all_matches = re.findall(
                r'https://vipttg\.com/pictrs/image/([a-zA-Z0-9-]+)\.(png|jpg|jpeg|webp)([^"\'\s<>]*)',
                response.text
            )

            # 收集所有图片的信息
            image_candidates = []
            seen_uuids = set()

            for uuid, ext, params in all_matches:
                # 跳过重复的UUID
                if uuid in seen_uuids:
                    continue
                seen_uuids.add(uuid)

                full_url = f"https://vipttg.com/pictrs/image/{uuid}.{ext}"

                # 判断是否为缩略图
                is_thumbnail = 'thumbnail' in params.lower() or 'format=' in params.lower()

                image_candidates.append({
                    'url': full_url,
                    'uuid': uuid,
                    'ext': ext,
                    'is_thumbnail': is_thumbnail
                })

                logger.info(f"发现图片: {uuid}.{ext} (缩略图={is_thumbnail})")

            # 优先选择非缩略图
            non_thumbnails = [img for img in image_candidates if not img['is_thumbnail']]

            if non_thumbnails:
                # 如果有多个非缩略图，通过检查图片实际尺寸来选择最清晰的
                if len(non_thumbnails) > 1:
                    logger.info(f"发现 {len(non_thumbnails)} 个非缩略图，检查实际尺寸...")
                    best_image = self.select_best_image_by_size(non_thumbnails)
                    if best_image:
                        return best_image

                # Fallback: 选择最后一个（通常是高清图）
                selected = non_thumbnails[-1]
                logger.info(f"选择高清图: {selected['url']}")
                return selected['url']

            # 如果只有缩略图，返回第一个
            if image_candidates:
                logger.warning("未找到非缩略图，使用第一张")
                return image_candidates[0]['url']

            return None

        except Exception as e:
            logger.warning(f"获取详情页高清图失败: {e}")
            return None

    def extract_news_data(self, element, base_url):
        """从HTML元素中提取新闻数据"""
        news_data = {
            'title': '',
            'clean_title': '',
            'time': '',
            'image_url': '',
            'link': ''
        }

        # 提取标题
        title_selectors = ['h1', 'h2', 'h3', 'h4', '.title', '.headline', '[data-title]']
        for selector in title_selectors:
            title_elem = element.select_one(selector)
            if title_elem:
                title = title_elem.get_text(strip=True)
                if title:
                    news_data['title'] = title
                    news_data['clean_title'] = self.clean_title(title)
                    news_data['time'] = self.extract_time_from_title(title)
                    break

        # 如果没找到标题，使用元素的文本内容
        if not news_data['title']:
            text = element.get_text(strip=True)
            if text:
                news_data['title'] = text
                news_data['clean_title'] = self.clean_title(text)
                news_data['time'] = self.extract_time_from_title(text)

        # 先提取详情页链接
        link = element.find('a', href=True)
        if link:
            href = link.get('href')
            if href and '/post/' in href:
                news_data['link'] = urljoin(base_url, href)

        # ========== 关键修复：直接从详情页获取所有图片URL，取最后一个 ==========
        if news_data['link']:
            try:
                response = self.session.get(news_data['link'], timeout=10)
                if response.status_code == 200:
                    # 提取所有 pictrs/image/ 图片URL（不带参数）
                    all_matches = re.findall(
                        r'https://vipttg\.com/pictrs/image/([a-zA-Z0-9-]+)\.(png|jpg|jpeg|webp)',
                        response.text
                    )

                    # 去重
                    seen_uuids = []
                    for uuid, ext in all_matches:
                        if uuid not in seen_uuids:
                            seen_uuids.append(uuid)

                    # 取最后一个UUID（通常是高清图）
                    if seen_uuids:
                        last_uuid = seen_uuids[-1]
                        # 找到对应的扩展名
                        last_ext = None
                        for uuid, ext in all_matches:
                            if uuid == last_uuid:
                                last_ext = ext
                                break

                        if last_ext:
                            news_data['image_url'] = f"https://vipttg.com/pictrs/image/{last_uuid}.{last_ext}"
                            logger.info(f"从详情页获取高清图: {news_data['image_url']}")
            except Exception as e:
                logger.warning(f"访问详情页失败: {e}")

        # 如果详情页没找到，fallback到列表页的图片
        if not news_data['image_url']:
            images = element.find_all('img')
            for img in images:
                img_src = img.get('src') or img.get('data-src') or img.get('data-original')
                if img_src:
                    full_img_url = urljoin(base_url, img_src)
                    if 'pictrs/image/' in full_img_url and not self.is_site_icon(full_img_url):
                        news_data['image_url'] = full_img_url
                        break

        return news_data

    def is_site_icon(self, img_url):
        """判断是否为网站图标"""
        icon_patterns = [
            'icon-96x96.png',
            'favicon',
            'logo',
            '/static/',
            '/assets/icons/'
        ]
        
        return any(pattern in img_url.lower() for pattern in icon_patterns)

    def verify_image_url(self, img_url):
        """验证图片URL是否可访问"""
        try:
            response = self.session.head(img_url, timeout=10)
            content_type = response.headers.get('content-type', '')
            return response.status_code == 200 and content_type.startswith('image/')
        except:
            return False

    def save_news_to_db(self, news_list, news_type='finance'):
        """将新闻数据保存到数据库"""
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            today = datetime.now().strftime('%Y-%m-%d')
            save_count = 0
            
            for i, news in enumerate(news_list):
                try:
                    # 检查是否已存在相同标题的新闻
                    cursor.execute('''
                        SELECT id FROM daily_news_digest 
                        WHERE news_date = ? AND title = ? AND news_type = ?
                    ''', (today, news['title'], news_type))
                    
                    if cursor.fetchone():
                        logger.info(f"新闻已存在，跳过: {news['clean_title'][:50]}...")
                        continue
                    
                    # 插入新闻数据
                    cursor.execute('''
                        INSERT INTO daily_news_digest 
                        (news_date, news_type, title, summary, original_url, ranking, image_url, content, highlights)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ''', (
                        today,
                        news_type,
                        news['title'],
                        news['clean_title'],  # summary使用清理后的标题
                        news.get('link', ''),
                        i + 1,
                        news['image_url'],
                        news['clean_title'],  # content暂时使用清理后的标题
                        json.dumps({'source': 'vipttg_crawler'})
                    ))
                    
                    save_count += 1
                    logger.info(f"保存新闻: {news['clean_title'][:50]}...")
                    
                except Exception as e:
                    logger.error(f"保存新闻失败: {e}")
                    continue
            
            conn.commit()
            conn.close()
            
            logger.info(f"成功保存 {save_count} 条新闻到数据库")
            return save_count
            
        except Exception as e:
            logger.error(f"数据库操作失败: {e}")
            return 0

    def update_news_images(self):
        """更新新闻配图 - 主要入口方法"""
        logger.info("开始更新新闻配图...")
        
        # 爬取新闻
        news_list = self.crawl_vipttg_news()
        
        if not news_list:
            logger.warning("未获取到新闻数据")
            return False
        
        # 保存到数据库
        save_count = self.save_news_to_db(news_list, 'finance')
        
        logger.info(f"新闻配图更新完成，保存了 {save_count} 条新闻")
        return save_count > 0

def main():
    """测试运行"""
    import os
    
    # 数据库路径
    db_path = '/mnt/c/Users/123/Desktop/enterprise_service_db/enterprise_service.db'
    
    if not os.path.exists(db_path):
        logger.error(f"数据库文件不存在: {db_path}")
        return
    
    # 创建爬虫实例并运行
    crawler = NewsImageCrawler(db_path)
    result = crawler.update_news_images()
    
    if result:
        logger.info("✅ 新闻配图更新成功")
    else:
        logger.error("❌ 新闻配图更新失败")

if __name__ == "__main__":
    main()