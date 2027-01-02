# Evaitec Fit: Hareket Kılavuzu

Ana uygulamadan ayrı derlenen, yalnız hareketleri gösteren sürüm (`com.evaitec.moveguide`). Ekranlar `apps/web/src`'den gelir; hesap, kayıt, sağlık izni yok. Yalnız videolar internetten.

Katalog: ana katalog + `apps/web/src/data/moreExercises.ts` (figürleri `lib/figure/moreMoves.ts`), hatalar ve arama adları `data/guideNotes.ts`; birleştiren `lib/guideCatalog.ts`. Küçük resimler `public/thumbs/<id>-<man|woman>.webp`, kendi figürümüzden üretilir (`~/.ai/work/muscle-figure/app-test/thumbs.py`). free-exercise-db fotoğraflarının telifi belirsiz; herkese açık sürüme konmaz.

## Yeni dil

Kaynak dil Türkçe; ekranda yazı `t('Türkçe yazı')` ile geçer, anahtar yazının kendisidir (`apps/web/src/lib/i18n.ts`).

1. `apps/web/src/locales/en.ts` dosyasını kopyala (ör. `de.ts`), yazıları ve 96 hareketi çevir.
2. `apps/web/src/lib/langs.ts` içindeki `LANGS` listesine bir satır ekle. Dil düğmesi, telefon dilini tanıma ve arama kendiliğinden gelir.
3. `npx vitest run src/lib/i18n.test.ts` (apps/web içinde) eksik yazıyı, eksik hareketi ve uzun kısa adı söyler.
4. Gizlilik sayfası: `public/privacy.html` kopyası; dosya adı sözlükte `gizlilik.html` anahtarının karşılığıdır. Mağaza metni `store/listing.md`.

## Derleme

- Web paketi: `npm run build -w @wellness/guide` → `dist/` (canlı deneme: `/plan/sade/`, sondaki `/` şart)
- Android: `npm run android -w @wellness/guide`, sonra `android/` içinde `./gradlew :app:assembleDebug`
- Sürüm: `android/app/build.gradle` `versionCode` / `versionName`
- Play metni ve simge: `store/`
- Yayın paketi: yükleme anahtarı `~/.android-keys/evaitec-fit/key.properties` (repoda durmaz, market-kit `make_upload_key.py` üretir). Varsa `./gradlew :app:bundleRelease` imzalı AAB verir, yoksa imzasız çıkar.
