import React,{useState,useEffect} from 'react'
import MarkdownIt from 'markdown-it'
const md=new MarkdownIt({html:false,linkify:false}).disable('image')
const loginUrl=slug=>'/api/login?post='+encodeURIComponent(slug||'')
export async function api(path,data){
  const response=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error('请在部署站点登录')
  const result=await response.json()
  if(!response.ok) throw Object.assign(Error(result.error),{status:response.status})
  return result
}
function Markdown({text}){
  return <div dangerouslySetInnerHTML={{__html:md.render(text)}}/>
}

function Comments({post,user}){
  const [items,setItems]=useState([])
  const [page,setPage]=useState({})
  const [reply,setReply]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [body,setBody]=useState('')
  const [loading,setLoading]=useState(true)
  const call=params=>api('comments',{slug:post.slug,...params})
  async function load(cursor){
    setLoading(true)
    try{
      const data=await call({action:'list',cursor})
      setItems(old=>cursor?[...old,...data.comments]:data.comments)
      setPage(data)
    }catch(e){setError(e.message)}
    finally{setLoading(false)}
  }
  useEffect(()=>{if(post.discussion)load()},[])
  async function send(action,id){
    if(busy|| (action==='delete'&&!confirm('永久删除这条 GitHub 评论？')))return
    setBusy(true);setError('')
    try{
      await call({action,id,body:action==='comment'?body:undefined})
      if(action==='comment'){setBody('');setReply(null)}
      await load()
    }catch(e){setError(e.message)}
    finally{setBusy(false)}
  }
  function entry(c){
    if(c.isMinimized)return <p>评论已折叠</p>
    const name=c.author?.login||'ghost'
    const likes=c.reactions
    return <>
      {c.author&&<img src={c.author.avatarUrl} alt="" width="20" height="20" loading="lazy"/>} <b>@{name}</b> · <a href={c.url}>{new Date(c.createdAt).toLocaleString()}</a>
      <Markdown text={c.body}/>
      {user?<><button disabled={busy} onClick={()=>send(likes.viewerHasReacted?'unlike':'like',c.id)}>{likes.viewerHasReacted?'取消赞':'赞'} {likes.totalCount}</button>{' '}
      <button onClick={()=>{setReply({id:c.id,name});document.querySelector('#comment').focus()}}>回复</button>{' '}
      {user.owner&&<button disabled={busy} onClick={()=>send('delete',c.id)}>删除</button>}</>:<span>赞 {likes.totalCount}</span>}
    </>
  }
  if(!post.discussion)return null
  return <section id="comments">
    <h3>评论</h3>
    {user?<form onSubmit={e=>{e.preventDefault();send('comment',reply?.id)}}>
      {reply&&<p>回复 @{reply.name} <button type="button" onClick={()=>setReply(null)}>取消回复</button></p>}
      <textarea id="comment" aria-label="评论" maxLength={8000} required rows="4" value={body} onChange={e=>setBody(e.target.value)} placeholder="写下评论，支持 Markdown"/>
      <button disabled={busy||!body.trim()}>发表评论</button> <small>将以 @{user.login} 的身份公开到 GitHub Discussions</small>
    </form>:<p>使用页面顶部的 GitHub 登录后即可评论。</p>}
    {error&&<p role="alert">{error} <button onClick={()=>{setError('');load()}}>重新加载</button></p>}
    {items.map(c=><article key={c.id}>{entry(c)}
      {c.replies.map(r=><blockquote key={r.id}>{entry(r)}</blockquote>)}
      {c.total>c.replies.length&&<a href={page.url}>在 GitHub 查看全部回复</a>}
    </article>)}
    {loading?<p>正在读取评论…</p>:!error&&!items.length&&<p>暂无评论</p>}
    {page.hasNextPage&&<button disabled={loading} onClick={()=>load(page.endCursor)}>更多评论</button>}
    {page.url&&<p><a href={page.url}>GitHub Discussions ↗</a></p>}
  </section>
}

export function Reader({posts,user,slug,notice}){
  const post=slug?posts.find(p=>p.slug===slug):posts[0]
  return <>
    <header><a href="/"><strong>QTY<span>.</span></strong></a>
      <small>{user?.login}</small>
      {user?.owner&&<><a href="/?new">写文章</a>{post&&<a href={'/?edit='+post.slug}>编辑</a>}</>}
      {user?<button className="plain" onClick={async()=>{await api('logout',{});location.reload()}}>退出</button>:<a className="export" href={loginUrl(post?.slug)}>GitHub 登录</a>}
    </header>
    <main className="reader">
      {notice&&<p role="status">{notice}</p>}
      {posts.length>1&&<nav>{posts.map(p=><p key={p.slug}><a href={'/?post='+p.slug}>{p.date} · {p.title}</a></p>)}</nav>}
      {post?<><article><h1>{post.title}</h1><small>{post.date}</small><Markdown text={post.body}/></article>
        <Comments key={post.slug} post={post} user={user}/></>:<p>{slug?'未找到文章，可能仍在部署。':'暂无文章'}</p>}
    </main>
  </>
}
