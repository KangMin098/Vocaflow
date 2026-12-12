package com.everyen.play;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 앱 안 플러그인은 super.onCreate 전에 등록한다.
        registerPlugin(OnDeviceSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        WebSettings settings = getBridge().getWebView().getSettings();
        // 기기 글자 크기 설정은 따르되(눈이 불편한 아이), 놀이 화면 배치가 깨지지 않게 100~130% 사이로 둔다.
        float scale = getResources().getConfiguration().fontScale;
        settings.setTextZoom(Math.round(Math.max(1.0f, Math.min(1.3f, scale)) * 100));
        // 이야기 낭독·효과음이 첫 터치 전에도 나오게(아이가 화면을 열면 바로 들린다).
        settings.setMediaPlaybackRequiresUserGesture(false);
    }
}
