const theme=document.documentElement.classList
theme.toggle('dark-mode',localStorage.getItem('qty-theme')==='dark')
document.querySelector('#dark-mode-toggle').onclick=()=>{
  localStorage.setItem('qty-theme',theme.toggle('dark-mode')?'dark':'light')
}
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
