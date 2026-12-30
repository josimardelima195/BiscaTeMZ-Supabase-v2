"use client"
import {useEffect,useRef,useState} from "react"

type BrowserPrompt = Event & {
 prompt:()=>Promise<void>
 userChoice:Promise<{outcome:"accepted"|"dismissed"}>
}
declare global{
 interface Window{djPrompt?:BrowserPrompt|null;djInstalled?:boolean}
}
const preference="dj-install-prompt"
function remember(value:string){try{localStorage.setItem(preference,value)}catch{}}
function seen(){try{return !!localStorage.getItem(preference)}catch{return false}}
function standalone(){
 return window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches ||
  !!(navigator as Navigator & {standalone?:boolean}).standalone
}
export function useInstall(){
 const [installed,setInstalled]=useState(false),[panel,setPanel]=useState<"invite"|"guide"|null>(null)
 const [ios,setIos]=useState(false),[splash,setSplash]=useState(false)
 const [canPrompt,setCanPrompt]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)
  setIos(apple)
  const launched=standalone()
  const complete=()=>{setInstalled(true);remember("installed");setPanel(null)}
  if(launched||window.djInstalled)complete()
  if(launched&&new URLSearchParams(location.search).get("app")==="1")setSplash(true)
  const end=window.setTimeout(()=>setSplash(false),1050)
  let timer=0
  function offer(){
   setCanPrompt(!!window.djPrompt)
   if(launched||window.djInstalled||seen())return
   if(!window.djPrompt&&!apple&&!/Android/i.test(navigator.userAgent))return
   window.clearTimeout(timer)
   timer=window.setTimeout(()=>{
    if(!seen()&&!window.djInstalled&&!document.querySelector(".modal,.mz-shade,.job-menu,.chat,dialog[open]")&&!document.hidden){
     remember("shown");setPanel("invite")
    }
   },2400)
  }
  offer()
  window.addEventListener("dj-available",offer)
  window.addEventListener("appinstalled",complete)
  return ()=>{clearTimeout(timer);clearTimeout(end);window.removeEventListener("dj-available",offer);window.removeEventListener("appinstalled",complete)}
 },[])
 useEffect(()=>{
  const el=dialog.current
  if(panel&&!el?.open)el?.showModal()
  if(!panel&&el?.open)el.close()
 },[panel])
 function dismiss(){remember("dismissed");setPanel(null)}
 async function install(){
  const prompt=window.djPrompt
  if(!prompt){setPanel("guide");return}
  window.djPrompt=null
  setCanPrompt(false)
  setPanel(null)
  try{
   await prompt.prompt()
   const {outcome}=await prompt.userChoice
   if(outcome==="accepted"){remember("installed");setInstalled(true)}
   else dismiss()
  }catch{setPanel("guide")}
 }
 const ui=<>
  {splash&&<div className="dj-splash"><img src="/djobaja.webp" alt=""/>DjobaJá</div>}
  <dialog className="dj-install" aria-labelledby="dj-install-title" ref={dialog} onCancel={dismiss}>
   <button className="install-x" aria-label="Fechar instalação" onClick={dismiss}>×</button>
   <img src="/djobaja.webp" alt=""/>
   <h2 id="dj-install-title">Instalar o DjobaJá</h2>
   {panel==="guide"&&!canPrompt?<><p>{ios?
    <>Abra o site no Safari, toque em <b>Partilhar</b>, escolha <b>Adicionar ao ecrã principal</b> e confirme em <b>Adicionar</b>.</>:
    <>No Chrome, abra o menu <b>⋮</b> e escolha <b>Instalar aplicação</b> ou <b>Adicionar ao ecrã inicial</b>. Se a opção não aparecer, abra o site directamente no navegador.</>}</p>
    <button className="install-yes" onClick={dismiss}>Entendi</button></>:
    <><p>Abra o DjobaJá pelo ecrã inicial e acompanhe pedidos e trabalhos em ecrã inteiro.</p>
    <div><button onClick={dismiss}>Agora não</button><button className="install-yes" onClick={install}>{canPrompt?"Instalar":"Como instalar"}</button></div></>}
  </dialog>
 </>
 return {installed,install,ui}
}
