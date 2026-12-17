# 안드로이드 앱 (APK)

Capacitor로 감싼 안드로이드 앱이에요. 앱을 열면 `https://sunday-school-app-henna.vercel.app` 화면을 그대로 불러오므로,
웹앱을 고치면(main에 올리면) **앱을 다시 설치하지 않아도** 바로 바뀌어요. 인터넷이 있어야 써요.

- 만들기: GitHub Actions `Android APK` (이 폴더나 워크플로가 바뀌면 자동, 또는 Actions 탭에서 직접 실행)
- 받기: https://github.com/ysi9133-cmd/sunday-school-app/releases/download/android-latest/sunday-school.apk
- 서명 키: 저장소 Secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`가 있으면 그 키로 서명해요.
  없으면 빌드마다 새 키를 만들어서, 새 APK로 업데이트할 때 예전 앱을 지우고 설치해야 할 수 있어요.
