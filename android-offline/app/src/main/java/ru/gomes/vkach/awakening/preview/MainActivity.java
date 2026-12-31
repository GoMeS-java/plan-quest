package ru.gomes.vkach.awakening.preview;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import android.widget.FrameLayout;
import android.graphics.Color;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Offline preview: all documents live in this app's private WebView sandbox. */
public final class MainActivity extends Activity {
    private static final String HOST="vkach-awakening.local.invalid", ORIGIN="https://"+HOST;
    private static final int EXPORT=501, MAX=8*1024*1024;
    private WebView web;
    private byte[] pendingExport;
    private static boolean local(Uri u) { return u!=null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort()==-1 && u.getUserInfo()==null; }
    private static WebResourceResponse error(int code,String message) { return new WebResourceResponse("text/plain","UTF-8",code,message,Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0])); }
    private WebResourceResponse asset(WebResourceRequest request) {
        Uri u=request.getUrl(); if(!local(u)||!"GET".equals(request.getMethod()))return error(403,"Forbidden");
        String p=u.getPath(); if(p==null||p.equals("/"))p="/index.html";
        if(!p.matches("/[a-zA-Z0-9_./-]+")||p.contains("..")||p.contains("//"))return error(403,"Forbidden");
        String mime=p.endsWith(".html")?"text/html":p.endsWith(".js")||p.endsWith(".mjs")?"text/javascript":p.endsWith(".css")?"text/css":p.endsWith(".json")?"application/json":p.endsWith(".png")?"image/png":p.endsWith(".svg")?"image/svg+xml":p.endsWith(".webp")?"image/webp":p.endsWith(".mp3")?"audio/mpeg":p.endsWith(".mp4")?"video/mp4":"application/octet-stream";
        try {
            Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");headers.put("Content-Security-Policy","default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
            // Android media requests may include byte ranges; serve real range responses for MP3.
            String range=null;for(Map.Entry<String,String> header:request.getRequestHeaders().entrySet())if("Range".equalsIgnoreCase(header.getKey()))range=header.getValue();
            if(mime.equals("audio/mpeg")||mime.equals("video/mp4"))headers.put("Accept-Ranges","bytes");
            if(range!=null&&(mime.equals("audio/mpeg")||mime.equals("video/mp4"))){
                byte[] data;try(InputStream in=getAssets().open("game"+p)){data=readSmall(in);}
                if(!range.matches("bytes=[0-9]+-[0-9]*"))return error(416,"Range Not Satisfiable");
                String[] parts=range.substring(6).split("-",-1);int start=Integer.parseInt(parts[0]),end=parts[1].isEmpty()?data.length-1:Math.min(data.length-1,Integer.parseInt(parts[1]));
                if(start<0||start>end)return error(416,"Range Not Satisfiable");headers.put("Accept-Ranges","bytes");headers.put("Content-Range","bytes "+start+"-"+end+"/"+data.length);headers.put("Content-Length",String.valueOf(end-start+1));return new WebResourceResponse(mime,null,206,"Partial Content",headers,new ByteArrayInputStream(data,start,end-start+1));
            }
            return new WebResourceResponse(mime,mime.startsWith("text/")||mime.equals("application/json")?"UTF-8":null,200,"OK",headers,getAssets().open("game"+p));
        }catch(Exception e){return error(404,"Not Found");}
    }
    private static byte[] readSmall(InputStream in)throws IOException { ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>MAX)throw new IOException("size");out.write(b,0,n);}return out.toByteArray(); }
    @Override public void onCreate(Bundle state){super.onCreate(state);getWindow().setStatusBarColor(Color.rgb(23,18,31));getWindow().setNavigationBarColor(Color.rgb(23,18,31));
        web=new WebView(this);web.setBackgroundColor(Color.rgb(23,18,31));WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){@Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return asset(r);}@Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !local(r.getUrl());}});
        if(android.os.Build.VERSION.SDK_INT>=24)ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient(){@Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r){return error(403,"Forbidden");}});
        web.addJavascriptInterface(new Files(),"AwakeningFiles");
        FrameLayout root=new FrameLayout(this);root.setFitsSystemWindows(true);root.addView(web,new FrameLayout.LayoutParams(-1,-1));setContentView(root);web.loadUrl(ORIGIN+"/index.html");
    }
    private final class Files {
        @JavascriptInterface public boolean save(String filename,String content){
            if(filename==null||!filename.matches("(?:vkach-awakening|journal-awakening)[a-zA-Z0-9_-]*\\.json")||content==null||content.length()>MAX)return false;
            byte[] data=content.getBytes(StandardCharsets.UTF_8);if(data.length>MAX)return false;
            runOnUiThread(()->{if(pendingExport!=null){Toast.makeText(MainActivity.this,"Уже открыто сохранение файла",Toast.LENGTH_SHORT).show();return;}pendingExport=data;
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,filename);try{startActivityForResult(i,EXPORT);}catch(Exception e){pendingExport=null;Toast.makeText(MainActivity.this,"Не удалось открыть сохранение",Toast.LENGTH_LONG).show();}});return true;
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request!=EXPORT)return;byte[] bytes=pendingExport;pendingExport=null;if(result!=RESULT_OK||bytes==null||data==null||data.getData()==null){Toast.makeText(this,"Копия не создана",Toast.LENGTH_SHORT).show();return;}try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){if(out==null)throw new IOException();out.write(bytes);out.flush();Toast.makeText(this,"Файл записан. Проверьте копию.",Toast.LENGTH_LONG).show();}catch(Exception e){Toast.makeText(this,"Копия не сохранена",Toast.LENGTH_LONG).show();}}
    @Override protected void onPause(){super.onPause();if(web!=null){web.onPause();}}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(web!=null){web.removeJavascriptInterface("AwakeningFiles");web.destroy();web=null;}super.onDestroy();}
}
