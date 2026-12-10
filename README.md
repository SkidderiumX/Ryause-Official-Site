# Ryause Official Site

**Live:** <https://skidderiumx.github.io/Ryause-Official-Site/>

The official landing page for **Ryause**, a free Minecraft 1.8.9 Forge client built from
Raven B4 u20.

The site is plain HTML, CSS and JavaScript with no build step and no dependencies. It can be
served by GitHub Pages, Codeberg Pages, Cloudflare Pages, or any static host.

## Layout

```
index.html              landing page
clickgui.html           interactive ClickGUI preview
login.html              Discord OAuth2 callback / sign-in page
404.html                not-found page
robots.txt
assets/
    favicon.svg
    css/style.css       design tokens and all styles
    css/clickgui.css    GUI preview layout, colours and animations
    js/site.js          profile loading, navigation, copy buttons
    js/clickgui.js      ClickGUI preview engine (layout, state, profiles)
    js/auth.js          Discord login (OAuth2 + PKCE) and header account chip
    data/modules.js     generated module + setting dump (window.RYAUSE_MODULES)
    fonts/Monocraft.woff2  pixel font used inside the GUI canvas
    fonts/OFL.txt       Monocraft SIL Open Font License
    img/gui.png         ClickGUI screenshot
tools/
    export-modules.py   regenerates assets/data/modules.js
supabase/
    schema.sql          profiles table, RLS policies and signup trigger
```

## Discord login

Login is handled by **Supabase Auth** with the Discord provider. The browser only ever sees the
Supabase **publishable key**; the Discord Client Secret lives in the Supabase dashboard, and the
Row Level Security policies in `supabase/schema.sql` protect the data.

Setup:

1. Supabase dashboard → **Authentication → Providers → Discord** → enable, then paste the
   Discord application's **Client ID** and **Client Secret**.
2. Discord Developer Portal → **OAuth2 → Redirects** → add the callback Supabase shows you:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   (Not `login.html` — Discord now talks to Supabase, which forwards the user back to the site.)
3. Supabase → **Authentication → URL Configuration**:
   - **Site URL:** `https://skidderiumx.github.io/Ryause-Official-Site/`
   - **Redirect URLs:** `https://skidderiumx.github.io/Ryause-Official-Site/**`,
     `http://localhost:3000/**`, `http://127.0.0.1:3000/**`
4. Put the project URL and publishable key at the top of `assets/js/auth.js`.
5. Run `supabase/schema.sql` in the SQL Editor once; the trigger creates a `profiles` row on
   first login.

The requested scope is Supabase's default for Discord (`identify` plus `email`); the site only
stores and shows the username, display name and avatar. Sessions are persisted by `supabase-js`
and refreshed automatically; **Log out** in the header menu clears them.

> **Local preview:** add `http://localhost:3000/login.html` (and the `127.0.0.1` variant) to the
> Supabase redirect allow list, then serve the folder with the command below. Registration is
> implicit — the first Discord login inserts the profile row — while profile editing and
> server-side data are intentionally not implemented yet.

## Local preview

Opening `index.html` from disk works, but the profile list needs HTTP (the browser blocks
`fetch` for `file://` URLs). Serve the folder instead:

```powershell
python -m http.server 3000
# then open http://localhost:3000
```

Any static server works. There is nothing to compile.

## Profiles

The profile cards are read at runtime from the separate
[Ryause-Official-Profiles](https://github.com/SkidderiumX/Ryause-Official-Profiles) repository:

1. `index.json` is fetched from `raw.githubusercontent.com`.
2. If raw is unreachable, the same file is fetched from jsDelivr.
3. Each card links to the raw profile JSON so it can be downloaded directly.

The repository and branch are constants at the top of `assets/js/site.js`:

```js
var PROFILES_REPO = "SkidderiumX/Ryause-Official-Profiles";
var BRANCH = "main";
```

To add or edit a profile, change the profile repository — this site picks it up on the next
load. Nothing here needs to be redeployed.

## ClickGUI preview

`clickgui.html` is a standalone, interactive replica of the in-game ClickGUI. It mirrors the
client's own layout maths, colours and timings (92px columns, 13px titles, 320ms category
open, 280ms module expand) so the browser preview behaves like the real screen. You can
toggle modules, open every setting, edit binds, drag categories to reorder them, and load an
official profile.

The replica is a preview only: it never talks to a running client and never installs
anything into Minecraft. Module state is saved in `localStorage` under `ryause.clickgui.v1`,
keyed by `category/name`.

### Module data

The preview does not fetch `modules.json` at runtime — `file://` and GitHub Pages both block
that in different ways. Instead the dump is compiled into `assets/data/modules.js`, which
defines `window.RYAUSE_MODULES`. Regenerate it after the client's module dump changes:

```powershell
python tools/export-modules.py
```

The script reads `Ryause/src/main/resources/assets/clickgui/modules.json` and writes the
JavaScript file. Entries whose constructor failed in the dump (no `name`) are skipped, which
is why the site advertises 115 modules rather than the 116 raw JSON records.

### Pixel font

Text inside the GUI canvas uses [Monocraft](https://github.com/IdreesInc/Monocraft), a
Minecraft-style pixel font licensed under the SIL Open Font License. The font is bundled as
`assets/fonts/Monocraft.woff2` and applied through the `--cg-font` custom property, scoped to
`.cg-canvas`; the surrounding site chrome keeps its normal sans/mono stack. The license is
included at `assets/fonts/OFL.txt`.

## Editing

| What | Where |
| --- | --- |
| Copy, sections, FAQ | `index.html` |
| Colours, spacing, typography | `:root` in `assets/css/style.css` |
| Profile repository, refresh behaviour | `assets/js/site.js` |
| Client download link | `#download` in `index.html` (latest build links to the GitHub release asset) |
| Screenshot | `assets/img/gui.png` |
| GUI preview layout, colours, animations | `assets/css/clickgui.css` |
| GUI preview behaviour, state, profile loading | `assets/js/clickgui.js` |
| Module and setting data | `assets/data/modules.js` (regenerate, don't hand-edit) |

Design tokens follow the client's ClickGUI palette: `--blue: #189aff`, `--purple: #7c5cff`,
with a dark `#070a10` background.

The stylesheets and preview scripts carry a `?v=` query in the HTML. Bump it whenever you
change those files so returning visitors and GitHub Pages' short asset cache pick up the new
version immediately.

## Deploying with GitHub Pages

```powershell
git remote add origin https://github.com/SkidderiumX/Ryause-Official-Site.git
git push -u origin main
```

Then in the repository: **Settings → Pages → Build and deployment → Deploy from a branch →
`main` / `(root)`**. The site is published at `https://skidderiumx.github.io/Ryause-Official-Site/`.

Because the site lives at a subpath on `github.io`, keep asset links relative (they are).
`404.html` is fully self-contained so it renders correctly from any path.

## Credits

Ryause is built on the work of Chef, Sande, Abusez and Mega. Not affiliated with Mojang
Studios or Microsoft.
