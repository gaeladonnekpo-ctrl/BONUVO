# Vercel Firewall & Accessibilité SEO (Lot 0)

Ce document décrit la configuration requise dans **Vercel → Project → Firewall** pour garantir que les moteurs de recherche (Googlebot, Bingbot) et les robots d'aperçu de liens (WhatsApp, Telegram, Facebook) puissent explorer `https://www.bonuvofr.com` sans blocage (`403 Vercel Security Checkpoint` / Code `705`).

## 1. Vérification des réglages Vercel Firewall

1. Ouvrir **Vercel Dashboard → BONUVO → Security / Firewall**.
2. Vérifier l'état de **Attack Challenge Mode** :
   - Si activé en permanence sans attaque DDoS en cours, **le désactiver** pour les pages publiques.
   - Si une protection renforcée est souhaitée, la limiter via une **Custom Rule** uniquement aux routes sensibles :
     - `/api/*` (hors `/api/health`)
     - `/fr/connexion`, `/en/connexion`
     - `/fr/admin/*`, `/en/admin/*`, `/admin/*`
3. Vérifier **Bot Protection / Bot Management** :
   - S'assurer que les **Verified Bots** (`Googlebot`, `Bingbot`, `Applebot`, etc.) sont en mode **Allow / Bypass** (jamais en `Challenge` ou `Deny`).
   - Ajouter une règle d'autorisation explicite (ou vérifier qu'aucune règle ne bloque) pour les User-Agents d'aperçus sociaux :
     - `WhatsApp`
     - `TelegramBot`
     - `facebookexternalhit`
     - `Twitterbot`
     - `LinkedInBot`
4. Ne **jamais** bloquer par géolocalisation les adresses IP américaines ou européennes sur les pages publiques (`/fr/*`, `/en/*`, `/sitemap.xml`, `/robots.txt`), car Googlebot et de nombreux crawlers opèrent depuis les États-Unis (`US`).

## 2. Procédure de validation (après application sur Vercel)

1. **Google Search Console → Inspection de l'URL → Tester l'URL en ligne** sur :
   - `https://www.bonuvofr.com/fr`
   - `https://www.bonuvofr.com/fr/bookmakers`
   - `https://www.bonuvofr.com/fr/bookmakers/1xbet`
   - Résultat attendu : code HTTP `200`, HTML complet rendu, aucune page « Vercel Security Checkpoint ».
2. **Aperçu de lien WhatsApp / Telegram / Meta Sharing Debugger** :
   - Partager `https://www.bonuvofr.com/fr` dans WhatsApp (ou tester dans le _Meta Sharing Debugger_).
   - Résultat attendu : titre, description et image Open Graph correctement affichés.
