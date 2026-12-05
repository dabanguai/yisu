-- Active: 1794969137131@@127.0.0.1@3306@yi_su
-- 现有数据库升级；先备份 reading_progress 和 inspiration_entry，再确认选中的数据库。
-- MySQL 5.7 DDL 自动提交。按字段是否存在生成语句，可重复执行且不重建已有数据。
-- 默认库名与项目配置一致，使用其他库名时先调整 USE，在同一 SQL 会话中执行整份脚本。
USE `yi_su`;
SELECT DATABASE();
-- 尚未安装灵感功能的数据库先创建完整表，已有表继续执行下方字段升级。
CREATE TABLE IF NOT EXISTS inspiration_entry
(
    id            INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    kind          VARCHAR(20) NOT NULL COMMENT 'excerpt 阅读摘录；idea 独立灵感',
    title         VARCHAR(255) NOT NULL DEFAULT '',
    content       TEXT NOT NULL,
    note          TEXT NOT NULL,
    book_id       INT DEFAULT NULL,
    chapter_id    INT DEFAULT NULL COMMENT 'book_chapter.id',
    excerpt_hash  CHAR(64) DEFAULT NULL COMMENT '摘录原文 SHA-256；独立灵感为空',
    locator       TEXT DEFAULT NULL COMMENT '原文精确位置及文件哈希；旧摘录为空',
    source_entry_ids TEXT DEFAULT NULL COMMENT 'AI 构思引用的灵感编号 JSON 数组',
    book_title    VARCHAR(255) NOT NULL DEFAULT '',
    author        VARCHAR(255) NOT NULL DEFAULT '',
    chapter_title VARCHAR(255) NOT NULL DEFAULT '',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_inspiration_excerpt (book_id, chapter_id, excerpt_hash),
    KEY idx_inspiration_created (created_at, id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '灵感小簿';

SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('reading_progress', 'inspiration_entry');

SET @reader_ddl = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reading_progress' AND COLUMN_NAME = 'locator'), 'SELECT 1', 'ALTER TABLE reading_progress ADD COLUMN locator TEXT DEFAULT NULL COMMENT ''带文件哈希的阅读位置''');
PREPARE reader_stmt FROM @reader_ddl;
EXECUTE reader_stmt;
DEALLOCATE PREPARE reader_stmt;

SET @reader_ddl = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inspiration_entry' AND COLUMN_NAME = 'locator'), 'SELECT 1', 'ALTER TABLE inspiration_entry ADD COLUMN locator TEXT DEFAULT NULL COMMENT ''原文精确位置及文件哈希''');
PREPARE reader_stmt FROM @reader_ddl;
EXECUTE reader_stmt;
DEALLOCATE PREPARE reader_stmt;

SET @reader_ddl = IF(EXISTS(SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inspiration_entry' AND COLUMN_NAME = 'source_entry_ids'), 'SELECT 1', 'ALTER TABLE inspiration_entry ADD COLUMN source_entry_ids TEXT DEFAULT NULL COMMENT ''AI 构思引用的灵感编号 JSON 数组''');
PREPARE reader_stmt FROM @reader_ddl;
EXECUTE reader_stmt;
DEALLOCATE PREPARE reader_stmt;

SHOW CREATE TABLE reading_progress;
SHOW CREATE TABLE inspiration_entry;
SELECT COUNT(*) AS progress_count FROM reading_progress;
SELECT COUNT(*) AS inspiration_count FROM inspiration_entry;
