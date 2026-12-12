// These responses can bypass Next.js entirely. Keep them static and usable
// without the application bundle, stylesheets or client-side routing.
function page(status, title, message) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} · PagasTú.es</title>
  <style>
    :root { --paper:#faf7ee; --ink:#171612; --accent:#b43106; --flame:#fa4a13 }
    body { margin:0; background:var(--paper); color:var(--ink); font:1rem/1.55 system-ui,sans-serif }
    main { display:flex; align-items:center; gap:2rem; margin:auto; max-width:62rem;
      min-height:100svh; padding:2rem min(6%,3rem); box-sizing:border-box }
    img { flex:none; width:44%; height:auto; mix-blend-mode:multiply }
    strong { font:bold .9rem monospace; letter-spacing:.08em; color:var(--accent); text-transform:uppercase }
    h1 { margin:.75rem 0; font-size:clamp(2rem,5vw,3.5rem); letter-spacing:-.05em;
      line-height:1.04; text-wrap:balance; overflow-wrap:anywhere }
    p { margin:1rem 0 1.5rem; text-wrap:pretty }
    nav { display:flex; flex-wrap:wrap; align-items:center; gap:1.25rem }
    a { color:inherit; font-weight:bold; text-underline-offset:.25em }
    a:first-child { background:var(--flame); color:#000; padding:.65rem 1rem; text-decoration:none;
      border:2px solid var(--ink); border-radius:.3rem; box-shadow:3px 3px var(--ink) }
    a:hover { color:var(--accent) }
    a:first-child:hover { color:var(--paper); background:var(--ink) }
    a:focus-visible { outline:3px solid var(--accent); outline-offset:5px }
    @media (max-width:44rem) {
      main { flex-direction:column-reverse; justify-content:center; text-align:center; gap:1rem }
      img { width:min(70%,16rem) }
      nav { justify-content:center }
    }
  </style>
</head>
<body>
  <main>
    <div>
      <strong>PagasTú.es · Error ${status}</strong>
      <h1>${title}</h1>
      <p>${message}</p>
      <nav>
        <a href="" rel="nofollow">Reintentar</a>
        <a href="/">Volver a portada</a>
      </nav>
    </div>
    <img src="/pagastu/error.webp" width="440" height="330" alt="">
  </main>
</body>
</html>`;
}

const errors = {
  429: {
    html: page(429, "Demasiadas consultas seguidas", "Espera unos segundos y vuelve a intentarlo."),
    text: "Demasiadas solicitudes. Vuelve a intentarlo en unos segundos.",
  },
  500: {
    html: page(500, "No hemos podido abrir esta página", "El servidor ha fallado. Vuelve a intentarlo en unos minutos."),
    text: "Error interno del servidor.",
  },
};

function acceptsHtml(req) {
  if (req.headers.rsc || (req.method !== "GET" && req.method !== "HEAD")) return false;
  return req.headers.accept?.split(",").some(type =>
    /^\s*text\/html\s*(?:;|$)/i.test(type) && !/;\s*q=0(?:\.0*)?\s*(?:;|$)/i.test(type)
  );
}

export function sendServerError(req, res, status, headers) {
  const html = acceptsHtml(req);
  res.writeHead(status, {
    ...headers,
    "Content-Type": html ? "text/html; charset=utf-8" : "text/plain; charset=utf-8",
  });
  res.end(html ? errors[status].html : errors[status].text);
}
