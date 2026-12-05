-- 适用于旧版 init.sql 建库、且已添加 cover_img 和 is_del 的 MySQL 5.7 数据库。
-- 此脚本只执行一次；新库使用当前 init.sql，无需再执行本脚本或历史 update.sql。
USE yi_su;

-- 执行前检查：book 应有 name、author_id、cover_img、is_del，尚无 title 等新字段。
-- 此迁移面向尚未导入书籍的初始化数据库；若存在业务数据，先备份并评估迁移。
SELECT DATABASE() AS current_database;
SHOW COLUMNS FROM book;
SHOW COLUMNS FROM reading_progress;
SELECT COUNT(*) AS book_count FROM book;
SELECT COUNT(*) AS progress_count FROM reading_progress;

-- 确认以上结构和数据量后停止应用，再执行变更。ALTER TABLE 会隐式提交，不能使用 ROLLBACK 撤销。
-- 保留历史作者关联；当前导入流程写入 author_name，不提供 author_id。
ALTER TABLE book
    CHANGE COLUMN name title VARCHAR(255) NOT NULL,
    MODIFY COLUMN author_id INT NULL DEFAULT NULL,
    ADD COLUMN book_hash_id VARCHAR(255) NOT NULL DEFAULT '',
    ADD COLUMN author_name VARCHAR(255) NOT NULL DEFAULT '',
    ADD COLUMN local_path VARCHAR(500) NOT NULL DEFAULT '',
    ADD COLUMN content TEXT NOT NULL;

-- 导入书籍后由数据库生成阅读进度 ID，与 ProgressEntity 保持一致。
-- MySQL 5.7 调整被引用列前需先解除书签外键，变更后恢复级联删除规则。
ALTER TABLE bookmark DROP FOREIGN KEY bookmark_ibfk_1;

ALTER TABLE reading_progress
    MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT;

ALTER TABLE bookmark
    ADD CONSTRAINT bookmark_ibfk_1 FOREIGN KEY (progress_id)
        REFERENCES reading_progress (id) ON DELETE CASCADE;

-- 执行后检查：首页查询应正常，阅读进度主键应包含 auto_increment。
SELECT id, book_hash_id, title, category, shelf_id, author_name,
       cover_img, local_path, content, created_at, updated_at, is_del
FROM book
WHERE is_del = 0;
SHOW COLUMNS FROM reading_progress LIKE 'id';
