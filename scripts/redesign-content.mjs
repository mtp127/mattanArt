// One-off content update for the redesign, run from the project folder:
//   node scripts/redesign-content.mjs <media-folder>
// Uses the EmDash CLI login stored in ~/.config/emdash/auth.json.
// Safe to re-run: it skips fields and projects that already exist and
// reuses uploaded media with the same file name.
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, basename } from "node:path";
import { EmDashClient } from "emdash/client";

const SITE = "https://mattanart.mattan.workers.dev";
const MEDIA = process.argv[2];
if (!MEDIA || !existsSync(MEDIA)) throw new Error("Pass the media folder");

const store = JSON.parse(readFileSync(join(homedir(), ".config/emdash/auth.json"), "utf8"));
const cred = store[SITE] ?? store[new URL(SITE).origin];
if (!cred?.accessToken) throw new Error(`No EmDash login for ${SITE}; run npx emdash login --url ${SITE}`);
const client = new EmDashClient({ baseUrl: SITE, token: cred.accessToken, refreshToken: cred.refreshToken });

const log = (...a) => console.log("•", ...a);

// ---- 1. Schema --------------------------------------------------------
const NEW_FIELDS = [
	{ slug: "section", label: "Section", type: "select", required: true, defaultValue: "Current work", translatable: false,
	  validation: { options: ["Current work", "Older work"] } },
	{ slug: "preview_video", label: "Card clip", type: "file", validation: null },
	{ slug: "highlights", label: "Card line", type: "string", validation: null },
	{ slug: "kicker", label: "Home hero label", type: "string", validation: null },
	{ slug: "hero_text", label: "Home hero text", type: "text", validation: null },
	{ slug: "role", label: "My role", type: "text", validation: null },
	{ slug: "tools", label: "Tools", type: "string", validation: null },
	{ slug: "team", label: "Team", type: "text", validation: null },
	{ slug: "breakdown", label: "Breakdown", type: "repeater", validation: { maxItems: 12, subFields: [
		{ slug: "label", label: "Label (after the number)", type: "string" },
		{ slug: "heading", label: "Heading", type: "string" },
		{ slug: "text", label: "Text", type: "text" },
		{ slug: "video_1", label: "Clip 1 video link (.mp4)", type: "url" },
		{ slug: "poster_1", label: "Clip 1 poster", type: "image" },
		{ slug: "caption_1", label: "Clip 1 caption", type: "string" },
		{ slug: "video_2", label: "Clip 2 video link (.mp4)", type: "url" },
		{ slug: "poster_2", label: "Clip 2 poster", type: "image" },
		{ slug: "caption_2", label: "Clip 2 caption", type: "string" },
	] } },
	{ slug: "credits", label: "Team credits", type: "text", validation: null },
];
const col = await client.collection("projects");
const have = new Set(col.fields.map((f) => f.slug));
for (const field of NEW_FIELDS) {
	if (have.has(field.slug)) { log(`field ${field.slug} exists`); continue; }
	await client.createField("projects", field);
	log(`added field ${field.slug}`);
}
client.fieldSchemaCache?.clear?.();

// ---- 2. Media ---------------------------------------------------------
const existing = new Map();
for (let cursor; ;) {
	const page = await client.mediaList({ limit: 100, cursor });
	for (const m of page.items ?? []) existing.set(m.filename, m);
	cursor = page.nextCursor;
	if (!cursor) break;
}
async function upload(file, alt) {
	const name = basename(file);
	let item = existing.get(name);
	if (!item) {
		const type = name.endsWith(".mp4") ? "video/mp4" : name.endsWith(".jpg") ? "image/jpeg" : undefined;
		item = await client.mediaUpload(readFileSync(join(MEDIA, file)), name, { alt, contentType: type });
		existing.set(name, item);
		log(`uploaded ${name}`);
	}
	return item;
}
const url = (item) => `${SITE}/_emdash/api/media/file/${item.storageKey}`;
const image = (item, alt) => ({ provider: "local", id: item.id, alt, width: item.width ?? undefined, height: item.height ?? undefined,
	mimeType: item.mimeType, filename: item.filename, meta: { storageKey: item.storageKey } });
const file = (item) => ({ provider: "local", id: item.id, mimeType: item.mimeType, filename: item.filename, meta: { storageKey: item.storageKey } });

const m = {};
for (const [key, f, alt] of [
	["hero", "pp-hero.mp4"], ["heroPoster", "pp-bartender.jpg", "Beatrice, the bartender doll, in Porcelain Pour"],
	["shatter", "pp-shatter.mp4"], ["shatterPoster", "pp-shatter.jpg", "Porcelain Pour in the Unreal editor"],
	["facerig", "pp-facerig.mp4"], ["facerigPoster", "pp-facerig.jpg", "Beatrice’s face rig"],
	["cleaning", "pp-cleaning.mp4"], ["cleaningPoster", "pp-cleaning.jpg", "Beatrice animation render"],
	["counter", "pp-counter.mp4"], ["counterPoster", "pp-counter.jpg", "Beatrice animation render"],
	["ragdoll", "pp-ragdoll.mp4"], ["ragdollPoster", "pp-ragdoll.jpg", "Physics ragdoll on a proxy rig"],
	["walk", "pp-walk.mp4"], ["walkPoster", "pp-walk.jpg", "The bar level in Porcelain Pour"],
	["still", "stilllife-card.mp4"], ["stillPoster", "stilllife.jpg", "3D still life"],
	["film", "shortfilm.mp4"], ["filmCard", "shortfilm-card.mp4"], ["filmPoster", "shortfilm.jpg", "Still from Epic Car Jump"],
]) m[key] = { item: await upload(f, alt), alt };

// ---- 3. Projects ------------------------------------------------------
const clip = (v, p, caption) => ({ video: url(m[v].item), poster: image(m[p].item, m[p].alt), caption });

const NEW_PROJECTS = [
	{ slug: "3d-still-life", status: "published", data: {
		title: "3D still life", section: "Current work", year: "2026", highlights: "VIST 275",
		client: "VIST 275, Texas A&M",
		featured_image: image(m.stillPoster.item, "3D still life"), preview_video: file(m.still.item),
	} },
	{ slug: "epic-car-jump", status: "published", data: {
		title: "Epic Car Jump", section: "Current work", highlights: "Animation · Maya · UE5 Level Sequencer",
		featured_image: image(m.filmPoster.item, m.filmPoster.alt), video: file(m.film.item), preview_video: file(m.filmCard.item),
		role: "Animated the main character in Maya and put the film together in Unreal Engine 5’s Level Sequencer.",
		tools: "Maya, Unreal Engine 5 Level Sequencer",
		client: "One-minute short film assignment",
		credits: "Voice acting: Jay Ranero\nMain character rig: provided by the professor\nOther assets: Fab, Sketchfab, Pixabay and YouTube",
	} },
	// Created last, so it is the newest project and leads Current work
	{ slug: "porcelain-pour", status: "published", data: {
		title: "Porcelain Pour", section: "Current work", year: "2026",
		kicker: "Latest · UE5 game · Team of 5 · 2026",
		hero_text: "Beatrice, the bartender doll. I made her rig, animation, physics rig and Niagara VFX, and brought her into Unreal Engine 5.",
		summary: "A first-person game set in an abandoned art deco hotel. You play Billy, a cleaning doll racing the clock to repair Beatrice, the last bartender doll. Made by a team of five in Unreal Engine 5.",
		highlights: "Rig · Animation · Physics rig · Niagara VFX · UE5",
		featured_image: image(m.heroPoster.item, m.heroPoster.alt), video: file(m.hero.item), preview_video: file(m.shatter.item),
		role: "Beatrice’s rig, animation, physics rig, Niagara VFX and UE5 setup. Modeled many of the bar props and surfaced some of them.",
		tools: "Blender, Maya, Unreal Engine 5, Niagara",
		team: "Gabriel Lamas, Charlotte Horne, Sabel Ganske, Jay Ranero and Mattan Paluy.",
		client: "VIST 275, Texas A&M, Fall 2026",
		breakdown: [
			{ label: "Rig", heading: "Beatrice’s rig", ...flat(clip("facerig", "facerigPoster")) },
			{ label: "Animation", heading: "Animation", ...flat(clip("cleaning", "cleaningPoster"), clip("counter", "counterPoster")) },
			{ label: "Physics and VFX", heading: "Physics and VFX",
			  text: "Beatrice isn’t built to break, so the physics ragdoll runs on a separate proxy rig. The ragdoll clip is an outdated demo.",
			  ...flat(clip("shatter", "shatterPoster"), clip("ragdoll", "ragdollPoster", "Physics ragdoll on a proxy rig (outdated demo)")) },
			{ label: "In the level", heading: "The bar",
			  text: "Beyond Beatrice, I modeled many of the props that dress the bar and surfaced several of them.",
			  ...flat(clip("walk", "walkPoster")) },
		],
		credits: "Charlotte Horne, level design\nSabel Ganske, 3D art\nGabriel Lamas, project manager\nJay Ranero, 2D art\nMattan Paluy, 3D art, rigging, animation, VFX",
	} },
];
function flat(a, b) {
	const out = {};
	if (a) Object.assign(out, { video_1: a.video, poster_1: a.poster, caption_1: a.caption });
	if (b) Object.assign(out, { video_2: b.video, poster_2: b.poster, caption_2: b.caption });
	return out;
}

async function find(slug) {
	try { return await client.get("projects", slug); } catch { return null; }
}
for (const p of NEW_PROJECTS) {
	if (await find(p.slug)) { log(`project ${p.slug} exists, skipped`); continue; }
	await client.create("projects", { slug: p.slug, data: p.data, status: p.status });
	const created = await find(p.slug);
	if (p.status === "published" && created?.status !== "published") await client.publish("projects", p.slug);
	log(`created ${p.slug} (${p.status})`);
}

// Existing projects: their section, card line, and summaries cut back to
// what Mattan wrote
const UPDATES = {
	"wind-bot": { section: "Current work", highlights: "Character animation · Rig · Blender", summary: "" },
	"fish-deformation-rig": { section: "Current work", highlights: "Creature rig · Path-driven swim · Photoscan" },
	"spiderbot": { section: "Current work", highlights: "Multi-leg locomotion · Model, rig, animation", summary: "" },
	"viz-admission-portfolio": { section: "Older work", highlights: "Accepted transfer portfolio" },
	"running-cycle": { section: "Older work", highlights: "2D, Photoshop and Animate" },
};
for (const [slug, patch] of Object.entries(UPDATES)) {
	const item = await client.get("projects", slug);
	await client.update("projects", slug, { data: { ...item.data, ...patch }, _rev: item._rev });
	log(`updated ${slug}`);
}

// ---- 4. Pages and menu -------------------------------------------------
const home = await client.get("pages", "home");
const layout = (home.data.layout ?? []).map((b) =>
	b._type === "portfolio_statement"
		? { ...b, text: "3D animator and technical artist.", label: "Visualization student at Texas A&M." }
		: b._type === "portfolio_selected_work" ? { ...b, heading: "Current work" } : b,
);
await client.update("pages", "home", { data: { ...home.data, layout }, _rev: home._rev });
log("updated home");

const about = await client.get("pages", "about", { raw: true });
const content = (about.data.content ?? []).filter((b) => !JSON.stringify(b).includes("I enjoy the technical side"));
if (content.length !== (about.data.content ?? []).length) {
	await client.request("PUT", `/content/pages/about`, { data: { ...about.data, content }, _rev: about._rev });
	log("removed the unconfirmed sentence from About");
}

const WANT = [
	["Current work", "/#current"], ["Older work", "/#older"], ["About", "/#about"], ["Contact", "#contact"],
];
const menu = await client.menu("primary");
const items = menu.items ?? menu.menu?.items ?? [];
for (const item of items) await client.request("DELETE", `/menus/primary/items/${item.id}`);
for (const [i, [label, href]] of WANT.entries()) {
	await client.request("POST", `/menus/primary/items`, { type: "custom", label, customUrl: href, sortOrder: i });
}
log("menu set");
await client.invalidateCache?.({}).catch(() => {});
console.log("done");
