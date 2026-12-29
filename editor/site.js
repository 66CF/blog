import {createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {Sun,Moon} from 'lucide-react'

// Magic UI Animated Theme Toggler, adapted to the blog's shared theme.
function toggleTheme(event){
  const root=document.documentElement
  if(root.hasAttribute('data-theme-transition'))return
  const change=()=>{
    const dark=!root.classList.contains('dark-mode')
    applyTheme(dark)
    localStorage.setItem('qty-theme',dark?'dark':'light')
  }
  if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){
    return change()
  }
  const {left,top,width,height}=event.currentTarget.getBoundingClientRect()
  const x=(left+width/2)/innerWidth*100
  const y=(top+height/2)/innerHeight*100
  root.style.setProperty('--theme-center',x+'% '+y+'%')
  root.dataset.themeTransition=''
  const cleanup=()=>{
    delete root.dataset.themeTransition
    root.style.removeProperty('--theme-center')
  }
  try{
    const transition=document.startViewTransition(()=>flushSync(change))
    transition.finished.then(cleanup,cleanup)
  }catch{
    cleanup()
    change()
  }
}

const toggleRoot=createRoot(document.querySelector('#theme-switch'))
function applyTheme(dark){
  document.documentElement.classList.toggle('dark-mode',dark)
  toggleRoot.render(createElement('button',{
    id:'dark-mode-toggle',type:'button',title:dark?'Switch to light mode':'Switch to dark mode',
    'aria-label':'Dark mode','aria-pressed':dark,onClick:toggleTheme
  },createElement(dark?Sun:Moon,{'aria-hidden':true})))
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
