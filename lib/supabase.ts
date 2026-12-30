import { createClient } from "@supabase/supabase-js";

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co").replace(/\/rest\/v1\/?$/, "");
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_placeholder";
const authKey = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
const deadlineKey = authKey + "-remember-until";
const month = 30 * 24 * 60 * 60 * 1000;

function browserStorage(){
 if(typeof window==="undefined")return undefined
 let store:Storage, persistent=false
 try{
  store=window.localStorage
  const probe=deadlineKey+"-probe"
  store.setItem(probe,"1")
  store.removeItem(probe)
  persistent=true
 }catch{
  try{store=window.sessionStorage}catch{return undefined}
 }

 function clear(){
  store.removeItem(authKey)
  store.removeItem(deadlineKey)
  store.removeItem(authKey+"-user")
 }
 // Upgrade a session from the previous tab-only version once, without restoring it after logout.
 if(persistent){
  const legacy=sessionStorage.getItem(authKey)
  const migrated=authKey+"-migrated"
  if(legacy&&!store.getItem(authKey)&&!store.getItem(migrated)){
   store.setItem(deadlineKey,String(Date.now()+month))
   store.setItem(authKey,legacy)
  }
  sessionStorage.removeItem(authKey)
  store.setItem(migrated,"1")
 }
 function expired(){
  return !!store.getItem(authKey)&&!(Number(store.getItem(deadlineKey))>Date.now())
 }
 if(expired())clear()
 function check(){
  if(expired()){clear();window.location.reload()}
 }
 window.addEventListener("pageshow",check)
 document.addEventListener("visibilitychange",check)
 window.setInterval(check,60000)

 return {
  getItem(key:string){
   if(key===authKey&&expired()){clear();return null}
   return store.getItem(key)
  },
  setItem(key:string,value:string){
   // Keep the original deadline on automatic token refresh.
   if(key===authKey&&!store.getItem(key))store.setItem(deadlineKey,String(Date.now()+month))
   store.setItem(key,value)
  },
  removeItem(key:string){
   if(key===authKey)clear()
   else store.removeItem(key)
  }
 }
}
const createBrowserClient = () => createClient(url, publishable, { auth: { storageKey:authKey,storage:browserStorage(),persistSession:true,autoRefreshToken:true,detectSessionInUrl:true } });
let shared: ReturnType<typeof createBrowserClient> | undefined;
export const browserSupabase = () => typeof window==="undefined"?createBrowserClient():(shared??=createBrowserClient());
