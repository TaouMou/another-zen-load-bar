# Another Zen Load Bar

A thin loading bar along the top edge of the page for [Zen Browser](https://zen-browser.app), plus a mute indicator.

- Steps forward as the page loads (15% → 45% → 85% → 95%), driven by the tab's own loading state
- Slides to 100% and fades out when the page finishes
- Uses your Zen theme color (lightened if it's too dark to see), or a custom color
- Can match the website you're loading, using the main color of its icon (optional, uses a small script)
- Small halo so it stands out on light and dark pages, or just a shadow, or nothing
- Full-width colored bar on muted tabs (optional)
- Fits the Glance preview window
- Works in every toolbar layout
- Hides Zen's built-in pulsing pill indicator (optional)

## Install

### With Sine

1. Open the Sine settings in Zen.
2. In the install box, enter:
   ```
   TaouMou/another-zen-load-bar
   ```
3. Click **Install**.
4. To use **Match the website's color**, also turn on **installing JS from unofficial sources** in Sine's settings, then restart Zen. Everything else works without it.

### Without Sine

1. Open `about:support`, find **Profile Folder** and click **Open Folder**.
2. Open the `chrome` folder (create it if it doesn't exist) and paste the contents of [`chrome.css`](chrome.css) into `userChrome.css`.
3. In `about:config`, make sure `toolkit.legacyUserProfileCustomizations.stylesheets` is `true`.
4. Restart Zen.

Without Sine, the settings below stay at their defaults and the website color isn't available. To change the color or thickness, edit the `:root` block at the top of the CSS.

## Settings

| Setting | Default |
|---|---|
| Match the website's color | Off |
| Use a custom color instead of the Zen theme color | Off |
| Custom color | `#ffffff` |
| Thickness | `4px` |
| Halo around the bar (Small halo, Shadow only, None) | Small halo |
| Hide the mute indicator | Off |
| Mute indicator color | `orangered` |
| Keep Zen's built-in loading pill as well | Off |

### Match the website's color

The color comes from the site's icon, either the one in the tab or the one your browser saved on an earlier visit. On a first visit the bar starts in its normal color and switches once the icon arrives. Sites with a black, white or grey icon keep the normal color. Nothing extra is downloaded.

## Credits

Based on [Load Bar](https://github.com/Tanay-Kar/Zen-Themes/tree/main/LoadBar) by [Tanay-Kar](https://github.com/Tanay-Kar). Licensed under GPL-3.0, like the original.
