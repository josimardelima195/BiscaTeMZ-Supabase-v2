"use client"
import {useEffect,useState,useRef} from "react"
import {browserSupabase} from "@/lib/supabase"
const key="dj-return"
type Attempt={id:string,name:string,via:string,time:number,owner:string}
export default function ContactReturn(){
 const [item,show]=useState<Attempt|null>(null),[stars,rate]=useState(0),[note,tell]=useState(""),[busy,setBusy]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   let owner="",away=false
   const db=browserSupabase()
   const {data}=db.auth.onAuthStateChange((event,s)=>{
     owner=s?.user.id||""
     if(event==="SIGNED_OUT"){sessionStorage.removeItem(key);show(null)}
   })
   function remember(id:string,name:string,via:string){
     if(!id||id===owner)return
     sessionStorage.setItem(key,JSON.stringify({id,name,via,time:Date.now(),owner}))
   }
   function click(e:MouseEvent){
     const a=(e.target as Element)?.closest("a")
     const area=a?.closest<HTMLElement>("[data-contact]")
     if(!area||!a)return
     const via=a.protocol==="tel:"?"ligação":a.protocol==="sms:"?"SMS":a.hostname==="wa.me"?"WhatsApp":a.search.includes("provider=")?"pedido":""
     if(via)remember(area.dataset.contact!,area.dataset.name||"este perfil",via)
   }
   function request(e:Event){const {id,name}=(e as CustomEvent).detail;remember(id,name,"pedido")}
   async function check(first=false){
     if(document.hidden||location.pathname.startsWith("/admin"))return
     const raw=sessionStorage.getItem(key)
     if(!raw)return
     const x:Attempt=JSON.parse(raw)
     if(first&&x.via==="pedido"&&new URLSearchParams(location.search).get("provider")===x.id)return
     const session=(await db.auth.getSession()).data.session
     if(sessionStorage.getItem(key)!==raw)return
     sessionStorage.removeItem(key)
     if(Date.now()-x.time>86400000||x.id===session?.user.id||x.owner&&x.owner!==session?.user.id)return
     rate(0);tell("");show(x)
   }
   const leave=()=>{away=true}
   const back=()=>{if(away&&!document.hidden){away=false;void check()}}
   const visibility=()=>document.hidden?leave():back()
   const pages=(e:PageTransitionEvent)=>{if(e.persisted)void check()}
   void check(true)
   document.addEventListener("click",click,true)
   document.addEventListener("visibilitychange",visibility)
   window.addEventListener("dj-request",request)
   window.addEventListener("blur",leave)
   window.addEventListener("focus",back)
   window.addEventListener("pageshow",pages)
   return ()=>{data.subscription.unsubscribe();document.removeEventListener("click",click,true);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("dj-request",request);window.removeEventListener("blur",leave);window.removeEventListener("focus",back);window.removeEventListener("pageshow",pages)}
 },[])
 useEffect(()=>{if(item)dialog.current?.showModal()},[item])
 if(!item)return null
 async function save(){
   if(!item)return
   setBusy(true)
   try{
    const token=(await browserSupabase().auth.getSession()).data.session?.access_token
    if(!token){tell("Entre na sua conta para publicar uma avaliação.");return}
    const r=await fetch("/api/providers/"+item.id,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({rating:stars})})
    tell(r.ok?"Obrigado pela sua avaliação!":(await r.json()).error)
    if(r.ok)rate(0)
   }catch{tell("Verifique a ligação e tente novamente.")}finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="contact-return" aria-labelledby="contact-title" onClose={()=>show(null)}>
 <button className="dismiss" aria-label="Fechar" onClick={()=>show(null)}>×</button>
 <small className="eyebrow">{item.via.toUpperCase()}</small>
 <h2 id="contact-title">Como foi o contacto com {item.name}?</h2>
 <p>Conseguiu falar com quem procurava?</p>
 <div className="contact-stars">{[1,2,3,4,5].map(n=><button key={n} aria-label={n+" estrelas"} aria-pressed={stars===n} onClick={()=>rate(n)} style={{color:n<=stars?"#ba7400":"#aec3bb"}}>★</button>)}</div>
 {stars>0&&<button className="primary" disabled={busy} onClick={save}>Enviar avaliação · {stars}/5</button>}
 <p role="status">{note}</p>
 <a href="/#prestadores" onClick={()=>show(null)}>Continuar a procurar prestadores →</a>
 <button onClick={()=>show(null)}>Não, obrigado</button>
 </dialog>
}
