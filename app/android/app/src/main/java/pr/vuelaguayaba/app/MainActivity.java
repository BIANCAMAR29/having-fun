package pr.vuelaguayaba.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // the game's night purple (#1d1430)
    private static final int VG_BG = 0xFF1D1430;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Edge to edge with light icons on both bars. The status bar stays see-through (the game's
        // header sits under it, like on iPhone); the navigation bar is the game's purple wherever
        // Android still lets an app colour it (Android 14 and older).
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(VG_BG));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // no grey/white scrim over the 3-button navigation bar on Android 15+
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }
    }
}
