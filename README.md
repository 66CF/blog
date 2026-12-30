# QTY 的博客

Eleventy 构建文章，MDXEditor 用于作者写作。读者和作者共用 66CF-blog 的 GitHub OAuth 登录，评论、回复和点赞通过 GitHub Discussions 保存。作者管理权限在服务端按账号 ID 校验。

## 开发

Node.js 24，运行 npm ci，再运行 npm run dev。运行 node --test 检查权限，npm run build 输出 _site。Eleventy 本地预览不运行 Vercel Functions。请在生产站登录、评论和编辑。

## 写作

登录后点击写文章或编辑。草稿保存在当前浏览器。提交会公开写入 main 并触发部署，请勿提交隐私信息。删除文章会保留历次提交和原有讨论。

在文章富文本编辑器、评论或回复中输入 `:` 或 `：`，接着输入表情名或表情包名来搜索 [thun888/emoticons](https://github.com/thun888/emoticons)。用上下键选择，回车或 Tab 插入，也可直接点击。按 Esc 关闭。首次打开时从上游读取 Artalk 列表，选中的表情以 Markdown 图片保存，图片由上游托管。

文章文件位于 editor 目录，新建时首行写标题（可用 `# 标题`），从下一行开始写正文。在顶部手动填写文章地址，可用小写英文、数字和连字符，最多 64 个字符，不能以连字符开头。修改标题不会改变地址。编辑已有文章时可在同一位置修改地址。提交会同时重命名文件，并在 `editor/redirects.json` 中将旧地址关联到原 Discussion 编号。部署后旧链接直接跳到最新地址。其他文章不能占用旧地址，原文章可以改回去。YAML 文件头包含 title、date 和 discussion（仓库讨论编号）。网页新建时自动创建 Discussion，本地新增时需要手动关联讨论。

## 部署

站点 https://www.qty.lat 使用 /api/callback 作为授权回调。Vercel 生产环境需要 GH_CLIENT_ID、GH_CLIENT_SECRET、SESSION_KEY（32 字节随机值的十六进制表示）与 GH_APP_PEM。私钥只用于签发仓库限定的访客只读令牌。切勿向预览部署提供生产凭据。更换账号或仓库时需同步修改服务端的安装、账号和仓库标识。

## 独立页面

在 `content/pages/` 添加纯 Markdown 文件，例如 `06-now.md`。数字前缀决定侧边栏顺序，去掉前缀的文件名决定链接文字和路径（`now` 和 `/now/`）。使用小写英文、数字和连字符，避免与现有路径重名。第一个一级标题作为页面标题，省略时使用文件名去掉前缀后的部分。页面无需 Front Matter。作者点击页面标题旁的铅笔即可编辑现有页面，默认打开 Markdown 源码。新建或删除页面仍在仓库中操作。本地预览支持草稿和导出，提交需在生产站登录。

`01-home.md` 对应根路径，写欢迎语和雨景图片。双栏和 ASCII 猫由 `src/_includes/home.liquid` 追加。首页 LINKS 与独立链接页共用 `04-links.md`，SITE LOG 与 `02-blog.md` 共用按日期倒序的文章目录。文章仍由在线编辑器管理，保留原有元数据、评论和 `/?post=文章名` 链接。
