import {fail} from './discussions.js'

const repo='/repos/66CF/blog'
const redirectsPath='editor/redirects.json'

export async function readRedirects(get,ref='main'){
  const file=await get(repo+'/contents/'+redirectsPath+'?ref='+ref)
  return new Map(Object.entries(JSON.parse(Buffer.from(file.content,'base64').toString())))
}

// Read from one immutable snapshot. Only publish the complete tree if main
// can still fast-forward to our commit, never force a concurrent update away.
export async function renamePost(request,{slug,nextSlug,sha,discussion,markdown}){
  if(!Number.isSafeInteger(discussion)||discussion<1)fail(400,'请先为文章关联 Discussion')
  const head=await request(repo+'/commits/main')
  const readFile=name=>request(repo+'/contents/editor/'+encodeURIComponent(name)+'.md?ref='+head.sha)
  const [source,target,redirects]=await Promise.all([
    readFile(slug),
    readFile(nextSlug).catch(error=>{if(error.status!==404)throw error}),
    readRedirects(request,head.sha)
  ])
  if(source.sha!==sha)fail(409,'文章已更新，请刷新后重试')
  if(target||(redirects.has(nextSlug)&&redirects.get(nextSlug)!==discussion))
    fail(409,'文章地址已被使用，请换一个地址')
  redirects.delete(nextSlug)
  redirects.set(slug,discussion)
  const path='editor/'+nextSlug+'.md'
  const blob={mode:'100644',type:'blob'}
  const article=await request(repo+'/git/blobs',{content:markdown,encoding:'utf-8'},'POST')
  const tree=await request(repo+'/git/trees',{
    base_tree:head.commit.tree.sha,
    tree:[
      {...blob,path:'editor/'+slug+'.md',sha:null},
      {...blob,path,sha:article.sha},
      {...blob,path:redirectsPath,content:JSON.stringify(Object.fromEntries(redirects),null,2)+'\n'}
    ]
  },'POST')
  const commit=await request(repo+'/git/commits',{
    message:'修改文章地址 '+slug+' → '+nextSlug,tree:tree.sha,parents:[head.sha]
  },'POST')
  await request(repo+'/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH')
  return {slug:nextSlug,sha:article.sha,markdown,url:commit.html_url}
}
