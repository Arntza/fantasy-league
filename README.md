# Fantasy League Starter (Vite + React + TS + Tailwind)

En komplett, liten app med privat fantasy-liga-widget som du kan hoste på HTTPS (Vercel/Netlify/Firebase) og embedde i Wix via URL (iframe).

## Kom i gang
```bash
npm install
npm run dev
# åpne http://localhost:5173
```

Bygg for produksjon:
```bash
npm run build
npm run preview
```

Deploy: push til GitHub og koble til Vercel/Netlify/Cloudflare Pages – SSL/HTTPS er automatisk.

## Embedde i Wix
1) Deploy prosjektet (f.eks. Vercel → du får en https://-URL).
2) I Wix: Add → Embed → "Embed a Site" → lim inn URLen.
3) Justér størrelsen, og publish.

## Firebase (valgfritt)
Vil du dele ligaen mellom flere brukere/enheter, kan du bygge videre med Firebase Firestore og Auth.
Denne starteren lagrer alt lokalt i nettleseren (localStorage).
