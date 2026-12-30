package be.isosint.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Mise à jour de l'application depuis le dépôt GitHub public.
 * version.json donne le numéro, l'adresse de l'APK et son empreinte SHA-256.
 * Android refuse en plus toute APK qui n'est pas signée avec la même clé.
 */
final class Maj {
    static final String DEPOT = "https://raw.githubusercontent.com/1989sam/IS-OSINT89-public/main/";

    private Maj() { }

    static String info() throws Exception {
        HttpURLConnection c = ouvrir(DEPOT + "version.json?t=" + System.currentTimeMillis());
        try (InputStream in = c.getInputStream()) {
            return new String(MainActivity.readAll(in), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    private static HttpURLConnection ouvrir(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        int code = c.getResponseCode();
        if (code != 200) {
            c.disconnect();
            throw new Exception("HTTP " + code);
        }
        return c;
    }

    static void installer(MainActivity a, String apk, String sha256) throws Exception {
        if (apk == null || !apk.startsWith(DEPOT) || apk.contains("..")) throw new Exception("adresse refusée");
        File f = new File(a.getCacheDir(), "maj.apk");
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        HttpURLConnection c = ouvrir(apk);
        long total = c.getContentLength(), fait = 0;
        int n, dernier = -1;
        byte[] buf = new byte[32768];
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(f)) {
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                md.update(buf, 0, n);
                fait += n;
                int p = total > 0 ? (int) (fait * 100 / total) : 0;
                if (p / 10 != dernier) { dernier = p / 10; a.js("window.onMajProgres(" + p + ")"); }
            }
        } finally {
            c.disconnect();
        }
        StringBuilder h = new StringBuilder();
        for (byte b : md.digest()) h.append(String.format("%02x", b & 0xff));
        if (!h.toString().equalsIgnoreCase(sha256)) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            throw new Exception("fichier abîmé, installation annulée");
        }

        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(a.getPackageName());
        int id = pi.createSession(sp);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("maj", 0, f.length())) {
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            Intent i = new Intent(a, MajRecepteur.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) fl |= 0x02000000; // FLAG_MUTABLE : le système ajoute le résultat
            s.commit(PendingIntent.getBroadcast((Context) a, id, i, fl).getIntentSender());
        }
        a.js("window.onMajProgres(100)");
    }
}
