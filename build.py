from pathlib import Path
import json, subprocess
from xml.sax.saxutils import quoteattr
art = Path('art.js').read_text()
parts = json.loads(subprocess.check_output(['node'], input=art+"\nconsole.log(JSON.stringify(exerciseParts('march')))", text=True))
pose = ''.join('<'+part['tag']+' '+ ' '.join(k+'='+quoteattr(str(v)) for k,v in part['attrs'].items())+'/>' for part in parts)
page = Path('page.html').read_text().replace('<!-- INITIAL_POSE -->',pose)
page = page.replace('/* STYLES */', Path('style.css').read_text())
Path('dist/index.html').write_text(page.replace('/* APPLICATION */',art+'\n'+Path('app.js').read_text()))
