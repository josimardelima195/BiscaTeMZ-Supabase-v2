"use client";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {passwordOK,passHint} from "@/lib/registration";
import {browserSupabase} from "@/lib/supabase";

export default function Renewal(){
 const path=usePathname();
 const [onPayment,setOnPayment]=useState(false)
 useEffect(()=>{
   const sync=()=>setOnPayment(path==="/conta"&&location.hash==="#assinatura")
   sync()
   window.addEventListener("hashchange",sync)
   return ()=>window.removeEventListener("hashchange",sync)
 },[path])
 const [reset,setReset]=useState(false),[note,setNote]=useState(""),[saving,setSaving]=useState(false);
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
   const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY")setReset(true);void refresh(session?.access_token)});
   const sync=()=>{void db.auth.getSession().then(r=>refresh(r.data.session?.access_token))};
   const tick=setInterval(()=>setNow(Date.now()),30000);
   window.addEventListener("focus",sync);
   return ()=>{version++;subscription.unsubscribe();clearInterval(tick);window.removeEventListener("focus",sync)};
 },[path]);
 if(reset)return <div className="dj-reset"><form className="dj-info" onSubmit={async e=>{
   e.preventDefault();
   const form=new FormData(e.currentTarget),password=String(form.get("pass"));
   if(!passwordOK(password)){setNote(passHint);return}
   if(password!==form.get("again")){setNote("As palavras-passe não coincidem.");return}
   setSaving(true);
   try{
    const {error}=await browserSupabase().auth.updateUser({password});
    if(error){setNote("Não foi possível alterar. Use uma senha diferente ou peça outro link.");return}
    setReset(false);window.location.replace(path.startsWith("/admin")?"/admin":"/conta");
   }catch{setNote("Verifique a ligação e tente novamente.")}finally{setSaving(false)}
 }}><h2>Nova palavra-passe</h2><p>{passHint}</p>
 <input type="password" name="pass" autoComplete="new-password" placeholder="Nova palavra-passe" required/>
 <input type="password" name="again" autoComplete="new-password" placeholder="Repetir palavra-passe" required/>
 {note&&<p role="alert">{note}</p>}<button className="primary" disabled={saving}>Guardar palavra-passe</button>
 <button type="button" onClick={()=>setReset(false)}>Cancelar</button></form></div>;
 const sub=plan?.subscription;
 if(plan?.preview&&(plan.testDone||now>=Date.parse(sub?.grace_ends_at)))return null;
 if(!sub||sub.admin_suspended||path.startsWith("/admin"))return null;
 const expiry=sub.current_period_end||sub.trial_ends_at;
 const days=Math.ceil((Date.parse(expiry)-now)/86400000);
 const key=sub.provider_id+expiry+days;
 const pending=plan.pending;
 const trial=sub.status==="trial"
 const urgent=days<=0||days<=3&&!pending
 const due=days<=0&&!pending
 const remaining=days===1?"1 dia":days+" dias"
 const date=new Date(expiry).toLocaleDateString("pt-MZ",{day:"numeric",month:"long",timeZone:"Africa/Maputo"})
 const account=path==="/conta";
 if(account&&(onPayment||!urgent))return null;
 if(!urgent&&path!=="/")return null;
 const link=account?"#assinatura":"/conta#assinatura";
 if(urgent&&hidden!==key)return <aside className={"dj-reminder"+(due?" payment-due":"")} role="alert">
 <button aria-label="Fechar aviso" onClick={()=>setHidden(key)}>×</button>
 {plan.preview&&<small>SIMULAÇÃO · SEM COBRANÇA</small>}<b style={{display:"block"}}>{pending?"Comprovativo em análise":due?"Mensalidade vencida":(trial?"Primeira mensalidade":"Renovação")+" em "+remaining}</b>
 <p>{pending?"A administração ainda não confirmou o pagamento. Não pague novamente.":plan.preview?"Tem 3 dias após o vencimento para pagar. Sem confirmação, o perfil ficará suspenso e deixará de receber pedidos.":due?"A mensalidade venceu a "+date+". Consulte os dados de pagamento e envie o comprovativo.":trial?"Os 30 dias grátis terminam a "+date+". Só precisa de pagar a partir dessa data.":"Renove até "+date+" para continuar a receber pedidos."}</p>
 <a href={link} onClick={()=>setHidden(key)}>{plan.preview?pending?"Ver teste":"Testar pagamento":"Ver mensalidade"} →</a></aside>;
 return account?null:<a className={"dj-float"+(due?" payment-due":"")} href={link}>{pending?"Ver comprovativo":due?"Mensalidade vencida":trial?"Grátis · "+remaining+(days===1?" restante":" restantes"):"Mensalidade"} ↗</a>
}
