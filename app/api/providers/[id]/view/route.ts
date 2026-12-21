import { adminSupabase,currentUser } from "@/lib/supabase-server";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(request.headers.get("sec-fetch-site")==="cross-site")return new Response(null,{status:403});
 if((await currentUser(request))?.id===id)return new Response(null,{status:204});
 const {error}=await adminSupabase().rpc("record_provider_visit",{target_id:id});
 return new Response(null,{status:error?503:204});
}
