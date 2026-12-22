# Seedbank 工作台

在 DSH 左侧栏增加一个只读的 Seedbank 入口。点击入口后，主区域打开工作台，原来的会话仍在，可从侧栏返回。

- **首页**：从 `me/creations/README.md` 的第一条作品链接展示当前作品、阶段、下一步与拟留资产；列出最近记录和三张资产缩略图。
- **作品**：作品方案、其他创作记录、想法、成果。
- **资产**：`me/assets/README.md` 里登记且文件存在的图片画廊；另列未入册的图片和文本资产。
- **资料库**：按创作、热点研究、对话复盘、个人资料分组，列出可读 Markdown 与文本。
- **搜索**：在浏览器内检索标题、相对路径和正文，支持标题高亮、命中片段，点击打开文档，返回时保留搜索词。
- **阅读**：在插件内渲染标题、段落、强调、行内代码、表格、引用、列表、代码块、本地图片和相对链接；外部链接在新标签打开。
- **主题与语言**：界面只用 DSH 的 `--dsw-alias-*` 主题变量；注册 `zh`、`en` 两套文案，点击侧栏入口切到中文或英文自动切换。

## 数据范围

宿主服务只读取固定的 `D:/my-projects/seedbank`。允许的目录为 `me/`、`world/`、`conversations/`，根目录只读 `README.md`；只收 `.md`、`.txt`、`.png`、`.jpg`、`.jpeg`、`.webp`。跳过 `private/`、`*.private.*`、`node_modules/`、点文件和符号链接。`AGENTS.md` 是工具指引，不索引。浏览器请求不能传入任意文件路径；图片只按索引中的路径返回。原始文件只读，行尾归一化只存在于内存里；刷新按钮会重新读取。

## 端点

宿主 `index.js` 通过 `ctx.webServer.register({ kind: 'prefix', path: ENDPOINT, resource, auth: 'required' })` 注册，并在插件卸载时释放。仅接受 `GET` 和 `HEAD`：

- `GET /api/dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6/index.json`：`{ version, readAt, entries, skipped }`，`no-store`。
- `GET /api/dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6/image?path=<索引中的相对路径>`：图片字节，带 `nosniff` 与 `default-src 'none'`。

## 注册与卸载

- 客户端模块：`@dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6`。
- `ctx.slots.inject('sidebar.panellist', …)` 注册入口，id 为 `seedbank-workbench`，order 40，label 为随语言变化的标题；图标组件只画自己的 SVG。
- `ctx.slots.inject('main', …)` 注册同一 key `seedbank-workbench` 的主面板；选中状态和返回会话由 DSH 侧栏/布局管理。不替换任何已有入口或页面。
- 字典用 `ctx.locale.register(NS, locale, flatDict)` 注册，并由 `ctx.effect` 回收；命名空间 `dsh-local-view-992dec7a-91b7-401e-b9d2-f52ea512a9e6`。
- 每次进入页面才请求数据，不轮询、不写文件、不安装服务、不增设自动化；卸载只移除本插件的入口、页面与字典。

## 构建与测试

包内无第三方依赖，只需要 Node 22。在包目录运行：

```sh
node ./build.mjs
node --test ./test/catalog.test.mjs ./test/client.test.mjs
```

若 DSH 的沙箱禁止测试运行器创建子进程（`spawn EPERM`），可直接在同一个 Node 进程内顺序运行两个文件（`package.json` 的 `test` 脚本即如此）：

```sh
node ./test/catalog.test.mjs && node ./test/client.test.mjs
```

`build.mjs` 把 `locale/zh.json`、`locale/en.json` 中的扁平文案（去掉 `meta`）嵌入 `client.js`，并检查两个语言键一致、无未替换标记、模块可解析。`client.js` 是安装产物，独立可用，不需要重新读取源文件或 `client.src.js`。`test/catalog.test.mjs` 用临时目录验证索引白名单、只读性、图片路径限制和请求方法；`test/client.test.mjs` 验证包清单、产物包装、注册命名空间、语言切换和字典回收。

## 文件

- `index.js`：宿主端注册端点。
- `catalog.js`：目录遍历、内存快照、受控读图与请求处理。
- `client.src.js`：界面源码（React 由 DSH 宿主提供，不打包）。
- `build.mjs`：生成 `client.js`。
- `client.js`：已嵌入语言字典的浏览器模块。
- `cordis.patch.yml`：只插入本包的一条宿主行。
- `locale/zh.json`、`locale/en.json`：文案与插件 `.meta` 标题/说明。
- `icon.svg`：本插件的纸船线稿图标。
- `test/*.test.mjs`：包测试。
