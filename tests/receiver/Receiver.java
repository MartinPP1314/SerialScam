package cl.serialscan.testreceiver;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import java.io.InputStream;
import java.io.FileOutputStream;

// Solo para un AVD desechable con el inventario sintético de esta prueba.
public class Receiver extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getParcelableExtra(Intent.EXTRA_STREAM);
        if (uri != null && "content".equals(uri.getScheme()) && uri.getAuthority() != null
            && uri.getAuthority().startsWith("cl.serialscan.mobile.")) {
            try (InputStream in = getContentResolver().openInputStream(uri);
                 FileOutputStream out = openFileOutput("last", MODE_PRIVATE)) {
                byte[] chunk = new byte[8192];
                int n;
                while ((n = in.read(chunk)) > 0) out.write(chunk, 0, n);
            } catch (Exception ignored) {
                deleteFile("last");
            }
        }
        finish();
    }
}
