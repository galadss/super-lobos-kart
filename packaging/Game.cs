using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
class Game : Form {
  [STAThread] static void Main(){
    Application.EnableVisualStyles();
    Application.Run(new Game());
  }
  Game(){
    Text="Super Lobos Kart";
    WindowState=FormWindowState.Maximized;
    var web=new WebView2{Dock=DockStyle.Fill};
    Controls.Add(web);
    Shown+=async delegate{
      try{
        var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SuperLobosKart","Profile");
        var env=await CoreWebView2Environment.CreateAsync(null,folder);
        await web.EnsureCoreWebView2Async(env);
        var core=web.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping("lobos-kart.invalid",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
        core.ContainsFullScreenElementChanged+=delegate{
          WindowState=FormWindowState.Normal;
          FormBorderStyle=core.ContainsFullScreenElement?FormBorderStyle.None:FormBorderStyle.Sizable;
          WindowState=FormWindowState.Maximized;
        };
        core.Navigate("https://lobos-kart.invalid/");
        web.Focus();
      }catch(Exception ex){MessageBox.Show("Verifique o Microsoft Edge WebView2 Runtime. "+ex.Message,Text);Close();}
    };
  }
}