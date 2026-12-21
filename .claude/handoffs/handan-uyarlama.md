# Handoff — handan-uyarlama (20 Ara 2026)

## Neredeyiz
- Handan'ın 11.11 diyet listesi Dean'e uyarlandı: `~/.ai/work/handan-diyet/dean-uyarlama.md` (§"Araştırma sonrası düzeltme" geçerli: ~0,7 kg/hf, protein her gün ≥150 g, protein günü ~1850 / sebze günü ~1650 kcal).
- Araştırma: `docs/research/kilo-kaybi-vs-kas-2026.md` (öncelik yağ kaybı, kas korunur).
- Salon 3 gün / 2 gün listesi + gidilemeyen gün planı: `docs/SALON-3-2-GUN-2026-12.md` (kopya; kaynak `~/.ai/work/saglik/salon-3-2-gun.md`).
- 43 yaş kontrol listesi (ASM ücretsiz olanlar işaretli): `~/.ai/work/saglik/43-yas-kontrol.md`.
- API (18.12 doğrulandı): son kilo 106,4 (14 Eki), son seans 25 Eki; sonrası kayıt yok.

## 20 Ara eklenenler
- Handan Hanım Dean'in yakını DEĞİL (Dean bekâr baba); liste yalnız şablon.
- Salon sayfası (resimli): https://claude.ai/artifact/4SmiXyx6ywYvn7mjGmFYGc — kaynak `~/.ai/work/saglik/build_salon_page.py` → `salon-program.html`. Göğüs/omuz/kol bölümlü, Arnold kalır (oturarak, dönüş baş hizasında), kablo dış rotasyon + face pull, kablo crunch (diz üstü), woodchop. Plank yok (tansiyon).
- Araştırmalar: `~/.ai/research/tendon-govde-2026-12.md`, `glp1-2026-12.md`, `samsung-apne-bolge-2026-12.md`; kontrol listesi `~/.ai/work/saglik/43-yas-kontrol.md`.
- Uyku apnesi: STOP-BANG ≥3 (horlama sesli, gündüz 12–13 uyku, erkek); boyun ölçülmedi. Omuz/kol ağrısı istirahatte de → hekim.
- Samsung apne kilidi: ülke kontrolü SIM şebekesinden (SHM: "mobil şebeke gerekli"). Watch 6 Classic sıfırlandı, S24'e (CSC ILO, SIM yok) eşli; SHM 1.5.3'te yalnız BP+ECG. ADB/CSC ile açılmaz. Watch 8 (SM-L500, TUR) Fold'a (SM-F971B, TUR) bağlı. KAPANDI — tekrar deneme.

## Dikkat (tekrarlama)
- Hip thrust / RDL ÖNERME — 12 Eki beli ağrıttı (PROGRAM §5).
- Dean'in programında bacak VAR (press+extension, abduction+curl).
- Repodaki "liste ②" Dean'in Eylül listesi, Handan'ınki değil.

## Bekleyen (Dean'den)
- Pzt 21.12 sabah aç tartı + bel + boyun çevresi.
- Aile hekimi: kan tahlili + uyku testi sevki + omuz ağrısı + GLP-1 adaylığı.
- Yeni kan tahlili (HbA1c, lipid, kreatinin+idrar albümin, ALT/AST) — sonuç 04.09 ile karşılaştırılacak.
- Uygulamaya plan yazma onayı.

## Tek sonraki adım
Tartı/bel gelince: `PUT /api/daily/2026-12-21`, `PROGRAM-2026-09.md` §4–5'e tarihli diyet + 3/2 gün listesi, `PUT /api/goals` weekly_loss_pct 0.65, `PUT /api/workout-plan` (Pzt A / Çar B / Cum A′), GET ile kanıt.

## 21 Ara 2026 (Pzt)
- Ölçüm: 105,75 kg · bel 109 (kemik hizası) · karın 110 (göbek deliği) · boyun 40 — hep sabah ~08:00, aynı yöntem. API daily 2026-12-21 yazılı.
- Bu hafta 2 gün: Salı + Perşembe (süre sınırı yok, evden çalışıyor). workout-plan PUT: 2 = Tüm vücut 1 (11 hareket), 4 = Tüm vücut 2 (10), diğer günler rest "Yürüyüş 30–45 dk". Katalogda olmayan: hammer curl, kablo baş üstü uzatma, woodchop → label'da.
- Sayfa: https://claude.ai/artifact/4SmiXyx6ywYvn7mjGmFYGc (v6, 2 gün önde). Doktor listesi: https://claude.ai/artifact/UtuvoqCis97gY86WwWvDsb
- Not: PUT label maxLength 40; python urllib'e User-Agent şart (Cloudflare 403).
- Bekleyen: goals weekly_loss_pct 0.65, PROGRAM-2026-09 §4–5 tarihli not, yeni kan tahlili.
