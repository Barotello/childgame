# Yayın Kontrol Listesi

- Apple ve Google geliştirici hesaplarındaki uygulama kimliklerini doğrula.
- Gizlilik politikasına yasal unvan, iletişim, tarih ve herkese açık URL ekle.
- Çocuklara yönelik yaş derecelendirmesi ve mağaza veri güvenliği formlarını doldur.
- Telefon ve tablet ekran görüntülerini gerçek release build'den üret.
- Düşük ve orta seviye Android cihazlarda açılış, ses, video ve bellek testi yap.
- iPhone'da VoiceOver; Android'de TalkBack ile ana akışları doğrula.
- Türkçe ve İngilizce kelime listesini eğitim uzmanı/anadil editörü ile onayla.
- Production imzalama anahtarlarını EAS'in güvenli kimlik bilgisi deposunda oluştur.
- Uygulamayı çevrimdışı ve uçak modunda baştan sona test et.
- `constants/curriculum.ts` içindeki `DEV_UNLOCK_ALL_CHAPTERS` değerinin `false` olduğunu doğrula.
- Yeni PNG çizimleri ekledikten sonra `python scripts/optimize_images.py` çalıştır (orijinaller `assets-source/` klasörüne taşınır, uygulamaya dahil edilmez).
- iPad ve Android tablette dikey ekranda tüm ekranları kontrol et (`supportsTablet: true`).
