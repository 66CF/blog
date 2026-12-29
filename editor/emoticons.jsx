import React,{useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {catalogUrl,parsePacks,searchEmoticons} from './emoticons.js'

let catalog
function loadPacks(){
  if(!catalog)catalog=fetch(catalogUrl,{signal:AbortSignal.timeout(15000),referrerPolicy:'no-referrer'})
    .then(response=>{
      if(!response.ok)throw Error()
      return response.json()
    }).then(parsePacks).catch(error=>{catalog=null;throw error})
  return catalog
}

// Textarea selections have no DOM Range. Mirror line wrapping to locate the caret.
function caretRect(field){
  if(!(field instanceof HTMLTextAreaElement)){
    const selection=window.getSelection()
    if(!selection.rangeCount||!field.contains(selection.anchorNode))return null
    return selection.getRangeAt(0).getBoundingClientRect()
  }
  const box=field.getBoundingClientRect()
  const style=getComputedStyle(field)
  const mirror=document.createElement('div')
  Object.assign(mirror.style,{
    position:'fixed',visibility:'hidden',whiteSpace:'pre-wrap',overflowWrap:'break-word',
    font:style.font,lineHeight:style.lineHeight,padding:style.padding,width:field.clientWidth+'px',
    top:box.top+field.clientTop-field.scrollTop+'px',left:box.left+field.clientLeft+'px'
  })
  mirror.textContent=field.value.slice(0,field.selectionStart)
  const marker=document.createElement('span')
  marker.textContent=field.value.slice(field.selectionStart)||'\u200b'
  mirror.append(marker)
  document.body.append(mirror)
  const rect=marker.getClientRects()[0]
  mirror.remove()
  return rect
}

export function EmoticonSuggestions({field,match,onPick,onClose}){
  const id=useId()
  const menu=useRef(null)
  const [packs,setPacks]=useState([])
  const [failed,setFailed]=useState(false)
  const [active,setActive]=useState(0)
  const [limit,setLimit]=useState(24)
  const results=useMemo(()=>searchEmoticons(packs,match.query),[packs,match.query])

  function load(){
    setFailed(false)
    loadPacks().then(setPacks,()=>setFailed(true))
  }
  useEffect(load,[])
  useLayoutEffect(()=>{
    setActive(0)
    setLimit(24)
    menu.current.scrollTop=0
  },[match.query])

  useLayoutEffect(()=>{
    const list=menu.current
    function place(){
      const rect=caretRect(field)
      if(!rect)return
      const viewport=window.visualViewport
      const top=viewport?.offsetTop||0
      const bottom=top+(viewport?.height||innerHeight)
      const below=bottom-rect.bottom-12
      const above=rect.top-top-12
      const up=below<Math.min(155,list.scrollHeight)&&above>below
      list.style.maxHeight=Math.max(48,Math.min(240,up?above:below))+'px'
      list.style.left=Math.max(6,Math.min(rect.left,innerWidth-list.offsetWidth-6))+'px'
      list.style.top=(up?rect.top-list.offsetHeight-5:rect.bottom+5)+'px'
    }
    function scroll(e){
      if(e.target!==list)place()
    }
    place()
    window.addEventListener('scroll',scroll,true)
    window.addEventListener('resize',place)
    window.visualViewport?.addEventListener('resize',place)
    return ()=>{
      window.removeEventListener('scroll',scroll,true)
      window.removeEventListener('resize',place)
      window.visualViewport?.removeEventListener('resize',place)
    }
  },[field,match,results,failed])

  useLayoutEffect(()=>{
    const item=menu.current.children[active]
    if(!results.length||!item)return
    item.scrollIntoView({block:'nearest'})
    field.setAttribute('aria-activedescendant',item.id)
    return ()=>field.removeAttribute('aria-activedescendant')
  },[field,active,results])

  useLayoutEffect(()=>{
    function keydown(event){
      if(event.isComposing||event.keyCode===229)return
      const key=event.key
      if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey){
        if(key.startsWith('Arrow')||key==='a')onClose()
        return
      }
      if(key==='Escape')onClose()
      else if(key==='ArrowLeft'||key==='ArrowRight'||key==='Home'||key==='End')return onClose()
      else if(!results.length)return
      else if(key==='ArrowDown'||key==='ArrowUp'){
        const next=Math.max(0,Math.min(results.length-1,active+(key==='ArrowDown'?1:-1)))
        setLimit(n=>Math.max(n,next+1))
        setActive(next)
      }else if(key==='Enter'||key==='Tab'){
        // Allow a normal line break after a colon at the end of a sentence.
        if(key==='Enter'&&match.start&&!match.query&&!active)return onClose()
        onPick(results[active])
      }
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    field.setAttribute('aria-controls',id)
    field.addEventListener('keydown',keydown,true)
    field.addEventListener('blur',onClose)
    field.addEventListener('pointerdown',onClose)
    return ()=>{
      field.removeAttribute('aria-controls')
      field.removeEventListener('keydown',keydown,true)
      field.removeEventListener('blur',onClose)
      field.removeEventListener('pointerdown',onClose)
    }
  },[field,id,results,active,match,onClose,onPick])

  return createPortal(<div ref={menu} id={id} role="listbox" aria-label="匹配的表情" className="emoticon-suggestions"
    onMouseDown={e=>e.preventDefault()} onScroll={e=>{
      const el=e.currentTarget
      if(el.scrollHeight-el.scrollTop-el.clientHeight<80&&limit<results.length)setLimit(limit+24)
    }}>
    {failed?<button type="button" onClick={load}>表情加载失败，点击重试</button>:
      !packs.length?<div role="status">加载表情…</div>:
      !results.length?<div role="status">没有匹配的表情</div>:
      results.slice(0,limit).map((image,i)=>
        <button key={image.src} id={id+'-'+i} type="button" role="option" aria-selected={active===i}
          tabIndex={-1} title={image.altText} onClick={()=>onPick(image)}>
          <img src={image.src} alt="" loading="lazy" referrerPolicy="no-referrer"/>
          <span>{image.label}</span><small>{image.pack}</small>
        </button>)}
  </div>,document.body)
}
