import {AccountButton} from './account.jsx'
import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MDXEditor, toolbarPlugin, headingsPlugin, listsPlugin, quotePlugin, thematicBreakPlugin,
  markdownShortcutPlugin, diffSourcePlugin, linkPlugin, linkDialogPlugin,
  $createImageNode, viewMode$, activeEditor$, editorInFocus$,
  DiffSourceToggleWrapper, ChangeCodeMirrorLanguage, UndoRedo, Separator,
  BoldItalicUnderlineToggles, CodeToggle, HighlightToggle, StrikeThroughSupSubToggles,
  ListsToggle, BlockTypeSelect, CreateLink, InsertImage, InsertTable, InsertThematicBreak,
  InsertCodeBlock, InsertAdmonition, ChangeAdmonitionType, $isDirectiveNode, ADMONITION_TYPES,
  tablePlugin, imagePlugin, codeBlockPlugin, codeMirrorPlugin,
  directivesPlugin, AdmonitionDirectiveDescriptor} from '@mdxeditor/editor'
import '@mdxeditor/editor/style.css'
import './harrison.css'
import './site.js'
import {createPortal} from 'react-dom'
import {local,api} from './api.js'
import {useCellValue,useCellValues} from '@mdxeditor/gurx'
import {$getSelection,$isRangeSelection,$isTextNode,HISTORY_PUSH_TAG} from 'lexical'
import {EmoticonSuggestions} from './emoticons.jsx'
import {emoticonMatch} from './emoticons.js'
import {newPostFields} from './new-post.js'
import {stripEmptyFrontmatter} from './post-body.js'

function EditorEmoticons(){
  const [mode,editor]=useCellValues(viewMode$,activeEditor$)
  const [match,setMatch]=useState(null)
  useEffect(()=>{
    setMatch(null)
    if(!editor||mode!=='rich-text')return
    return editor.registerUpdateListener(({editorState,dirtyLeaves,dirtyElements})=>{
      if(!dirtyLeaves.size&&!dirtyElements.size)return
      const field=editor.getRootElement()
      if(field!==document.activeElement||editor.isComposing())return setMatch(null)
      setMatch(editorState.read(()=>{
        const selection=$getSelection()
        if(!$isRangeSelection(selection)||!selection.isCollapsed()||selection.hasFormat('code'))return null
        const node=selection.anchor.getNode()
        if(!$isTextNode(node)||node.getParent()?.getType()==='link')return null
        const result=emoticonMatch(node.getTextContent(),selection.anchor.offset)
        return result&&{...result,key:node.getKey(),field}
      }))
    })
  },[editor,mode])

  function pick({src,altText}){
    setMatch(null)
    editor.update(()=>{
      const selection=$getSelection()
      if(!$isRangeSelection(selection)||!selection.isCollapsed()||
        selection.anchor.key!==match.key||selection.anchor.offset!==match.end)return
      const node=selection.anchor.getNode()
      selection.setTextNodeRange(node,match.start,node,match.end)
      selection.insertNodes([$createImageNode({src,altText})])
    },{tag:HISTORY_PUSH_TAG})
  }
  return match&&<EmoticonSuggestions field={match.field} match={match} onPick={pick} onClose={()=>setMatch(null)}/>
}

// The server owns the YAML header. Only expose tools for editing the body.
function BodyToolbar(){
  const focus=useCellValue(editorInFocus$)
  const node=focus?.rootNode
  const admonition=$isDirectiveNode(node)&&ADMONITION_TYPES.includes(node.getMdastNode().name)
  return <DiffSourceToggleWrapper>
    {focus?.editorType==='codeblock'?<ChangeCodeMirrorLanguage/>:<>
      <UndoRedo/><Separator/>
      <BoldItalicUnderlineToggles/><CodeToggle/><HighlightToggle/><Separator/>
      <StrikeThroughSupSubToggles/><Separator/><ListsToggle/><Separator/>
      {admonition?<ChangeAdmonitionType/>:<BlockTypeSelect/>}
      <Separator/><CreateLink/><InsertImage/><Separator/>
      <InsertTable/><InsertThematicBreak/><Separator/><InsertCodeBlock/>
      {!admonition&&<><Separator/><InsertAdmonition/></>}
    </>}
  </DiffSourceToggleWrapper>
}

function split(sample){
const meta = sample.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n(?:\r?\n)?/)[0]
const original = sample.slice(meta.length).trimEnd()
return {meta,original}
}
function draft(key,original){
let initial = original
try { initial = localStorage.getItem(key) ?? original } catch {}

return stripEmptyFrontmatter(initial)
}
// Preserve two-space Markdown line breaks in the existing poems.
const markdownOptions={handlers:{break:()=> '  \n'}}
const makePlugins = (original,page) => [
  headingsPlugin(),listsPlugin(),quotePlugin(),thematicBreakPlugin(),
  linkPlugin(),linkDialogPlugin(),tablePlugin(),imagePlugin(),
  codeBlockPlugin({defaultCodeBlockLanguage:'txt'}),
  codeMirrorPlugin({codeBlockLanguages:{txt:'Plain text',js:'JavaScript',ts:'TypeScript',css:'CSS',html:'HTML',python:'Python',bash:'Bash','':'Text'}}),
  directivesPlugin({directiveDescriptors:[AdmonitionDirectiveDescriptor]}),
  markdownShortcutPlugin(),diffSourcePlugin({viewMode:page?'source':'rich-text',diffMarkdown:original,readOnlyDiff:true}),
  toolbarPlugin({toolbarContents:()=> <><EditorEmoticons/><BodyToolbar/></>})
]

function App({session,notice,committed}){
  const {page}=session
  const creating=!session.sha
  const slug=session.slug
  async function remove(){
    if(!confirm('从 main 删除这篇文章？Git 历史和讨论会保留。'))return
    setBusy(true)
    try {
      await api('commit',{action:'delete',slug,sha:session.sha})
      location.href='/?removed='+slug
    }catch(e){setError(e.message);setBusy(false)}
  }
  const {original,meta}=page?{meta:'',original:session.markdown}:creating?{meta:'',original:''}:split(session.markdown)
  const key=page?'qty:page:'+page+':'+session.sha:local?'qty:preview:editor:'+(session.slug||'new'):creating?'qty:new':'qty:'+slug+':'+session.sha
  const [initial]=useState(()=>draft(key,original))
  const addressKey=key+':address'
  const [address,setAddress]=useState(()=>{
    if(!page)try{return localStorage.getItem(addressKey)??slug??''}catch{}
    return slug||''
  })
  function changeAddress(value){
    setAddress(value)
    try{
      if(value)localStorage.setItem(addressKey,value)
      else localStorage.removeItem(addressKey)
    }catch{setStatus('Save failed. Export your draft.')}
  }
  const changed=useRef(initial!==original)
  const [plugins]=useState(()=>makePlugins(original,page))
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(notice)
  async function commit(){
    const markdown=editor.current.getMarkdown()
    const fields=creating?newPostFields(markdown,address):{slug,page,body:markdown}
    if(creating){
      if(!fields.title||fields.title.length>160)return setError('第一行请写标题，最多 160 个字符。')
      if(!fields.body.trim())return setError('请在标题下方写正文。')
    }
    if(!page&&address!==slug){
      if(!address)return setError('请填写文章地址。')
      if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(address))return setError('文章地址请使用小写英文、数字和连字符，不能以连字符开头。')
      if(!creating){
        fields.nextSlug=address
        if(!changed.current)fields.body=original
      }
    }
    const message=fields.nextSlug?'将文章地址从 '+slug+' 改为 '+address+' 并提交到 GitHub？旧地址会自动跳转。':'将'+(page?'页面':'文章')+'公开提交到 66CF/blog 并触发部署？'
    if(!window.confirm(message))return
    setBusy(true)
    try{
      const result=await api('commit',{action:creating?'create':'update',...fields,sha:session.sha})
      try {localStorage.removeItem(key);localStorage.removeItem(addressKey)} catch {}
      if(!page)history.replaceState(null,'','/editor/?edit='+encodeURIComponent(result.slug||fields.slug))
      committed({...session,slug:fields.slug,...result})
    }catch(e){setError(e.message);setBusy(false)}
  }
  async function logout(){
    try {await api('logout',{});location.reload()}catch(e){setError(e.message)}
  }
  const editor = useRef(null)
  const [status,setStatus] = useState(initial===original?'':'Draft restored')
  function save(text,initialNormalize){
    if(initialNormalize) return
    changed.current=true
    try { localStorage.setItem(key,text); setStatus(page?'Saved locally':'') }
    catch { setStatus('Save failed. Export your draft.') }
  }
  function download(){
    const markdown=editor.current.getMarkdown()
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([meta,markdown,'\n'],{type:'text/markdown'}))
    a.download=(page||address||slug||'draft')+'.md'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  return <>
    <link rel="stylesheet" href="/fonts/huiwen-mincho/result.css"/>
    {createPortal(<>
      <a className="nav-link" href="/editor/?new" aria-current={creating?'page':undefined}
        onClick={creating?event=>event.preventDefault():undefined}>new post</a>
      {!local&&<AccountButton login={session.login} onClick={logout} disabled={busy}/>}
    </>,document.querySelector('#account'))}
    <header className="editor-actions">
      {page&&<span>{page}.md</span>}
      {!page?<label className="post-address">
        /?post=<input aria-label="Post address" placeholder="my-first-post" spellCheck={false}
          autoCapitalize="none" maxLength={64} disabled={busy} value={address} required
          onChange={e=>changeAddress(e.target.value.toLowerCase())}/>
      </label>:<span className="window-title" role="status">{status}</span>}
      <button onClick={download}>Export .md</button>
      {!local&&<>
        {!page&&!creating&&<button disabled={busy} onClick={remove}>Delete post</button>}
        <button disabled={busy} onClick={commit}>{busy?'Committing…':'Commit to GitHub'}</button>
      </>}
    </header>
      {!page&&status&&<p role="status">{status}</p>}
      {error && <p role="alert">{error} <a href="/api/login">重新登录</a></p>}
      {session?.url && <p><a href={session.url} target="_blank" rel="noreferrer">已提交到 GitHub ↗</a> · 等待部署</p>}
      {page&&['home','blog'].includes(page.replace(/^\d+-/,''))&&<p>文章列表在构建时自动生成，无需手动维护。</p>}
      <div inert={busy}>
      <MDXEditor placeholder={creating?'第一行写标题，下一行开始正文':''} toMarkdownOptions={markdownOptions} contentEditableClassName="content-text post-content" ref={editor} markdown={initial} onChange={save} plugins={plugins}/>
    </div>
  </>
}
const root=createRoot(document.querySelector('#root'))
function render(session,notice=''){
  root.render(<App key={(session.slug||session.page||'new')+':'+(session.sha||'local')} session={session} notice={notice} committed={render}/>)
}
async function start(){
  const params=new URLSearchParams(location.search)
  const edit=params.get('edit')
  const page=params.get('page')
  if(page&&!/^[a-z0-9][a-z0-9-]*$/.test(page))return location.replace('/')
  if(local){
    if(params.has('new'))return render({})
    if(page){
      const response=await fetch('/page-source/'+page+'.md')
      if(!response.ok)throw new Error('页面不存在')
      return render({page,sha:'preview',markdown:await response.text()})
    }
    const posts=await fetch('/posts.json').then(r=>r.json())
    const post=posts.find(p=>p.slug===edit)
    if(post)return render({slug:edit,sha:'preview',markdown:post.header+post.body})
  }else{
    const user=await api('session').catch(()=>null)
    if(user?.owner){
      if(params.has('new'))return render(user)
      if(page)return render({...await api('session?edit=1&page='+page),page})
      if(edit)return render({...await api('session?edit=1&post='+encodeURIComponent(edit)),slug:edit})
    }
  }
  location.replace('/')
}
start().catch(()=>root.render(<p role="alert">暂时无法加载编辑内容，请刷新重试。<a href="/">返回</a></p>))
