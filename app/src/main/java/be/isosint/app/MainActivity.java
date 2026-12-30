package be.isosint.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * IS-OSINT89 – écran principal.
 * L'interface est en HTML/JS (assets/index.html) ; cette classe fournit
 * le pont "Android" : stockage, téléchargement, ouverture, partage…
 */
public class MainActivity extends Activity {

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(isNight() ? Color.rgb(13, 17, 23) : Color.rgb(244, 246, 250));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 33) {
            // le thème est géré par l'app (appel par réflexion : compilable avec un SDK ancien)
            try { WebSettings.class.getMethod("setAlgorithmicDarkeningAllowed", boolean.class).invoke(s, false); } catch (Exception ignored) { }
        }

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String u = req.getUrl().toString();
                if (u.startsWith("file:///android_asset/")) return false;
                openExternal(u);
                return true;
            }
        });
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.handleBack ? window.handleBack() : false",
                new android.webkit.ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"true".equals(value)) finish();
                    }
                });
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        web.evaluateJavascript("window.onNightChanged && window.onNightChanged(" + isNight() + ")", null);
    }

    private boolean isNight() {
        int m = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return m == Configuration.UI_MODE_NIGHT_YES;
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
            }
        });
    }

    void js(final String code) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.evaluateJavascript(code, null); }
        });
    }

    private void openExternal(String url) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("Aucune application ne peut ouvrir ce lien.");
        }
    }

    private File store(String key) {
        String safe = key.replaceAll("[^A-Za-z0-9_\\-]", "_");
        return new File(getFilesDir(), safe + ".dat");
    }

    /** Méthodes accessibles depuis JavaScript via window.Android */
    public class Bridge {

        @JavascriptInterface
        public String get(String key) {
            File f = store(key);
            if (!f.exists()) return null;
            try (InputStream in = new FileInputStream(f)) {
                return new String(readAll(in), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return null;
            }
        }

        @JavascriptInterface
        public boolean set(String key, String value) {
            File tmp = new File(store(key).getPath() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(value.getBytes(StandardCharsets.UTF_8));
            } catch (Exception e) {
                return false;
            }
            return tmp.renameTo(store(key));
        }

        @JavascriptInterface
        public void del(String key) {
            //noinspection ResultOfMethodCallIgnored
            store(key).delete();
        }

        /** Télécharge une URL en arrière-plan ; le résultat est rangé sous la clé "fetch_<id>". */
        @JavascriptInterface
        public void fetch(final String id, final String url) {
            new Thread(new Runnable() {
              @Override
              public void run() {
                boolean ok = false;
                String info;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    c.setRequestProperty("User-Agent",
                            "Mozilla/5.0 (Linux; Android " + Build.VERSION.RELEASE + ") IS-OSINT89/" + version());
                    c.setRequestProperty("Accept", "application/json");
                    int code = c.getResponseCode();
                    if (code == 200) {
                        String body;
                        try (InputStream in = c.getInputStream()) {
                            body = new String(readAll(in), StandardCharsets.UTF_8);
                        }
                        ok = set("fetch_" + id, body);
                        info = ok ? "" : "écriture impossible";
                    } else {
                        info = "HTTP " + code;
                    }
                } catch (Exception e) {
                    info = e.getClass().getSimpleName();
                } finally {
                    if (c != null) c.disconnect();
                }
                final String js = "window.onFetch(" + quote(id) + "," + ok + "," + quote(info) + ")";
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        web.evaluateJavascript(js, null);
                    }
                });
              }
            }).start();
        }

        @JavascriptInterface
        public void openExternal(String url) {
            MainActivity.this.openExternal(url);
        }

        @JavascriptInterface
        public void openInternal(String url, String title) {
            Intent i = new Intent(MainActivity.this, BrowserActivity.class);
            i.putExtra("url", url);
            i.putExtra("title", title);
            startActivity(i);
        }

        @JavascriptInterface
        public void share(String title, String url) {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, title);
            i.putExtra(Intent.EXTRA_TEXT, title + "\n" + url);
            startActivity(Intent.createChooser(i, "Partager le lien"));
        }

        @JavascriptInterface
        public void copy(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("IS-OSINT89", text));
            if (Build.VERSION.SDK_INT < 33) toast("Lien copié");
        }

        @JavascriptInterface
        public void toast(String msg) {
            MainActivity.this.toast(msg);
        }

        @JavascriptInterface
        public boolean isNight() {
            return MainActivity.this.isNight();
        }

        @JavascriptInterface
        public void setBars(final String color, final boolean lightBackground) {
            runOnUiThread(new Runnable() {
              @Override
              public void run() {
                try {
                    int col = Color.parseColor(color);
                    Window w = getWindow();
                    w.setStatusBarColor(col);
                    w.setNavigationBarColor(col);
                    web.setBackgroundColor(col);
                    View d = w.getDecorView();
                    int f = d.getSystemUiVisibility();
                    if (lightBackground) {
                        f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        if (Build.VERSION.SDK_INT >= 26) f |= 0x10 /* LIGHT_NAVIGATION_BAR */;
                    } else {
                        f &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        if (Build.VERSION.SDK_INT >= 26) f &= ~0x10 /* LIGHT_NAVIGATION_BAR */;
                    }
                    d.setSystemUiVisibility(f);
                } catch (Exception ignored) {
                }
              }
            });
        }

        @JavascriptInterface
        public int versionCode() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                return 0;
            }
        }

        /** Cherche une nouvelle version de l'application sur GitHub. Réponse : window.onMaj(json ou null). */
        @JavascriptInterface
        public void majChercher() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String j = null;
                    try { j = Maj.info(); } catch (Exception ignored) { }
                    js("window.onMaj(" + (j == null ? "null" : quote(j)) + ")");
                }
            }).start();
        }

        /** Télécharge la nouvelle version, vérifie son empreinte, puis Android demande la confirmation. */
        @JavascriptInterface
        public void majInstaller(final String apk, final String sha256) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Maj.installer(MainActivity.this, apk, sha256);
                    } catch (Exception e) {
                        js("window.onMajErreur(" + quote(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()) + ")");
                    }
                }
            }).start();
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "?";
            }
        }
    }

    static byte[] readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        return bo.toByteArray();
    }

    static String quote(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            if (ch == '"' || ch == '\\') b.append('\\').append(ch);
            else if (ch < 0x20 || ch == 0x2028 || ch == 0x2029) b.append(String.format("\\u%04x", (int) ch));
            else b.append(ch);
        }
        return b.append('"').toString();
    }
}
