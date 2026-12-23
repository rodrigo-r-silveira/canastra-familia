# Canastra da Família — Web App (Next.js + Supabase)

Aplicação web mobile-first em **Next.js (App Router)**, **TypeScript (`strict: true`)**, **Tailwind CSS** e **Supabase (PostgreSQL + RLS + RPC `SECURITY DEFINER` + Realtime)**.

## Configuração Rápida

### 1. Banco de Dados (Supabase)
1. Crie um novo projeto no Supabase (recomendado região `sa-east-1` — São Paulo).
2. No **SQL Editor**, execute integralmente o arquivo [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql).
3. Em **Authentication → Users**, crie o usuário do Administrador Geral e vincule-o na tabela `public.admins`:
   ```sql
   INSERT INTO public.admins (user_id, nome, email)
   SELECT id, 'Administrador Geral', email
   FROM auth.users
   WHERE email = 'seu-email-admin@exemplo.com';
   ```

### 2. Variáveis de Ambiente
Copie `.env.example` para `.env.local` e preencha:
```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-publishable-ou-anon
```

### 3. Executar Localmente
```bash
bun install
bun run dev
```

### 4. Deploy Gratuito (Vercel ou Cloudflare Pages)
- **Vercel:** Conecte o repositório, aponte o *Root Directory* para `canastra-web`, cadastre `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` e clique em Deploy.
- **Cloudflare Pages:** Configure `next build` (ou `@cloudflare/next-on-pages` / OpenNext) com as mesmas variáveis de ambiente.

