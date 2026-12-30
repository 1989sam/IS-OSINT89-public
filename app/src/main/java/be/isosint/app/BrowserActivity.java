package be.isosint.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

/** Navigateur intégré : barre d'outils + WebView. */
public class BrowserActivity extends Activity {

    private WebView web;
    private TextView titre, adresse;
    private ProgressBar progression;
    private int fg, bg;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        boolean night = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        bg = night ? Color.rgb(22, 27, 34) : Color.rgb(255, 255, 255);
        fg = night ? Color.rgb(230, 237, 243) : Color.rgb(22, 32, 46);
        int accent = night ? Color.rgb(255, 90, 90) : Color.rgb(211, 17, 17);

        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        if (!night) {
            int f = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) f |= 0x10 /* LIGHT_NAVIGATION_BAR */;
            getWindow().getDecorView().setSystemUiVisibility(f);
        }

        LinearLayout racine = new LinearLayout(this);
        racine.setOrientation(LinearLayout.VERTICAL);
        racine.setBackgroundColor(bg);

        // --- barre d'outils ---
        LinearLayout barre = new LinearLayout(this);
        barre.setOrientation(LinearLayout.HORIZONTAL);
        barre.setGravity(Gravity.CENTER_VERTICAL);
        barre.setPadding(dp(4), dp(4), dp(4), dp(4));

        barre.addView(bouton("✕", "Fermer", new View.OnClickListener() { @Override public void onClick(View v) { finish(); } }));

        LinearLayout textes = new LinearLayout(this);
        textes.setOrientation(LinearLayout.VERTICAL);
        textes.setPadding(dp(6), 0, dp(6), 0);
        titre = texte(15, true);
        adresse = texte(12, false);
        adresse.setTextColor(accent);
        textes.addView(titre);
        textes.addView(adresse);
        barre.addView(textes, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        barre.addView(bouton("‹", "Précédent", new View.OnClickListener() { @Override public void onClick(View v) { if (web.canGoBack()) web.goBack(); } }));
        barre.addView(bouton("›", "Suivant", new View.OnClickListener() { @Override public void onClick(View v) { if (web.canGoForward()) web.goForward(); } }));
        barre.addView(bouton("⟳", "Recharger", new View.OnClickListener() { @Override public void onClick(View v) { web.reload(); } }));
        barre.addView(bouton("⇪", "Partager", new View.OnClickListener() { @Override public void onClick(View v) { partager(); } }));
        barre.addView(bouton("↗", "Ouvrir dans le navigateur", new View.OnClickListener() { @Override public void onClick(View v) { externe(web.getUrl()); } }));
        racine.addView(barre);

        progression = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progression.setMax(100);
        racine.addView(progression, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        // --- page web ---
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        web.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                String u = req.getUrl().toString();
                if (u.startsWith("http://") || u.startsWith("https://")) return false;
                externe(u); // mailto:, tel:, intent:, magnet:…
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                adresse.setText(url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                adresse.setText(url);
                progression.setVisibility(View.INVISIBLE);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int p) {
                progression.setVisibility(p < 100 ? View.VISIBLE : View.INVISIBLE);
                progression.setProgress(p);
            }

            @Override
            public void onReceivedTitle(WebView view, String t) {
                if (t != null && !t.isEmpty()) titre.setText(t);
            }
        });
        web.setDownloadListener(new android.webkit.DownloadListener() {
            @Override
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) {
                externe(url);
            }
        });
        racine.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(racine);

        String url = getIntent().getStringExtra("url");
        String t = getIntent().getStringExtra("title");
        titre.setText(t != null ? t : "");
        adresse.setText(url);
        if (url != null) web.loadUrl(url);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.stopLoading();
            web.destroy();
        }
        super.onDestroy();
    }

    private void partager() {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, web.getUrl());
        startActivity(Intent.createChooser(i, "Partager le lien"));
    }

    private void externe(String url) {
        if (url == null) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Aucune application ne peut ouvrir ce lien.", Toast.LENGTH_SHORT).show();
        }
    }

    private TextView bouton(String symbole, String description, View.OnClickListener l) {
        TextView b = new TextView(this);
        b.setText(symbole);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        b.setTextColor(fg);
        b.setGravity(Gravity.CENTER);
        b.setContentDescription(description);
        b.setMinWidth(dp(40));
        b.setMinHeight(dp(44));
        b.setPadding(dp(6), 0, dp(6), 0);
        TypedValue tv = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, tv, true);
        b.setBackgroundResource(tv.resourceId);
        b.setOnClickListener(l);
        return b;
    }

    private TextView texte(int sp, boolean gras) {
        TextView t = new TextView(this);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(fg);
        t.setSingleLine(true);
        t.setEllipsize(TextUtils.TruncateAt.END);
        if (gras) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
