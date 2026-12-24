alter table public.provider_profiles add column if not exists is_company boolean not null default false;
insert into public.subscription_category_prices(category, monthly_price)
select category, coalesce((select monthly_price from public.subscription_category_prices where category='Outro'),99)
from unnest(array['Segurança privada','Limpeza profissional','Marketing e publicidade','Decoração de eventos','Organização de eventos','Catering e pastelaria','Som e iluminação','Fotografia e vídeo','Construção e obras','Manutenção e reparações','Transportes e mudanças','Informática e tecnologia','Consultoria empresarial','Jardinagem e paisagismo','Desinfestação','Outros serviços']) as sectors(category)
on conflict(category) do nothing;
