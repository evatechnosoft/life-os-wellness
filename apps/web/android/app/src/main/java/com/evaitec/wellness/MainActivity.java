package com.evaitec.wellness;

import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugin: the night microphone monitor lives in this app, not in an npm package.
        registerPlugin(SleepPlugin.class);
        // Health Connect'in capacitor-health ile okunamayan iki olcumu: toplam kalori, nabiz.
        registerPlugin(HealthExtraPlugin.class);
        // Telefonun kendi bildigi hareket durumu (yurume/kosu/bisiklet/aracta/hareketsiz).
        registerPlugin(ActivityPlugin.class);
        // Saatteki uygulamadan gelen olcum kuyrugu.
        registerPlugin(WearBridgePlugin.class);
        // Sunucu yokken cihaz-ici Eva (Gemma 3n E4B).
        registerPlugin(LocalLlmPlugin.class);
        // Canli web paketi: ekranlar APK'siz fit.evaitec.com/bundle/'dan guncellenir.
        registerPlugin(WebBundlePlugin.class);
        // API token'in kaldir-kur'dan kurtulan kopyasi (/sdcard/evaitec).
        registerPlugin(TokenFilePlugin.class);
        super.onCreate(savedInstanceState);
        // Geri tusu once ekrandaki katmani kapatir (web: lib/back.ts). Kapatacak sey yoksa
        // uygulama arkaya gider; eskiden acik menude bile uygulamadan cikiyordu.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("!!(window.wellnessBack && window.wellnessBack())", closed -> {
                    if (!"true".equals(closed)) moveTaskToBack(true);
                });
            }
        });
    }
}
