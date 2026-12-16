# 주일학교 앱

선생님은 이름과 비밀번호로 로그인해서 반별 학생 명단을 관리하고, 학생은 반을 고른 뒤 이름을 눌러 들어가는 주일학교용 웹앱입니다.

- 화면: `index.html` (빌드 과정 없는 정적 사이트, Vercel에 그대로 배포)
- 저장소: Supabase. 테이블과 함수는 `supabase/schema.sql`
- 연결 정보: `config.js` (Supabase 주소와 공개용 anon 키)
- 선생님 확인 코드: Supabase `settings` 테이블의 `teacher_code`
