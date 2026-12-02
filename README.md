# Nuvio Library Catalog by 3HPM

**Your library. Your home screen.** · Public beta v0.2.0

[Official project website](https://library.3hpm.ca/) · [Create your own catalog](https://github.com/chreid1973/nuvio-library-catalog/generate)

Turn your cloud-synced Nuvio library into six home screen catalogs, hosted on your own GitHub Pages site. No coding, Docker, Cloudflare Worker, paid server or extra tracking account required.

| Catalog | Default order |
| --- | --- |
| My Movies / My Series | Alphabetical A–Z |
| Recently Added Movies / Series | Newest additions first (up to 100 each) |
| Random Movies / Series | Shuffled each successful sync |

Changes to your Nuvio library are picked up automatically every hour, subject to GitHub scheduling and Nuvio caching.

## Before you start

You need a free GitHub account and a Nuvio cloud account that supports email/password login. Social-only login is not supported.

> **Privacy and security:** Your published catalog is public, including saved titles, content IDs, release information and permitted poster URLs. Do not use this project if you want your library to remain private. Your Nuvio email/password belong only in your own repository's Actions secrets, never in source files, variables, screenshots or issue reports. Review the source first: the credentials grant account access beyond the read-only operation this script performs. 3HPM does not receive your credentials through this deployment. Anyone with write access to your workflow could change it, so keep control of your repository.

## Quick setup (no coding)

### 1. Make your own copy

Sign in to GitHub and open the [source repository](https://github.com/chreid1973/nuvio-library-catalog). Choose **Use this template → Create a new repository** if available; otherwise choose **Fork → Create fork**. Name it `nuvio-library-catalog` and make it public. Do not download or upload a ZIP: copying the repository preserves all hidden workflow files.

All remaining settings must be changed in **your copy**, not the original 3HPM repository. Public repositories are required for free GitHub Pages hosting; making your repository private does not make its published catalog private.

### 2. Add your Nuvio login

In your repository, open **Settings → Secrets and variables → Actions → Secrets**. On mobile, Settings may be under **More**. Select **New repository secret**, enter the name and value, and save. Repeat for both entries:

| Secret name | Value |
| --- | --- |
| `NUVIO_EMAIL` | Your Nuvio account email |
| `NUVIO_PASSWORD` | Your Nuvio account password |

### 3. Allow public publishing

On the same Actions settings page select the **Variables** tab, then **New repository variable**.

Name: `PUBLIC_LIBRARY`  
Value: `yes`

This is required and confirms that you understand your library will be public.

No other variables are required for a first-profile library and alphabetical sorting.

### 4. Enable free hosting

Open **Settings → Pages → Build and deployment → Source**. Select **GitHub Actions**. Do not configure Jekyll or Static HTML: the project already includes its own workflow.

### 5. Publish your catalog

Open the **Actions** tab. If GitHub asks you to enable workflows, do so. Select **Sync and deploy library → Run workflow → main → Run workflow**. On mobile, use the sidebar icon beside All workflows if necessary.

Open the new run and check that both **build** and **deploy** finish successfully. The deployment link opens your personal installation page in your own repository. The official 3HPM repository publishes only the public project website, without any personal manifest or catalog data. Alternatively, open Settings → Pages to find your site URL.

### 6. Install in Nuvio

On your installation page select **Copy manifest URL**. Paste it into Nuvio's add-on installer. Enable and reorder the six catalog rows in Nuvio's home screen settings as desired.

Example manifest: `https://YOUR-USERNAME.github.io/nuvio-library-catalog/manifest.json`. Replace YOUR-USERNAME with your GitHub username (and the repository name if you chose a different one).

## Optional preferences

Use **Settings → Secrets and variables → Actions → Variables**.

| Variable | Default | Options |
| --- | --- | --- |
| `NUVIO_PROFILE_ID` | `1` | Profile IDs 1–6 |
| `CATALOG_SORT` | `title` | `title` (A–Z), `recent`, `oldest`, `release` |

Sorting affects only My Movies and My Series. Recently Added and Random catalogs keep their respective ordering. Existing repositories with an explicit sorting variable retain that preference.

## Troubleshooting

**No workflow visible:** Enable Actions if prompted and confirm that the repository includes `.github/workflows/sync.yml`.

**Build fails:** Open the failed run, choose build, and expand the failed step. Check the two secret names, PUBLIC_LIBRARY=yes, and that your Nuvio password login works. Never share your credentials or unredacted sensitive logs.

**Deploy fails:** Verify that Settings → Pages uses GitHub Actions, not Deploy from a branch.

**Missing titles:** Ensure Nuvio cloud sync is enabled, check the profile ID, and run a manual sync. Only IMDb and TMDB content IDs are supported.

**Missing posters:** The project accepts recognized public TMDB, MetaHub and IMDb/Amazon image URLs and uses an IMDb-based fallback. Other artwork URLs are omitted to avoid leaking private add-on credentials. Some posters may still be unavailable.

**Changes not showing:** Run the workflow manually, then reopen Nuvio. Client caching can delay updates. GitHub can disable public repository schedules after 60 days of inactivity; re-enable the workflow if necessary.

## Beta limitations

Live installation and poster rendering have been demonstrated in the maintainer's Nuvio app. Not every profile, ID format, device, pagination pattern or authentication method has been tested. This add-on provides catalogs only; your existing add-ons supply metadata and streams. Failed syncs do not replace the last successful site. Successful empty libraries publish empty rows. Removing a Pages deployment does not guarantee removal of external copies or caches.

## References and credits

- [NuvioTV](https://github.com/NuvioMedia/NuvioTV)
- [Nuvio Library Catalog API reference implementation](https://github.com/nayan8teen/nuvio_library_catalog)
- [Stremio static add-on example](https://github.com/Stremio/stremio-static-addon-example)
- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Built by [3 Hole Punch Media](https://3hpm.ca/). Independent project, not affiliated with Nuvio.
