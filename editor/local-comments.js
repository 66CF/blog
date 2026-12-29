// Only the local Eleventy preview uses this adapter. No network writes.
export function localComments(slug,{action,id,body}){
  const key='qty:preview:comments:'+slug
  const comments=JSON.parse(localStorage.getItem(key)||'[]')
  if(action==='list')return {comments}
  const thread=comments.find(c=>c.id===id||c.replies.some(r=>r.id===id))
  if(action==='comment'){
    const comment={id:crypto.randomUUID(),author:{login:'qty'},createdAt:new Date().toISOString(),
      reactions:{totalCount:0,viewerHasReacted:false},body,replies:[]}
    if(thread)thread.replies.push(comment)
    else comments.push(comment)
  }else if(thread){
    const list=thread.id===id?comments:thread.replies
    const i=list.findIndex(c=>c.id===id)
    if(action==='delete')list.splice(i,1)
    else list[i].reactions={viewerHasReacted:action==='like',totalCount:Number(action==='like')}
  }
  localStorage.setItem(key,JSON.stringify(comments))
}
