# DjobaJá — plataforma de serviços em Moçambique

[Visitar o DjobaJá](https://djobaja.vercel.app/)

Aplicação Next.js para Vercel com uma única plataforma de dados: **Supabase** (Postgres + autenticação + armazenamento). Não usa Firebase nem Google Drive.

## O que já funciona

- Cliente cria conta e entra como cliente ou prestador.
- Prestador cria a conta **sem login anterior**, tira/escolhe foto de perfil, envia BI frente/verso e certificado opcional.
- A foto fica pública no perfil; BI e documentos ficam privados e só o administrador vê no painel.
- Administrador aprova ou recusa em `/admin`; só prestadores aprovados aparecem publicamente.
- Perfil público apresenta foto, categoria, habilitações, serviços concluídos e classificação.
- Pedido de serviço, notificação interna, aceitação, chat privado, conclusão e avaliação de 1–5 estrelas.
- SOS regista o alerta, permite partilhar localização e abre a chamada para `112` no dispositivo.

> SOS não envia SMS nem aciona automaticamente polícia/família: isso exigiria um fornecedor de SMS, contratos e consentimento dos contactos. Trate esta função como apoio, nunca como substituto de serviços de emergência.

## Publicar em cerca de 15 minutos

### 1. Criar a base de dados

1. Abra [Supabase](https://database.new), entre com a sua conta e escolha **New project**.
2. Quando o projeto terminar, abra **SQL Editor** > **New query**.
3. Abra o ficheiro `supabase/schema.sql` deste projeto, copie tudo, cole e carregue em **Run**. Isto cria tabelas, permissões e os dois buckets de fotos/documentos.
4. Abra **Project Settings** > **API** e copie:
   - Project URL
   - Publishable key
   - Secret key (nunca publique esta chave)

### 2. Subir para GitHub

1. Crie um repositório vazio em [GitHub](https://github.com/new), por exemplo `BiscaTeMZ-Supabase`.
2. Extraia o ZIP e envie **os ficheiros dentro da pasta** para o repositório. Não envie `node_modules`, `.next`, `.npm-cache` nem ficheiros `.env`.

### 3. Importar na Vercel

1. Abra [Vercel](https://vercel.com/new), selecione o repositório GitHub e clique em **Deploy**.
2. Antes de publicar, em **Environment Variables**, crie estas quatro variáveis:

```text
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
NEXT_PUBLIC_SITE_URL=https://coloque-depois-o-endereco-da-vercel
```

3. Faça o primeiro Deploy. Copie o endereço `https://....vercel.app` e atualize `NEXT_PUBLIC_SITE_URL`; depois faça **Redeploy**.

### 4. Criar o primeiro administrador

1. No site Vercel, crie uma conta normal de cliente e entre uma vez.
2. No Supabase, abra **Authentication** > **Users**, copie o UUID desse utilizador.
3. No SQL Editor, execute, trocando o UUID:

```sql
update public.profiles set role='admin' where id='COLE-O-UUID-AQUI';
```

4. Entre em `https://SEU-SITE.vercel.app/admin`. A partir daí, pode abrir documentos privados e aprovar/rejeitar prestadores.

## Domínio próprio

Na Vercel: **Project > Settings > Domains > Add**. Depois atualize `NEXT_PUBLIC_SITE_URL` com o domínio e redeploy. No Supabase, em **Authentication > URL Configuration**, coloque esse mesmo endereço em **Site URL** e em **Redirect URLs**.

## Como os dados ficam guardados

- `auth.users`: e-mail e palavra-passe (a palavra-passe nunca fica visível no site ou na base de dados).
- `profiles` e `provider_profiles`: conta, fotografia, dados públicos, confiança e estatísticas.
- `provider_documents`: apenas o caminho do ficheiro; ficheiros de BI ficam no bucket privado `private-documents`.
- `profile-photos`: fotos de perfil públicas.
- `service_requests`, `conversations`, `messages`, `notifications`, `reviews` e `sos_alerts`: operações da plataforma.

As regras RLS do SQL bloqueiam acesso direto indevido. A chave `SUPABASE_SECRET_KEY` fica apenas na Vercel para criar contas e guardar documentos; jamais a copie para código do navegador, GitHub ou chat.

## Desenvolvimento local (opcional)

```bash
copy .env.example .env.local
npm install
npm run dev
```

Preencha `.env.local` com as mesmas quatro variáveis da Vercel e abra `http://localhost:3000`.


## Modelo comercial e assinaturas de prestadores

- Os clientes usam a plataforma sem mensalidade e combinam o pagamento do serviço directamente com o profissional.
- Apenas os prestadores pagam uma assinatura mensal para manter o perfil visível e receber novos pedidos.
- Cada novo prestador recebe 30 dias gratuitos. Quando a aprovação administrativa acontece depois do fim desse prazo, o período gratuito é iniciado/renovado na aprovação, salvo se já existir uma assinatura paga.
- O vencimento é processado diariamente por `pg_cron`. O sistema envia aviso até 3 dias antes, abre um período de tolerância de 3 dias após o vencimento e suspende o perfil público no fim da tolerância.
- O comprovativo de assinatura é enviado para o bucket privado `subscription-proofs`. A equipa administrativa confirma ou rejeita manualmente em `/admin/assinaturas`.
- A aprovação renova a assinatura por 30 dias. Os comprovativos, decisões e operações administrativas ficam registados.
- Os valores por categoria são configuráveis no painel. Os valores iniciais inseridos (99 MT para categorias gerais e 149 MT para algumas categorias profissionais) são parâmetros de arranque e devem ser confirmados antes do lançamento comercial.
- Os números de M-Pesa/e-Mola, dados de NIB e instruções de pagamento devem ser configurados pelo administrador no painel. Não existe integração automática com as carteiras móveis; a confirmação é manual.

## Painéis e rotas

- `/admin`: aprovação de prestadores e visão operacional.
- `/admin/assinaturas`: comprovativos, aprovação/rejeição, preços por categoria, dados de pagamento e suspensão/reactivação.
- `/admin/pedidos`: estados dos pedidos de serviço.
- `/admin/transacoes`: consulta apenas do histórico do antigo modelo de pagamentos individuais.
- `/conta#assinatura`: estado do plano, prazo, instruções de pagamento, envio de comprovativo e histórico do prestador.

## Segurança adicional

- O directório público é servido por API no servidor. A API não devolve coordenadas exactas; quando o visitante autoriza localização, calcula a distância aproximada.
- O número de telefone do prestador só aparece publicamente quando o próprio activa a opção de divulgação na conta. A chamada e o WhatsApp usam o indicativo de Moçambique.
- O BI e os comprovativos de assinatura permanecem em buckets privados, com URLs temporários apenas para a administração.
- As políticas RLS limitam membros de conversas e avaliações aos participantes/autorizados.
- Os registos antigos de pagamentos individuais não são apagados; a submissão e a gestão desses pagamentos estão desactivadas.

## Migrações recentes

- `20261218193536_provider_subscriptions_and_secure_public_directory.sql`
- `20261218194341_security_rls_hardening.sql`\n- `20261218201831_verified_provider_gps_and_service_request_photos.sql`

As migrações correspondentes foram aplicadas no projecto Supabase conectado. Ao preparar outro ambiente, confirme o estado da base de dados antes de as executar para evitar duplicação de versões.


## Localização e pedidos de serviço

- O browser recolhe a localização com alta precisão, sem usar posições antigas em cache. O fluxo procura a melhor leitura GPS durante até 25 segundos e só aceita coordenadas com precisão declarada até 150 metros.
- As coordenadas antigas foram limpas porque não tinham metadados de precisão e havia registos com localizações incompatíveis com a província indicada. As províncias e os bairros foram preservados; os prestadores devem actualizar o GPS na sua conta.
- As coordenadas dos prestadores são validadas contra limites geográficos amplos da província. O caso conhecido de Muhala é corrigido para Nampula. Se o GPS não corresponder à província, as coordenadas não são guardadas e o perfil continua a mostrar a zona textual.
- A distância só é calculada quando existe GPS recente e validado; não se apresenta uma distância inventada a partir de um endereço aproximado.
- Clientes podem partilhar GPS preciso no pedido e anexar uma fotografia do dano/problema (JPG, PNG ou WebP até 8 MB). A descrição, a zona, a data, as coordenadas e os anexos ficam associados ao pedido.
- Cada novo pedido cria uma conversa privada imediata, notifica o prestador e disponibiliza ao cliente chamadas e WhatsApp. Os anexos ficam num bucket privado e apenas os participantes conseguem obter links temporários.
- O prestador pode enviar orçamento, aceitar o pedido, conversar e marcar o serviço como concluído. O cliente recebe uma notificação e pode avaliar o trabalho.
- A precisão real depende do GPS, do dispositivo, da rede e das condições físicas. A aplicação não promete precisão absoluta; rejeita posições com erro declarado superior a 150 metros para evitar distâncias manifestamente falsas.
