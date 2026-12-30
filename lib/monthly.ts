type Price={category:string;monthly_price:number}
export function monthlyPrice(profile:{category:string;is_company:boolean},prices:Price[]){
 const clean=(s:string)=>s.trim().toLocaleLowerCase("pt").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/(psicolog|medic|enfermeir|advogad)a$/,"$1o").replace(/consultora$/,"consultor")
 const category=clean(profile.category)
 const price=prices.find(p=>clean(p.category)===category)??prices.find(p=>p.category===(profile.is_company?"Outros serviços":"Outro"))
 return price?Math.max(profile.is_company?249:0,Number(price.monthly_price)):null
}
export function destinations(s:any){
 const phone=(n:string)=>String(n||"").replace(/[\s-]/g,"").replace(/^\+?258/,"")
 const nib=String(s?.bank_nib||"").replace(/\s/g,"")
 return {...s,mpesa_number:/^8[45]\d{7}$/.test(phone(s?.mpesa_number))?phone(s.mpesa_number):null,
 emola_number:/^8[67]\d{7}$/.test(phone(s?.emola_number))?phone(s.emola_number):null,
 bank_nib:/^\d{21}$/.test(nib)&&s?.bank_name&&s.bank_account_name?nib:null}
}
