import React, {useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MDXEditor, toolbarPlugin, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin,
  markdownShortcutPlugin, diffSourcePlugin, linkPlugin, linkDialogPlugin,
  UndoRedo, BoldItalicUnderlineToggles, ListsToggle, CreateLink, BlockTypeSelect,
  CodeToggle, InsertThematicBreak, Separator, viewMode$} from '@mdxeditor/editor'
import {useCellValue, usePublisher} from '@mdxeditor/gurx'
import '@mdxeditor/editor/style.css'
import './style.css'
import {Reader,api} from './reader.jsx'

function split(sample){
const meta = sample.match(/^---\n[\s\S]*?\n---\n\n/)[0]
const original = sample.slice(meta.length).trimEnd()
return {meta,original}
}
function draft(key,original){
let initial = original
try { initial = localStorage.getItem(key) ?? original } catch {}

return initial
}
function Toolbar() {
  const mode = useCellValue(viewMode$)
  const change = usePublisher(viewMode$)
  return <>
    {mode === 'rich-text' && <div className="tools">
      <UndoRedo/><Separator/><BlockTypeSelect/><Separator/>
      <BoldItalicUnderlineToggles/><CodeToggle/><Separator/><ListsToggle/><CreateLink/><InsertThematicBreak/>
    </div>}
    <div className="modes">
      {Object.entries({'rich-text':'写作',source:'源码',diff:'对比'}).map(([id,label]) =>
        <button key={id} aria-pressed={mode===id} onClick={()=>change(id)}>{label}</button>)}
    </div>
  </>
}
const makePlugins = original => [headingsPlugin(), listsPlugin(), quotePlugin(), thematicBreakPlugin(),
  linkPlugin(), linkDialogPlugin(), markdownShortcutPlugin(),
  diffSourcePlugin({diffMarkdown:original, readOnlyDiff:true}),
  toolbarPlugin({toolbarClassName:'bar',toolbarContents:()=> <Toolbar/>})]

const labels = {'Block type':'段落样式',Paragraph:'正文',Quote:'引用',Undo:'撤销',Redo:'重做',Bold:'粗体',Italic:'斜体',Underline:'下划线','Heading {{level}}':'标题 {{level}}'}
function translate(key, fallback, data) {
  return (labels[fallback] ?? fallback).replace(/{{(\w+)}}/g, (_, k) => data?.[k] ?? '')
}
const markdownOptions = {handlers:{break: () => '  \n'}}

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
  const key=creating?'qty:new':'qty:'+slug+':'+session.sha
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
      history.replaceState(null,'','/?edit='+slug)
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
    <header><a href="/"><strong>QTY<span>.</span></strong></a><b>写作</b>
      <small role="status">{status}</small>
      <button className="plain" onClick={download}>导出 .md ↓</button>
      {!creating&&<button className="plain" disabled={busy} onClick={remove}>删除文章</button>}
        <button className="plain" onClick={logout} disabled={busy}>{session.login} · 退出</button>
        <button className="export" disabled={busy} onClick={commit}>{busy?'提交中…':'提交到 GitHub'}</button>

    </header>
    <main>
      {error && <p role="alert">{error} <a href="/api/login">重新登录</a></p>}
      {session?.url && <p><a href={session.url} target="_blank" rel="noreferrer">已提交到 GitHub ↗</a> · 等待部署</p>}
      {creating&&<p><label>标题 <input maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label> <label>文章地址 <input placeholder="my-first-post" value={slug} onChange={e=>setSlug(e.target.value)}/></label></p>}
      <div inert={busy}>
      <MDXEditor translation={translate} toMarkdownOptions={markdownOptions} ref={editor} markdown={initial} onChange={save} plugins={plugins}
        contentEditableClassName="paper" placeholder="开始写作…" />
    </div></main>
  </>
}
const root=createRoot(document.querySelector('#root'))
function render(session,notice=''){
  root.render(<App key={session?.sha || 'local'} session={session} notice={notice} committed={render}/>)
}
async function start(){
  const params=new URLSearchParams(location.search)
  const edit=params.get('edit')
  const local=['localhost','127.0.0.1'].includes(location.hostname)
  let user,notice
  if(!local){
    try{user=await api('session')}catch(e){if(e.status!==401)notice=e.message}
  }
  if(user?.owner){
    if(params.has('new'))return render(user)
    if(edit){
      try{return render({...await api('session?edit=1&post='+encodeURIComponent(edit)),slug:edit})}
      catch(e){notice=e.message}
    }
  }
  const posts=await fetch('/posts.json').then(r=>r.json())
  const removed=user?.owner&&params.get('removed')
  if(removed)notice='删除已提交，等待部署。'
  root.render(<Reader posts={posts.filter(p=>p.slug!==removed)} user={user} slug={params.get('post')} notice={notice}/>)
}
start().catch(()=>root.render(<p role="alert">暂时无法加载文章，请刷新重试。</p>))
