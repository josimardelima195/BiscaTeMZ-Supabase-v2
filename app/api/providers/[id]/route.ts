import { adminSupabase,currentUser } from "@/lib/supabase-server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = adminSupabase();
  const [providerResult, profileResult, portfolioResult, reviewsResult] = await Promise.all([
    db.from("provider_profiles").select("id,is_company,category,bio,services_offered,province,district,starting_price,years_experience,verification,certificate_count,completed_services,rating,review_count,available,working_hours,availability_note,subscription_public,public_contact_enabled").eq("id", id).eq("verification", "approved").is("deactivated_at",null).maybeSingle(),
    db.from("profiles").select("id,full_name,phone,photo_url,city").eq("id", id).maybeSingle(),
    db.from("provider_portfolio").select("id,file_name,caption,storage_path,created_at").eq("provider_id", id).order("created_at", { ascending: false }),
    db.from("reviews").select("id,client_id,rating,comment,created_at").eq("provider_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (providerResult.error) return Response.json({ error: "Não foi possível carregar o perfil." }, { status: 500 });
  if (!providerResult.data || !providerResult.data.subscription_public) return Response.json({ error: "Prestador não encontrado ou indisponível." }, { status: 404 });
  const {subscription_public:_subscriptionPublic,public_contact_enabled:contactEnabled,...publicProvider}=providerResult.data;
  const reviews = reviewsResult.data ?? [];
  const clientIds = [...new Set(reviews.map((r:any) => r.client_id).filter(Boolean))];
  const clients = clientIds.length ? await db.from("profiles").select("id,full_name,photo_url").in("id", clientIds) : { data: [] as any[] };
  const clientMap = new Map((clients.data ?? []).map((c:any) => [c.id, c]));
  return Response.json({
    metrics:(await db.rpc("djoba_metrics",{target:id})).data,
    provider: { ...publicProvider, profile: profileResult.data ? { ...profileResult.data, phone: contactEnabled ? profileResult.data.phone : null } : null },
    portfolio: (portfolioResult.data ?? []).map(item => ({ ...item, url: db.storage.from("provider-portfolio").getPublicUrl(item.storage_path).data.publicUrl })),
    reviews: reviews.map((r:any) => ({ ...r, client: clientMap.get(r.client_id) ?? null })),
  });
}

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params,user=await currentUser(request)
 if(!user||user.id===id)return Response.json({error:"Entre com uma conta de cliente para avaliar."},{status:403})
 const {rating}=await request.json().catch(()=>({}))
 if(!Number.isInteger(rating)||rating<1||rating>5)return Response.json({error:"Escolha entre 1 e 5 estrelas."},{status:400})
 const db=adminSupabase()
 const {data}=await db.from("provider_profiles").select("id").eq("id",id).eq("verification","approved").eq("subscription_public",true).is("deactivated_at",null).maybeSingle()
 if(!data)return Response.json({error:"Perfil indisponível."},{status:404})
 const {error}=await db.from("contact_feedback").upsert({provider_id:id,client_id:user.id,rating},{onConflict:"provider_id,client_id"})
 return error?Response.json({error:"Não foi possível guardar. Tente novamente."},{status:500}):Response.json({ok:true})
}
