"use client"
import {useEffect,useRef,useState} from "react"

const examples:[RegExp,number|string][]=[
 [/psicolog|terapia/,0],[/medic|clinica|saude/,1],[/enferm/,2],
 [/contabil|financ/,3],[/advog|juridic/,4],[/consult/,5],
 [/design|grafica/,6],[/programa|informatic|tecnolog|software/,7],[/market|publicidade/,8],
 [/cabeleir|tranc|barbe/,9],[/estetic|manicur|beleza|maquilh/,10],[/costur|alfaiat|moda/,11],
 [/carpint|marcen/,12],[/serralh|solda/,13],[/tecnico de frio|climatiza|ar condicionado/,14],
 [/motorista|taxi|chapa/,15],[/entreg|estafeta/,16],[/transport|mudanca/,17],
 [/jardin|paisag/,18],[/seguranca|vigil/,19],[/desinfest|praga/,20],
 [/cozinh|catering|pastel|confeit|padaria|restaur/,21],[/som e|iluminacao|dj\b|musica/,23],[/decor|event|festa|tenda/,22],
 [/ele[c]?tric|energia/,"electrician"],[/canaliz|hidraul/,"plumber"],[/pedreir/,"mason"],
 [/pintor|pintura/,"painter"],[/mecanic|automovel/,"mechanic"],[/limpeza|domestic/,"cleaner"],
 [/professor|explicador|ensino|aula/,"teacher"],[/fotograf|video/,"photographer"],
 [/construcao|obras/,"construction"],[/manutencao|reparac/,"electrician"]
]
export function WorkCover({category,src,caption}:{category:string;src?:string;caption?:string}){
 const [broken,fail]=useState("")
 if(src&&src!==broken)return <img src={src} alt={caption||"Trabalho realizado · "+category} onError={()=>fail(src)}/>
 const key=category.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 const example=examples.find(([re])=>re.test(key))?.[1]??"worker-africa"
 const alt="Imagem ilustrativa · "+category
 if(typeof example==="string")return <img src={"/service-images/"+example+".jpg"} alt={alt}/>
 const cell=example%12
 return <svg className="work-example" viewBox={[cell%3*418+3,Math.floor(cell/3)*313.5+3,412,307].join(" ")} preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt}>
 <image href={example<12?"/professions.webp":"/trades.webp"} width="1254" height="1254"/>
 </svg>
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
 return <div className="detail-cover work-gallery" role="region" aria-label="Portfólio" aria-roledescription="carrossel"
 onTouchStart={e=>{finger.current=e.touches[0].clientX}}
 onTouchEnd={e=>{const diff=(finger.current??0)-e.changedTouches[0].clientX;if(size>1&&finger.current!=null&&Math.abs(diff)>45)step(diff>0?1:-1);finger.current=null}}
 onKeyDown={e=>{if(size>1&&["ArrowLeft","ArrowRight"].includes(e.key))step(e.key==="ArrowLeft"?-1:1)}}>
 <WorkCover key={shot?.id} src={shot?.url} caption={shot?.caption} category={category}/>
 <a href="/" aria-label="Voltar" className="detail-back">←</a>
 <button className="detail-share" aria-label="Partilhar" onClick={()=>navigator.share?.({title,url:location.href})}>↗</button>
 {size>1&&<>
 <button className="gallery-prev" aria-label="Foto anterior" onClick={()=>step(-1)}>‹</button>
 <button className="gallery-next" aria-label="Foto seguinte" onClick={()=>step(1)}>›</button>
 <button className="gallery-pause" aria-label={playing?"Pausar carrossel":"Iniciar carrossel"} onClick={()=>play(v=>!v)}>{playing?"Ⅱ":"▶"}</button>
 </>}
 <span aria-live={playing?"off":"polite"}>{size?(index+1)+" / "+size:"Imagem ilustrativa"}</span>
 </div>
}
