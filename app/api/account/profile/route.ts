import {wordCount} from "@/lib/registration";
import { adminSupabase, currentUser } from "@/lib/supabase-server";
import { normaliseProviderLocation } from "@/lib/location";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const db = adminSupabase();
  const [profile, provider] = await Promise.all([
    db.from("profiles").select("id,full_name,phone,photo_url,role,city").eq("id", user.id).maybeSingle(),
    db.from("provider_profiles").select("is_company,category,bio,services_offered,province,district,latitude,longitude,starting_price,years_experience,verification,available,working_hours,availability_note,latitude,longitude,location_accuracy_meters,location_source,mpesa_number,emola_number,bank_name,bank_account,bank_nib,balance_amount,public_contact_enabled").eq("id", user.id).maybeSingle(),
  ]);
  if (profile.error) return Response.json({ error: "Não foi possível carregar a conta." }, { status: 500 });
  const portfolio = await db.from("provider_portfolio").select("id,file_name,caption,storage_path,created_at").eq("provider_id", user.id).order("created_at", { ascending: false });
  return Response.json({ profile: profile.data, provider: provider.data ?? null, portfolio: (portfolio.data ?? []).map(item => ({ ...item, url: db.storage.from("provider-portfolio").getPublicUrl(item.storage_path).data.publicUrl })) });
}

export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const db = adminSupabase();
  const contentType = request.headers.get("content-type") ?? "";
  let body: Record<string, string> = {};
  let photo: File | null = null;
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    body = JSON.parse(String(form.get("data") ?? "{}"));
    const candidate = form.get("photo");
    if (candidate instanceof File && candidate.size > 0) photo = candidate;
  } else body = await request.json();

  if(body.bio!==undefined){
    const bio=String(body.bio??"").trim();
    if(wordCount(bio)<25||bio.length>1200){
      const old=await adminSupabase().from("provider_profiles").select("bio").eq("id",user.id).maybeSingle();
      if(old.error||(old.data&&bio!==(old.data.bio??"").trim()))return Response.json({error:"A descrição deve ter pelo menos 25 palavras e até 1 200 caracteres."},{status:400});
    }
  }
  const name = String(body.full_name ?? "").trim();
  if (name && name.length < 3) return Response.json({ error: "O nome deve ter pelo menos 3 caracteres." }, { status: 400 });
  const phoneDigits=String(body.phone??"").replace(/\D/g,"").replace(/^258/,"");
  if (body.phone && !/^\d{9}$/.test(phoneDigits)) return Response.json({ error: "O contacto deve ter exactamente 9 dígitos moçambicanos." }, { status: 400 });

  let photoUrl: string | undefined;
  if (photo) {
    if (!photo.type.startsWith("image/") || photo.size > 5 * 1024 * 1024) return Response.json({ error: "A foto deve ser uma imagem até 5 MB." }, { status: 400 });
    const ext = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${user.id}/profile-${Date.now()}.${ext}`;
    const upload = await db.storage.from("profile-photos").upload(path, Buffer.from(await photo.arrayBuffer()), { contentType: photo.type, upsert: false });
    if (upload.error) return Response.json({ error: "Não foi possível guardar a nova foto de perfil." }, { status: 500 });
    photoUrl = db.storage.from("profile-photos").getPublicUrl(path).data.publicUrl;
  }

  const profileUpdate: Record<string, unknown> = {};
  for (const key of ["full_name", "phone", "city"]) if (body[key] !== undefined) profileUpdate[key] = key==="phone"?(phoneDigits?"+258"+phoneDigits:""):String(body[key]).trim();
  if (photoUrl) profileUpdate.photo_url = photoUrl;
  if (Object.keys(profileUpdate).length) {
    const updated = await db.from("profiles").update(profileUpdate).eq("id", user.id);
    if (updated.error) return Response.json({ error: "Não foi possível atualizar os dados da conta." }, { status: 500 });
  }

  const providerKeys = ["category", "bio", "services_offered", "province", "district", "starting_price", "years_experience", "working_hours", "availability_note", "available", "public_contact_enabled", "mpesa_number", "emola_number", "bank_name", "bank_account", "bank_nib"];
  const providerUpdate: Record<string, unknown> = {};
  for (const key of providerKeys) if (body[key] !== undefined && body[key] != null && body[key] !== "") providerUpdate[key] = ["starting_price", "years_experience"].includes(key) ? Number(body[key]) : key === "available" || key === "public_contact_enabled" ? String(body[key]) === "true" : String(body[key]).trim();
  const hasLocationInput=body.latitude!==undefined||body.longitude!==undefined||body.location_accuracy_meters!==undefined;
  const addressChanged=body.province!==undefined||body.district!==undefined;
  if(hasLocationInput){
    const latitude=String(body.latitude??"").trim(),longitude=String(body.longitude??"").trim(),accuracy=Number(body.location_accuracy_meters);
    if(latitude&&longitude){const location=normaliseProviderLocation(String(body.province??""),String(body.district??""),Number(latitude),Number(longitude),accuracy);providerUpdate.province=location.province;providerUpdate.latitude=location.latitude;providerUpdate.longitude=location.longitude;providerUpdate.location_accuracy_meters=location.accuracy;providerUpdate.location_source=location.source;}
    else{providerUpdate.latitude=null;providerUpdate.longitude=null;providerUpdate.location_accuracy_meters=null;providerUpdate.location_source="needs_confirmation";}
  }else if(addressChanged){
    providerUpdate.latitude=null;providerUpdate.longitude=null;providerUpdate.location_accuracy_meters=null;providerUpdate.location_source="needs_confirmation";
    if(/muhala/i.test(String(body.district??"")))providerUpdate.province="Nampula";
  }
  if (Object.keys(providerUpdate).length) {
    const updated = await db.from("provider_profiles").update(providerUpdate).eq("id", user.id);
    if (updated.error) return Response.json({ error: "Não foi possível atualizar os dados profissionais." }, { status: 500 });
    if(providerUpdate.province){const cityUpdate=await db.from("profiles").update({city:String(providerUpdate.province)}).eq("id",user.id);if(cityUpdate.error)return Response.json({error:"Os dados profissionais foram guardados, mas não foi possível actualizar a cidade do perfil."},{status:500});}
  }
  return Response.json({ ok: true, photo_url: photoUrl ?? null, locationSaved:providerUpdate.location_source==="gps", locationWarning:providerUpdate.location_source==="needs_confirmation"?"A localização GPS não foi guardada porque a precisão era insuficiente ou não correspondia à província. Confirme a zona e tente novamente.":null });
}
