---
title: B站图床
date: 2026-12-29
discussion: 5
---

---
"": ""
---

自己的博客图片链接使用B站的图床，如果直接使用这些链接的话，是会返回403的。如果在地址栏再点一次回车或者复制链接打开都是正常的。



### 原因

原因都是一样的，因为B站开启了防盗链，利用的是HTTP的Referer属性做判断。如果Referer是他白名单之外的网站，就会返回403。

### 解决方案



### 全站图片使用



在html的[head标签](https://zhida.zhihu.com/search?content_id=171515895\&content_type=Article\&match_order=1\&q=head%E6%A0%87%E7%AD%BE\&zhida_source=entity)中设置如下标志，那么全站资源引用都不会携带referrer



```
<meta name="referrer" content="no-referrer">

```



### 新窗口打开



主要设置`rel="noreferrer"`，使用`window.open`打开的话是会默认携带`referrer`的，第一次还是会403



```
<a rel="noreferrer" target="_blank"></a>

```
