-- 现有数据库升级：在一粟使用的数据库中执行；待收集集合与已导入书籍独立保存。
USE yi_su;
CREATE TABLE IF NOT EXISTS pending_book
(
    id VARCHAR(32) NOT NULL PRIMARY KEY COMMENT '豆瓣图书编号',
    title VARCHAR(255) NOT NULL,
    author VARCHAR(500) NOT NULL,
    cover VARCHAR(2048) NOT NULL,
    rating DOUBLE DEFAULT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '待收集书籍';
SHOW CREATE TABLE pending_book;
