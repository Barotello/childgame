# 🌟 Mino: Word Adventure

A fun, interactive, ad-free and privacy-first English word puzzle and literacy game designed for early learners (ages 4–7).

## ✨ Key Features
- 🐾 **41 Animals, 20 Fruits, Numbers, Colors, Flags & Body Parts**: 110 words in themed chapters.
- 🐐 **Mino the Companion**: Friendly mascot who says every word and helps when a child gets stuck.
- 🧩 **Three Activities**: Picture matching, listen-only rounds, and a letter-matching round at the end of each chapter.
- 🗺️ **Journey & Chapters**: Chapters unlock one after another; finishing a chapter earns bonus stars.
- 📒 **Sticker Album**: Every learned word becomes a collectible sticker; stars unlock special hero characters.
- 📱 **Phone & Tablet**: Layouts scale up on iPad and Android tablets.
- 🛡️ **Parent Center & Privacy**: Enforced screen-time breaks, daily word goals, fully offline, no third-party servers.

## Development

```bash
pnpm --filter @workspace/mobile test       # unit tests
pnpm --filter @workspace/mobile typecheck  # TypeScript
python artifacts/mobile/scripts/optimize_images.py  # convert new PNG artwork to WebP
```

Chapter contents live in `artifacts/mobile/constants/chapterPlan.ts`. Set
`DEV_UNLOCK_ALL_CHAPTERS` in `constants/curriculum.ts` to `true` only while testing.
