# Video Template — Reuse Guide

Built from `uea162/shipany-tanstack` (main). A reusable AI video template site with a Mock provider.

## What to change for a new vertical (only 2 files)

1. `src/content/video/config.ts` — brandName, hero copy, price/credits, `modelProvider`/`modelName`, `defaultAspectRatio` (default `16:9`)
2. `src/content/video/templates.ts` — template list: slug, name, description, category, prompt, poster, duration, tags, useCases

Pages, generator, player, pricing pack and API all read from those two files.

## Mock mode (default)

- Provider: `mock` (`videoSite.modelProvider`)
- `POST /api/video/generate` creates an `ai_task` (mediaType `video`), deducts credits via the base template's atomic credit flow, then immediately marks it `success` with:
  ```json
  { "videos": [{ "videoUrl": "<mockVideoUrl>", "thumbnailUrl": "/video-placeholder.svg", "duration": 5 }] }
  ```
- Mock video URL is configurable: `videoSite.mockVideoUrl` in config.ts (default is a public sample MP4)
- Homepage generator also has a public demo mode: signed-out visitors get a simulated progress + mock player without credits/login, so the flow can be demoed instantly.
- Failed tasks revoke credits via the base `ai-tasks` service.

## Going live with a real provider

Replace the mock block in `src/routes/api/video/generate.ts` with a Kie / Fal / Replicate call from `src/core/ai`, keep the same task shape, and poll in `src/routes/api/video/tasks/$id.ts` like the photo template does. Set `modelProvider` / `modelName` in config.ts.

## Routes

- `/` — hero + generator + template wall + how it works + FAQ
- `/templates` — template library
- `/templates/$slug` — template detail / SEO page (prompt, specs, use cases, how-to)
- `/my-videos` — signed-in user's video tasks (16:9 player)
- `/pricing` — base pricing page; video pack is `video_pack_100` ($4.99 / 100 credits) in `src/config/pricing.ts`
- `/api/video/generate`, `/api/video/tasks`, `/api/video/tasks/$id`

## Video spec

- Default aspect ratio: **16:9** (`aspect-video`) everywhere: generator preview, template cards, detail player, My Videos
- Also supported in config/generator: `9:16`, `1:1`
- Default duration: 5s, 24fps (config)

## Local dev

```bash
pnpm install
cp .env.example .env.development  # set AUTH_SECRET etc.
pnpm db:push
pnpm dev  # http://localhost:3000
pnpm build
```
