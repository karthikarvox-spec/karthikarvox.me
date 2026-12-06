# karthikarvox.me

Portfolio site for Karthikeyan S, built as a deck ("Now presenting"). One static page: `index.html`,
`css/site.css`, `js/site.js`, the tool icons under `assets/icons/` and the resume PDF under `assets/`.
No build step. Work images and the profile photo load from Behance; the brand pitch boards are in `assets/pitch/`.

## Preview locally

```bash
python3 -m http.server 8787 --bind 127.0.0.1
```

Then open http://127.0.0.1:8787/

## Deploy to GitHub Pages (free, custom domain)

1. Create an empty repository on GitHub, for example `karthikarvox.me`, and push this folder to its `main` branch:

   ```bash
   git init
   git add .
   git commit -m "Portfolio site"
   git branch -M main
   git remote add origin https://github.com/karthikarvox-spec/karthikarvox.me.git
   git push -u origin main
   ```

2. On GitHub: Settings, Pages, Source "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
3. Still under Pages, set Custom domain to `karthikarvox.me` and save. The `CNAME` file in this folder keeps it set
   on later pushes. Tick "Enforce HTTPS" once the certificate is issued (a few minutes after DNS resolves).

### DNS at your domain registrar

Add these records for `karthikarvox.me`:

| Type  | Host | Value                              |
|-------|------|------------------------------------|
| A     | @    | 185.199.108.153                    |
| A     | @    | 185.199.109.153                    |
| A     | @    | 185.199.110.153                    |
| A     | @    | 185.199.111.153                    |
| AAAA  | @    | 2606:50c0:8000::153                |
| AAAA  | @    | 2606:50c0:8001::153                |
| AAAA  | @    | 2606:50c0:8002::153                |
| AAAA  | @    | 2606:50c0:8003::153                |
| CNAME | www  | `karthikarvox-spec.github.io` |

Remove any parking A record or URL forward the registrar added. DNS changes take from minutes to a day.
Check with `dig karthikarvox.me +short`; it should list the four A addresses.

## Alternatives

- Netlify: drag this folder onto app.netlify.com/drop, then Domain settings, add `karthikarvox.me`, and point the
  registrar's A record to Netlify's load balancer address shown there (or change the nameservers to Netlify's).
- Cloudflare Pages: connect the GitHub repository, framework preset "None", output directory `/`, then add the
  custom domain under the project's Custom domains tab.

## Editing

- Copy and sections: `index.html`. Each `<section data-slide="...">` is one slide; the presenter bar reads
  the `data-slide` name, and the arrow keys move between sections.
- Styles: `css/site.css`. Behaviour (intro card, title name and soundtrack, builds, presenter bar,
  layout builder, exhibition wall, gallery viewer, Lenis smooth scrolling): `js/site.js`.
- Speaker hologram (Hello slide): `.holo` in `index.html` is a CSS 3D scene, no library. A projector pad beams up
  the portrait `assets/karthikeyan-cyber.webp`, and the role, name and talk sit on panels at different depths
  (`--z` on each panel, in the `.holo` block of `css/site.css`). `js/site.js` turns it slowly, turns it to face
  the mouse, and opens the layers on hover or tap. Keep opacity, filter, overflow and masks off `.holo__tilt`,
  `.holo__rig` and `.holo__beam`: any of them flattens the 3D. To change the photo, replace that file (and the
  same path in `.holo__split`), keeping its 720x767 shape or updating the `aspect-ratio` on `.holo__shot`.
- Slide ring (top of Decks): `js/orbit.js` puts 24 slides from `assets/orbit/` (640x360 WebP) on a 3D ring
  with Three.js and turns it with GSAP ScrollTrigger as you scroll; a click opens that slide in the viewer.
  It runs only on screens 768px and wider without reduced motion (the `orbit-3d` class set in `<head>`);
  everyone else sees the still arc of seven slides in the markup. The slide list is `SLIDES` in `orbit.js`.
- Libraries, self-hosted in `assets/vendor/`: Lenis 1.3.30 (MIT), GSAP 3.15.1 with ScrollTrigger (GSAP's
  free standard license) and a trimmed Three.js r187 (MIT) build holding only what the ring uses. To add a
  Three.js class to the ring, rebuild `three.min.js` from the npm package with esbuild, exporting that class,
  and bump the `?v=` on its import in `orbit.js`.
- After changing the CSS or JS, bump the `?v=` number on their links in `index.html` so visitors get the
  new files instead of a cached copy.
- Title slide: the nickname KARVOX in Major Mono Display, built from letters that fly in (`.hero__letters`). My face
  stands between KAR and VOX as the mascot (`assets/mascot/face-directions.webp`, a 3x3 sheet of head turns that
  follow the pointer). The O glows and beats with the soundtrack, which `js/site.js` makes in the browser with Web
  Audio (no audio file); it is on by default and starts on the first click, tap or key where the browser blocks
  autoplay.
- Gallery viewer: decks (`.deck`) and the exhibition wall (`.expo__item`) open their project in the viewer on
  the page, through `data-work="<id>"`. Each project's title, label, Behance link and images are in the
  `<script id="works">` JSON at the end of `index.html`: every image is `[file, width, height]`, read from
  Behance's `project_modules/1400/` folder (add `"max_1200"` as a fourth value when only that size exists).
  Its filmstrip thumbnail is `assets/work/<file name up to the first dot>.webp`, 360px on the long side.
  A link to `#work/<id>` opens a project directly, and the back button closes it.
- Brand pitches: four concept decks (`.pitch` cards) under a tab switcher (`.swap`) that shows each deck's cover from `assets/pitch/<brand>-cover.webp`. Their boards are 1600px WebP files in `assets/pitch/`, listed in
  the `works` JSON under `pitch-<brand>` with `"base": "assets/pitch/"` (a project with `base` loads from this site
  instead of Behance, and one without `u` hides the Behance link). The figure on each card is typed in `index.html`.
- Share image: `share.jpg` (1200x630) is what links show on LinkedIn and chat apps.
- Resume: replace `assets/Karthikeyan-S-Resume.pdf` and keep the file name.
