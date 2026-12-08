from pathlib import Path
import subprocess,sys
root=Path(__file__).resolve().parents[1]
subprocess.run([sys.executable,str(root/'scripts/build-hosted.py'),'--source',str(root/'src'),'--output',str(root/'dist'),'--base-path','/ehya-private-palaces-platforms/'],check=True)
(root/'dist/.nojekyll').write_text('',encoding='utf-8')
