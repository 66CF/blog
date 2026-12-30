import { EncryptJWT, jwtDecrypt } from 'jose'
import { randomBytes, createHash } from 'node:crypto'

const origin = 'https://www.qty.lat'
const callback = origin + '/api/callback'
import {fail,createThread,discussion,guestToken} from './discussions.js'
import {parse,serialize,slugPattern} from './posts.js'
import {readRedirects,renamePost} from './rename.js'
import {stripEmptyFrontmatter} from '../editor/post-body.js'
const identity={name:'66CF',email:'72987740+66CF@users.noreply.github.com'}
const base='/repos/66CF/blog/contents/'
const { GH_CLIENT_ID, GH_CLIENT_SECRET, SESSION_KEY } = process.env
const key = Buffer.from(SESSION_KEY || '', 'hex')
const random = () => randomBytes(32).toString('base64url')


async function cookie(res, name, data, ttl) {
  const value = ttl ? await new EncryptJWT(data)
    .setProtectedHeader({alg:'dir',enc:'A256GCM'})
    .setAudience(name).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+ttl)
    .encrypt(key) : ''
  res.appendHeader('Set-Cookie',`__Host-${name}=${value}; Path=/; Max-Age=${ttl}; Secure; HttpOnly; SameSite=Lax`)
}
async function read(req,name) {
  try {
    const value = req.cookies['__Host-'+name]
    return (await jwtDecrypt(value,key,{audience:name})).payload
  } catch { return null }
}
async function github(token,path,body,method=body?'PUT':'GET') {
  const credit=method==='PUT'||method==='DELETE'||path.endsWith('/git/commits')
  const response = await fetch('https://api.github.com'+path,{
    method,
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:body && JSON.stringify(credit?{...body,author:identity,committer:identity}:body),signal:AbortSignal.timeout(9000),redirect:'error'
  })
  if(response.status===401) fail(401,'登录已过期，请重新登录')
  if(response.status===404)fail(404,'找不到文章')
  if([409,422].includes(response.status)) fail(409,'远端已更新，请导出草稿后刷新核对')
  if(!response.ok) fail(403,'无法访问仓库，请检查 GitHub App 安装和权限')
  return response.json()
}
export function endpoint(action) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    try {
      if(req.method!==(['commit','logout','comments'].includes(action)?'POST':'GET')) fail(405,'请求方法错误')
      if(req.method==='POST' && (req.headers.origin!==origin || req.headers['content-type']!=='application/json')) fail(403,'请求来源错误')
      if(action==='logout'){
        await cookie(res,'writer',{},0)
        return res.json({ok:true})
      }
      if(['session','commit'].includes(action) && !req.cookies?.['__Host-writer']) fail(401,'请先登录')
      if(!GH_CLIENT_ID || !GH_CLIENT_SECRET || key.length!==32) fail(503,'GitHub 登录尚未配置')
      if(action==='login'){
        const state=random(),verifier=random()
        const post=String(req.query?.post||'')
        await cookie(res,'login',{state,verifier,post:slugPattern.test(post)?post:''},600)
        const params=new URLSearchParams({state,client_id:GH_CLIENT_ID,redirect_uri:callback,
          code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'})
        return res.redirect(302,'https://github.com/login/oauth/authorize?'+params)
      }
      if(action==='callback'){
        const flow=await read(req,'login')
        await cookie(res,'login',{},0)
        if(!flow || req.query.state!==flow.state || typeof req.query.code!=='string') fail(400,'授权无效，请返回首页重新登录')
        const response=await fetch('https://github.com/login/oauth/access_token',{
          method:'POST',headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000),
          body:new URLSearchParams({client_id:GH_CLIENT_ID,client_secret:GH_CLIENT_SECRET,code:req.query.code,
            code_verifier:flow.verifier,redirect_uri:callback})
        })
        const {access_token:token,expires_in}=await response.json()
        if(!token) fail(401,'授权失败，请重新登录')
        await github(token,'/user')
        await cookie(res,'writer',{token},Math.min(expires_in||28800,28800))
        return res.redirect(302,flow.post?'/?post='+encodeURIComponent(flow.post):'/')
      }
      const session=await read(req,'writer')
      const input=req.body||{}
      const slug=input.slug??req.query?.post??'baichuan'
      if(typeof slug!=='string'||!slugPattern.test(slug))fail(400,'无效文章地址')
      const page=action==='session'?req.query?.page:action==='commit'?input.page:undefined
      if(page!==undefined){
        if(typeof page!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(page))fail(400,'无效页面地址')
        if(action==='commit'&&input.action!=='update')fail(400,'仅支持更新已有页面')
      }
      const file=base+(page?'content/pages/'+page:'editor/'+encodeURIComponent(slug))+'.md'
      const listing=action==='comments'&&input.action==='list'
      if(!session&&!listing)fail(401,'请先登录')
      const token=session?.token||await guestToken()
      const user=listing?null:await github(token,'/user')
      const owner=user?.id===72987740
      if(action==='session'&&!req.query?.edit)return res.json({login:user.login,owner})
      if(action!=='comments'&&!owner)fail(403,'仅限博客作者操作')
      const request=(...args)=>github(token,...args)
      const {nextSlug}=input
      if(nextSlug!==undefined&&(action!=='commit'||input.action!=='update'||page||!input.slug||
        typeof nextSlug!=='string'||!slugPattern.test(nextSlug)))fail(400,'无效文章地址')
      const body=action==='commit'&&typeof input.body==='string'?stripEmptyFrontmatter(input.body):input.body
      if(action==='commit'&&input.action==='create'){
        if(!input.slug)fail(400,'请填写文章地址')
        const {title}=input
        if(typeof title!=='string'||!title.trim()||title.length>160||typeof body!=='string'||!body.trim()||Buffer.byteLength(body)>300000)fail(400,'请检查标题与正文')
        try{await github(token,file+'?ref=main');fail(409,'文章地址已存在，请换一个地址')}catch(e){if(e.status!==404)throw e}
        if((await readRedirects(request)).has(slug))fail(409,'此地址已用于旧文章跳转')
        const number=await createThread(token,slug,title.trim())
        const markdown=serialize({title:title.trim(),date:new Date().toISOString().slice(0,10),discussion:number},body)
        const result=await github(token,file,{message:'新增文章 '+slug,branch:'main',content:Buffer.from(markdown).toString('base64')})
        return res.json({sha:result.content.sha,url:result.commit.html_url,markdown})
      }
      const current=await github(token,file+'?ref=main')
      const markdown=Buffer.from(current.content,'base64').toString()
      const {meta,header}=page?{header:''}:parse(markdown)
      if(action==='comments')return res.json(await discussion(token,meta.discussion,input,owner))
      if(action==='session')return res.json({login:user.login,owner,markdown,sha:current.sha})
      const {sha}=input
      if(!sha||sha!==current.sha)fail(409,'远端已更新，请导出草稿后刷新核对')
      if(input.action==='delete'){
        const result=await github(token,file,{message:'删除文章 '+slug,branch:'main',sha},'DELETE')
        return res.json({url:result.commit.html_url})
      }
      if(typeof body!=='string'||!body.trim()||Buffer.byteLength(body)>300000)fail(400,'请检查正文')
      const content=header+body.trimEnd()+'\n'
      if(nextSlug&&nextSlug!==slug){
        return res.json(await renamePost(request,{slug,nextSlug,sha,discussion:meta.discussion,markdown:content}))
      }
      if(content===markdown)fail(400,'正文没有变化')
      const result=await github(token,file,{message:page?'更新页面 '+page:'更新文章 '+slug,branch:'main',sha,
        content:Buffer.from(content).toString('base64')})
      return res.json({sha:result.content.sha,url:result.commit.html_url,markdown:content})
    } catch(error) {
      return res.status(error.status||502).json({error:error.status?error.message:'连接 GitHub 失败，请稍后重试'})
    }
  }
}
