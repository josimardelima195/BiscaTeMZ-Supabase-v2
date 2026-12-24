import { adminSupabase } from "@/lib/supabase-server";

function distanceKm(aLat:number,aLng:number,bLat:number,bLng:number){
 const r=6371,dLat=(bLat-aLat)*Math.PI/180,dLng=(bLng-aLng)*Math.PI/180;
 const x=Math.sin(dLat/2)**2+Math.cos(aLat*Math.PI/180)*Math.cos(bLat*Math.PI/180)*Math.sin(dLng/2)**2;
 return Math.round(r*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))*10)/10;
}
export async function GET(request:Request){
 const url=new URL(request.url),lat=Number(url.searchParams.get("lat")),lng=Number(url.searchParams.get("lng"));
 const hasLocation=url.searchParams.has("lat")&&url.searchParams.has("lng")&&Number.isFinite(lat)&&lat>=-90&&lat<=90&&Number.isFinite(lng)&&lng>=-180&&lng<=180;
 const db=adminSupabase();
 const {data:providers,error}=await db.from("provider_profiles")
  .select("id,is_company,category,bio,services_offered,province,district,starting_price,years_experience,certificate_count,completed_services,rating,review_count,available,working_hours,availability_note,latitude,longitude,location_accuracy_meters,subscription_public,public_contact_enabled")
  .eq("verification","approved").eq("subscription_public",true).is("deactivated_at",null);
 if(error)return Response.json({error:"Não foi possível carregar os profissionais."},{status:500});
 const ids=(providers??[]).map(p=>p.id);
 if(!ids.length)return Response.json({providers:[]});
 const [profiles,portfolio]=await Promise.all([
  db.from("profiles").select("id,full_name,photo_url,phone").in("id",ids),
  db.from("provider_portfolio").select("provider_id,storage_path,caption").in("provider_id",ids).order("created_at",{ascending:false})
 ]);
 const profileMap=new Map((profiles.data??[]).map(p=>[p.id,p]));
 const portfolioMap=new Map<string,any[]>();
 for(const item of portfolio.data??[])portfolioMap.set(item.provider_id,[...(portfolioMap.get(item.provider_id)??[]),{storage_path:item.storage_path,caption:item.caption}]);
 const query=(url.searchParams.get("q")??"").trim().toLocaleLowerCase("pt-MZ");
 const results=(providers??[]).flatMap(p=>{
  const profile=profileMap.get(p.id);if(!profile)return[];
  const searchable=[profile.full_name,p.category,p.province,p.district,p.services_offered,p.bio].join(" ").toLocaleLowerCase("pt-MZ");
  if(query&&!searchable.includes(query))return[];
  const distance=hasLocation&&p.latitude!=null&&p.longitude!=null&&Number(p.location_accuracy_meters)>0&&Number(p.location_accuracy_meters)<=150?distanceKm(lat,lng,p.latitude,p.longitude):null;
  const {latitude:_latitude,longitude:_longitude,subscription_public:_subscriptionPublic,public_contact_enabled:_publicContactEnabled,location_accuracy_meters,...publicProfile}=p;
  return [{...publicProfile,locationAccuracyMeters:location_accuracy_meters??null,distanceKm:distance,
   profile:{full_name:profile.full_name,photo_url:profile.photo_url,phone:p.public_contact_enabled?profile.phone:null,portfolio:portfolioMap.get(p.id)??[]}}];
 }).sort((a,b)=>hasLocation?(a.distanceKm??99999)-(b.distanceKm??99999):Number(b.rating??0)-Number(a.rating??0));
 return Response.json({providers:results});
}
