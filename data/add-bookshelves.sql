-- 现有数据库升级：在 yi_su 中执行。保留书籍的 shelf_id 与分类路径。
USE yi_su;

CREATE TABLE IF NOT EXISTS bookshelf
(
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    is_del TINYINT(1) NOT NULL DEFAULT 0
) COMMENT '书架表';

-- 为已有书架编号建立可编辑名称；重复执行不覆盖名称。
START TRANSACTION;

INSERT INTO bookshelf (id, name)
SELECT DISTINCT b.shelf_id, CONCAT('书架', b.shelf_id)
FROM book b
WHERE b.shelf_id > 0
  AND NOT EXISTS (SELECT 1 FROM bookshelf s WHERE s.id = b.shelf_id);

SELECT id, name, is_del FROM bookshelf ORDER BY id;

-- 核对以上书架编号及名称后提交。
COMMIT;
