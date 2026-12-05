# 导入Kindle

“导入Kindle”通过本机配置的 SMTP 邮箱，将所选文件作为真实邮件附件发送到 Kindle 专属邮箱。邮件凭据仅在主进程读取，不传给页面。

## 发件邮箱配置

将 `.env.kindle.example` 中的配置合并到项目根目录的 `.env.local`，填写后重启应用。

| 配置项 | 内容 |
| --- | --- |
| `KINDLE_SMTP_HOST` | 邮箱服务商提供的 SMTP 主机 |
| `KINDLE_SMTP_PORT` | 默认 465（TLS），587 使用 STARTTLS |
| `KINDLE_SMTP_USER` | 完整发件邮箱地址，同时作为 SMTP 账号和邮件发件人 |
| `KINDLE_SMTP_PASSWORD` | SMTP 授权码或应用专用密码 |
| `KINDLE_SMTP_MAX_MESSAGE_MB` | 整封邮件大小预算，默认 25 MB，按服务商 SMTP 限制填写 |

在亚马逊“管理您的内容和设备 → 首选项 → 个人文档设置”中，将页面显示的发件邮箱加入认可列表。`.env.local` 已由 Git 忽略，不应提交邮箱凭据。

## 上传限制

| 项目 | 规则 |
| --- | --- |
| 文件数量 | 每封 1～25 个 |
| Kindle 限制 | 单个文件小于 50 MB，附件合计不超过 50 MB |
| 默认应用限制 | 附件合计不超过 18 MB，为 25 MB 邮件预算预留编码空间 |
| 大小计算 | MB 按 1,000,000 字节计算；附件上限取 `min(50, floor((邮件预算 MB - 0.25) / 1.37))`；发送前再检查完整 MIME 邮件实际大小 |
| 文件格式 | EPUB、PDF、TXT、RTF、HTML/HTM、JPEG/JPG、GIF、PNG、BMP |
| 不接受 | 空文件、MOBI、AZW3、ZIP、下载链接；加密或 DRM 文件需先处理为可正常打开的受支持文档 |

个人 Gmail 公布的附件上限为 25 MB，超限会转为 Google Drive 链接；Kindle 邮箱投递需要真实附件，不能用网盘链接替代。其他邮箱应以其 SMTP 规则为准，不能使用“超大附件”或网盘分享额度。

## 使用流程

1. 打开“导入Kindle”，填写设备的 `@kindle.com` 或 `@free.kindle.com` 邮箱。
2. 选择本地文件，检查文件列表、数量和总大小，可移除文件后分批发送。
3. 点击“发送到 Kindle”。发送失败时保留文件；邮件提交成功后清空文件列表。
4. Kindle 联网并同步，检查发件邮箱收到的验证邮件或退信。

“邮件已提交”表示 SMTP 服务器已接受邮件，不代表亚马逊已转换或设备已收到。遇到发送结果未确认时，应先检查邮箱记录，避免重复投递。页面右上角“邮箱传输说明”提供专属邮箱查询、认可发件人设置及投递排查步骤。

## 规则来源

规则核对日期：2026-11-23。

| 来源 | 内容 |
| --- | --- |
| [亚马逊邮箱投递规则](https://digprjsurvey.amazon.co.uk/csad/help/node/G7NECT4B4ZWHQ8WV) | 最多 25 个附件、总计 50 MB、认可发件人 |
| [亚马逊投递错误说明](https://digprjsurvey.amazon.co.uk/csad/help/node/T48rsVm3gY7KeGkKUk) | 单个附件小于 50 MB |
| [亚马逊支持格式](https://digprjsurvey.amazon.co.uk/csad/help/node/G5WYD9SAF7PGXRNA) | 当前支持的文件类型；网页上传额度不适用于邮件 |
| [Gmail 附件说明](https://support.google.com/mail/answer/6584?hl=en) | 个人账户 25 MB，超限转为 Drive 链接 |
