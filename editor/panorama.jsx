import React,{useEffect,useRef,useState} from 'react'
import 'pannellum/build/pannellum.css'

export function Panorama({src}){
  const container=useRef(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let disposed=false, viewer
    const fallback=()=>{if(!disposed)setFailed(true)}
    import('pannellum/build/pannellum.js').then(()=>{
      if(disposed)return
      viewer=window.pannellum.viewer(container.current,{
        panorama:src,hfov:90,pitch:-20,autoLoad:true,crossOrigin:'anonymous',showControls:true
      })
      viewer.on('error',fallback)
    }).catch(fallback)
    return ()=>{disposed=true;viewer?.destroy()}
  },[src])
  if(failed)return <p>无法载入全景。<a href={src}>查看原图</a></p>
  return <div ref={container} aria-label="360° 全景照片" style={{width:'100%',aspectRatio:'16 / 9'}}/>
}
