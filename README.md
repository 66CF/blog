# QTY 写作

Node 24，运行 npm ci 和 npm run dev。在本地预览中草稿只保存在浏览器中。Eleventy 使用 npm run build 构建到 _site，Vercel 另外部署 api/ 下的函数。

生产域名 https://blog-eleventy-eight.vercel.app ，私有 GitHub App 回调 /api/callback，仅安装在 66CF/blog-eleventy，Contents 读写。Vercel 生产变量 GH_CLIENT_ID、GH_CLIENT_SECRET、SESSION_KEY（32 字节随机数的十六进制编码）。更换域名需同步修改回调、server/github.js 与 editor/app.jsx 中的地址。

GitHub 授权后按账号 ID 校验，最长会话 8 小时。提交仅修改 main 的 editor/baichuan.md 正文，保留文件头并检查 SHA。未登录时展示构建时的样稿，可在本机试写。登录后读取仓库最新版本，按文件 SHA 保存独立草稿。冲突时先导出再刷新。
