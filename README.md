# Parent Nearby

A password-protected map for cadet parents. It shows a parent’s full first name and the first and last letter of their surname, an approximate 1-mile circle, and any contact details they agreed to share.

## Update the map

1. Update your private Google Sheet. Start with the [Sheet template](organizer/Sheet-Template.csv) and enter the full U.S. address in one cell, including the city, state, and ZIP code. For the icon, use **M** for male, **F** for female, or **N** for neutral. A blank icon also uses neutral.
2. Download the Sheet as a CSV. Download [Map Export](organizer/Map-Export.html), open it in Chrome or Edge, select the CSV, and enter the group password.
3. In GitHub, replace [`docs/map-data.json`](docs/map-data.json) with the encrypted file that Map Export downloads. The website link stays the same for future updates.

Map Export sends street addresses to the U.S. Census Geocoder for lookup. It uses only shifted coordinates in the encrypted file. Keep the Sheet, CSV, password, and original addresses private. Publish only the encrypted map file. The starter map shows fictional profiles.

## Publish the site

In **Settings → Pages**, select **Deploy from a branch**, then **main** and **/docs**. Share the Pages link and the group password privately.
