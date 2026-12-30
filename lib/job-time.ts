export const jobLifetime=7*24*60*60*1000

export function jobDeadline(job:{created_at:string;expires_at?:string|null}){
 const limit=Date.parse(job.created_at)+jobLifetime
 return job.expires_at?Math.min(limit,Date.parse(job.expires_at)):limit
}

export function jobDay(created:string,now:number){
 // Maputo observes UTC+2 throughout the year.
 const day=(time:number)=>Math.floor((time+7200000)/86400000)
 const age=day(now)-day(Date.parse(created))
 return age<=0?"Hoje":age===1?"Ontem":"Há "+age+" dias"
}
