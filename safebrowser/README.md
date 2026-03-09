# 🛡️ Safe Browser - المتصفح الآمن

نظام كشف وتعتيم المحتوى غير اللائق بالذكاء الاصطناعي.

## ✨ المميزات
- 🔍 كشف تلقائي للمحتوى NSFW بنموذج AI
- 💨 تعتيم فوري للصور المشبوهة
- 📊 لوحة تحكم مع إحصائيات
- ⚙️ إعدادات كاملة (حساسية، فئات، مواقع محظورة)
- 📋 سجل كامل للفحوصات
- 🌐 يعمل على أي device من المتصفح

---

## 🚀 النشر على Render (مجاني)

1. ارفع المشروع على GitHub
2. روح على [render.com](https://render.com)
3. New → Web Service
4. اربط الـ repo
5. الإعدادات:
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
6. اضغط Deploy ✅

---

## 🚀 النشر على Railway

1. روح على [railway.app](https://railway.app)
2. New Project → Deploy from GitHub
3. اربط الـ repo وانتظر الـ build
4. احصل على الرابط 🎉

---

## 🚀 النشر على VPS (DigitalOcean / Hostinger)

```bash
# على السيرفر
git clone <repo-url>
cd safe-browser
npm install
npm start

# أو مع PM2 للتشغيل المستمر 24/7
npm install -g pm2
pm2 start server.js --name safe-browser
pm2 startup
pm2 save
```

---

## 🐳 Docker

```bash
docker build -t safe-browser .
docker run -p 3000:3000 safe-browser
```

---

## ⚙️ متغيرات البيئة

| المتغير | القيمة الافتراضية | الوصف |
|---------|------------------|-------|
| PORT | 3000 | منفذ السيرفر |
| DB_PATH | ./safebrowser.db | مسار قاعدة البيانات |

---

## 📱 الاستخدام

افتح الموقع من أي متصفح، وفحص الصور عن طريق:
- **رفع ملف** مباشرة
- **لصق رابط** الصورة
- عدّل الإعدادات حسب ما تريد
