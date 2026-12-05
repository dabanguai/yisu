-- 在现有 yi_su 数据库执行。执行前确认数据库并备份；CREATE TABLE 属于自动提交的 DDL。
SELECT DATABASE();

-- 来源保存快照，删除书籍后仍保留读者摘录，不建立级联删除外键。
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

-- 核对新表结构与当前记录数。脚本不会修改已有阅读数据。
SHOW CREATE TABLE inspiration_entry;
SELECT COUNT(*) AS inspiration_count FROM inspiration_entry;
