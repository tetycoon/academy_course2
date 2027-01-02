# Going live on aitycoon.in

| URL | Served by |
|---|---|
| https://aitycoon.in/ | Vercel (frontend, built from `vercel.json` on every push to `tetycoon/academy_course2` master) |
| https://aitycoon.in/admin-panel | same SPA: admin OTP login |
| https://aitycoon.in/admin | same SPA: admin dashboard, guarded by `AdminGuard` and the API's admin JWT |
| https://api.aitycoon.in/api | Lightsail: nginx + api + postgres + redis (`docker-compose.prod.yml`) |

## 1. Vercel (frontend)

1. Vercel dashboard → Add New Project → import `tetycoon/academy_course2`. Keep the root directory
   as the repo root; `vercel.json` supplies install/build/output settings. No env vars are needed
   (the build command sets the public `VITE_*` values; none of them is secret).
2. Project → Settings → Domains → add `aitycoon.in` and `www.aitycoon.in` (redirect www → apex).
   Vercel issues the SSL certificate automatically.

## 2. DNS (Hostinger → Domains → aitycoon.in → DNS)

| Type | Name | Value |
|---|---|---|
| A | `@` | the IP Vercel shows for the domain (currently `216.198.79.1`) |
| CNAME | `www` | the CNAME Vercel shows (e.g. `cname.vercel-dns.com`) |
| A | `api` | the Lightsail instance's **static** IP |

Keep Hostinger's MX, SPF (`v=spf1 include:_spf.mail.hostinger.com ~all`) and DKIM records so OTP
mail is not marked as spam. Add DMARC if missing: TXT `_dmarc` → `v=DMARC1; p=none`.

## 3. Lightsail (API)

Lightsail networking: open ports 22, 80 and 443.

```bash
git clone https://github.com/tetycoon/academy_course2.git app && cd app
cp infrastructure/aitycoon.env.example .env && chmod 600 .env && nano .env   # fill every <...>

# SSL for api.aitycoon.in (DNS record from step 2 must resolve first; port 80 must be free)
sudo certbot certonly --standalone -d api.aitycoon.in
sudo cp /etc/letsencrypt/live/api.aitycoon.in/{fullchain,privkey}.pem infrastructure/nginx/ssl/

docker compose -f infrastructure/compose/docker-compose.prod.yml up -d --build   # runs migrations
# Create the admin account (only this row; the full seed would add demo courses)
docker compose -f infrastructure/compose/docker-compose.prod.yml exec -T postgres \
  psql -U antony -d antony_course_platform -c \
  "INSERT INTO \"Admin\" (id, email, name, role, \"updatedAt\") VALUES (gen_random_uuid()::text, 'admin@aitycoon.in', 'Admin', 'ADMIN', now()) ON CONFLICT (email) DO NOTHING;"
docker compose -f infrastructure/compose/docker-compose.prod.yml logs api | grep "Email provider"   # expect: SMTP
```

## 4. Checks

```bash
curl -fsS https://api.aitycoon.in/api/health
curl -s -o /dev/null -w "%{http_code}\n" https://aitycoon.in/admin      # 200 (SPA, no 404 on refresh)
```

Then in a browser: open `/admin-panel` → Send OTP → the code arrives at admin@aitycoon.in
(valid 5 minutes, 3 attempts, resend after 60 s) → enter it → lands on `/admin` → Trainers →
upload a photo → it shows on the home page.
