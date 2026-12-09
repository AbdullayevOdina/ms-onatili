#!/bin/sh
# 1) manba/*.txt → mavzular/*.json (yangi alifbo), 2) kitoblar ro'yxati → src/core.js va worker.js, 3) src/ dagi qismlardan index.html
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then node scripts/mavzu.mjs && node scripts/gen_sections.mjs || exit 1; fi
{ cat src/head.html; echo "<script>"; for f in core rank ai student tg staff centers hub arena arena2 notif mock mockai audio fb; do cat src/$f.js; echo; done; echo "</script>"; echo "</body>"; echo "</html>"; } > index.html
echo "index.html: $(wc -c < index.html) bayt"
