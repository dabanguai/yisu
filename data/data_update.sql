INSERT INTO menus (menu_index, title, icon, route, parent_id, sort_order)
VALUES ('1', '首页', 'Home', '/home', NULL, 1),
       ('2', '书架', 'Reading', NULL, NULL, 2),
       ('2-1', '书架1', NULL, '/shelf/1', 2, 1),
       ('2-2', '书架2', NULL, '/shelf/2', 2, 2),
       ('3', '设置', 'Setting', '/setting', NULL, 3);

INSERT INTO book (name, category, shelf_id, author_id, created_at, updated_at, is_del)
VALUES
    ('活着', '文学小说', 1, 101, NOW(), NOW(), 0),
    ('时间简史', '科学科普', 2, 102, NOW(), NOW(), 0),
    ('人类简史', '历史文化', 2, 103, NOW(), NOW(), 0),
    ('百年孤独', '文学小说', 1, 104, NOW(), NOW(), 0),
    ('计算机程序的构造和解释', '计算机科学', 3, 105, NOW(), NOW(), 0),
    ('小王子', '儿童文学', 1, 106, NOW(), NOW(), 0),
    ('经济学原理', '经济管理', 4, 107, NOW(), NOW(), 0),
    ('三体', '科幻小说', 2, 108, NOW(), NOW(), 0),
    ('悲惨世界', '文学小说', 1, 109, NOW(), NOW(), 0),
    ('自卑与超越', '心理学', 5, 110, NOW(), NOW(), 0);


-- 插入主要书籍分类
INSERT INTO category (name, parent_id, is_del)
VALUES ('小说', '0', 0),
       ('文学', '0', 0),
       ('历史', '0', 0),
       ('科技', '0', 0),
       ('艺术', '0', 0);

-- 插入子分类示例
INSERT INTO category (name, parent_id, is_del)
VALUES ('古典小说', '1', 0),
       ('现代小说', '1', 0),
       ('外国文学', '2', 0),
       ('中国文学', '2', 0),
       ('世界历史', '3', 0),
       ('计算机科学', '4', 0),
       ('绘画艺术', '5', 0);
