"use client"
import {useEffect,useRef,useState} from "react"

import {servicePicture} from "@/lib/service-images"

const sheets=["/professions.webp","/trades.webp","/specialties.webp"]
function Illustration({category}:{category:string}){
 const example=servicePicture(category)
 if(example===null)return <img className="work-neutral" src="/djobaja.webp" alt={"DjobaJá · "+category}/>
 const alt="Imagem ilustrativa · "+category
 if(typeof example==="string")return <img src={"/service-images/"+example+".jpg"} alt={alt}/>
 const cell=example%12
 return <svg className="work-example" viewBox={[cell%3*418+3,Math.floor(cell/3)*313.5+3,412,307].join(" ")} preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt}>
  <image href={sheets[Math.floor(example/12)]} width="1254" height="1254"/>
 </svg>
}

export function WorkCover({category,src,caption,label}:{category:string;src?:string;caption?:string;label?:string}){
 const [broken,fail]=useState("")
 if(!src||src===broken)return <>
  <Illustration category={category}/>
  <span>{servicePicture(category)===null?"Sem foto do serviço":"Imagem ilustrativa"}</span>
 </>
 return <>
  <div className="work-fit">
   <img className="work-fill" src={src} alt="" aria-hidden="true"/>
   <img className="work-photo" src={src} alt={caption||"Trabalho realizado · "+category} onError={()=>fail(src)}/>
  </div>
  <span>{label}</span>
 </>
}

type Shot={id:string;url:string;caption?:string}
export function WorkGallery({category,photos,title}:{category:string;photos:Shot[];title:string}){
 const [index,select]=useState(0),[playing,play]=useState(false)
 const finger=useRef<number|null>(null)
 const size=photos.length
 const shot=photos[index]
 useEffect(()=>{play(size>1&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)},[size])
 useEffect(()=>{
  if(!playing||size<2)return
  const timer=setInterval(()=>{if(!document.hidden)select(n=>(n+1)%size)},5000)
  return ()=>clearInterval(timer)
 },[playing,size])
 function step(n:number){play(false);select(i=>(i+size+n)%size)}
 return <div className="detail-cover work-gallery" role="region" aria-live={playing?"off":"polite"} aria-label="Portfólio" aria-roledescription="carrossel"
 onTouchStart={e=>{finger.current=e.touches[0].clientX}}
 onTouchEnd={e=>{const diff=(finger.current??0)-e.changedTouches[0].clientX;if(size>1&&finger.current!=null&&Math.abs(diff)>45)step(diff>0?1:-1);finger.current=null}}
 onKeyDown={e=>{if(size>1&&["ArrowLeft","ArrowRight"].includes(e.key))step(e.key==="ArrowLeft"?-1:1)}}>
 <WorkCover key={shot?.id} label={(index+1)+" / "+size} src={shot?.url} caption={shot?.caption} category={category}/>
 <a href="/" aria-label="Voltar" className="detail-back">←</a>
 <button className="detail-share" aria-label="Partilhar" onClick={()=>navigator.share?.({title,url:location.href})}>↗</button>
 {size>1&&<>
 <button className="gallery-prev" aria-label="Foto anterior" onClick={()=>step(-1)}>‹</button>
 <button className="gallery-next" aria-label="Foto seguinte" onClick={()=>step(1)}>›</button>
 <button className="gallery-pause" aria-label={playing?"Pausar carrossel":"Iniciar carrossel"} onClick={()=>play(v=>!v)}>{playing?"Ⅱ":"▶"}</button>
 </>}

 </div>
}
