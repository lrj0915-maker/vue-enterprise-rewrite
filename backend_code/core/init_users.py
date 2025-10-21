"""初始化用户系统脚本"""
import sqlite3
import hashlib
import os

# 获取项目根目录
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, 'enterprise_service.db')

def hash_password(password):
    """使用SHA256加密密码"""
    return hashlib.sha256(password.encode()).hexdigest()

def init_users():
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
        print("[OK] users table created")

        # 检查是否已有用户
        cursor.execute('SELECT COUNT(*) FROM users')
        user_count = cursor.fetchone()[0]

        if user_count == 0:
            # 创建默认管理员账户
            admin_password_hash = hash_password('admin123')
            cursor.execute('''
                INSERT INTO users (username, password_hash, role)
                VALUES (?, ?, 'admin')
            ''', ('admin', admin_password_hash))
            print("[OK] Admin user created: admin / admin123")

            # 创建测试用户账户
            test_password_hash = hash_password('test123')
            cursor.execute('''
                INSERT INTO users (username, password_hash, role)
                VALUES (?, ?, 'user')
            ''', ('testuser', test_password_hash))
            print("[OK] Test user created: testuser / test123")
        else:
            print(f"[INFO] {user_count} users exist, skip creation")

        conn.commit()
        conn.close()
        print("[OK] User system initialized")

    except Exception as e:
        print(f"[ERROR] Init failed: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == '__main__':
    init_users()
