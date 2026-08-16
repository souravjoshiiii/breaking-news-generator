# SKS News 24x7 Breaking News Generator

SKS News 24x7 Breaking News Generator is a production-oriented Next.js application for creating Hindi breaking-news posters and videos from raw text, uploaded images, or uploaded videos.

The app generates branded SKS News 24x7 outputs with a red breaking-news layout, Hindi typography, media preview/output, social branding, PNG/JPG poster downloads, and MP4 video downloads.

## Core Features

- Generate Hindi breaking-news content from raw news text.
- Analyze uploaded images and create a branded poster.
- Process uploaded videos and create an MP4 breaking-news video.
- Use fixed SKS News 24x7 branding across all generated outputs.
- Export poster outputs as PNG and JPG.
- Export video outputs as MP4.
- Store generation history in PostgreSQL through Prisma.
- Admin dashboard for history, search, delete, and regenerate.
- Local fallback generation when database or cloud services are unavailable.
- FFmpeg-based video composition with PNG overlays for reliable Hindi text rendering.
- Cloudinary upload support for media outputs in deployed environments.

## Tech Stack

- Next.js 15
- TypeScript
- TailwindCSS
- ShadCN-style reusable UI components
- Next.js API Routes
- Prisma ORM
- PostgreSQL
- NextAuth
- OpenAI API
- Cloudinary
- Sharp
- FFmpeg
- Docker
- Render/Railway Docker deployment config

## Project Structure

```text
app/                         Root App Router compatibility exports
src/app/                     Main Next.js app routes and API routes
src/components/              UI and feature components
src/lib/                     Constants, env, Prisma, validators, utilities
src/services/                OpenAI, Cloudinary, poster, video, and file services
prisma/schema.prisma         Database schema
Dockerfile                   Production Docker image with FFmpeg
railway.json                 Railway deployment config
render.yaml                  Render Docker blueprint config
docker-compose.yml           Local PostgreSQL helper
```

## Environment Variables

Create `.env` from `.env.example`.

Required for full production behavior:

```env
DATABASE_URL=
NEXTAUTH_SECRET=
NEXTAUTH_URL=
OPENAI_API_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Optional:

```env
OPENAI_TEXT_MODEL=gpt-4o-mini
OPENAI_VISION_MODEL=gpt-4o-mini
OPENAI_TRANSCRIBE_MODEL=whisper-1
CLOUDINARY_FOLDER=sks-news-24x7
FFMPEG_PATH=
FFPROBE_PATH=
```

The app can still create local fallback posters/videos without all cloud variables, but deployed video sharing works best when Cloudinary is configured.

For Render production, do not set `PORT` manually. Render injects `PORT`; the Docker image binds to `0.0.0.0` and the generated Next.js standalone server reads `process.env.PORT`.

## Local Setup

Install dependencies:

```bash
npm install
```

Start PostgreSQL with Docker:

```bash
docker compose up postgres -d
```

Generate Prisma client:

```bash
npm run db:generate
```

Apply database schema:

```bash
npm run db:migrate
```

Run locally:

```bash
npm run dev -- -H 127.0.0.1 -p 3100
```

Open:

```text
http://127.0.0.1:3100/
```

For phone testing on the same Wi-Fi, use your Mac IP:

```bash
ipconfig getifaddr en0
npm run dev -- -H 0.0.0.0 -p 3100
```

Then open:

```text
http://YOUR_MAC_IP:3100/
```

## Build And Verify

Run type checking:

```bash
npm run typecheck
```

Run production build:

```bash
npm run build
```

Run layout rules:

```bash
npm run test:layouts
```

Run standalone production server:

```bash
npm run start:standalone
```

Apply committed Prisma migrations to a production database:

```bash
npm run db:deploy
```

Create the first admin user after `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are configured:

```bash
npm run admin:create
```

## Render Free Web Service Deployment

This app should be deployed on Render as a Docker Web Service, not as a static site. The Node.js runtime is required for API routes, Prisma, Sharp poster rendering, FFmpeg video rendering, authentication, and local temporary file processing.

Render-specific behavior:

- Render injects `PORT`; do not hardcode it.
- The container binds to `0.0.0.0` through the Dockerfile.
- The health check path is `/api/health`.
- Render Free filesystem storage is ephemeral. Cloudinary should be configured for persistent generated poster/video URLs.
- Local `/api/media/[file]` fallback is useful for short-lived generated files, but those files can disappear after a restart or redeploy.
- Free services can sleep after inactivity, so the first request after sleep may be slower.

Required Render environment variables:

```text
DATABASE_URL
NEXTAUTH_SECRET
NEXTAUTH_URL
OPENAI_API_KEY
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Recommended/default Render environment variables:

```text
NODE_ENV=production
OPENAI_TEXT_MODEL=gpt-4o-mini
OPENAI_VISION_MODEL=gpt-4o-mini
OPENAI_TRANSCRIBE_MODEL=whisper-1
CLOUDINARY_FOLDER=sks-news-24x7
```

Do not set `FFMPEG_PATH` or `FFPROBE_PATH` on Render unless you intentionally override the Docker image. The Docker image installs FFmpeg and ffprobe into `PATH`.

Manual Render checklist:

1. Push the repository to GitHub.
2. Open Render.
3. Select **New → Web Service**.
4. Connect the GitHub repository.
5. Choose **Docker** as the runtime.
6. Select the Free plan.
7. Add the required environment variables.
8. Deploy.
9. Copy the Render URL.
10. Set `NEXTAUTH_URL=https://<render-service>.onrender.com`.
11. Redeploy.
12. Run `npm run db:deploy` against the production `DATABASE_URL` before using admin/history.
13. Run `npm run admin:create` with production `ADMIN_EMAIL` and `ADMIN_PASSWORD` if you need admin login.
14. Test text poster, image poster, video generation, admin login, and `/api/health`.

## Railway Deployment

Set Railway hostname:

```bash
railway variables set HOSTNAME=0.0.0.0
```

Deploy:

```bash
railway up
```

Generate or attach Railway domain:

```bash
railway domain --port 3000
```

Check deploy logs:

```bash
railway logs --deployment
```

## Important Behavior

- The app validates that at least one input exists: news text, image, or video.
- Image outputs create posters.
- Video outputs create MP4 videos.
- If PostgreSQL is unavailable, the app falls back to local generation.
- If Cloudinary is unavailable, local video output is served through `/api/media/[file]`.
- If video generation fails, the UI shows a video error instead of silently creating a poster.
- Generated preview card uses SKS News 24x7 branding and a 420px red breaking-news card design.
- Hindi text uses a Devanagari-capable font stack, including Noto Sans Devanagari.

## Manual Test Checklist

1. Open the home page.
2. Confirm the right-side preview uses the current adaptive broadcast layout:
   - compact SKS News 24x7 header
   - compact `बड़ी खबर` alert strip
   - no separate headline card
   - photo/video mode keeps media near half-height and gives meaningful space to content
   - content-only mode removes media placeholders and makes the news content dominant
   - no `मुख्य बिंदु` heading
   - no broken emoji or missing-glyph codes
   - no horizontal text overflow, clipping, or large empty red areas
3. Submit with only news text.
4. Confirm a poster is generated, content fills the center area naturally, and download buttons appear.
5. Submit with image only.
6. Confirm image appears inside the generated poster and never leaves a black placeholder if it fails.
7. Submit with text plus image.
8. Confirm image and news content have nearly equal visual importance and Hindi renders without overlap.
9. Submit with video.
10. Confirm the output type is video and MP4 preview/download appears.
11. Test vertical, square, and landscape output sizes.
12. Open the admin dashboard and verify history/search/delete/regenerate.
13. Test without PostgreSQL running and confirm local fallback still works.
14. Test deployed version with Cloudinary variables set and confirm video MP4 loads on desktop and phone.

## Ready-Made Testing Prompt

Use this prompt to ask another AI agent or tester to verify the project:

```text
You are a senior QA engineer testing a Next.js 15 TypeScript application called "SKS News 24x7 Breaking News Generator".

Goal:
Verify that the app correctly generates branded Hindi breaking-news posters and videos from text, images, and videos.

Project behavior:
- User can enter News Date, News Content, Image Upload, Video Upload, and Output Size.
- At least one of News Content, Image, or Video must be provided.
- Text or image input should generate a poster.
- Video input should generate an MP4 video.
- Generated media must use fixed SKS News 24x7 branding.
- Hindi text must render correctly without boxes, clipping, or overlap.
- If server generation fails for a video, the app must show a real error and must not silently create a poster.

UI design to verify:
- Right-side preview card width is 420px.
- Header is compact, professional, and branded SKS News 24x7.
- Alert strip says बड़ी खबर and stays compact.
- There is no separate headline card.
- Photo mode order is Header -> बड़ी खबर -> Image -> News Content -> Footer.
- Photo/video media never exceeds about half the poster height.
- News content receives meaningful space below media.
- Content-only mode has no image placeholder and makes news content the dominant visual element.
- The `मुख्य बिंदु` heading is not rendered.
- Long unspaced text wraps safely instead of overflowing.
- Broken emoji/missing-glyph codes are never visible.
- No text or UI elements should overlap at desktop or mobile widths.

Functional tests:
1. Run npm run typecheck.
2. Run npm run build.
3. Start the app locally on http://127.0.0.1:3100/.
4. Submit only Hindi news text and verify poster generation.
5. Submit only an image and verify poster generation includes the image.
6. Submit image plus text and verify image/content balance.
7. Submit a small MP4 video and verify MP4 output preview and download.
8. Test output sizes: 1080x1920, 1080x1080, and 1920x1080.
9. Verify generated video uses FFmpeg overlay and keeps SKS branding.
10. Verify /api/media/[file] can serve fallback MP4 files.
11. Verify deployed version works on desktop and phone when Cloudinary variables are configured.
12. Verify validation error appears when no text/image/video is provided.

Report:
- List all bugs with exact reproduction steps.
- Include screenshots for layout issues.
- Include console/network errors for API/video failures.
- Confirm whether poster download, JPG download, PNG download, and MP4 download work.
```

## Troubleshooting

Database connection error:

```text
Can't reach database server at localhost:5432
```

Fix:

```bash
docker compose up postgres -d
```

Local server unreachable:

```bash
cd /Users/souravjoshi/Documents/Codex/2026-05-29/you-are-a-senior-full-stack && npm run dev -- -H 127.0.0.1 -p 3100
```

Phone cannot open local app:

- Do not use `127.0.0.1` on phone.
- Use Mac Wi-Fi IP with `-H 0.0.0.0`.

Railway URL unreachable:

```bash
railway logs --deployment
railway domain --port 3000
```

Video not working on deploy:

- Confirm FFmpeg is installed through Dockerfile.
- Confirm `HOSTNAME=0.0.0.0`.
- Confirm Cloudinary variables are set.
- Check `/api/generate` response and `/api/media/[file]` response.
