package com.everyen.play;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/**
 * 아이 목소리는 기기 밖으로 나가지 않는다: Android 12+ 의 기기 안 인식기(createOnDeviceSpeechRecognizer)만 쓴다.
 * 기기 안 인식기가 없으면 available=false — 화면은 녹음해서 다시 듣기로 돌아간다(서버 인식으로 대신하지 않는다).
 */
@CapacitorPlugin(name = "OnDeviceSpeech", permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) })
public class OnDeviceSpeechPlugin extends Plugin {
    private SpeechRecognizer recognizer;

    private boolean onDeviceAvailable() {
        return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", onDeviceAvailable());
        call.resolve(result);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        if (!onDeviceAvailable()) { call.reject("unavailable"); return; }
        if (getPermissionState("microphone") != PermissionState.GRANTED) { requestPermissionForAlias("microphone", call, "afterPermission"); return; }
        start(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) start(call); else call.reject("denied");
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> { if (recognizer != null) recognizer.stopListening(); call.resolve(); });
    }

    private void start(PluginCall call) {
        String language = call.getString("language", "en-US");
        int maxResults = call.getInt("maxResults", 5);
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.destroy();
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                private boolean done = false;
                private void finish(Runnable action) { if (done) return; done = true; action.run(); if (recognizer != null) { recognizer.destroy(); recognizer = null; } }
                @Override public void onResults(Bundle results) {
                    ArrayList<String> heard = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    JSObject out = new JSObject();
                    out.put("heard", new JSArray(heard == null ? new ArrayList<String>() : heard));
                    finish(() -> call.resolve(out));
                }
                @Override public void onError(int error) {
                    String code = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "nothing" : "error";
                    if (code.equals("nothing")) { JSObject out = new JSObject(); out.put("heard", new JSArray()); finish(() -> call.resolve(out)); }
                    else finish(() -> call.reject(code));
                }
                @Override public void onReadyForSpeech(Bundle params) {}
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onPartialResults(Bundle partialResults) {}
                @Override public void onEvent(int eventType, Bundle params) {}
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, maxResults);
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            recognizer.startListening(intent);
        });
    }
}
