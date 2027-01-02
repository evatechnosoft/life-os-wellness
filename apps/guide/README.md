# Evaitec Fit: Hareket Kılavuzu

Ana uygulamadan ayrı derlenen, yalnız hareketleri gösteren sürüm (`com.evaitec.moveguide`). Ekranlar `apps/web/src`'den gelir; hesap, kayıt, sağlık izni yok. Fotoğraf ve videolar internetten.

- Web paketi: `npm run build -w @wellness/guide` → `dist/` (canlı deneme: `/plan/sade/`, sondaki `/` şart)
- Android: `npm run android -w @wellness/guide`, sonra `android/` içinde `./gradlew :app:assembleDebug`
- Sürüm: `android/app/build.gradle` `versionCode` / `versionName`
- Play metni ve simge: `store/`
- Yayın paketi: yükleme anahtarı `~/.android-keys/evaitec-fit/key.properties` (repoda durmaz, market-kit `make_upload_key.py` üretir). Varsa `./gradlew :app:bundleRelease` imzalı AAB verir, yoksa imzasız çıkar.
