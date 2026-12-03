// After `npx cap add android`: installs the native print plugin and registers it.
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../android/app/src/main/java/com/schoolmanager/app");
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(path.join(__dirname, "../android-extras/PrintPlugin.java"), path.join(dir, "PrintPlugin.java"));
fs.copyFileSync(path.join(__dirname, "../android-extras/MainActivity.java"), path.join(dir, "MainActivity.java"));
console.log("native plugin installed");
