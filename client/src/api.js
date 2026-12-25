const base=import.meta.env.VITE_API_BASE_URL || '/api';
export async function request(path,{token,method='GET',body}={}){
 const response=await fetch(`${base}${path}`,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 if(response.status===204)return null;
 const data=await response.json().catch(()=>null);
 if(!response.ok){const error=new Error(data?.error?.message||'Unable to complete the request. Please try again.');error.status=response.status;throw error;}
 return data;
}
