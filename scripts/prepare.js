// Copies web/ into www/ and bundles the libraries locally so the app works offline.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const www = path.join(root, "www");
fs.rmSync(www, { recursive: true, force: true });
fs.cpSync(path.join(root, "web"), www, { recursive: true });
fs.mkdirSync(path.join(www, "vendor"), { recursive: true });
fs.copyFileSync(path.join(root, "node_modules/@supabase/supabase-js/dist/umd/supabase.js"), path.join(www, "vendor/supabase.js"));
fs.copyFileSync(path.join(root, "node_modules/xlsx/dist/xlsx.full.min.js"), path.join(www, "vendor/xlsx.full.min.js"));
for (const f of fs.readdirSync(www).filter(n => n.endsWith(".html"))) {
  const p = path.join(www, f);
  let t = fs.readFileSync(p, "utf8");
  t = t.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g, "vendor/supabase.js")
       .replace(/https:\/\/cdn\.sheetjs\.com\/[^"]*xlsx\.full\.min\.js/g, "vendor/xlsx.full.min.js");
  fs.writeFileSync(p, t);
}
console.log("web files ready in www/");
