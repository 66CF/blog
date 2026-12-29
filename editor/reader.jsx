import React,{useState,useEffect} from 'react'
import {Panorama} from './panorama.jsx'
import MarkdownIt from 'markdown-it'
const md=new MarkdownIt({html:false,linkify:false}).disable('image')
const loginUrl=slug=>'/api/login?post='+encodeURIComponent(slug||'')
import {createRoot} from 'react-dom/client'
import {api,local} from './api.js'
import {localComments} from './local-comments.js'
import './reader.css'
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
  const call=params=>local?localComments(post.slug,params):api('comments',{slug:post.slug,...params})
  async function load(cursor){
    setLoading(true)
    try{
      const data=await call({action:'list',cursor})
      setItems(old=>cursor?[...old,...data.comments]:data.comments)
      setPage(data)
    }catch(e){setError(e.message)}
    finally{setLoading(false)}
  }
  useEffect(()=>{if(local||post.discussion)load()},[])
  async function send(action,id){
    if(busy|| (action==='delete'&&!confirm('删除这条评论？')))return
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
      {c.author?.avatarUrl&&<img src={c.author.avatarUrl} alt="" width="20" height="20" loading="lazy"/>} <b>@{name}</b> · <time>{new Date(c.createdAt).toLocaleString()}</time>
      <Markdown text={c.body}/>
      {user?<><button disabled={busy} onClick={()=>send(likes.viewerHasReacted?'unlike':'like',c.id)}>{likes.viewerHasReacted?'取消赞':'赞'} {likes.totalCount}</button>{' '}
      <button onClick={()=>{setReply({id:c.id,name});document.querySelector('#comment').focus()}}>回复</button>{' '}
      {user.owner&&<button disabled={busy} onClick={()=>send('delete',c.id)}>删除</button>}</>:<span>赞 {likes.totalCount}</span>}
    </>
  }
  if(!post.discussion&&!local)return null
  return <section id="comments" className="sitelog-container">
    <div className="sitelog-header"><div className="window-title">COMMENTS</div></div><br/>
    {user?<form onSubmit={e=>{e.preventDefault();send('comment',reply?.id)}}>
      {reply&&<p>回复 @{reply.name} <button type="button" onClick={()=>setReply(null)}>取消回复</button></p>}
      <textarea className="search-input" id="comment" aria-label="评论" maxLength={8000} required rows="4" value={body} onChange={e=>setBody(e.target.value)} placeholder="写下评论，支持 Markdown"/>
      <button disabled={busy||!body.trim()}>发表评论</button> <small>{local?'仅保存在本机':'将以 @'+user.login+' 的身份公开到 GitHub Discussions'}</small>
    </form>:<p>使用导航里的 GitHub 登录后即可评论。</p>}
    {error&&<p role="alert">{error} <button onClick={()=>{setError('');load()}}>重新加载</button></p>}
    {items.map(c=><article className="log-entry" key={c.id}>{entry(c)}
      {c.replies.map(r=><blockquote className="log-entry" key={r.id}>{entry(r)}</blockquote>)}
      {c.total>c.replies.length&&<a href={page.url}>在 GitHub 查看全部回复</a>}
    </article>)}
    {loading?<p>正在读取评论…</p>:!error&&!items.length&&<p>暂无评论</p>}
    {page.hasNextPage&&<button disabled={loading} onClick={()=>load(page.endCursor)}>更多评论</button>}
    {page.url&&<p><a href={page.url}>GitHub Discussions ↗</a></p>}
  </section>
}

const params=new URLSearchParams(location.search)
const slug=params.get('post')
const editUrl=id=>'/editor/?edit='+id

function Account({user,post}){
  if(local)return <a className="nav-link" href={editUrl(post?.slug||'baichuan')}>editor</a>
  if(!user)return <a className="nav-link" href={loginUrl(slug)} aria-label="GitHub 登录" title="GitHub 登录">
    <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" display="block" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.86c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
    </svg>
  </a>
  return <>
    {user.owner&&<a className="nav-link" href="/editor/?new">写文章</a>}
    {user.owner&&post&&<a className="nav-link" href={editUrl(post.slug)}>编辑</a>}
    <a className="nav-link" href="/" onClick={async e=>{
      e.preventDefault();await api('logout',{});location.reload()
    }}>{user.login} · 退出</a>
  </>
}
function PostList({posts}){
  return <div className="log-entry">{posts.map(p=>{
    const [y,m,d]=String(p.date).split('-')
    return <React.Fragment key={p.slug}>
      <div className="log-date">{m}.{d}.{y.slice(-2)}</div>
      <div className="log-text">- <a href={'/?post='+p.slug}>{p.title}</a></div>
    </React.Fragment>
  })}</div>
}
function Column({id,title,children}){
  return <div className="column" id={id}>
    <div className="sitelog-container">
      <div className="sitelog-header"><div className="window-title">{title}</div></div>
      <div className="scrollable-content">{children}</div>
    </div>
  </div>
}
function Home({posts}){
  return <>
    <h1>welcome, wanderer</h1>
    <p style={{marginTop:10,marginBottom:20}}>I'm qty. This is where I keep my notes on code, the occasional poem, and photographs of places I want to remember.</p>
    <div style={{textAlign:'center'}}><img src="/assets/rain.gif" alt="rain" referrerPolicy="no-referrer" style={{width:'70%',aspectRatio:'540/304',filter:'hue-rotate(48deg) saturate(0.7) brightness(2)'}}/></div>
    <div className="dual-columns">
      <Column id="posts" title="SITE LOG"><PostList posts={posts}/></Column>
      <Column id="links" title="LINKS">
        <div className="log-text">
          <li><a href="https://github.com/66CF">github</a></li>
          <li><a href="https://space.bilibili.com/621504283">bilibili</a></li>
          <li><a href="https://harrisonsplace.neocities.org/">harrison's place</a></li>
        </div>
      </Column>
    </div>
    <div className="blog-title-cat" style={{fontSize:7,fontWeight:'bold',fontFamily:'Courier New, Courier, monospace',marginTop:-60}}>
      <pre>{'\n'.repeat(8)+String.raw`                        /\_/\
                       ( o.o )
                        > ^ <`}</pre>
    </div>
  </>
}
function Article({post,user}){
  if(!post)return <p>未找到文章。<a href="/?blog">返回目录</a></p>
  const body=post.body.replace(/^## 《(.+)》$/m,(line,title)=>title===post.title?'':line)
  return <>
    <article>
      <h1>{post.title}</h1>
      <div className="log-date">{post.date}</div>
      {body.split(/^<div data-pannellum="(\/[\w/-]+\.jpe?g)"><\/div>\s*$/gim).map((part,i)=>
        i%2 ? <Panorama key={part+i} src={part}/> : <Markdown key={i} text={part}/>
      )}
    </article>
    <Comments post={post} user={user}/>
  </>
}
function Reader({posts}){
  const [user,setUser]=useState(local?{owner:true,login:'qty'}:null)
  const post=posts.find(p=>p.slug===slug)
  useEffect(()=>{
    if(!local)api('session').then(setUser).catch(()=>setUser(null))
    if(location.hash==='#links')document.getElementById('links')?.scrollIntoView()
    if(post)document.title=post.title+" · qty's blog"
  },[])
  return <>
    {createPortal(<Account user={user} post={post}/>,document.querySelector('#account'))}
    <div className="content-section"><div className="content-text">
      {params.has('removed')&&user?.owner&&!local&&<p>删除已提交，等待部署。</p>}
      {slug?<Article post={post} user={user}/>:params.has('blog')?<><h1>blog</h1><PostList posts={posts}/></>:<Home posts={posts}/>}
    </div></div>
  </>
}
import {createPortal} from 'react-dom'
import './site.js'
const root=createRoot(document.getElementById('root'))
if(params.has('edit')||params.has('new'))location.replace('/editor/'+location.search)
else fetch('/posts.json').then(r=>r.json()).then(posts=>root.render(<Reader posts={posts}/>))
  .catch(()=>root.render(<p>暂时无法加载文章，请刷新重试。</p>))
