-- 阅读标记独立保存；按书籍文件哈希恢复，不改变阅读进度与灵感摘录。
-- 使用其他数据库时调整 USE。在同一会话中执行，可重复运行。
USE `yi_su`;
SELECT DATABASE();

CREATE TABLE IF NOT EXISTS reader_marks
(
    book_id   INT NOT NULL PRIMARY KEY,
    book_hash CHAR(64) NOT NULL COMMENT '书籍文件 SHA-256',
    marks     LONGTEXT NOT NULL COMMENT '带精确位置、样式及颜色的标记 JSON 数组'
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '阅读标记';

SHOW CREATE TABLE reader_marks;
SELECT COUNT(*) AS marked_book_count FROM reader_marks;
