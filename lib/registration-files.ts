// Reserve space for multipart fields and keep the registration under the hosting limit.
export async function prepareRegistration(data:object,photo:File,docs:Record<string,File>,work:File[]){
 const form=new FormData()
 form.set("data",JSON.stringify(data))
 const entries=Object.entries(docs)
 const files=[photo,...entries.map(([,f])=>f),...work]
 const fixed=files.filter(f=>f.type==="application/pdf").reduce((sum,f)=>sum+f.size,0)
 const count=files.filter(f=>f.type!=="application/pdf").length
 const budget=Math.floor((4100000-fixed)/count)
 if(budget<140000)throw Error("Os documentos são demasiado grandes. Reduza o tamanho dos PDF.")
 form.set("photo",await fit(photo,budget))
 form.set("documentTypes",entries.map(([key])=>key).join("|"))
 for(const [,file] of entries)form.append("documents",await fit(file,budget))
 for(const file of work)form.append("portfolio",await prepareWorkPhoto(file,budget))
 return form
}

async function fit(file:File,budget:number,publicPhoto=false){
 if(file.type==="application/pdf"||(!publicPhoto&&file.size<=budget))return file
 const bitmap=await createImageBitmap(file,{imageOrientation:"from-image"}).catch(()=>{throw Error("Não foi possível abrir a imagem. Escolha outro ficheiro JPG, PNG ou WebP.")})
 const canvas=document.createElement("canvas")
 try{
  let scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  for(let i=0;i<6;i++){
   canvas.width=Math.max(1,Math.round(bitmap.width*scale))
   canvas.height=Math.max(1,Math.round(bitmap.height*scale))
   const ctx=canvas.getContext("2d")!
   ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",i===0?.88:.81))
   if(blob&&blob.size<=budget)return new File([blob],"foto.jpg",{type:"image/jpeg"})
   scale*=.8
  }
  throw Error("Reduza o tamanho da fotografia e tente novamente.")
 }finally{bitmap.close()}
}

export async function prepareWorkPhoto(file:File,budget=1200000){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||!file.size||file.size>8*1024*1024)
  throw Error("Escolha uma foto JPG, PNG ou WebP até 8 MB.")
 return fit(file,budget,true)
}
