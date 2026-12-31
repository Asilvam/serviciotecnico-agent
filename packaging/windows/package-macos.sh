#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")/../.."
name=serviciotecnico-agent-windows-x64
version=$(node -p "require('./package.json').version")
# Update both values together from https://nodejs.org/dist/v22.24.0/SHASUMS256.txt
node_version=v22.24.0
runtime=node-$node_version-win-x64
sha256=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366

mkdir -p release
work=$(mktemp -d "$PWD/release/.build.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
package="$work/$name"
mkdir -p "$work/source" "$package/runtime"

# Compile a clean copy including local edits, without the developer's .env.
cp -R src tests tsconfig.json package.json package-lock.json "$work/source/"
(
  cd "$work/source"
  npm ci --include=dev --ignore-scripts --no-audit --no-fund
  npm test
  npm prune --omit=dev --ignore-scripts --no-audit --no-fund
  mv dist node_modules "$package/"
)

cp .env.example docs/INSTALL.md README.md package.json package-lock.json scripts/windows-print-raw.ps1 "$package/"
cp packaging/windows/*.cmd packaging/windows/INSTALAR-INICIO-AUTOMATICO.ps1 \
  packaging/windows/PRINT-THERMAL-ESCPOS.md packaging/windows/PRINTER-STATUS.md "$package/"
printf '%s\r\n' "$version" > "$package/VERSION.txt"

(
  cd "$work"
  echo "Descargando $runtime desde nodejs.org..."
  curl --fail --silent --show-error --location --proto '=https' --retry 2 --max-time 180 \
    "https://nodejs.org/dist/$node_version/$runtime.zip" -o runtime.zip
  echo "$sha256  runtime.zip" | shasum -a 256 -c -
  unzip -qj runtime.zip "$runtime/node.exe" "$runtime/LICENSE" -d "$package/runtime"

  for file in dist/agent.js dist/printing/windows-raw-printer.js windows-print-raw.ps1 INSTALL.md runtime/node.exe CONFIGURAR-AGENT.cmd INICIAR-AGENT.cmd \
    INSTALAR-INICIO-AUTOMATICO.cmd; do
    test -s "$package/$file" || { echo "Falta $file" >&2; exit 1; }
  done
  test -s "$package"/node_modules/pdf-to-printer/dist/SumatraPDF*.exe
  test ! -d "$package/node_modules/typescript"
  zip -q -X -r portable.zip "$name" -x '*/.bin/*' '*/.env' '*/.DS_Store'
  unzip -tq portable.zip
)

output="release/$name-$version.zip"
if [[ -e "$output" ]]; then
  output="release/$name-$version-$(date +%Y%m%d-%H%M%S).zip"
fi
# Publish only a complete archive and never replace another build.
ln "$work/portable.zip" "$output"
echo "Paquete generado: $output"
