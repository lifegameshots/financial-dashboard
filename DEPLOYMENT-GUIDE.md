# 🚀 Financial Dashboard - Vercel 배포 가이드

**소요 시간**: 약 10분  
**필요한 것**: GitHub 계정, Vercel 계정 (둘 다 무료)

---

## 📋 목차
1. [사전 준비](#1-사전-준비)
2. [GitHub에 코드 업로드](#2-github에-코드-업로드)
3. [Vercel에서 배포](#3-vercel에서-배포)
4. [완료 확인](#4-완료-확인)
5. [문제 해결](#5-문제-해결)

---

## 1. 사전 준비

### 1-1. GitHub 계정 만들기 (이미 있으면 건너뛰기)

1. https://github.com 접속
2. 우측 상단 **Sign up** 클릭
3. 이메일, 비밀번호 입력하고 가입 완료

### 1-2. Vercel 계정 만들기 (이미 있으면 건너뛰기)

1. https://vercel.com 접속
2. 우측 상단 **Sign Up** 클릭
3. **Continue with GitHub** 클릭 (GitHub으로 로그인하면 편함)
4. GitHub 연동 허용

### 1-3. 다운로드한 파일 압축 해제

1. `financial-dashboard-vercel.zip` 파일을 다운로드한 폴더에서 찾기
2. 압축 해제 (우클릭 → 압축 풀기)
3. `financial-dashboard-vercel` 폴더가 생성됨

---

## 2. GitHub에 코드 업로드

### 방법 A: 웹에서 업로드 (초보자 추천 ⭐)

#### 2-1. 새 저장소(Repository) 만들기

1. https://github.com 로그인
2. 우측 상단 **+** 버튼 클릭 → **New repository** 선택
3. 아래와 같이 입력:
   - **Repository name**: `financial-dashboard` (원하는 이름)
   - **Public** 선택 (무료 배포를 위해)
   - 나머지는 건드리지 않음
4. 초록색 **Create repository** 버튼 클릭

#### 2-2. 파일 업로드

1. 저장소가 만들어지면 **uploading an existing file** 링크 클릭
   - 또는 **Add file** → **Upload files** 클릭
2. 압축 해제한 `financial-dashboard-vercel` 폴더를 **열어서**
3. 폴더 **안에 있는 모든 파일과 폴더**를 선택 (Ctrl+A)
4. GitHub 화면에 **드래그 앤 드롭**

   ```
   업로드할 파일들:
   ├── api/          ← 폴더째로 드래그
   ├── src/          ← 폴더째로 드래그
   ├── index.html
   ├── package.json
   ├── vercel.json
   ├── vite.config.js
   └── README.md
   ```

5. 하단에 **Commit changes** 버튼 클릭
6. 업로드 완료! ✅

---

### 방법 B: Git 명령어로 업로드 (개발자용)

터미널(명령 프롬프트)을 사용할 줄 알면 이 방법이 더 빠릅니다.

```bash
# 1. 압축 해제한 폴더로 이동
cd financial-dashboard-vercel

# 2. Git 초기화
git init

# 3. 모든 파일 추가
git add .

# 4. 커밋
git commit -m "Initial commit"

# 5. GitHub에서 새 저장소 만든 후, 아래 명령어 실행
#    (YOUR_USERNAME을 본인 GitHub 아이디로 변경)
git remote add origin https://github.com/YOUR_USERNAME/financial-dashboard.git
git branch -M main
git push -u origin main
```

---

## 3. Vercel에서 배포

### 3-1. Vercel에 GitHub 저장소 연결

1. https://vercel.com 로그인
2. 대시보드에서 **Add New...** → **Project** 클릭
3. **Import Git Repository** 섹션에서:
   - 방금 만든 `financial-dashboard` 저장소 찾기
   - 오른쪽 **Import** 버튼 클릭

### 3-2. 배포 설정

1. **Configure Project** 화면이 나옴
2. **아무것도 건드리지 말고** 그대로 두기
   - Framework Preset: `Vite` (자동 감지됨)
   - Root Directory: `.` (기본값)
3. 파란색 **Deploy** 버튼 클릭

### 3-3. 배포 진행

1. 빌드가 시작됨 (1~2분 소요)
2. 로그가 쭉 올라감
3. **Congratulations!** 메시지가 나오면 성공! 🎉

---

## 4. 완료 확인

### 4-1. 사이트 접속

1. 배포 완료 후 **Continue to Dashboard** 클릭
2. 상단에 있는 URL 클릭 (예: `financial-dashboard-xxxxx.vercel.app`)
3. 대시보드가 열리면 성공!

### 4-2. 작동 테스트

1. 드롭다운에서 **CVX - Chevron Corp** 선택
2. 차트와 데이터가 표시되면 완벽! ✅

---

## 5. 문제 해결

### ❌ "Build Failed" 에러가 나요

**원인**: 파일이 제대로 업로드되지 않음

**해결**:
1. GitHub 저장소에서 파일 구조 확인
2. 아래 파일들이 **루트(최상위)**에 있어야 함:
   ```
   ├── api/
   │   └── sheets.js
   ├── src/
   │   ├── main.jsx
   │   ├── index.css
   │   └── FinancialDashboardTTM.jsx
   ├── index.html
   ├── package.json
   ├── vercel.json
   └── vite.config.js
   ```
3. `financial-dashboard-vercel` 폴더가 한 번 더 감싸져 있으면 안됨!

### ❌ 데이터가 안 불러와져요 (로딩만 계속됨)

**원인**: Google Apps Script 문제

**해결**:
1. Google Apps Script가 제대로 배포되었는지 확인
2. 배포 시 **액세스 권한**이 "모든 사용자"인지 확인

### ❌ 드롭다운에 기업이 안 보여요

**원인**: Google Sheets 데이터 형식 문제

**해결**:
1. Google Sheets 첫 번째 행에 `Ticker`, `Company Name`, `Period` 컬럼이 있는지 확인
2. 데이터가 비어있지 않은지 확인

---

## 🔄 업데이트 방법

코드를 수정하고 싶을 때:

1. GitHub 저장소에서 파일 수정 또는 새 파일 업로드
2. Vercel이 **자동으로 감지**해서 재배포함 (1~2분 소요)
3. 새로고침하면 변경사항 반영!

---

## 📞 도움이 필요하면

- 에러 메시지 스크린샷
- GitHub 저장소 주소
- 어느 단계에서 막혔는지

위 정보와 함께 질문해주세요!
