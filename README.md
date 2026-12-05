# Yisu 桌面阅读器

Yisu 是一个面向本地电子书的桌面阅读项目，提供书籍导入、信息管理和章节分页阅读。界面使用 Vue 3 与 Element Plus，Electron 主进程通过 NestJS 组织书籍解析、数据库访问和文件处理，渲染进程通过预加载脚本调用 IPC 接口。

项目处于开发阶段，主要阅读链路围绕 EPUB 和 TXT 实现，部分页面及数据初始化流程仍待完善。

## 功能

| 功能 | 当前实现 |
| --- | --- |
| 本地书籍导入 | 通过系统文件选择框导入，读取书名、作者等信息，并支持编辑书名、作者、描述和分类 |
| EPUB 解析 | 提取元数据、封面及章节目录，按需读取章节正文 |
| TXT 解析 | 按中文“第……章”标题拆分章节，无匹配标题时作为单章处理 |
| 重复导入识别 | 使用文件 SHA-256 判断书籍是否已存在 |
| 书架与分类 | 新建、重命名和删除书架与多级分类，编辑书籍归属，按书架和分类筛选 |
| 首页展示 | 展示书籍封面和标题，点击进入阅读页 |
| 分页阅读 | foliate-js 排版 EPUB 和 TXT，保留 EPUB 样式与图片，支持章节切换、跨章翻页和字号调整 |
| 注脚展示 | EPUB 原书注释链接与 TXT 的 `[编号]注释内容` 支持弹窗查看 |
| 阅读定位 | 自动保存、恢复阅读位置，EPUB 使用 CFI，TXT 使用章节文本位置；摘录可回到原文并高亮 |
| 章节缓存 | 将加载过的章节正文缓存到本地文件 |
| 找书与下载 | 按书名或作者查询中文维基文库、Project Gutenberg，将 EPUB 下载到本机固定目录，并可导入 Yisu |
| 灵感小簿 | 阅读划词收藏、摘录备注及独立灵感记录，支持关键词和书籍筛选，以及本机草稿恢复 |
| AI 推荐 | 配置百炼后，根据勾选内容生成写作构思、阅读探索主题和书单，可查看来源并回到原文 |

### 功能边界

| 项目 | 当前状态 |
| --- | --- |
| PDF | 文件选择框提供 PDF 选项，但解析仅为占位实现，正文阅读尚未支持 |
| 设置 | 菜单包含设置入口，尚无对应路由页面 |
| 最近阅读 | 首页区域使用该名称，目前查询全部未删除书籍，尚未按阅读时间筛选或排序 |
| 书签 | 存在相关数据模型，尚未提供独立的书签管理操作 |

## 技术组成

| 层次 | 技术与职责 |
| --- | --- |
| 桌面运行时 | Electron 38，负责窗口、本地文件访问和 IPC |
| 用户界面 | Vue 3、Vue Router、Element Plus |
| 业务服务 | NestJS 11、`@doubleshot/nest-electron`，在主进程中处理 IPC 请求 |
| 数据存储 | TypeORM + MySQL 保存书籍、书架、分类、章节、阅读进度及灵感小簿 |
| 文件解析 | JSZip、XML 解析与本地文件处理 |
| 开发与打包 | TypeScript、Vite 7、Doubleshot、electron-builder |

## 启动方式

### 1. 准备环境

| 依赖 | 要求 |
| --- | --- |
| Node.js | 建议使用 22.12 或更高的 22.x 版本 |
| pnpm | 10.16.1，与 `package.json` 的 `packageManager` 一致 |
| MySQL | 提供可访问的 `yi_su` 数据库及与实体匹配的表结构 |

阅读业务依赖 MySQL。MongoDB 模型保留为示例代码，不参与应用启动；环境文件中的 Redis、邮件等配置尚未接入当前阅读业务。

### 2. 安装依赖

在项目根目录执行：

```powershell
corepack enable
corepack prepare pnpm@10.16.1 --activate
pnpm install
```

项目的 `.npmrc` 使用 `node-linker=hoisted`，用于配合 Electron 依赖安装和打包。

### 3. 配置数据库连接

编辑 `.env.development`，将 MySQL 配置替换为本机实际值：

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=your_mysql_password
DB_NAME=yi_su
DB_CHARSET=utf8mb4
```

`ConfigModule` 按 `.env.local`、`.env.development`、`.env.production`、`.env` 的顺序读取配置，同名配置以前面的文件为准。

### 4. 准备表结构

使用 MySQL 客户端连接数据库：

```powershell
mysql -h localhost -P 3306 -u root -p
```

在 MySQL 客户端中创建数据库：

```sql
CREATE DATABASE IF NOT EXISTS yi_su CHARACTER SET utf8mb4;
```

TypeORM 配置为 `synchronize: false`，应用不会自动创建或更新表。书籍业务使用 `book`、`category`、`book_chapter` 和 `reading_progress` 表，启动业务前需准备与 `BookEntity`、`CategoryEntity`、`ChapterEntity`、`ProgressEntity` 匹配的结构。

新库执行 `data/init.sql`；使用旧版结构的现有数据库按 `align-reader-schema.sql` 中的检查、变更和验证步骤升级：

| 文件 | 用途与差异 |
| --- | --- |
| `init.sql` | 新库表结构，包含书籍查询与导入所需字段、分类删除标记、阅读进度自增主键及书签外键 |
| `add-reader-locations.sql` | 现有库增量升级：阅读位置、摘录定位及 AI 来源编号；保留已有数据，可重复执行 |
| `add-bookshelves.sql` | 现有库增量升级：创建书架表，为已有书架编号补充可编辑名称；保留原书籍归属 |
| `align-reader-schema.sql` | 旧库升级；适用于已有 `cover_img`、`is_del` 的旧版 `book` 表，只执行一次；执行前核对结构与数据量，有业务数据时先备份 |
| `update.sql` | 历史结构调整；包含对 `content` 字段创建索引、修改分类主键类型等操作，不能直接视为与当前实体一致的迁移 |
| `data_update.sql` | 菜单、书籍及分类示例数据；书籍插入仍使用旧字段，并依赖关联数据 |

新库不再依次执行历史 `update.sql` 和 `data_update.sql`；其中的重复加列、分类主键变更和旧版书籍示例数据不适用于当前结构。

### 5. 启动开发模式

确认数据库服务和表结构准备完成后，在项目根目录执行：

```powershell
pnpm dev
```

开发页面地址为 `http://localhost:5173`，Electron 窗口加载该地址并自动打开开发者工具。5173 端口需要保持可用：虽然 Vite 允许自动换端口，Electron 窗口和等待脚本仍固定使用 5173。

书籍操作依赖 Electron 提供的 `window.electron` 接口，需要在桌面窗口中使用。`pnpm start` 指向数据库示例脚本，并非阅读器启动入口。

### 6. 导入与阅读

1. 在首页点击“导入”，打开添加书籍弹窗。
2. 点击“选择文件”，选择 EPUB 或 UTF-8 编码的 TXT 文件。
3. 核对书名、作者等信息，按需选择书架和分类，然后提交；列表自动刷新。首页和书架页均提供“管理书架与分类”入口。
4. 点击书籍进入阅读页；点击正文左侧或右侧四分之一区域翻页，也可使用“上一页”和“下一页”。
5. 通过章节目录切换章节，通过 A− / A＋ 调整字号。选中文字后右键选择“添加到灵感小簿”，可附加备注并收藏。

导入记录保留原始书籍的本地路径，不会复制原文件。阅读期间需保留文件在原位置。

## 构建与检查

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动 Vite 和 Electron 开发环境 |
| `pnpm debug` | 清理主进程、预加载和渲染产物，进入 Doubleshot 调试模式 |
| `pnpm build` | 清理 `dist`，构建应用并通过 electron-builder 打包 |
| `pnpm build:preload` | 单独编译预加载脚本 |
| `pnpm lint` | 执行 ESLint 检查 |
| `pnpm lint:fix` | 执行 ESLint 并自动修复 |

构建产物包括 `dist/main`、`dist/preload` 和 `dist/render`，桌面打包输出位于 `dist/electron`。打包配置会将 `.env.production` 作为额外资源复制，构建前需填写目标环境配置。当前配置读取同时涉及工作目录与打包资源位置，发布前需在安装后的应用中验证配置加载和数据库连接。

## 许可证

找书、灵感小簿及 AI 的配置和使用方式见 [灵感小簿功能说明](docs/library.md)。

阅读引擎、位置模型和数据库升级方式见 [阅读与来源定位](docs/reader.md)。

项目使用 MIT 许可证，详见 `LICENSE`。
