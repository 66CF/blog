import {createPrivateKey} from 'node:crypto'
import {SignJWT} from 'jose'

const repoId='R_kgDOWmghoA'
const api='https://api.github.com'
const options={headers:{'Content-Type':'application/json',Accept:'application/vnd.github+json'}}
let guest

export function fail(status,message){throw Object.assign(new Error(message),{status})}

// Guests only need an installation token limited to reading articles and discussions.
export async function guestToken(){
  if(guest?.expires>Date.now())return guest.token
  if(!process.env.GH_APP_PEM)fail(503,'暂时无法读取评论，请稍后再试')
  const jwt=await new SignJWT({}).setProtectedHeader({alg:'RS256'})
    .setIssuer(process.env.GH_CLIENT_ID).setIssuedAt(Math.floor(Date.now()/1000)-60)
    .setExpirationTime('5m').sign(createPrivateKey(process.env.GH_APP_PEM.replaceAll('\\n','\n')))
  const res=await fetch(api+'/app/installations/198985424/access_tokens',{
    method:'POST',headers:{...options.headers,Authorization:'Bearer '+jwt},
    body:JSON.stringify({repositories:['blog'],permissions:{discussions:'read',contents:'read'}})
  })
  if(!res.ok)fail(502,'评论暂时不可用')
  const {token,expires_at}=await res.json()
  guest={token,expires:Date.parse(expires_at)-60000}
  return token
}

async function graphql(token,query,variables){
  const response=await fetch(api+'/graphql',{method:'POST',signal:AbortSignal.timeout(10000),
    headers:{...options.headers,Authorization:'Bearer '+token},body:JSON.stringify({query,variables})})
  if(response.status===401) fail(401,'登录已过期，请重新登录')
  const {data,errors}=await response.json()
  if(!response.ok||errors?.length) fail(403,'GitHub 未完成请求，请检查讨论权限或稍后重试')
  return data
}
export async function createThread(token,slug,title){
  const data=await graphql(token,`{repository(owner:"66CF",name:"blog"){
    discussionCategories(first:50){nodes{id slug isAnswerable}}
  }}`)
  const categories=data.repository.discussionCategories.nodes
  const category=categories.find(c=>c.slug==='announcements')||categories.find(c=>c.slug==='general')
  if(!category)fail(503,'请先启用 GitHub Discussions')
  const result=await graphql(token,`mutation($input:CreateDiscussionInput!){
    createDiscussion(input:$input){discussion{number}}
  }`,{input:{repositoryId:repoId,categoryId:category.id,title,
    body:'[阅读文章](https://blog-eleventy-eight.vercel.app/?post='+slug+')'}})
  return result.createDiscussion.discussion.number
}

const fields='id body createdAt url author{login avatarUrl} isMinimized reactions(content:THUMBS_UP){totalCount viewerHasReacted}'
function visible(c){
  if(c.isMinimized)return {id:c.id,isMinimized:true}
  return c
}
export async function discussion(token,number,operation,owner){
  const {action,body,id,cursor}=operation
  if(!Number.isSafeInteger(number)||number<1)fail(400,'该文章尚未关联讨论')
  if(action==='list'){
    const {repository}=await graphql(token,`query($n:Int!,$after:String){
      repository(owner:"66CF",name:"blog"){discussion(number:$n){url comments(first:20,after:$after){
        pageInfo{endCursor hasNextPage} nodes{${fields} replies(first:20){totalCount nodes{${fields}}}}
      }}}
    }`,{n:number,after:cursor||null})
    const d=repository.discussion
    if(!d)fail(404,'未找到讨论')
    return {url:d.url,...d.comments.pageInfo,comments:d.comments.nodes.map(c=>({
      ...visible(c),total:c.replies.totalCount,replies:c.replies.nodes.map(visible)
    }))}
  }
  if(action==='delete'&&!owner)fail(403,'仅作者可以管理评论')
  const {repository,node}=await graphql(token,`query($n:Int!,$id:ID!,$check:Boolean!){
    repository(owner:"66CF",name:"blog"){discussion(number:$n){id}}
    node(id:$id) @include(if:$check){...on DiscussionComment{discussion{id} replyTo{id} isMinimized}}
  }`,{n:number,id:id||repoId,check:!!id})
  const discussionId=repository.discussion?.id
  if(!discussionId || (id&&node?.discussion?.id!==discussionId))fail(400,'评论与文章不匹配')
  if(action==='comment'){
    if(typeof body!=='string'||!body.trim()||body.length>8000)fail(400,'评论长度须为 1 至 8000 个字符')
    const input={discussionId,body:body.trim()}
    if(id)input.replyToId=node.replyTo?.id||id
    await graphql(token,'mutation($input:AddDiscussionCommentInput!){addDiscussionComment(input:$input){comment{id}}}',{input})
  }else if(action==='delete'&&id){
    await graphql(token,'mutation($id:ID!){deleteDiscussionComment(input:{id:$id}){clientMutationId}}',{id})
  }else if(['like','unlike'].includes(action)&&id){
    const mutation=action==='like'?'addReaction':'removeReaction'
    await graphql(token,`mutation($id:ID!){${mutation}(input:{subjectId:$id,content:THUMBS_UP}){clientMutationId}}`,{id})
  }else fail(400,'未知操作')
  return {ok:true}
}
