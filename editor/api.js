export const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
export async function api(path,data){
  const response=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!response.headers.get('content-type')?.includes('application/json')) throw Error('请在部署站点登录')
  const result=await response.json()
  if(!response.ok) throw Object.assign(Error(result.error),{status:response.status})
  return result
}
