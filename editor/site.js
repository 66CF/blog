import {createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {Simple} from '@theme-toggles/react'
import '@theme-toggles/react/styles/simple.css'

const toggleRoot=createRoot(document.querySelector('#theme-switch'))
function applyTheme(dark){
  document.documentElement.classList.toggle('dark-mode',dark)
  toggleRoot.render(createElement(Simple,{
    id:'dark-mode-toggle',toggled:dark,title:dark?'切换到浅色模式':'切换到深色模式',
    'aria-label':'深色模式',
    onClick(){
      applyTheme(!dark)
      localStorage.setItem('qty-theme',dark?'light':'dark')
    }
  }))
}
applyTheme(localStorage.getItem('qty-theme')!=='light')
window.addEventListener('storage',event=>{
  if(event.key==='qty-theme'||event.key===null)applyTheme(event.newValue!=='light')
})

const audio=document.querySelector('audio'),file=document.querySelector('input[type=file]')
audio.onclick=()=>{if(!audio.src)file.click()}
document.querySelector('.music-banner').onclick=()=>file.click()
file.onchange=()=>{
  const track=file.files[0]
  if(!track)return
  if(audio.src)URL.revokeObjectURL(audio.src)
  audio.src=URL.createObjectURL(track)
  document.querySelector('.song-title').textContent=track.name
  audio.play()
}
