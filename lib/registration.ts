export const wordCount=(text:string)=>text.match(/\p{L}[\p{L}\p{M}]*(?:['’-]\p{L}[\p{L}\p{M}]*)*/gu)?.length??0;
export const passHint="Use pelo menos 8 caracteres, com letras e números.";
export function passwordOK(value:string){
 return value.length>=8 && /\p{L}/u.test(value) && /\d/.test(value) && value.trim()===value;
}
export function emailOK(value:string){
 return value.length<=254 && !value.includes("..") && /^[a-z0-9_+%-][a-z0-9._+%-]*(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(value);
}
export function registrationErrors(d:Record<string,unknown>,provider=false){
 const v=(k:string)=>typeof d[k]==="string"?(d[k] as string).trim():"";
 const errors:Record<string,string>={};
 const company=provider&&d.kind==="company";
 if(company){
  if(!/\p{L}/u.test(v("name"))||v("name").length<2||v("name").length>120||/[<>]/.test(v("name")))errors.name="Indique o nome da empresa.";
 }else if((v("name").match(/\p{L}/gu)?.length??0)<3||v("name").length>120||!/^[-\p{L}\p{M} .’']+$/u.test(v("name")))errors.name="Indique o nome completo, com pelo menos três letras.";
 if(!/^\d{9}$/.test(v("phone")))errors.phone="Indique os 9 dígitos do contacto, sem +258.";
 if(!emailOK(v("email")))errors.email="Indique um e-mail válido, como nome@gmail.com.";
 if(typeof d.password!=="string"||!passwordOK(d.password))errors.password=passHint;
 if(!provider)return errors;
 if(!/\p{L}/u.test(v("district"))||v("district").length<2||v("district").length>120)errors.district="Indique o distrito ou bairro.";
 if(!(company?sectors:categories).includes(v("category")))errors.category=company?"Escolha o sector.":"Seleccione a profissão.";
 if(["Outro","Outros serviços"].includes(v("category"))){
   const name=v("customCategory")
   if(name.length<2||name.length>80||!/[\p{L}]/u.test(name)||/[<>\r\n]/.test(name)||/^(outro|outra|outros serviços)$/i.test(name))
    errors.customCategory=company?"Escreva o serviço da empresa.":"Escreva a sua profissão."
 }
 if(!provinces.includes(v("province")))errors.province="Seleccione a província.";
 if(!/^\d{1,8}(?:[.,]\d{1,2})?$/.test(v("price")))errors.price="Indique o preço inicial em MT ou 0 para combinar.";
 if(!/^\d{1,2}$/.test(v("experience")))errors.experience="Indique os anos completos de experiência, de 0 a 99.";
 if(wordCount(v("bio"))<25||v("bio").length>1200)errors.bio="Descreva a experiência em pelo menos 25 palavras e até 1 200 caracteres.";
 if(wordCount(v("services_offered"))<1||v("services_offered").length>1200)errors.services_offered="Indique os serviços que oferece.";
 return errors;
}

export const professionGroups: [string,string[]][]=[
 ["Construção e reparações",["Eletricista","Canalizador","Pedreiro","Pintor","Carpinteiro","Serralheiro","Técnico de frio","Mecânico"]],
 ["Transportes",["Motorista","Entregador"]],
 ["Beleza e moda",["Cabeleireiro","Trancista","Barbeiro","Manicure","Maquilhadora","Esteticista","Costureira"]],
 ["Alimentação",["Boleira","Cozinheiro"]],
 ["Imagem e tecnologia",["Fotógrafo","Designer","Programador"]],
 ["Ensino e saúde",["Professor","Explicador","Psicólogo","Enfermeiro","Médico"]],
 ["Serviços especializados",["Consultor","Contabilista","Advogado","Jardineiro","Limpeza doméstica","Segurança","Outro"]]
]
export const categories=professionGroups.flatMap(([,names])=>names)
export const provinces=["Maputo Cidade","Maputo Província","Gaza","Inhambane","Sofala","Manica","Tete","Zambézia","Nampula","Cabo Delgado","Niassa"];

export const sectors=["Segurança privada","Limpeza profissional","Marketing e publicidade","Decoração de eventos","Organização de eventos","Catering e pastelaria","Bolos e confeitaria","Salão de tranças","Cabeleireiro","Barbearia","Manicure","Maquilhagem","Som e iluminação","Fotografia e vídeo","Construção e obras","Manutenção e reparações","Transportes e mudanças","Informática e tecnologia","Consultoria empresarial","Jardinagem e paisagismo","Desinfestação","Outros serviços"];
