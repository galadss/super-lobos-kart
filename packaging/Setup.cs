using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
class Setup {
 [STAThread] static void Main(){
  const string name="Super Lobos Kart";
  var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SuperLobosKart","Game");
  if(MessageBox.Show("Instalar "+name+" em "+path+" e criar atalho na área de trabalho?",name,MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
  try{
   Directory.CreateDirectory(path);
   using(var zip=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("game.zip"))){
    foreach(var file in zip.Entries){
      var full=Path.GetFullPath(Path.Combine(path,file.FullName));
      if(!full.StartsWith(path+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
      Directory.CreateDirectory(Path.GetDirectoryName(full));
      using(var src=file.Open())using(var dest=File.Create(full)){src.CopyTo(dest);}
    }
   }
   var target=Path.Combine(path,"SuperLobosKart.exe");
   dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   foreach(var where in new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs}){
     dynamic shortcut=shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(where),name+".lnk"));
     shortcut.TargetPath=target;shortcut.WorkingDirectory=path;shortcut.Save();
   }
   if(MessageBox.Show("Instalação concluída. Abrir agora?",name,MessageBoxButtons.YesNo)==DialogResult.Yes)System.Diagnostics.Process.Start(target);
  }catch(Exception ex){MessageBox.Show(ex.Message,name);}
 }
}