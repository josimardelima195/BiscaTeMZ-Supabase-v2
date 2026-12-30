package mz.djoba.mobile;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

public final class MainActivity extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("https://djobaja.vercel.app/"));
        // Custom Tabs on supported browsers, normal browsing elsewhere.
        Bundle extras = new Bundle();
        extras.putString("android.support.customtabs.extra.SESSION", null);
        open.putExtras(extras);
        open.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff073d34);
        try {
            startActivity(open);
        } catch (ActivityNotFoundException unavailable) {
            Toast.makeText(this, "Instale um navegador para abrir o DjobaJá.", Toast.LENGTH_LONG).show();
        }
        finish();
    }
}
