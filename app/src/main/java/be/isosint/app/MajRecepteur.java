package be.isosint.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

/** Résultat de l'installation : affiche la demande de confirmation d'Android. Non accessible aux autres applis. */
public class MajRecepteur extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ok = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (ok != null) c.startActivity(ok.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (st != PackageInstaller.STATUS_SUCCESS) {
            Toast.makeText(c, "Mise à jour annulée ou refusée", Toast.LENGTH_LONG).show();
        }
    }
}
