# Tinigramm

Telegram uslubidagi tezkor real-time chat web-ilovasi (Next.js + Tailwind CSS + Supabase Realtime).

## Imkoniyatlar
- **Kirishda ism so‘rash:** Birinchi kirganda ism, ixtiyoriy `@username` va avatar rangini tanlash oynasi chiqadi.
- **Telegram ko‘rinishi:** Tungi va yorug‘ rejim, chatlar ro‘yxati, xabarlarga javob (*reply*), tezkor emoji paneli, yangi guruh/chat yaratish.
- **Supabase Realtime & Lokal Demo:** Supabase kaliti kiritilganda barcha qurilmalar orasida jonli ishlaydi; kalit kiritilmaganida lokal brauzer tablari orasida demo rejimda ishlaydi.

## Supabase ulash (`vgdlbfukvqjlcrmchjij`)
1. [Supabase Dashboard](https://supabase.com/dashboard/project/vgdlbfukvqjlcrmchjij/sql/new) → **SQL Editor** bo‘limida `supabase/schema.sql` faylidagi SQL kodni ishga tushiring.
2. **Project Settings → API Keys** bo‘limidan `Publishable / anon` kalitni oling.
3. `.env.local.example` faylidan `.env.local` yarating va kalitni kiriting (yoki ilovadagi Supabase sozlash tugmasi orqali kiriting):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://vgdlbfukvqjlcrmchjij.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=SIZNING_ANON_KALITINGIZ
   ```

## Lokal ishga tushirish
```bash
npm install
npm run dev
```
