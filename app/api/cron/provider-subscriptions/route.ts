import {adminSupabase} from "@/lib/supabase-server";
export async function POST(request:Request){
 const secret=process.env.CRON_SECRET;
 if(!secret||request.headers.get("authorization")!==`Bearer ${secret}`)return Response.json({error:"Não autorizado."},{status:401});
 const {error}=await adminSupabase().rpc("process_provider_subscriptions");
 if(error)return Response.json({error:"Não foi possível processar os vencimentos."},{status:500});
 return Response.json({ok:true,processed_at:new Date().toISOString()});
}
