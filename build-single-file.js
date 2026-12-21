const fs = require('fs');
const path = require('path');

const APP_VERSION = 18;

function bundle() {
  console.log(`Compiling single-file HTML application (v${APP_VERSION})...`);

  const outputPath = path.join(__dirname, 'pdfgod.html');

  // If an existing pdfgod.html has an older version badge, archive it to pdfgod_v<old>.html automatically
  if (fs.existsSync(outputPath)) {
    try {
      const prevHtml = fs.readFileSync(outputPath, 'utf8');
      const match = prevHtml.match(/id="app-version-badge"[^>]*>v?(\d+)<\/span>/i);
      if (match) {
        const oldVer = parseInt(match[1], 10);
        if (oldVer > 0 && oldVer < APP_VERSION) {
          const archivePath = path.join(__dirname, `pdfgod_v${oldVer}.html`);
          if (!fs.existsSync(archivePath)) {
            let archivedContent = prevHtml;
            if (archivedContent.includes('name="robots"')) {
              archivedContent = archivedContent.replace(/<meta\s+name="robots"\s+content="[^"]*">/i, '<meta name="robots" content="noindex, nofollow">');
            } else {
              archivedContent = archivedContent.replace(/<head>/i, '<head>\n  <meta name="robots" content="noindex, nofollow">');
            }
            fs.writeFileSync(archivePath, archivedContent, 'utf8');
            console.log(`📦 Archived previous version v${oldVer} to: ${archivePath}`);
          }
        }
      }
    } catch (e) {
      console.warn('Could not check/archive previous version:', e.message);
    }
  }

  // 1. Read CSS files
  const cssFiles = [
    'css/main.css',
    'css/toolbar.css',
    'css/sidebar.css',
    'css/canvas.css',
    'css/modals.css',
  ];

  let combinedCss = '';
  for (const f of cssFiles) {
    console.log(`- Inlining CSS: ${f}`);
    combinedCss += `\n/* --- ${f} --- */\n` + fs.readFileSync(path.join(__dirname, f), 'utf8');
  }

  // 2. Read JS files
  const jsFiles = [
    'vendor/pdf.min.js',
    'vendor/pdf-lib.min.js',
    'vendor/pdf-lib-encrypt.js',
    'vendor/fontkit.umd.min.js',
    'js/thai-support.js',
    'js/annotation-manager.js',
    'js/pdf-engine.js',
    'js/excel-exporter.js',
    'js/canvas-controller.js',
    'js/signature-pad.js',
    'js/ui-controller.js',
    'js/app.js',
  ];

  const workerCode = fs.readFileSync(path.join(__dirname, 'vendor', 'pdf.worker.min.js'), 'utf8');

  let combinedJs = `\nwindow.PDFGOD_VERSION = ${APP_VERSION};\n`;
  for (const f of jsFiles) {
    console.log(`- Inlining JS: ${f}`);
    combinedJs += `\n// --- ${f} ---\n` + fs.readFileSync(path.join(__dirname, f), 'utf8') + '\n;';
  }

  // 3. Read base HTML template
  const rawHtml = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');

  // Strip external CSS links and AdSense tags/rules for the single-file offline bundle
  let html = rawHtml.replace(/\s*<link\s+rel="stylesheet"\s+href="[^"]*">/gi, '');
  html = html.replace(/\s*<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*>\s*<\/script>/gi, '');
  html = html.replace(/\s*<!-- Google AdSense Editorial Banner[\s\S]*?<\/div>\s*(?=<!-- 2\. Step-by-Step)/i, '\n            ');
  html = html.replace(/\s*<div class="landing-ad-section">[\s\S]*?<\/script>\s*<\/div>/gi, '');
  const offlineCss = combinedCss.replace(/\s*ins\.adsbygoogle\[data-ad-status="unfilled"\]\s*\{[^}]*\}/gi, '');

  // Strip external script tags at bottom
  html = html.replace(/<!-- Vendor Scripts.*?<\/script>\s*<!-- Application Modules -->.*?<\/body>/is, '</body>');

  // Inject CSS into <head>
  const styleTag = `\n  <style>\n${offlineCss}\n  </style>\n</head>`;
  html = html.replace('</head>', () => styleTag);

  // Inject Worker script and combined JS before </body>
  const scriptsToInject = `
  <!-- Embedded PDF Worker Script -->
  <script type="text/javascript-worker" id="pdf-worker-code">
${workerCode.replace(/<\/script>/gi, '<\\/script>')}
  </script>

  <!-- Embedded All-In-One Application & Vendor Scripts -->
  <script>
${combinedJs.replace(/<\/script>/gi, '<\\/script>')}
  </script>
</body>`;

  html = html.replace('</body>', () => scriptsToInject);

  // Write to pdfgod.html (1-file offline bundle)
  fs.writeFileSync(outputPath, html, 'utf8');
  console.log(`\n🎉 Success! Single-file HTML (v${APP_VERSION}) generated at: ${outputPath}`);
  console.log(`Total pdfgod.html size: ${(fs.statSync(outputPath).size / (1024 * 1024)).toFixed(2)} MB`);

  // Generate lightweight modular index.html (external CSS/JS under Googlebot 2 MB HTML limit)
  const indexOutputPath = path.join(__dirname, 'index.html');
  let modularHtml = rawHtml.replace(
    '<!-- Vendor Scripts -->',
    () => `<script>window.PDFGOD_VERSION = ${APP_VERSION};</script>\n\n  <!-- Vendor Scripts -->`
  );
  fs.writeFileSync(indexOutputPath, modularHtml, 'utf8');
  console.log(`⚡ Lightweight modular HTML (v${APP_VERSION}) generated at: ${indexOutputPath} (${(fs.statSync(indexOutputPath).size / 1024).toFixed(1)} KB)`);
}

bundle();
