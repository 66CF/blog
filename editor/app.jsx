import React, {useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MDXEditor, toolbarPlugin, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin,
  markdownShortcutPlugin, diffSourcePlugin, linkPlugin, linkDialogPlugin,
  UndoRedo, BoldItalicUnderlineToggles, ListsToggle, CreateLink, BlockTypeSelect,
  CodeToggle, InsertThematicBreak, Separator, viewMode$} from '@mdxeditor/editor'
import {useCellValue, usePublisher} from '@mdxeditor/gurx'
import '@mdxeditor/editor/style.css'
import './style.css'
import sample from './baichuan.md'

function split(sample){
const meta = sample.match(/^---\n[\s\S]*?\n---\n\n/)[0]
const original = sample.slice(meta.length).trimEnd()
return {meta,original}
}
async function api(path,data){
  const response=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error('请在部署站点登录')
  const result=await response.json()
  if(!response.ok) throw Object.assign(Error(result.error),{status:response.status})
  return result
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
  const {original,meta}=split(session?.markdown || sample)
  const key=session?'qty:baichuan:'+session.sha:'qty:baichuan:demo-v1'
  const [initial]=useState(()=>draft(key,original))
  const [plugins]=useState(()=>makePlugins(original))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(notice)
  async function commit(){
    const body=editor.current.getMarkdown()
    if(!window.confirm('将当前正文提交到 66CF/blog-eleventy 的 main 分支并触发部署？'))return
    setBusy(true)
    try{
      const result=await api('commit',{body,sha:session.sha})
      try {localStorage.removeItem(key)} catch {}
      committed({...session,...result,markdown:meta+body.trimEnd()+'\n'})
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
    a.download='baichuan.md'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  return <>
    <header><strong>QTY<span>.</span></strong><b>写作</b>
      <small role="status">{status}</small>
      <button className="plain" onClick={download}>导出 .md ↓</button>
      {session ? <>
        <button className="plain" onClick={logout} disabled={busy}>{session.login} · 退出</button>
        <button className="export" disabled={busy} onClick={commit}>{busy?'提交中…':'提交到 GitHub'}</button>
      </> : <a className="export" href="https://blog-eleventy-eight.vercel.app/api/login">GitHub 登录</a>}
    </header>
    <main>
      {error && <p role="alert">{error} <a href="https://blog-eleventy-eight.vercel.app/api/login">重新登录</a></p>}
      {session?.url && <p><a href={session.url} target="_blank" rel="noreferrer">已提交到 GitHub ↗</a> · 等待部署</p>}
      {!session && !notice && <p className="hint">当前为本地试写，登录后会打开仓库版本。请先导出需要保留的改动。</p>}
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
if(['localhost','127.0.0.1'].includes(location.hostname)) render(null,'本地预览，在线提交请打开部署站点')
else api('session').then(session=>render(session)).catch(e=>render(null,e.status===401?'':e.message))
