# Kelime Bulmaca

4–7 yaş çocuklar için çevrimdışı, reklamsız, 6 dilli kelime öğrenme oyunu (Expo / React Native).
Uygulama kodu `artifacts/mobile` altındadır.

## Kurulum ve çalıştırma

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/mobile run dev        # Expo geliştirme sunucusu
pnpm --filter @workspace/mobile run test       # birim testleri
pnpm --filter @workspace/mobile run typecheck  # tip kontrolü
```

## Önemli notlar

- Oyun ilerlemesi cihazda (AsyncStorage) **kelime id'si** ile saklanır. Kelime eklerken
  veya sıralamayı değiştirirken mevcut kelimelerin `id` değerlerini değiştirmeyin.
- Seslendirme şu an cihazın metin okuma (TTS) motoruyla yapılır; kayıtlı seslendirme
  eklemek için `artifacts/mobile/assets/narration/README.md` dosyasına bakın.
- Yayın öncesi adımlar: `artifacts/mobile/RELEASE_CHECKLIST.md`.
