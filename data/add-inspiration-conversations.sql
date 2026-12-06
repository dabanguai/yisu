-- 现有数据库升级，保留每轮对话与所选素材快照。
USE yi_su;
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
SHOW CREATE TABLE inspiration_conversation;
SELECT COUNT(*) AS conversation_count FROM inspiration_conversation;
