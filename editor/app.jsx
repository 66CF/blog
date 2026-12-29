import {AccountButton} from './account.jsx'
import React, {useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MDXEditor, toolbarPlugin, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin,
  markdownShortcutPlugin, diffSourcePlugin, linkPlugin, linkDialogPlugin,
  KitchenSinkToolbar, tablePlugin, imagePlugin, codeBlockPlugin, codeMirrorPlugin,
  directivesPlugin, AdmonitionDirectiveDescriptor, frontmatterPlugin} from '@mdxeditor/editor'
import '@mdxeditor/editor/style.css'
import './harrison.css'
import './site.js'
import {createPortal} from 'react-dom'
import {local,api} from './api.js'

function split(sample){
const meta = sample.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n(?:\r?\n)?/)[0]
const original = sample.slice(meta.length).trimEnd()
return {meta,original}
}
function draft(key,original){
let initial = original
try { initial = localStorage.getItem(key) ?? original } catch {}

return initial
}
// Preserve two-space Markdown line breaks in the existing poems.
const markdownOptions={handlers:{break:()=> '  \n'}}
const makePlugins = original => [
  headingsPlugin(),listsPlugin(),quotePlugin(),thematicBreakPlugin(),
  linkPlugin(),linkDialogPlugin(),tablePlugin(),imagePlugin(),frontmatterPlugin(),
  codeBlockPlugin({defaultCodeBlockLanguage:'txt'}),
  codeMirrorPlugin({codeBlockLanguages:{txt:'Plain text',js:'JavaScript',ts:'TypeScript',css:'CSS',html:'HTML',python:'Python',bash:'Bash','':'Text'}}),
  directivesPlugin({directiveDescriptors:[AdmonitionDirectiveDescriptor]}),
  markdownShortcutPlugin(),diffSourcePlugin({diffMarkdown:original,readOnlyDiff:true}),
  toolbarPlugin({toolbarContents:()=> <KitchenSinkToolbar/>})
]

function App({session,notice,committed}){
  const creating=!session.sha
  const [slug,setSlug]=useState(session.slug||'')
  const [title,setTitle]=useState('')
  async function remove(){
    if(!confirm('从 main 删除这篇文章？Git 历史和讨论会保留。'))return
    setBusy(true)
    try {
      await api('commit',{action:'delete',slug,sha:session.sha})
      location.href='/?removed='+slug
    }catch(e){setError(e.message);setBusy(false)}
  }
  const {original,meta}=creating?{meta:'',original:''}:split(session.markdown)
  const key=local?'qty:preview:editor:'+(session.slug||'new'):creating?'qty:new':'qty:'+slug+':'+session.sha
  const [initial]=useState(()=>draft(key,original))
  const [plugins]=useState(()=>makePlugins(original))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(notice)
  async function commit(){
    const body=editor.current.getMarkdown()
    if(creating&&(!title.trim()||!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug)))return setError('请填写标题及文章地址（小写英文、数字、连字符）')
    if(!window.confirm('将文章公开提交到 66CF/blog 并触发部署？'))return
    setBusy(true)
    try{
      const result=await api('commit',{action:creating?'create':'update',title,slug,body,sha:session.sha})
      try {localStorage.removeItem(key)} catch {}
      history.replaceState(null,'','/editor/?edit='+slug)
      committed({...session,slug,...result})
    }catch(e){setError(e.message);setBusy(false)}
  }
  async function logout(){
    try {await api('logout',{});location.reload()}catch(e){setError(e.message)}
  }
  const editor = useRef(null)
  const [status,setStatus] = useState(initial===original?'本地草稿':'已从本机恢复')
  function save(text,initialNormalize){
    if(initialNormalize) return
    try { localStorage.setItem(key,text); setStatus('已保存到本机') }
    catch { setStatus('无法保存，请导出') }
  }
  function download(){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([meta,editor.current.getMarkdown(),'\n'],{type:'text/markdown'}))
    a.download=(slug||'draft')+'.md'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  return <>
    {createPortal(<>
      <a className="nav-link" href={session.slug?'/?post='+session.slug:'/'}>← back</a>
      {!creating&&<a className="nav-link" href="/editor/?new">new post</a>}
      {!local&&<AccountButton login={session.login} onClick={logout} disabled={busy}/>}
    </>,document.querySelector('#account'))}
    <header className="editor-actions">
      <span className="window-title" role="status">{status}</span>
      <button onClick={download}>导出 .md</button>
      {!local&&<>
        {!creating&&<button disabled={busy} onClick={remove}>删除文章</button>}
        <button disabled={busy} onClick={commit}>{busy?'提交中…':'提交到 GitHub'}</button>
      </>}
    </header>
      {error && <p role="alert">{error} <a href="/api/login">重新登录</a></p>}
      {session?.url && <p><a href={session.url} target="_blank" rel="noreferrer">已提交到 GitHub ↗</a> · 等待部署</p>}
      {creating&&<p className="post-fields"><label>标题 <input className="search-input" maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label> <label>文章地址 <input className="search-input" placeholder="my-first-post" value={slug} onChange={e=>setSlug(e.target.value)}/></label></p>}
      <div inert={busy}>
      <MDXEditor toMarkdownOptions={markdownOptions} contentEditableClassName="content-text" ref={editor} markdown={initial} onChange={save} plugins={plugins}/>
    </div>
  </>
}
const root=createRoot(document.querySelector('#root'))
function render(session,notice=''){
  root.render(<App key={session?.sha || 'local'} session={session} notice={notice} committed={render}/>)
}
async function start(){
  const params=new URLSearchParams(location.search)
  const edit=params.get('edit')
  if(local){
    if(params.has('new'))return render({})
    const posts=await fetch('/posts.json').then(r=>r.json())
    const post=posts.find(p=>p.slug===edit)
    if(post)return render({slug:edit,sha:'preview',markdown:post.header+post.body})
  }else{
    const user=await api('session').catch(()=>null)
    if(user?.owner){
      if(params.has('new'))return render(user)
      if(edit)return render({...await api('session?edit=1&post='+encodeURIComponent(edit)),slug:edit})
    }
  }
  location.replace('/')
}
start().catch(()=>root.render(<p role="alert">暂时无法加载文章，请刷新重试。<a href="/">返回</a></p>))
