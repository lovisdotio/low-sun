"""Assembler le moteur pour la page publique. Ne lance ni navigateur ni partie."""
from pathlib import Path
from hashlib import sha256
import os,sys,shutil,re,json,subprocess,tempfile
here=Path(__file__).resolve().parent
game=here.parents[1]
compiler=os.environ.get('ESBUILD_BINARY_PATH') or shutil.which('esbuild')
if not compiler:
    cache=Path.home()/'.npm/_npx'
    compiler=next((p for p in sorted(cache.glob('*/node_modules/.bin/esbuild'))
                   if (p.parent.parent/'esbuild/package.json').is_file()
                   and json.loads((p.parent.parent/'esbuild/package.json').read_text())['version']=='0.28.2'),None)
if not compiler:
    sys.exit('Indiquer le chemin de esbuild avec ESBUILD_BINARY_PATH.')
def digest(data):
    return sha256(data).hexdigest()[:14]
assets={k:digest((game/'decor'/(k+'.bin')).read_bytes()) for k in ['pieces','neon','port','canyon','cote']}
with tempfile.TemporaryDirectory(dir=here) as tmp:
    tmp=Path(tmp)
    # Isoler les await du démarrage dans la fonction appelée après le chargement.
    # Aucun effet de bord tant que le fichier n'a pas été complètement importé.
    out=tmp/'pilotage.js'
    subprocess.run([compiler,'src/main.js','--bundle','--format=esm','--platform=browser',
                    '--target=es2020','--supported:top-level-await=true','--keep-names',
                    '--minify-whitespace','--charset=utf8','--log-level=warning',
                    '--define:__DECOR_FILES__='+json.dumps(assets,separators=(',',':')),
                    '--banner:js=// Généré par atelier/horizon/assembler.py depuis jeu/src/main.js.\nexport async function start() {',
                    '--footer:js=}', '--metafile='+str(tmp/'links.json'),'--outfile='+str(out)],
                   cwd=game,check=True,timeout=30)
    # La seconde passe cible le fichier final avec l'enveloppe, y compris Safari.
    wrapped=tmp/'module.js'
    subprocess.run([compiler,str(out),'--format=esm','--target=es2020','--minify-whitespace',
                    '--charset=utf8','--log-level=warning','--outfile='+str(wrapped),
                    '--banner:js=// Généré par atelier/horizon/assembler.py depuis jeu/src/main.js.'],
                   cwd=game,check=True,timeout=30)
    build=wrapped.read_bytes()
    index=game/'index.html'
    html,n=re.subn(r'\./pilotage\.js\?v=(?:BUILD|[0-9a-f]+)', './pilotage.js?v='+digest(build),index.read_text())
    if n!=2:sys.exit('Références de pilotage.js manquantes dans index.html')
    (tmp/'index.html').write_text(html)
    wrapped.replace(game/'pilotage.js')
    (tmp/'index.html').replace(index)
    print(len(json.loads((tmp/'links.json').read_text())['inputs']),'modules ·',len(build),'octets ·',digest(build))

