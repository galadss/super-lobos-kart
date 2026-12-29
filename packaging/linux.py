#!/usr/bin/python3
import http.server, pathlib, shutil, subprocess, threading, webbrowser
root=pathlib.Path('/usr/share/super-lobos-kart')
class Files(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):
        super().__init__(*a,directory=str(root/'web'),**kw)
    def list_directory(self,path):
        return self.send_error(403)
url='http://127.0.0.1:57134/'
browser=next((shutil.which(b) for b in ['chromium','chromium-browser','google-chrome','microsoft-edge'] if shutil.which(b)),None)
with http.server.ThreadingHTTPServer(('127.0.0.1',57134),Files) as server:
    if browser:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        subprocess.run([browser,'--app='+url,'--user-data-dir='+str(pathlib.Path.home()/'.config/super-lobos-kart')])
        server.shutdown()
    else:
        webbrowser.open(url)
        server.serve_forever()
