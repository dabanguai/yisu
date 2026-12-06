-- 现有数据库升级；只保存附件名称、大小与邮件提交结果，不保存附件正文或 SMTP 授权码。
USE yi_su;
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
SHOW CREATE TABLE kindle_transfer;
SELECT COUNT(*) AS transfer_count FROM kindle_transfer;
