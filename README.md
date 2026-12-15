# Mattan Paluy — portfolio

My 3D animation portfolio, built with [EmDash](https://github.com/emdash-cms/emdash) (Astro) and running on Cloudflare Workers with D1 (database) and R2 (media storage).

Projects, pages and media are edited in the admin at `/_emdash/admin`. The content in `seed/seed.json` (my ArtStation work) is loaded once, when the setup wizard runs on a fresh site.

## Local development

```bash
bun install
bun dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. The site is at http://localhost:4321.

To start over with a clean local database, delete `.wrangler/state` and run `bun dev` again.

## Deploying

```bash
bun wrangler login
bun run deploy
```

The first deploy creates the `mattanart` D1 database and `mattanart-media` R2 bucket from `wrangler.jsonc`. Then open `https://<your-worker-url>/_emdash/admin` to run the setup wizard on the live site.

Based on the EmDash portfolio template. See the [EmDash docs](https://docs.emdashcms.com/) for more.
