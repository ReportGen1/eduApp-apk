// After `npx cap add android`: installs the native print plugin and registers it.
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../android/app/src/main/java/com/schoolmanager/app");
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(__dirname, "../android-extras/PrintPlugin.java"), path.join(dir, "PrintPlugin.java"));
fs.copyFileSync(path.join(__dirname, "../android-extras/MainActivity.java"), path.join(dir, "MainActivity.java"));
// App icon: replace the default launcher icons
const res = path.join(__dirname, "../android/app/src/main/res");
for (const d of fs.readdirSync(res).filter(n => n.startsWith("mipmap-"))) {
  for (const f of fs.readdirSync(path.join(res, d))) {
    if (f.startsWith("ic_launcher") && f.endsWith(".webp")) fs.rmSync(path.join(res, d, f));
  }
}
fs.cpSync(path.join(__dirname, "../android-extras/res"), res, { recursive: true });
console.log("native plugin and icon installed");
