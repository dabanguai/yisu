CREATE DATABASE IF NOT EXISTS yi_su;
use yi_su;
CREATE TABLE IF NOT EXISTS kindle_transfer
(
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    sender VARCHAR(254) NOT NULL,
    recipient VARCHAR(254) NOT NULL,
    files LONGTEXT NOT NULL,
    status VARCHAR(20) NOT NULL COMMENT 'submitted 邮件已提交；failed 失败；unconfirmed 未确认',
    error TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT 'Kindle 传输记录';
CREATE TABLE IF NOT EXISTS pending_book
(
    id VARCHAR(32) NOT NULL PRIMARY KEY COMMENT '豆瓣图书编号',
    title VARCHAR(255) NOT NULL,
    author VARCHAR(500) NOT NULL,
    cover VARCHAR(2048) NOT NULL,
    rating DOUBLE DEFAULT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '待收集书籍';
SELECT DATABASE();
CREATE TABLE users
(
    id         INT PRIMARY KEY AUTO_INCREMENT,
    username   VARCHAR(50) UNIQUE  NOT NULL,
    email      VARCHAR(100) UNIQUE NOT NULL,
    password   VARCHAR(255)        NOT NULL,
    nickname   VARCHAR(100),
    avatar     VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) comment '用户表';

CREATE TABLE book
(
    id         INT PRIMARY KEY AUTO_INCREMENT,
    book_hash_id VARCHAR(255) NOT NULL DEFAULT '',
    title      VARCHAR(255) NOT NULL,
    category  VARCHAR(100) NOT NULL,
    shelf_id   INT          NOT NULL,
    author_id  INT DEFAULT NULL,
    author_name VARCHAR(255) NOT NULL DEFAULT '',
    cover_img  VARCHAR(255) NOT NULL DEFAULT '',
    local_path VARCHAR(500) NOT NULL DEFAULT '',
    content    TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_del     TINYINT(1) NOT NULL DEFAULT 0,
    FOREIGN KEY (author_id) REFERENCES users (id)
) comment '图书表';

CREATE TABLE bookshelf
(
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    is_del TINYINT(1) NOT NULL DEFAULT 0
) comment '书架表';

CREATE TABLE category
(
    id          INT PRIMARY KEY AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    description TEXT,
    parent_id   INT       DEFAULT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_del      TINYINT(1) NOT NULL DEFAULT 0,
    FOREIGN KEY (parent_id) REFERENCES category (id)
) comment '图书分类表';

CREATE TABLE reviews
(
    id         INT PRIMARY KEY AUTO_INCREMENT,
    user_id    INT NOT NULL,
    book_id    INT NOT NULL,
    rating     INT CHECK (rating >= 1 AND rating <= 5),
    comment    TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id),
    FOREIGN KEY (book_id) REFERENCES book (id),
    UNIQUE KEY unique_user_book_review (user_id, book_id)
);

CREATE TABLE menus
(
    id         INT PRIMARY KEY AUTO_INCREMENT COMMENT '菜单项唯一标识',
    menu_index      VARCHAR(50)  NOT NULL UNIQUE COMMENT '菜单索引标识',
    title      VARCHAR(100) NOT NULL COMMENT '菜单标题',
    icon       VARCHAR(50) COMMENT '菜单图标',
    route      VARCHAR(200) COMMENT '路由路径',
    parent_id  INT COMMENT '父级菜单ID',
    sort_order INT       DEFAULT 0 COMMENT '排序字段',
    is_active  TINYINT(1) DEFAULT 1 COMMENT '是否启用(1:启用,0:禁用)',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES menus (id) ON DELETE CASCADE
) COMMENT '菜单表';

-- 阅读进度表
CREATE TABLE `reading_progress`
(
    `id`             INT                                   NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `book_id`        INT                                   NOT NULL,
    `user_id`        CHAR(36)                                   NOT NULL,
    `position_type`  ENUM ('char', 'percentage', 'page', 'cfi') NOT NULL,
    `position_value` DOUBLE                                     NOT NULL,
    `locator`        TEXT DEFAULT NULL COMMENT '带文件哈希的 EPUB CFI 或 TXT 文本位置',
    `chapter_title`  VARCHAR(255)                                        DEFAULT NULL,
    `progress`       DOUBLE                                     NOT NULL,
    `last_read`      TIMESTAMP                                  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `duration`       INT                                        NOT NULL DEFAULT 0,
    `device_id`      VARCHAR(50)                                         DEFAULT 'main'
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4;

-- 书签表
CREATE TABLE `bookmark`
(
    `id`          CHAR(36)     NOT NULL PRIMARY KEY,
    `progress_id` INT          NOT NULL,
    `position`    VARCHAR(100) NOT NULL,
    `chapter`     VARCHAR(255)          DEFAULT NULL,
    `note`        TEXT                  DEFAULT NULL,
    `color`       VARCHAR(20)           DEFAULT '#FFD700',
    `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`progress_id`) REFERENCES `reading_progress` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4;

-- 书籍章节表
CREATE TABLE `book_chapter`
(
    `id`           int(11)      NOT NULL AUTO_INCREMENT,
    `book_id`      int(11)      NOT NULL COMMENT '关联书籍ID',
    `chapter_id`   varchar(100) NOT NULL COMMENT '章节唯一标识',
    `title`        varchar(255) NOT NULL COMMENT '章节标题',
    `order_num`    int(11)      NOT NULL COMMENT '章节顺序',
    `depth`        int(11)      DEFAULT 0 COMMENT '章节层级',
    `start_pos`    int(11)      DEFAULT 0 COMMENT '章节起始位置（字符偏移量）',
    `end_pos`      int(11)      DEFAULT 0 COMMENT '章节结束位置（字符偏移量）',
    `word_count`   int(11)      DEFAULT 0 COMMENT '章节字数',
    `content_path` varchar(500) DEFAULT NULL COMMENT '章节内容存储路径（可选）',
    `has_content`  tinyint(1)   DEFAULT 0 COMMENT '是否已缓存内容',
    `created_at`   datetime     DEFAULT CURRENT_TIMESTAMP,
    `updated_at`   datetime     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_book_id` (`book_id`),
    KEY `idx_chapter_id` (`chapter_id`),
    KEY `idx_order_num` (`order_num`)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4;

-- 阅读标记按书籍文件版本保存，马克笔与划线独立。
CREATE TABLE reader_marks
(
    book_id   INT NOT NULL PRIMARY KEY,
    book_hash CHAR(64) NOT NULL COMMENT '书籍文件 SHA-256',
    marks     LONGTEXT NOT NULL COMMENT '带精确位置、样式及颜色的标记 JSON 数组'
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT '阅读标记';

-- 灵感小簿保留来源快照，不随书籍删除而丢失。
CREATE TABLE inspiration_entry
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

CREATE TABLE IF NOT EXISTS inspiration_conversation
(
    id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    messages LONGTEXT NOT NULL,
    result LONGTEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT 'AI 灵感生成与交流记录';
