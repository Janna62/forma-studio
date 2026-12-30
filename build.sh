set -eu
cd "$(dirname "$0")"
app="Forma Studio.app"
mkdir -p "$app/Contents/MacOS"
cat > "$app/Contents/Info.plist" <<'PLIST'
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Forma</string>
<key>CFBundleIdentifier</key><string>local.forma.studio</string>
<key>CFBundleIconFile</key><string>Forma.icns</string>
<key>CFBundleName</key><string>Forma Studio</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.9</string>
<key>NSPrincipalClass</key><string>NSApplication</string>
</dict></plist>
PLIST
swiftc -parse-as-library Studio.swift CanvasWorkspace.swift Interaction.swift Assistant.swift Typography.swift Brand.swift Workspace.swift Concepts.swift Photos.swift Slides.swift BrandStore.swift -o "$app/Contents/MacOS/Forma"
mkdir -p "$app/Contents/Resources/Web"
command -v node > "$app/Contents/Resources/node-path.txt"
zip -q -X "$app/Contents/Resources/FormaStudioBridge.zip" FigmaBridge/*
cp Identity/Forma.icns "$app/Contents/Resources/Forma.icns"
cp bridge.mjs "$app/Contents/Resources/"
cp Web/* "$app/Contents/Resources/Web/"
sed -e 's|src="/|src="|g' -e 's|href="/|href="|g' Web/index.html > "$app/Contents/Resources/Web/slides.html"
cp Vendor/*-LICENSE.txt "$app/Contents/Resources/"
cp Fonts/* "$app/Contents/Resources/"
codesign -fs - "$app"
