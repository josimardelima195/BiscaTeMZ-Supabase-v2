"use client";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {browserSupabase} from "@/lib/supabase";

export default function Renewal(){
 const path=usePathname();
 const [plan,setPlan]=useState<any>(null),[hidden,setHidden]=useState(""),[now,setNow]=useState(Date.now);
 useEffect(()=>{
   const db=browserSupabase();
   let version=0;
   async function refresh(token?:string){
     const current=++version;
     if(!token){setPlan(null);setHidden("");return}
     try{
       const res=await fetch("/api/subscriptions/me?summary=1",{headers:{Authorization:"Bearer "+token}});
       const result=res.ok?await res.json():null;
       if(version===current){setPlan(result);setNow(Date.now())}
     }catch{}
   }
   const {data:{subscription}}=db.auth.onAuthStateChange((_,session)=>{void refresh(session?.access_token)});
   const sync=()=>{void db.auth.getSession().then(r=>refresh(r.data.session?.access_token))};
   const tick=setInterval(()=>setNow(Date.now()),30000);
   window.addEventListener("focus",sync);
   return ()=>{version++;subscription.unsubscribe();clearInterval(tick);window.removeEventListener("focus",sync)};
 },[path]);
 const sub=plan?.subscription;
 if(!sub||sub.admin_suspended||path.startsWith("/admin"))return null;
 const expiry=sub.current_period_end||sub.trial_ends_at;
 const days=Math.ceil((Date.parse(expiry)-now)/86400000);
 const key=sub.provider_id+expiry+days;
 const pending=plan.pending;
 const urgent=days<=3&&!pending;
 const account=path==="/conta";
 if(account&&!urgent)return null;
 if(!urgent&&path!=="/")return null;
 const link=account?"#assinatura":"/conta#assinatura";
 if(urgent&&hidden!==key)return <aside className="dj-reminder" role="alert">
 <button aria-label="Fechar aviso" onClick={()=>setHidden(key)}>×</button>
 <b>{days>0?(days===1?"Falta 1 dia":"Faltam "+days+" dias")+" para renovar":"A mensalidade venceu"}</b>
 <p>{sub.status==="trial"&&days>0?"O seu período gratuito está a terminar. ":""}Renove para manter o perfil visível e receber pedidos.</p>
 <a href={link} onClick={()=>setHidden(key)}>Ver mensalidade e renovar →</a></aside>;
 return account?null:<a className="dj-float" href={link}>{pending?"Ver comprovativo":"Mensalidade"} ↗</a>
}
