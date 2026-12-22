# Seedbank 本地工作台

在仓库根目录运行一次 `npm ci --ignore-scripts` 安装依赖。日常双击根目录的 `Seedbank.cmd`，或运行 `npm start` 后打开 [工作台](http://127.0.0.1:4173/)。终端按 Ctrl+C 停止。若另一个程序占用了端口，可设置环境变量 `SEEDBANK_PORT`。

工作台只读。修改 Markdown 后刷新页面即可，按 Ctrl+K 搜索。首页取[创作索引](../me/creations/README.md)表格中首个有效作品，显示它正文里 **下次先讨论** 或 **下一步** 后的第一句话。同目录、同名的 PNG 作为题图。最近记录按本机文件修改时间排序。图片预览取自[资产目录](../me/assets/README.md)的登记表。

服务绑定本机，读取根目录的 README、AGENTS 和 `me/`、`world/`、`conversations/` 内的 Markdown、文本与常见图片。跳过隐藏文件、符号链接、`private/`、`*.private.*` 和依赖目录。其余纳入索引的内容可在本机浏览器中查看，请将隐私资料放到 `private/`。

## 腕表题图

[首期概念图](../me/creations/watch-001.png)由内置 imagegen 生成，供工作台展示。另见[夜航 01 第一版模型渲染图](../me/creations/watch-001-model.png)。

生成提示词

```text
Create a wide cinematic 3:1 website editorial cover image, just a photograph, NO words or graphic overlays. Luxury studio advertising photograph of a single unbranded brushed titanium and polished silver mechanical openworked wristwatch on a perfectly dark near-black graphite background. COMPOSITION critical: the left 48% is pure negative space dark charcoal black, very faint studio haze, so later a white title can go there. The watch face is on the RIGHT, centered at 76% x, 48% y, large and sculptural, round dial, watch diameter approx 37% of image width. It is a bold macro crop extending beyond top and bottom frame, in diagonal three-quarter perspective seen from the crown side, black integrated rubber band extending diagonally. Outer case is brushed steel with gleaming narrow highlights. Dial black with finely machined metallic silver and graphite exposed skeleton watchworks, elegant thin beveled silver baton hour indices, impeccable tiny concentric gears and gold balance wheel, tiny ruby bearings, two polished elegant silver hands at ten past ten and a single extremely fine ice-blue seconds needle. Incredible realism. Knurled metal winding crown glinting on right. The machinery is intrinsically beautiful, precisely engineered at the scale of an haute horlogerie wristwatch. Restrained silver against deep black with very subtle touches of cold teal reflection from a strip softbox, elegant shadows and sharp focused macro details, very subtle light glancing across the polished rim. Dim smooth background, seamless dark all the way to the edges, no blue background, no horizon, no tabletop, no particles. Editorial luxury watch photography for a dark minimalist creative workspace. Absolutely no logos, branding, lettering, typography, labels, numbers, overlays, UI, or watermarks, no hands of people.
```
