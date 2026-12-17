# 주일학교 앱

선생님은 이름과 비밀번호로 로그인해서 반별 명단·달란트·마을 게시판을 관리하고, 학생은 반을 고르고 이름을 누른 뒤 개인 비밀번호로 들어가는 주일학교용 웹앱입니다. 학생과 선생님은 3D "양 마을"에서 자기 양을 꾸미고, 달란트로 물건을 사서 마을을 꾸미고, 친구 마을에 놀러 갑니다.

- 화면: `index.html`(로그인·관리), `town.html` + `town/`(3D 마을). 빌드 과정 없는 정적 사이트, Vercel에 그대로 배포
- 3D: Three.js(`vendor/three`), 조이스틱 nipplejs(`vendor/nipplejs.mjs`), Supabase JS(`vendor/supabase.js`)
- 저장소: Supabase. 테이블과 함수는 `supabase/` (순서대로 schema → 005_village → 006_town3d)
- 연결 정보: `config.js` (Supabase 주소와 공개용 키)
- 안드로이드 앱: `app-android/` (Capacitor). GitHub Actions가 APK를 만들어 Releases(`android-latest`)에 올려요
