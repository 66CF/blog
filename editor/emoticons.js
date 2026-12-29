export const catalogUrl='https://emoticons.hzchu.top/json/artalk_all.json'
export const assetRoot='https://emoticons.assets.hzchu.top/emoticons/'

// Markdown normalizes non-ASCII filenames to percent-encoded URLs.
export function isEmoticon(src){
  if(!src.startsWith(assetRoot))return false
  try{
    return /^[\w-][\w.-]*\/[\w.\u0080-\uffff-]+\.(?:webp|gif|png|apng|svg|tiff)$/u.test(decodeURI(src.slice(assetRoot.length)))
  }catch{return false}
}

export function parsePacks(data){
  const packs=[]
  for(const {name,type,items} of data){
    if(type!=='image'||typeof name!=='string'||!Array.isArray(items))continue
    const images=[]
    for(const {key,val} of items){
      if(typeof key!=='string'||typeof val!=='string'||!isEmoticon(val))continue
      const id=val.slice(assetRoot.length).split('/')[0]
      const label=key.startsWith(id+'_')?key.slice(id.length+1):key
      const altText=(name+' · '+label).replace(/[\[\]\\\r\n]/g,'')
      images.push({src:val,altText,label,pack:name,search:(name+' '+key).toLowerCase()})
    }
    if(images.length)packs.push({name,images})
  }
  if(!packs.length)throw Error('表情列表为空')
  return packs
}

// Only replace the text between the trigger and the current caret.
export function emoticonMatch(text,end){
  const before=text.slice(0,end)
  const match=/[:：]([\p{L}\p{N}_.!?！？-]{0,64})$/u.exec(before)
  if(!match)return null
  const prefix=before.slice(0,match.index)
  if(/[:：\\\d]$|\b(?:https?|ftp|mailto|tel|data|file)$|:\/\/[^\s)]*$/i.test(prefix))return null
  if((prefix.match(/`+/g)||[]).length%2)return null
  return {start:match.index,end,query:match[1].toLowerCase()}
}

export function searchEmoticons(packs,query){
  // Start with a sample from each pack, then let the user scroll through the rest.
  if(!query)return [...packs.map(p=>p.images[0]),...packs.flatMap(p=>p.images.slice(1))]
  const exact=[],prefix=[],other=[]
  for(const pack of packs){
    for(const image of pack.images){
      if(!image.search.includes(query))continue
      const label=image.label.toLowerCase()
      if(label===query)exact.push(image)
      else if(label.startsWith(query))prefix.push(image)
      else other.push(image)
    }
  }
  return [...exact,...prefix,...other]
}
