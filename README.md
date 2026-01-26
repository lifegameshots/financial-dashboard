# Financial Statement Analyzer (TTM) - Vercel Edition

Google Sheets 연동 + Vercel API Route로 CORS 우회하는 버전입니다.

## 🚀 Vercel 배포 (3단계)

### 1단계: GitHub에 업로드
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### 2단계: Vercel 연결
1. [vercel.com](https://vercel.com) 접속 → GitHub 로그인
2. **Add New Project** 클릭
3. 방금 push한 저장소 선택
4. **Deploy** 클릭

### 3단계: 완료! 🎉
배포 완료 후 제공되는 URL로 접속하면 바로 사용 가능합니다.

---

## 💻 로컬 개발

```bash
npm install
npm run dev
```

`http://localhost:3000` 접속

> 로컬에서도 Vite 프록시 설정으로 API가 정상 작동합니다.

---

## 📁 프로젝트 구조

```
├── api/
│   └── sheets.js        # Vercel Serverless Function (CORS 프록시)
├── src/
│   ├── main.jsx
│   ├── index.css
│   └── FinancialDashboardTTM.jsx
├── index.html
├── package.json
├── vite.config.js
└── vercel.json
```

---

## 🔗 Google Sheets 변경 방법

### 1. Google Apps Script URL 변경

`api/sheets.js` 파일에서:
```javascript
const GOOGLE_APPS_SCRIPT_URL = '여기에_새로운_URL';
```

### 2. Apps Script 설정 (다른 시트 사용 시)

1. Google Sheets → 확장 프로그램 → Apps Script
2. 아래 코드 붙여넣기:

```javascript
function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = sheet.getDataRange().getValues();
  
  var headers = data[0];
  var result = [];
  
  for (var i = 1; i < data.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) {
      row[headers[j]] = data[i][j];
    }
    result.push(row);
  }
  
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}
```

3. 배포 → 새 배포 → 웹 앱 → 모든 사용자 액세스 → 배포
4. URL 복사해서 `api/sheets.js`에 붙여넣기

---

## 📊 데이터 형식 요구사항

Google Sheets 첫 번째 행(헤더):
- `Ticker` - 기업 심볼
- `Company Name` - 기업명
- `Period` - 분기 (예: 2024-1Q)
- `Revenue`, `Operating Income`, `Net Income to Stockholders` 등

---

## ⚠️ 트러블슈팅

### 데이터가 안 불러와져요
1. Google Apps Script가 **웹 앱으로 배포**되었는지 확인
2. 액세스 권한이 **모든 사용자**인지 확인
3. Vercel 배포 로그에서 에러 확인

### 로컬에서 CORS 에러
`vite.config.js`의 proxy 설정 확인

---

## 📝 라이선스

MIT License
