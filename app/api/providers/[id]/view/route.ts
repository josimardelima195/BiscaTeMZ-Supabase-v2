import {createHash} from "node:crypto";
import { adminSupabase,currentUser } from "@/lib/supabase-server";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(request.headers.get("sec-fetch-site")==="cross-site")return new Response(null,{status:403});
 const user=await currentUser(request);
 if(user?.id===id)return new Response(null,{status:204});
 const {error}=await adminSupabase().rpc("record_provider_visit",{target_id:id});
 const visitor=user?.id||request.headers.get("x-visitor")
 if(!error&&visitor&&/^[a-f0-9-]{36}$/i.test(visitor)){
   const month_start=new Date(Date.now()+7200000).toISOString().slice(0,7)+"-01"
   const visitor_hash=createHash("sha256").update(id+month_start+visitor).digest("hex")
   await adminSupabase().from("profile_audience").upsert({provider_id:id,month_start,visitor_hash},{onConflict:"provider_id,month_start,visitor_hash",ignoreDuplicates:true})
 }
 return new Response(null,{status:error?503:204});
}
