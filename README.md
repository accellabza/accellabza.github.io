# ACCEL Lab website

Website of the **Anthropogenic Coastal Change and the Ecology of Larvae (ACCEL) lab**, hosted on GitHub Pages.

It is a plain static site with no build step. Every page reads its content from the files in `data/`, so most updates mean editing one file in GitHub's web editor and committing.

## Updating content

| To change… | Edit |
|---|---|
| Lab name, institution, email, data licence | `data/lab.json` |
| Team members | `data/people.json` (add `"photo": "assets/img/name.jpg"` after uploading a photo) |
| Publications | `data/publications.json` (add a `doi` to link the title) |
| Mangrove database (sites, species counts and lists) | `data/mangroves.json` |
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

### Mangrove database format

`data/mangroves.json` has one entry per estuary:

```json
{
  "id": "mngazana",
  "name": "Mngazana",
  "province": "Eastern Cape",
  "lat": -31.69, "lng": 29.42,
  "area_ha": 150,
  "counts": { "trees": 3, "crabs": 18, "gastropods": 9 },
  "species": {
    "trees": ["Avicennia marina", "Bruguiera gymnorhiza", "Rhizophora mucronata"],
    "crabs": [], "gastropods": []
  },
  "notes": "", "source": ""
}
```

When a species list is filled in, the page counts the list and ignores the number in `counts`. The `id` becomes the site's link, for example `mangroves.html#mngazana`. Set `"sample": false` at the top of the file once the data are real, so the sample notice goes away.

## Mangrove database switch

`"mangroveDatabase"` in `data/lab.json` controls the mangrove database page:

- `"construction"`: visitors see an "under construction" notice (use this while the rest of the site is live)
- `"preview"`: the database shows, with a note that it is not public yet (use this locally in VS Code)
- `"live"`: the database shows normally

Species photos and common names are in `data/species.json`. Put square-ish photos in `assets/img/species/`, named as listed there (for example `avicennia-marina.jpg`).

## Large datasets

GitHub Pages works best with files under about 50 MB. Archive the full datasets in a repository such as Zenodo or PANGAEA to get a DOI. Keep a summary here and link to the archive from `mangroves.html`.

## Previewing locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening the HTML files directly won't load the data.
