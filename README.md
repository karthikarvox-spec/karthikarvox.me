# karthikarvox.me

Portfolio site for Karthikeyan S, built as a deck ("Now presenting"). One static page: `index.html`,
`css/site.css`, `js/site.js`, the tool icons under `assets/icons/` and the resume PDF under `assets/`.
No build step. Work images and the profile photo load from Behance; the videos load from YouTube only
when a visitor presses play.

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
- Styles: `css/site.css`. Behaviour (intro card, projector slideshow, builds, presenter bar, videos,
  layout builder): `js/site.js`.
- After changing the CSS or JS, bump the `?v=` number on their links in `index.html` so visitors get the
  new files instead of a cached copy.
- Projector slides: the `.screen__img` images in the title slide. Decks, gallery and videos each link to
  their Behance project or YouTube video.
- Share image: `share.jpg` (1200x630) is what links show on LinkedIn and chat apps.
- Resume: replace `assets/Karthikeyan-S-Resume.pdf` and keep the file name.
