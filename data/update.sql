ALTER TABLE book
    ADD COLUMN is_del tinyint(1) default 0;
alter table book
    modify is_del tinyint(1) default 0 not null;

ALTER TABLE category
    ADD COLUMN is_del tinyint(1) default 0 not null;

ALTER table menus
    ADD COLUMN is_del tinyint(1) default 0 not null;

ALTER TABLE reviews
    ADD COLUMN is_del tinyint(1) default 0 not null;

ALTER TABLE users
    ADD COLUMN is_del tinyint(1) default 0 not null;

ALTER TABLE book
    ADD COLUMN cover_img varchar(255) default '' not null comment '封面图片' after author_id;

-- 添加全文索引（按需使用）
ALTER TABLE book ADD FULLTEXT KEY ft_content (content);

ALTER TABLE category MODIFY COLUMN id CHAR(36) NOT NULL DEFAULT (UUID());


-- 删除外键约束
ALTER TABLE bookmark DROP FOREIGN KEY bookmark_ibfk_1;

-- 重新创建外键约束
ALTER TABLE bookmark ADD CONSTRAINT bookmark_ibfk_1
    FOREIGN KEY (progress_id) REFERENCES reading_progress(id);