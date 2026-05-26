# 德翔机械客户开发系统 · 正式版

这是一个可部署成独立网址的多人在线 CRM 小系统，适合德翔机械当前的客户开发流程：

- 客户线索录入
- 自动分类和打标签
- 电话筛查状态管理
- A/B/C 客户筛选
- 今日跟进提醒
- 客户删除、编辑、导入、导出
- 高德地图点位展示
- 登录注册
- 团队邀请码
- 多人云端同步协作

## 技术栈

- 前端：React + Vite
- 登录和数据库：Supabase Auth + Postgres
- 云端部署：Vercel / Netlify / 阿里云静态网站均可
- 地图：高德地图 JS API，可选

---

## 一、本地运行

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

然后填入：

```env
VITE_SUPABASE_URL=你的 Supabase Project URL
VITE_SUPABASE_ANON_KEY=你的 Supabase anon public key
VITE_AMAP_KEY=你的高德 Web JS API Key，可先不填
VITE_AMAP_SECURITY_JS_CODE=你的高德安全密钥，可先不填
```

### 3. 运行

```bash
npm run dev
```

打开浏览器访问终端里显示的地址。

---

## 二、Supabase 数据库设置

1. 登录 Supabase
2. 创建一个新项目
3. 打开 SQL Editor
4. 复制 `supabase/schema.sql` 全部内容
5. 运行 SQL

运行后会自动创建：

- profiles
- organizations
- org_members
- customers
- RLS 权限策略
- 创建团队 RPC
- 加入团队 RPC
- customers 实时同步配置

---

## 三、正式部署到 Vercel

### 方式 A：网页导入项目

1. 把本项目上传到 GitHub
2. 登录 Vercel
3. Import Project
4. 选择该项目
5. 在 Environment Variables 里填写：

```env
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_AMAP_KEY
VITE_AMAP_SECURITY_JS_CODE
```

6. 点击 Deploy

### 方式 B：命令行部署

```bash
npm install -g vercel
vercel --prod
```

---

## 四、团队多人使用方式

1. 老板或管理员注册账号
2. 登录后创建团队，例如“德翔机械客户部”
3. 系统生成邀请码
4. 复制邀请码发给业务员
5. 业务员注册账号后选择“加入已有团队”
6. 输入邀请码
7. 所有人看到同一个客户库，并且修改会同步

---

## 五、地图说明

- 不填高德 Key：系统显示简易中国点位图
- 填高德 Key：显示真实高德地图
- 客户点位需要录入经纬度 lng / lat
- 前期可以从高德地图手动复制坐标
- 后续可升级为“输入地址自动定位”

---

## 六、后续可升级功能

当前版本已经能正式使用。后续建议逐步加：

1. 角色权限：老板、业务员、只读账号
2. 客户跟进记录时间轴
3. 批量导入 Excel
4. 地址自动转经纬度
5. 上传客户图纸/样品照片
6. 报价记录
7. 客户成交统计
8. 手机端专门优化
9. 企业微信/钉钉通知
10. 每日跟进提醒

---

## 七、注意事项

- 不要把 `.env.local` 上传到公开仓库。
- Supabase anon key 是前端公开 key，安全性主要依赖数据库 RLS 策略。
- 高德安全密钥如果正式商用，建议后续改成服务端代理方式，避免直接暴露。
