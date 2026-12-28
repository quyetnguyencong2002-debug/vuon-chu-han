/* Cấu hình Firebase của Vườn Chữ Hán (thông tin công khai của ứng dụng web; dữ liệu được bảo vệ bằng luật Firestore). */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyC5lLM1HM3RySt1Fkj0FupDdQcY7HP5arA",
  authDomain: "vuon-chu-han.firebaseapp.com",
  projectId: "vuon-chu-han",
  storageBucket: "vuon-chu-han.firebasestorage.app",
  messagingSenderId: "1014234964647",
  appId: "1:1014234964647:web:ed8c9353dbf73aaa1bb182"
};
/* Giọng đọc (khoảng 90 MB) luôn tải từ GitHub Pages để không dùng hết hạn mức băng thông miễn phí của Firebase Hosting. */
window.AUDIO_BASE = /github\.io$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname) ? '' : 'https://quyetnguyencong2002-debug.github.io/vuon-chu-han/';
/* Khóa reCAPTCHA (loại chấm điểm, công khai, nằm sẵn trong trang) cho Firebase App Check. */
window.APPCHECK_KEY = '6Lcr31IuAAAAAG8VZlaaO9NsdmBPLEWKHUsZrelq';
