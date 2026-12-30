"use client"
import {FormEvent,useEffect,useRef,useState} from "react"
import {browserSupabase} from "@/lib/supabase"
import {registrationErrors,passHint} from "@/lib/registration"

type Props={join:(business:boolean)=>void;close:()=>void;register:boolean;setRegister:(value:boolean)=>void;done:()=>void}

export default function Auth({close,register,setRegister,done,join}:Props){
 const [email,setEmail]=useState(""),[password,setPassword]=useState("")
 const [name,setName]=useState(""),[phone,setPhone]=useState("")
 const [reset,setReset]=useState(false),[show,toggle]=useState(false)
 const [msg,setMsg]=useState(""),[busy,setBusy]=useState(false),[sent,setSent]=useState(false)
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 function change(mode:"login"|"reset"|"register"){
  setMsg("");setPassword("");toggle(false);setSent(false)
  setRegister(mode==="register");setReset(mode==="reset")
 }
 async function submit(e:FormEvent){
  e.preventDefault()
  if(busy)return
  setBusy(true);setMsg("")
  const supabase=browserSupabase()
  const address=email.trim()
  try{
   if(reset){
    const r=await supabase.auth.resetPasswordForEmail(address,{redirectTo:window.location.origin+"/conta"})
    if(r.error){setMsg("Não foi possível enviar o link. Tente novamente mais tarde.");return}
    setSent(true);setMsg("Se a conta existir, receberá o link de recuperação no seu e-mail.");return
   }
   if(register){
    const data={name,phone,email:address,password}
    const error=Object.values(registrationErrors(data))[0]
    if(error){setMsg(error);return}
    const r=await fetch("/api/client-registration",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
    if(!r.ok){setMsg((await r.json()).error||"Não foi possível criar a conta.");return}
   }
   const result=await supabase.auth.signInWithPassword({email:address,password})
   if(result.error){
    setMsg(result.error.status===429?"Aguarde um momento antes de voltar a tentar.":register?"Conta criada. Tente entrar com os dados do cadastro.":"Verifique o e-mail e a palavra-passe.")
    return
   }
   done()
  }catch{setMsg("Verifique a ligação e tente novamente.")}
  finally{setBusy(false)}
 }
 return <dialog ref={ref} className="dj-login" aria-labelledby="access-title" onCancel={close}>
  <form onSubmit={submit}>
   <button type="button" className="login-close" aria-label="Fechar" onClick={close}>×</button>
   <div className="login-brand"><img src="/djobaja.webp" alt=""/>DjobaJá</div>
   <h2 id="access-title">{reset?"Recuperar palavra-passe":register?"Criar conta de cliente":"Entrar na sua conta"}</h2>
   {!reset&&!register&&<p>Para clientes, prestadores e empresas.</p>}
   {register&&<>
    <label>Nome completo<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Contacto<input autoComplete="tel-national" placeholder="9 dígitos" required inputMode="numeric" pattern="[0-9]{9}" maxLength={9} value={phone} onChange={e=>setPhone(e.target.value)}/></label>
   </>}
   <label>E-mail<input type="email" name="email" autoComplete="username" placeholder="nome@exemplo.com" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
   {!reset&&<>
    <label>Palavra-passe<span className="login-password"><input name="password" type={show?"text":"password"} autoComplete={register?"new-password":"current-password"} placeholder="Palavra-passe" minLength={register?8:1} required value={password} onChange={e=>setPassword(e.target.value)}/>
     <button type="button" aria-pressed={show} onClick={()=>toggle(v=>!v)}>{show?"Ocultar":"Mostrar"}</button></span></label>
    {register?<small>{passHint}</small>:<button className="login-reset" type="button" onClick={()=>change("reset")}>Esqueci a palavra-passe</button>}
   </>}
   {msg&&<div className={sent?"success":"error"} role="status">{msg}</div>}
   <button className="login-submit" disabled={busy||sent}>{busy?"Aguarde…":reset?"Enviar link de recuperação":register?"Criar conta":"Entrar"}</button>
   {register||reset?<button type="button" onClick={()=>change("login")}>Voltar a entrar</button>:
    <div className="login-options"><strong>Criar uma conta</strong>
     <div><button type="button" onClick={()=>change("register")}>Cliente</button>
     <button type="button" onClick={()=>join(false)}>Prestador</button>
     <button type="button" onClick={()=>join(true)}>Empresa</button></div>
    </div>}
  </form>
 </dialog>
}
