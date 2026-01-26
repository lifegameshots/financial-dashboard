# 🚀 Financial Dashboard Vercel 배포 가이드

**소요 시간: 약 10분**

---

## 📋 준비물

- ✅ GitHub 계정 (없으면 [github.com](https://github.com) 에서 무료 가입)
- ✅ Vercel 계정 (없으면 아래에서 GitHub으로 가입)
- ✅ 다운로드한 `financial-dashboard-vercel.zip` 파일

---

## 🔥 STEP 1: 압축 해제

1. 다운로드한 `financial-dashboard-vercel.zip` 파일을 찾습니다
2. **우클릭** → **압축 풀기** (또는 더블클릭)
3. `financial-dashboard-vercel` 폴더가 생성됩니다

---

## 🔥 STEP 2: GitHub에 올리기

### 방법 A: GitHub 웹사이트에서 직접 업로드 (쉬움 ⭐추천)

1. **[github.com](https://github.com)** 접속 → 로그인

2. 우측 상단 **+** 버튼 → **New repository** 클릭

3. 저장소 설정:
   - **Repository name**: `financial-dashboard` (원하는 이름)
   - **Public** 선택 (무료 배포를 위해)
   - 나머지는 그대로 두기
   - **Create repository** 클릭

4. 생성된 페이지에서 **uploading an existing file** 링크 클릭

5. `financial-dashboard-vercel` 폴더 **안의 모든 파일**을 드래그앤드롭
   ```
   드래그할 파일/폴더 목록:
   ├── api/          ← 폴더째로
   ├── src/          ← 폴더째로
   ├── index.html
   ├── package.json
   ├── vercel.json
   ├── vite.config.js
   └── README.md
   ```
   
   ⚠️ **중요**: `financial-dashboard-vercel` 폴더 자체가 아니라 **안의 내용물**을 드래그하세요!

6. 하단의 **Commit changes** 버튼 클릭

7. ✅ GitHub 업로드 완료!

---

### 방법 B: 명령어로 업로드 (개발자용)

```bash
cd financial-dashboard-vercel

git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/financial-dashboard.git
git push -u origin main
```

---

## 🔥 STEP 3: Vercel 배포

1. **[vercel.com](https://vercel.com)** 접속

2. 우측 상단 **Sign Up** 클릭 (이미 계정 있으면 Log In)

3. **Continue with GitHub** 클릭 → GitHub 연동 허용

4. 로그인 후 **Add New...** → **Project** 클릭

5. **Import Git Repository** 화면에서:
   - 방금 만든 `financial-dashboard` 저장소 찾기
   - **Import** 버튼 클릭

6. **Configure Project** 화면:
   - 아무것도 건드리지 않고 그대로!
   - **Deploy** 버튼 클릭

7. ⏳ 1~2분 기다리기... (빌드 중)

8. 🎉 **Congratulations!** 화면이 나오면 성공!

9. **Visit** 버튼 클릭 → 배포된 사이트 확인!

---

## ✅ 완료!

배포된 URL 예시:
```
https://financial-dashboard-xxxxx.vercel.app
```

이 URL을 북마크하거나 공유하면 됩니다!

---

## 🔧 문제 해결

### ❌ "Build Failed" 에러가 나요

1. GitHub 저장소에 파일이 제대로 올라갔는지 확인
2. 특히 `api/sheets.js` 파일이 있는지 확인
3. `package.json` 파일이 루트에 있는지 확인

### ❌ 사이트는 뜨는데 데이터가 안 불러와져요

1. Google Sheets가 **공개** 상태인지 확인
2. Google Apps Script가 **웹 앱으로 배포**되었는지 확인
3. 브라우저 개발자도구(F12) → Console 탭에서 에러 메시지 확인

### ❌ GitHub에 파일 업로드가 안 돼요

- 파일 개수가 100개 초과하면 웹에서 업로드 불가
- 이 경우 **방법 B (명령어)** 사용

---

## 🔄 업데이트 방법

코드 수정 후:

1. GitHub 저장소 페이지 접속
2. 수정할 파일 클릭 → 연필 아이콘(✏️) 클릭
3. 수정 후 **Commit changes**
4. Vercel이 자동으로 재배포됨! (1~2분 소요)

---

## 📊 Google Sheets 데이터 변경 시

Google Sheets 데이터를 수정하면 **자동 반영**됩니다!
(코드 수정이나 재배포 필요 없음)

---

## 💡 유용한 팁

- Vercel 무료 플랜: 월 100GB 대역폭, 충분합니다
- 커스텀 도메인도 무료로 연결 가능 (Vercel 대시보드 → Settings → Domains)
- GitHub 저장소를 Private으로 해도 Vercel 배포는 가능합니다

---

**🎊 축하합니다! 이제 전문적인 재무분석 대시보드가 생겼습니다!**
