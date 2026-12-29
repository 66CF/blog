import { EncryptJWT, jwtDecrypt } from 'jose'
import { randomBytes, createHash } from 'node:crypto'

const origin = 'https://blog-eleventy-eight.vercel.app'
const callback = origin + '/api/callback'
const file = '/repos/66CF/blog-eleventy/contents/editor/baichuan.md'
const { GH_CLIENT_ID, GH_CLIENT_SECRET, SESSION_KEY } = process.env
const key = Buffer.from(SESSION_KEY || '', 'hex')
const random = () => randomBytes(32).toString('base64url')
const fail = (status, message) => { throw Object.assign(new Error(message), {status}) }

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
async function github(token,path,body) {
  const response = await fetch('https://api.github.com'+path,{
    method:body?'PUT':'GET',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:body && JSON.stringify(body),signal:AbortSignal.timeout(9000),redirect:'error'
  })
  if(response.status===401) fail(401,'登录已过期，请重新登录')
  if([409,422].includes(response.status)) fail(409,'远端已更新，请导出草稿后刷新核对')
  if(!response.ok) fail(403,'无法访问仓库，请检查 GitHub App 安装和权限')
  return response.json()
}
async function owner(token) {
  const user = await github(token,'/user')
  if(user.id!==72987740) fail(403,'仅限博客作者登录')
  return user.login
}
export function endpoint(action) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    try {
      if(req.method!==(['commit','logout'].includes(action)?'POST':'GET')) fail(405,'请求方法错误')
      if(req.method==='POST' && (req.headers.origin!==origin || req.headers['content-type']!=='application/json')) fail(403,'请求来源错误')
      if(action==='logout'){
        await cookie(res,'writer',{},0)
        return res.json({ok:true})
      }
      if(['session','commit'].includes(action) && !req.cookies?.['__Host-writer']) fail(401,'请先登录')
      if(!GH_CLIENT_ID || !GH_CLIENT_SECRET || key.length!==32) fail(503,'GitHub 登录尚未配置')
      if(action==='login'){
        const state=random(),verifier=random()
        await cookie(res,'login',{state,verifier},600)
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
        await owner(token)
        await cookie(res,'writer',{token},Math.min(expires_in||28800,28800))
        return res.redirect(302,'/')
      }
      const session=await read(req,'writer')
      if(!session) fail(401,'请先登录')
      const login=await owner(session.token)
      const current=await github(session.token,file+'?ref=main')
      const markdown=Buffer.from(current.content,'base64').toString()
      if(action==='session') return res.json({login,markdown,sha:current.sha})
      const {sha,body}=req.body||{}
      if(sha!==current.sha) fail(409,'远端已更新，请导出草稿后刷新核对')
      const meta=markdown.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n\r?\n/)?.[0]
      if(!meta || typeof body!=='string'||!body.trim()||Buffer.byteLength(body)>300000) fail(400,'请检查文章格式和长度')
      const content=meta+body.trimEnd()+'\n'
      if(content===markdown) fail(400,'正文没有变化')
      const result=await github(session.token,file,{message:'更新《赠马宁进京》',branch:'main',sha,
        content:Buffer.from(content).toString('base64')})
      return res.json({sha:result.content.sha,url:result.commit.html_url})
    } catch(error) {
      return res.status(error.status||502).json({error:error.status?error.message:'连接 GitHub 失败，请稍后重试'})
    }
  }
}
