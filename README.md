# QTY 的博客

Eleventy 构建文章，MDXEditor 用于作者写作。读者和作者共用 66CF-blog 的 GitHub OAuth 登录，评论、回复和点赞通过 GitHub Discussions 保存。作者管理权限在服务端按账号 ID 校验。

## 开发

Node.js 24，运行 npm ci，再运行 npm run dev。运行 node --test 检查权限，npm run build 输出 _site。Eleventy 本地预览不运行 Vercel Functions。请在生产站登录、评论和编辑。

## 写作

登录后点击写文章或编辑。草稿保存在当前浏览器。提交会公开写入 main 并触发部署，请勿提交隐私信息。删除文章会保留历次提交和原有讨论。

在文章富文本编辑器、评论或回复中输入 `:` 或 `：`，接着输入表情名或表情包名来搜索 [thun888/emoticons](https://github.com/thun888/emoticons)。用上下键选择，回车或 Tab 插入，也可直接点击。按 Esc 关闭。首次打开时从上游读取 Artalk 列表，选中的表情以 Markdown 图片保存，图片由上游托管。

文章文件位于 editor 目录，文件名使用小写英文、数字和连字符。YAML 文件头包含 title、date 和 discussion（仓库讨论编号）。网页新建时自动创建 Discussion，本地新增时需要手动关联讨论。

## 部署

站点 https://www.qty.lat 使用 /api/callback 作为授权回调。Vercel 生产环境需要 GH_CLIENT_ID、GH_CLIENT_SECRET、SESSION_KEY（32 字节随机值的十六进制表示）与 GH_APP_PEM。私钥只用于签发仓库限定的访客只读令牌。切勿向预览部署提供生产凭据。更换账号或仓库时需同步修改服务端的安装、账号和仓库标识。
