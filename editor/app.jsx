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

const meta = sample.match(/^---\n[\s\S]*?\n---\n\n/)[0]
const original = sample.slice(meta.length).trimEnd()
const key = 'qty:baichuan:demo-v1'
let initial = original
try { initial = localStorage.getItem(key) ?? original } catch {}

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
const plugins = [headingsPlugin(), listsPlugin(), quotePlugin(), thematicBreakPlugin(),
  linkPlugin(), linkDialogPlugin(), markdownShortcutPlugin(),
  diffSourcePlugin({diffMarkdown:original, readOnlyDiff:true}),
  toolbarPlugin({toolbarClassName:'bar',toolbarContents:()=> <Toolbar/>})]

const labels = {'Block type':'段落样式',Paragraph:'正文',Quote:'引用',Undo:'撤销',Redo:'重做',Bold:'粗体',Italic:'斜体',Underline:'下划线','Heading {{level}}':'标题 {{level}}'}
function translate(key, fallback, data) {
  return (labels[fallback] ?? fallback).replace(/{{(\w+)}}/g, (_, k) => data?.[k] ?? '')
}
const markdownOptions = {handlers:{break: () => '  \n'}}

function App(){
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
      <button className="export" onClick={download}>导出 .md ↓</button>
    </header>
    <main>
      <MDXEditor translation={translate} toMarkdownOptions={markdownOptions} ref={editor} markdown={initial} onChange={save} plugins={plugins}
        contentEditableClassName="paper" placeholder="开始写作…" />
    </main>
  </>
}
createRoot(document.querySelector('#root')).render(<App/>)
