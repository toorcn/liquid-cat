// Writes web/1.html to web/4.html: the pages behind a shared link such as liquidcat.hong.build/2?t=47
// X, LinkedIn and chat apps read the picture and title here. People go straight on to that night, with the time to beat. node build/links.mjs
import { writeFileSync } from 'node:fs'
const HOME = 'https://liquidcat.hong.build', L = {
  1: ['Can you steal the Golden Sardine faster?', 'Cats are liquid. This one fills a jar to beat the security system.', 'A melted ginger cat fills a glass jar to the brim. Only his face pokes out.'],
  2: ['Can you steal the Director’s Lunch faster?', 'Cats are liquid. This one hides from the guard by being a painting.', 'A melted ginger cat fills a picture frame on a museum wall and looks out of it.'],
  3: ['Can you steal the Clockwork Mouse faster?', 'Cats are liquid. This one is the sand in an hourglass.', 'A melted ginger cat runs through a giant hourglass, his face pressed to the glass.'],
  4: ['Can you steal the Box faster?', 'Cats are liquid. This one filled the box. All of it.', 'A ginger cat has filled a cardboard box so well that he is a perfect cube.']
}
for (const [n, [title, text, alt]] of Object.entries(L)) writeFileSync(new URL(`../web/${n}.html`, import.meta.url), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title} · Liquid Cat</title>
<meta name="description" content="${text}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Liquid Cat">
<meta property="og:url" content="${HOME}/${n}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${HOME}/img/card-${n}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#071614">
<link rel="icon" href="img/icon.svg" type="image/svg+xml">
<style>html { background: #071614 } a { position: fixed; inset: 0; display: grid; place-content: center; font: 700 24px/1.3 sans-serif; color: #ffe9cc; opacity: 0; animation: a .3s 1.5s forwards } @keyframes a { to { opacity: 1 } }</style>
</head>
<body>
<a href="./#night=${n}">Play Liquid Cat</a>
<script>var t = /[?&]t=(\\d{1,4})(&|$)/.exec(location.search); location.replace('./#night=${n}' + (t ? '&beat=' + t[1] : ''))</script>
</body>
</html>
`)
console.log('wrote web/1.html to web/4.html')
