"""Build desktop and Android web apps from the same, already bundled, Vite dist."""
import hashlib,io,os,secrets,shutil,subprocess,tarfile,tempfile,urllib.request,zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
cache=here/'.cache'
out=here/'out'
dist=here.parent/'dist'
sdk=cache/'build-tools_r35.0.1_windows'/'android-15'
platform=cache/'platform-35_r02'/'android-35'/'android.jar'
webview=cache/'microsoft.web.webview2.1.0.3537.50'
for folder in (cache,out):
    folder.mkdir(exist_ok=True)
assert (dist/'index.html').is_file(),'Execute npm run build primeiro.'
def run(*args):
    subprocess.run([str(a) for a in args],check=True)
def get(name,url):
    dest=cache/name
    if not dest.exists(): urllib.request.urlretrieve(url,dest)
    folder=cache/dest.stem
    if not folder.is_dir():
        with zipfile.ZipFile(dest) as file: file.extractall(folder)
def windows(tmp):
    get(webview.name+'.nupkg','https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg')
    csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    options=[csc,'/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001']
    refs=[webview/'lib/net462'/('Microsoft.Web.WebView2.'+part+'.dll') for part in ['Core','WinForms']]
    exe=tmp/'SuperLobosKart.exe'
    run(*options,'/out:'+str(exe),*['/reference:'+str(p) for p in refs],here/'Game.cs')
    archive=tmp/'game.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED) as f:
        for p in [exe,*refs,webview/'LICENSE.txt',webview/'runtimes/win-x64/native/WebView2Loader.dll']: f.write(p,p.name)
        for p in dist.rglob('*'):
            if p.is_file(): f.write(p,'web/'+p.relative_to(dist).as_posix())
    run(*options,'/reference:System.IO.Compression.dll','/resource:'+str(archive)+',game.zip','/out:'+str(out/'Super-Lobos-Kart-Setup.exe'),here/'Setup.cs')

def linux():
    control='''Package: super-lobos-kart
Version: 1.0.0
Architecture: all
Maintainer: Super Lobos Kart <253448021+galadss@users.noreply.github.com>
Depends: python3, chromium | chromium-browser | google-chrome-stable | microsoft-edge-stable
Section: games
Priority: optional
Description: Super Lobos Kart - corridas 3D, oito campeonatos e multiplayer
'''
    desktop='''[Desktop Entry]
Type=Application
Name=Super Lobos Kart
Icon=super-lobos-kart
Exec=/usr/bin/super-lobos-kart
Categories=Game;SportsGame;
Terminal=false
'''
    def pack(entries):
        buff=io.BytesIO()
        with tarfile.open(fileobj=buff,mode='w:gz',format=tarfile.GNU_FORMAT) as tar:
            for name,data,mode in entries:
                info=tarfile.TarInfo('./'+name)
                info.size=len(data);info.mode=mode;info.uid=info.gid=0
                info.uname=info.gname='root'
                tar.addfile(info,io.BytesIO(data))
        return buff.getvalue()
    entries=[('usr/bin/super-lobos-kart',(here/'linux.py').read_bytes().replace(b'\r\n',b'\n'),0o755),
    ('usr/share/applications/super-lobos-kart.desktop',desktop.encode(),0o644),
    ('usr/share/pixmaps/super-lobos-kart.png',(dist/'images/kart-4.png').read_bytes(),0o644)]
    entries.extend(('usr/share/super-lobos-kart/web/'+p.relative_to(dist).as_posix(),p.read_bytes(),0o644) for p in dist.rglob('*') if p.is_file())
    with open(out/'super-lobos-kart.deb','wb') as f:
        f.write(b'!<arch>\n')
        for name,data in [('debian-binary',b'2.0\n'),('control.tar.gz',pack([('control',control.encode(),0o644)])),('data.tar.gz',pack(entries))]:
            f.write(f'{name+"/":<16}{0:<12}{0:<6}{0:<6}{"100644":<8}{len(data):<10}' .encode()+bytes([96,10]))
            f.write(data)
            if len(data)%2:f.write(b'\n')

def android(tmp):
    for n in ['platform-35_r02.zip','build-tools_r35.0.1_windows.zip']:get(n,'https://dl.google.com/android/repository/'+n)
    jdk=Path(os.environ.get('JAVA_HOME') or next(Path('C:/Program Files/Java').glob('jdk*')))/'bin'
    resources=tmp/'res'
    (resources/'drawable').mkdir(parents=True)
    shutil.copyfile(dist/'images/kart-4.png',resources/'drawable/kart.png')
    raw=tmp/'unsigned.apk'
    run(sdk/'aapt.exe','package','-f','-M',here/'AndroidManifest.xml','-S',resources,'-A',dist,'-I',platform,'-F',raw)
    classes=tmp/'classes';classes.mkdir()
    run(jdk/'javac.exe','-encoding','UTF-8','-source','8','-target','8','-bootclasspath',platform,'-d',classes,here/'Game.java')
    run(jdk/'java.exe','-cp',sdk/'lib/d8.jar','com.android.tools.r8.D8','--lib',platform,'--min-api','26','--output',tmp,*classes.rglob('*.class'))
    with zipfile.ZipFile(raw,'a') as z:z.write(tmp/'classes.dex','classes.dex')
    aligned=tmp/'aligned.apk'
    run(sdk/'zipalign.exe','-f','4',raw,aligned)
    home=Path.home()/'.super-lobos-kart'
    home.mkdir(exist_ok=True)
    key=home/'android.jks'
    pw=home/'android-pass'
    if not key.exists():
        if not pw.exists():pw.write_text(secrets.token_hex(24),encoding='ascii')
        run(jdk/'keytool.exe','-genkeypair','-alias','superloboskart','-keyalg','RSA','-keysize','3072','-validity','10000','-keystore',key,'-storepass:file',pw,'-keypass:file',pw,'-dname','CN=Super Lobos Kart')
    apk=out/'Super-Lobos-Kart.apk'
    signer=[jdk/'java.exe','-jar',sdk/'lib/apksigner.jar']
    run(*signer,'sign','--ks',key,'--ks-pass','file:'+str(pw),'--out',apk,aligned)
    run(*signer,'verify','--verbose',apk)
    (out/'Super-Lobos-Kart.apk.idsig').unlink(missing_ok=True)
    run(sdk/'aapt.exe','dump','badging',apk)
if __name__=='__main__':
    with tempfile.TemporaryDirectory(dir=cache) as work:
        linux();windows(Path(work));android(Path(work))
    files=[out/p for p in ['Super-Lobos-Kart-Setup.exe','super-lobos-kart.deb','Super-Lobos-Kart.apk']]
    (out/'SHA256SUMS.txt').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in files),encoding='ascii')
