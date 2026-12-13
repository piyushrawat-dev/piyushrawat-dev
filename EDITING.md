# Editing your profile

Everything on your profile is generated from one file: **`profile.config.json`**.
Edit that file, run the Generator, and commit the result. You never edit
`README.md` or anything in `assets/` by hand — the Generator overwrites them.

```bash
npm install          # once, to install dependencies
npm run generate     # rebuild README.md + assets/ from profile.config.json
```

After editing, always run `npm run generate` and commit the changed
`README.md` and `assets/*.svg` together with your config change.

---

## Change the portrait

By default the About card shows a themed ronin-and-red-sun placeholder.
To use a real photo:

1. Add a square image to the repository root, e.g. `portrait.png`
   (PNG, JPEG or WebP, **200 KB or smaller**).
2. In `profile.config.json`, add a `portraitPath` to the `identity` block's
   sibling level (top level of the config):

   ```json
   {
     "identity": { "...": "..." },
     "portraitPath": "portrait.png"
   }
   ```

3. Run `npm run generate`. The image is cropped to a circle inside the red-sun
   frame. Remove `portraitPath` to go back to the placeholder.

If the file is missing, too large, or not a PNG/JPEG/WebP, the Generator stops
with an error naming the problem.

## Add the portfolio link

A portfolio button appears only when a portfolio URL is set. Add it under
`links` (it must start with `https://`):

```json
"links": {
  "email": "piyushcode.z1@gmail.com",
  "linkedin": "https://www.linkedin.com/in/rawatpiyush/",
  "portfolio": "https://your-portfolio.example.com"
}
```

Run `npm run generate` and the Portfolio button shows up next to Email and
LinkedIn. Delete the line to remove it again.

## Edit projects

Projects live in the `projects` array (2 to 6 of them), in display order. Each
project looks like this:

```json
{
  "title": "Chanakya AI",
  "subtitle": "賢者",
  "description": "A short sentence or two — it wraps to at most three lines.",
  "tech": ["TypeScript", "React", "Supabase"],
  "repoUrl": "https://github.com/piyushrawat-dev/Chanakya_ai",
  "liveUrl": "https://chanakya-ai-101.netlify.app/"
}
```

- `tech` holds up to 4 items shown as pills.
- `liveUrl` is optional; omit it for projects with no live demo.
- Reorder the array to reorder the cards. Cards are laid out two per row.

## Edit status lines

`status` is a list of 1 to 6 short lines that cycle in the ticker under the
hero banner, in order:

```json
"status": [
  "Leading the AWS Student Builder Group",
  "Building Chanakya AI"
]
```

Keep each line short so it fits the ticker comfortably.

## Add achievements and certifications

The Honors section starts empty and shows themed "coming soon" placeholders.
When you have something to show, add entries to `honors.achievements` and/or
`honors.certifications` (up to 8 per kind):

```json
"honors": {
  "achievements": [
    {
      "title": "Top Contributor",
      "issuer": "AWS Student Builder Group",
      "date": "2024",
      "credentialUrl": "https://example.com/credential"
    }
  ],
  "certifications": [
    {
      "title": "AWS Certified Cloud Practitioner",
      "issuer": "Amazon Web Services",
      "date": "2024",
      "credentialUrl": "https://www.credly.com/..."
    }
  ],
  "comingSoonText": "COMING SOON · 近日公開"
}
```

- `date` and `credentialUrl` are optional. A `credentialUrl` must start with
  `https://` and becomes a clickable link below the card.
- As soon as a kind has at least one entry, its placeholder disappears.

## Preview the profile locally

Generate from the bundled Sample_Data (no GitHub token or network needed). Every
stats card is clearly labelled **SAMPLE DATA**:

```bash
npm run generate -- --sample
```

To check that your config is valid without writing any files:

```bash
npm run generate -- --check
```

Then open `README.md` in a Markdown preview, or open the SVGs in `assets/`
directly in a browser to see the animations.

## Run the data refresh manually

The real GitHub numbers (commits, pull requests, stars, streaks, the language
chart and the commit skyline) are refreshed automatically every day by the
**Refresh profile** GitHub Actions workflow. Until the first refresh after you
push, the committed numbers come from the bundled Sample_Data and are
placeholders.

To refresh on demand:

1. Go to the repository's **Actions** tab on GitHub.
2. Select the **Refresh profile** workflow.
3. Click **Run workflow**.

The workflow fetches fresh data, regenerates the profile, and commits the
changes only if anything actually changed.

### Optional: use a personal access token

By default the workflow uses the built-in token. For richer data you can add a
classic personal access token (with `read:user` and `repo` scopes) as a
repository secret named **`STATS_TOKEN`**; the workflow prefers it automatically
when present.
