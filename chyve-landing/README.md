# Chyve landing page

Plain HTML, CSS and JS. No build step, no dependencies (only the Plus Jakarta Sans font from Google Fonts).

```
chyve-landing/
  index.html   page markup
  styles.css   all styling (liquid glass, layout, animation)
  script.js    photo map, hero tilt, cook-along demo, reveals
  img/         16 dish photos (Pexels, free to use)
```

## Run it
Open `index.html` in a browser, or in VS Code use the Live Server extension (right click index.html, Open with Live Server).

## Hooking up the buttons
Every sign-up / login button has `data-go="signup"` or `data-go="login"`. `script.js` calls `window.goTo(...)` when it exists,
which matches Chyve's existing `goTo('signup')` / `goTo('login')`. Until then the buttons do nothing.

## Things to replace before launch
- Names, scores and the "Sam Miller" phone screen are examples.
- Level thumbnails are illustrative and reuse a few photos.
- Plan prices come from Chyve's mock upgrade page; payments aren't wired up.
- Swap `img/*.jpg` for Chyve's own recipe photos if they have rights to them (edit the `PH` map at the top of `script.js`).
