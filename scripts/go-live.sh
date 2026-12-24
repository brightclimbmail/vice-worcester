#!/usr/bin/env bash
# Switch the site from the preview (vice.brightclimb.com) to viceworcester.com.
# Run ONLY after Jack and VICE OK go-live, right before the DNS change. Then commit and push.
set -euo pipefail
cd "$(dirname "$0")/.."
OLD=https://vice.brightclimb.com; NEW=https://viceworcester.com
echo viceworcester.com > CNAME
for f in index.html gallery.html; do
  sed -i '/<meta name="robots" content="noindex">/d' "$f"
  sed -i "s#${OLD}#${NEW}#g" "$f"
done
printf 'User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' "$NEW" > robots.txt
cat > sitemap.xml <<XML
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${NEW}/</loc></url>
  <url><loc>${NEW}/gallery.html</loc></url>
</urlset>
XML
grep -c noindex index.html gallery.html || true
echo "Done. Next: commit and push, set the forms script NOTIFY_TO property to info@viceworcester.com, then change DNS (README)."
