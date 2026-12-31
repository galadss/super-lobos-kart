package com.lobosbrancos.superloboskart;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.net.Uri;
import java.io.*;
public class Game extends Activity {
  private WebView game;
  private static final String HOST="appassets.androidplatform.net";
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    game=new WebView(this);
    setContentView(game);
    immersive();
    WebSettings cfg=game.getSettings();
    cfg.setMediaPlaybackRequiresUserGesture(false);
    cfg.setJavaScriptEnabled(true);
    cfg.setDomStorageEnabled(true);
    cfg.setAllowFileAccess(false);
    cfg.setAllowContentAccess(false);
    game.setWebChromeClient(new WebChromeClient());
    game.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
        return !HOST.equals(req.getUrl().getHost());
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
        Uri uri=req.getUrl();
        if(!HOST.equals(uri.getHost()))return null;
        String path=uri.getPath();
        if(path==null||path.contains(".."))return new WebResourceResponse("text/plain","utf-8",null);
        path=path.equals("/")?"index.html":path.substring(1);
        String ext=path.substring(path.lastIndexOf('.')+1);
        String mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        if(ext.equals("js"))mime="application/javascript";
        if(ext.equals("woff2"))mime="font/woff2";
        try{return new WebResourceResponse(mime==null?"application/octet-stream":mime,null,getAssets().open(path));}
        catch(IOException e){return new WebResourceResponse("text/plain","utf-8",null);}
      }
    });
    game.loadUrl("https://"+HOST+"/");
  }
  @Override public void onWindowFocusChanged(boolean focused){
    super.onWindowFocusChanged(focused);
    if(focused)immersive();
  }
  private void immersive(){
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }
  @Override protected void onPause(){game.onPause();super.onPause();}
  @Override protected void onResume(){super.onResume();game.onResume();immersive();}
  @Override protected void onDestroy(){game.destroy();super.onDestroy();}
}