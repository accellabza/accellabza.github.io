# ACCEL Lab website

Website of the **Anthropogenic Coastal Change and the Ecology of Larvae (ACCEL) lab**, hosted on GitHub Pages.

It is a plain static site with no build step. Every page reads its content from the files in `data/`, so most updates mean editing one file in GitHub's web editor and committing.

## Updating content

| To change… | Edit |
|---|---|
| Lab name, institution, email, data licence | `data/lab.json` |
| Team members | `data/people.json` (add `"photo": "assets/img/name.jpg"` after uploading a photo) |
| Publications | `data/publications.json` (add a `doi` to link the title) |
| Monitoring sites on the map | `data/sites.geojson` |
| Time-series measurements | `data/measurements.csv` |
| News items | `data/news.json` |
| Open projects | `data/projects.json` |
| Page text | `index.html`, `research.html`, `join.html` |

## Adding photos

Every photo frame on the site looks for a file in `assets/img/`. Until the file exists, the frame shows a plain colour with a "Photo to come" caption. Upload a JPG with the matching name and it appears automatically, and the caption becomes a normal photo caption. Edit the caption text in the HTML file if needed.

| File | Where it appears | Suggested shot |
|---|---|---|
| `hero.jpg` | Top of the homepage, full width | Wide landscape of mangroves or an estuary (at least 2400 px wide) |
| `complexity.jpg` | Homepage and Research: habitat complexity | Mangrove roots, a kelp holdfast or 3D imaging work |
| `climate.jpg` | Homepage and Research: climate change | A crab or larva, or a heat-tolerance experiment |
| `plastics.jpg` | Homepage and Research: plastics | Plastic debris in a mangrove, or animals with plastic |
| `sampling.jpg` | Homepage data section | Instruments or sampling at a site |
| `team-field.jpg` | Join us | The team in the field |

For people's portraits, add `"photo": "assets/img/people/name.jpg"` to the person in `data/people.json`. Portraits are cropped to 4:5.

Keep photos under about 500 KB each (export at roughly 2000 px wide, JPG quality 75) so the site loads quickly. Photo credits can go in `photoCredits` in `data/lab.json`.

### Data formats

**`data/sites.geojson`** holds one Point feature per site. The `id`, `name`, `habitat` and `region` properties are required. Any other properties, such as `depth_m`, show up automatically in the site detail panel. Remove `"sample": true` at the top once the data are real, so the "Sample data" banner goes away.

**`data/measurements.csv`** is in long format, with one row per observation:

```
site_id,date,variable,value,unit
S01,2024-03-15,Water temperature,28.4,°C
```

`site_id` must match a site `id`, and `date` is `YYYY-MM-DD`. Any new `variable` gets its own chart tab automatically.

The habitat colours are set at the top of `assets/js/data-explorer.js`.

## Large datasets

GitHub Pages works best with files under about 50 MB. Archive the full datasets in a repository such as Zenodo or PANGAEA to get a DOI. Keep a summary here and link to the archive from `data.html`.

## Previewing locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening the HTML files directly won't load the data.
