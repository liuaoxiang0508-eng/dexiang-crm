
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, MapPin, Phone, Plus, Download, Upload, Filter, Trash2, Edit3, Save, X,
  Factory, Tags, CalendarDays, BarChart3, Database, Globe2, Users, ClipboardList,
  Route, CheckCircle2, AlertTriangle, FileText, LogOut, Building2, Copy, UserPlus
} from "lucide-react";
import { supabase } from "./lib/supabase";

const STATUS_OPTIONS = ["未联系", "已电话", "待加微信", "已加微信", "已发资料", "有图纸", "已报价", "打样中", "已成交", "暂时无需求", "无效"];
const WECHAT_OPTIONS = ["未加", "待通过", "已通过", "未通过", "不适合加"];
const LEVEL_OPTIONS = ["A", "B", "C"];
const SOURCE_OPTIONS = ["企查查/爱企查", "高德地图", "1688", "百度搜索", "抖音/视频号", "老客户介绍", "展会名录", "其他"];

const INDUSTRY_RULES = [
  { industry: "阀门蜗轮箱", keywords: ["阀门蜗轮箱", "蜗轮箱", "qdx", "qdx3", "阀门手动", "手动装置", "蝶阀", "球阀", "闸阀"], demand: "阀门蜗轮箱蜗轮蜗杆、输出轴、减速传动件", products: "阀门蜗轮箱 / QDX3 / 蝶阀球阀配套", tags: ["批量优先", "阀门配套", "蜗轮蜗杆", "长期供货"] },
  { industry: "阀门执行器", keywords: ["执行器", "执行机构", "电动装置", "阀门电动", "角行程", "多回转", "电动头", "驱动装置"], demand: "执行器内部蜗轮蜗杆、减速传动件、输出传动件", products: "电动执行器 / 阀门驱动装置 / 执行机构", tags: ["执行器", "传动件外协", "可做备用供应商"] },
  { industry: "开门机/门控", keywords: ["开门机", "平移门", "平开门", "卷帘门", "车库门", "工业门", "门控", "伸缩门", "庭院门"], demand: "开门机蜗轮蜗杆、减速箱传动件、小型传动件", products: "开门机 / 车库门电机 / 工业门电机", tags: ["结构简单", "批量稳定", "价格敏感"] },
  { industry: "道闸/停车设备", keywords: ["道闸", "机芯", "停车", "车牌识别", "广告道闸", "摆闸", "翼闸"], demand: "道闸机芯减速传动件、蜗轮蜗杆、小总成配套", products: "道闸 / 道闸机芯 / 停车设备", tags: ["道闸机芯", "减速传动", "可小批试单"] },
  { industry: "减速机/传动设备", keywords: ["减速机", "rv", "nmrv", "减速箱", "齿轮箱", "传动设备", "减速电机", "机电传动"], demand: "蜗轮蜗杆核心件、减速箱零件、外协加工配套", products: "蜗轮减速机 / NMRV / 小型减速箱", tags: ["同行配套", "可能压价", "外协加工"] },
  { industry: "自动化/机械设备", keywords: ["自动化", "机械设备", "非标", "智能装备", "包装机械", "食品机械", "升降", "农机", "养殖"], demand: "设备传动件、丝杆、蜗轮蜗杆、非标批量件", products: "自动化设备 / 机械设备 / 非标设备", tags: ["需二次筛选", "可能有定制", "批量不确定"] },
];

const PROVINCE_CENTER = {
  浙江: [120.15, 30.28], 江苏: [118.78, 32.04], 上海: [121.47, 31.23], 广东: [113.27, 23.13], 山东: [117.12, 36.65],
  河北: [114.5, 38.04], 天津: [117.2, 39.13], 福建: [119.3, 26.08], 河南: [113.62, 34.75], 安徽: [117.28, 31.86],
  湖北: [114.3, 30.59], 湖南: [112.98, 28.2], 四川: [104.06, 30.67], 重庆: [106.55, 29.56], 北京: [116.4, 39.9],
  辽宁: [123.43, 41.8], 江西: [115.85, 28.68], 陕西: [108.94, 34.34], 广西: [108.32, 22.82], 山西: [112.55, 37.87],
};

function cnIncludes(text, words) {
  const s = (text || "").toLowerCase();
  return words.some((w) => s.includes(String(w).toLowerCase()));
}
function uniq(arr) { return [...new Set((arr || []).filter(Boolean))]; }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function getProvinceFromRegion(region = "") { return Object.keys(PROVINCE_CENTER).find((p) => region.includes(p)) || ""; }

function classifyCustomer(input) {
  const hay = [input.company, input.industry, input.region, input.address, input.product, input.possible_demand, input.notes].join(" ");
  const matched = INDUSTRY_RULES.find((rule) => cnIncludes(hay, rule.keywords));
  let industry = input.industry;
  let product = input.product;
  let possible_demand = input.possible_demand;
  let tags = Array.isArray(input.tags) ? input.tags : [];
  let level = input.level || "B";

  if (matched) {
    industry = input.industry || matched.industry;
    product = input.product || matched.products;
    possible_demand = input.possible_demand || matched.demand;
    tags = uniq([...tags, ...matched.tags]);
  } else {
    industry = industry || "待判断";
    product = product || "待补充主营产品";
    possible_demand = possible_demand || "待电话确认是否有蜗轮蜗杆/丝杆/减速传动件需求";
    tags = uniq([...tags, "需初筛"]);
  }

  const highValue = cnIncludes(hay, ["阀门", "执行器", "开门机", "道闸", "蜗轮箱", "减速机", "门控"]);
  const weak = cnIncludes(hay, ["贸易", "商贸", "维修", "零售"]);
  if (!input.level) level = highValue && !weak ? "A" : weak ? "C" : "B";
  if (["无效", "暂时无需求"].includes(input.status)) level = "C";
  if (["有图纸", "已报价", "打样中", "已成交"].includes(input.status)) level = "A";

  return { industry, product, possible_demand, tags, level };
}

function normalizeCustomer(raw, orgId) {
  const cls = classifyCustomer(raw);
  const province = getProvinceFromRegion(raw.region || raw.address || "");
  const center = province ? PROVINCE_CENTER[province] : null;
  return {
    id: raw.id,
    org_id: raw.org_id || orgId,
    company: raw.company || "",
    industry: cls.industry,
    region: raw.region || province || "",
    address: raw.address || "",
    product: cls.product,
    possible_demand: cls.possible_demand,
    phone: raw.phone || "",
    contact: raw.contact || "",
    source: raw.source || "企查查/爱企查",
    status: raw.status || "未联系",
    wechat_status: raw.wechat_status || "未加",
    level: cls.level,
    tags: cls.tags,
    next_follow_date: raw.next_follow_date || null,
    notes: raw.notes || "",
    lng: raw.lng || (center ? center[0] : null),
    lat: raw.lat || (center ? center[1] : null),
  };
}

function csvEscape(v) {
  const s = Array.isArray(v) ? v.join("/") : String(v ?? "");
  return `"${s.replaceAll('"', '""')}"`;
}

function exportCsv(rows) {
  const headers = ["company", "industry", "region", "address", "product", "possible_demand", "phone", "contact", "source", "status", "wechat_status", "level", "tags", "next_follow_date", "notes", "lng", "lat"];
  const lines = [headers.join(","), ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(","))];
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `德翔客户开发表-${todayStr()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function lngLatToFallbackPos(lng, lat) {
  const minLng = 73, maxLng = 135, minLat = 18, maxLat = 54;
  const x = ((Number(lng) - minLng) / (maxLng - minLng)) * 100;
  const y = (1 - (Number(lat) - minLat) / (maxLat - minLat)) * 100;
  return [Math.min(96, Math.max(4, x)), Math.min(92, Math.max(8, y))];
}

function Badge({ children, tone = "gray" }) {
  const tones = {
    gray: "bg-slate-100 text-slate-700 border-slate-200",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    green: "bg-emerald-50 text-emerald-700 border-emerald-100",
    orange: "bg-orange-50 text-orange-700 border-orange-100",
    red: "bg-red-50 text-red-700 border-red-100",
    purple: "bg-violet-50 text-violet-700 border-violet-100",
    black: "bg-slate-900 text-white border-slate-900",
  };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

function Input({ label, className = "", ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <input {...props} className={`w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 ${className}`} />
    </label>
  );
}

function Select({ label, children, className = "", ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <select {...props} className={`w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 ${className}`}>
        {children}
      </select>
    </label>
  );
}

function Textarea({ label, className = "", ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <textarea {...props} className={`min-h-[80px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 ${className}`} />
    </label>
  );
}

function AuthPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) throw error;
        setMessage("注册成功。如果 Supabase 开启了邮箱验证，请先到邮箱里点击确认链接。");
      }
    } catch (err) {
      setMessage(err.message || "操作失败");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-sm">
        <div className="mb-5 rounded-3xl bg-slate-950 p-5 text-white">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs"><Factory size={14} />德翔机械</div>
          <h1 className="text-2xl font-bold">客户开发系统</h1>
          <p className="mt-2 text-sm text-slate-300">多人在线客户库、电话筛选、地图跟进。</p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
          <button onClick={() => setMode("login")} className={`rounded-xl py-2 text-sm font-semibold ${mode === "login" ? "bg-white shadow-sm" : "text-slate-500"}`}>登录</button>
          <button onClick={() => setMode("signup")} className={`rounded-xl py-2 text-sm font-semibold ${mode === "signup" ? "bg-white shadow-sm" : "text-slate-500"}`}>注册</button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && <Input label="姓名" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="例如：刘总 / 业务员小王" />}
          <Input label="邮箱/用户名" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required />
          <Input label="密码" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 6 位" required />
          <button disabled={busy} className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
            {busy ? "处理中..." : mode === "login" ? "登录系统" : "注册账号"}
          </button>
        </form>

        {message && <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">{message}</div>}
      </div>
    </div>
  );
}

function Onboarding({ onDone }) {
  const [orgName, setOrgName] = useState("德翔机械客户部");
  const [joinCode, setJoinCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const createOrg = async () => {
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("create_organization", { org_name: orgName });
    setBusy(false);
    if (error) return setMessage(error.message);
    onDone();
  };

  const joinOrg = async () => {
    setBusy(true); setMessage("");
    const { error } = await supabase.rpc("join_organization", { join_code: joinCode });
    setBusy(false);
    if (error) return setMessage(error.message);
    onDone();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">设置团队空间</h1>
        <p className="mt-2 text-sm text-slate-500">正式版按“团队/组织”隔离客户数据。老板创建团队，其他人用邀请码加入。</p>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center gap-2 font-semibold"><Building2 size={18} />创建新团队</div>
            <Input label="团队名称" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            <button disabled={busy} onClick={createOrg} className="mt-3 w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">创建团队</button>
          </div>
          <div className="rounded-3xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center gap-2 font-semibold"><UserPlus size={18} />加入已有团队</div>
            <Input label="团队邀请码" value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="例如：A1B2C3D4" />
            <button disabled={busy} onClick={joinOrg} className="mt-3 w-full rounded-2xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">加入团队</button>
          </div>
        </div>
        {message && <div className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{message}</div>}
      </div>
    </div>
  );
}

function MiniStat({ label, value, icon, active, onClick }) {
  return (
    <button onClick={onClick} className={`flex items-center justify-between rounded-2xl border p-3 text-left transition ${active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"}`}>
      <div>
        <div className={`text-xs ${active ? "text-slate-300" : "text-slate-500"}`}>{label}</div>
        <div className="mt-1 text-xl font-bold">{value}</div>
      </div>
      <div className={`rounded-xl p-2 ${active ? "bg-white/10" : "bg-slate-100 text-slate-500"}`}>{icon}</div>
    </button>
  );
}

function WorkflowBlock({ onAdd, onExportCsv, onImportJson, memberships, currentOrgId, setCurrentOrgId, onRefresh }) {
  const current = memberships.find((m) => m.org_id === currentOrgId);
  const org = current?.organizations;
  const copyInvite = async () => {
    if (org?.invite_code) {
      await navigator.clipboard.writeText(org.invite_code);
      alert("邀请码已复制");
    }
  };

  const steps = [
    { icon: <ClipboardList size={18} />, title: "线索录入", text: "公司名、地区、产品、电话" },
    { icon: <Tags size={18} />, title: "自动分类", text: "行业、需求、A/B/C标签" },
    { icon: <Phone size={18} />, title: "电话筛查", text: "是否生产、是否外协、是否批量" },
    { icon: <Route size={18} />, title: "地图跟进", text: "按地区看客户分布" },
  ];

  return (
    <section className="rounded-3xl bg-slate-950 p-5 text-white shadow-sm">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-slate-200"><Factory size={14} />德翔机械 · 正式版客户开发系统</div>
          <h1 className="text-2xl font-bold md:text-3xl">客户线索录入 → 自动分类 → 电话筛查 → 地图跟进</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">主攻阀门蜗轮箱、阀门执行器、开门机/道闸、减速机厂家。所有客户数据云端同步，多人在线协作。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-slate-100"><Plus size={16} />新增客户</button>
          <button onClick={onExportCsv} className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"><Download size={16} />导出CSV</button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"><Upload size={16} />导入JSON<input type="file" accept=".json" className="hidden" onChange={(e) => onImportJson(e.target.files?.[0])} /></label>
          <button onClick={onRefresh} className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20">刷新</button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Building2 size={16} />
          <span className="text-sm text-slate-300">当前团队</span>
          <select value={currentOrgId || ""} onChange={(e) => setCurrentOrgId(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none">
            {memberships.map((m) => <option key={m.org_id} value={m.org_id}>{m.organizations?.name || "未命名团队"} · {m.role}</option>)}
          </select>
        </div>
        <button onClick={copyInvite} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">
          <Copy size={14} />邀请码：{org?.invite_code || "无"}
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
        {steps.map((s, idx) => (
          <div key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
            <div className="flex items-center gap-2 text-sm font-semibold"><span className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/10">{s.icon}</span>{idx + 1}. {s.title}</div>
            <p className="mt-2 text-xs text-slate-300">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function CustomerForm({ initial, orgId, onSave, onCancel }) {
  const [form, setForm] = useState(() => initial || normalizeCustomer({}, orgId));
  const preview = useMemo(() => normalizeCustomer(form, orgId), [form, orgId]);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    if (!form.company.trim()) return alert("先输入公司名称");
    onSave(normalizeCustomer(form, orgId));
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{initial ? "编辑客户" : "新增客户"}</h2>
          <p className="text-sm text-slate-500">输入公司名、地区、主营产品后，系统会自动判断行业、需求和标签。</p>
        </div>
        <button onClick={onCancel} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Input label="公司名称 *" value={form.company} onChange={(e) => set("company", e.target.value)} placeholder="例如：温州XX阀门驱动装置有限公司" />
        <Input label="地区" value={form.region || ""} onChange={(e) => set("region", e.target.value)} placeholder="例如：浙江温州 / 广东佛山" />
        <Input label="详细地址" value={form.address || ""} onChange={(e) => set("address", e.target.value)} placeholder="用于地图定位" />
        <Input label="主营产品" value={form.product || ""} onChange={(e) => set("product", e.target.value)} placeholder="例如：电动执行器、QDX3蜗轮箱" />
        <Input label="可能需求" value={form.possible_demand || ""} onChange={(e) => set("possible_demand", e.target.value)} placeholder="不填也可以自动判断" />
        <Select label="线索来源" value={form.source} onChange={(e) => set("source", e.target.value)}>{SOURCE_OPTIONS.map((s) => <option key={s}>{s}</option>)}</Select>
        <Input label="电话" value={form.phone || ""} onChange={(e) => set("phone", e.target.value)} placeholder="公开电话" />
        <Input label="联系人" value={form.contact || ""} onChange={(e) => set("contact", e.target.value)} placeholder="老板/采购/技术/前台" />
        <Select label="当前状态" value={form.status} onChange={(e) => set("status", e.target.value)}>{STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select label="微信状态" value={form.wechat_status} onChange={(e) => set("wechat_status", e.target.value)}>{WECHAT_OPTIONS.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select label="客户等级" value={form.level || preview.level} onChange={(e) => set("level", e.target.value)}>{LEVEL_OPTIONS.map((s) => <option key={s}>{s}</option>)}</Select>
        <Input label="下次跟进日期" type="date" value={form.next_follow_date || ""} onChange={(e) => set("next_follow_date", e.target.value || null)} />
        <Input label="经度 lng" value={form.lng || ""} onChange={(e) => set("lng", e.target.value || null)} placeholder="例如：120.7000" />
        <Input label="纬度 lat" value={form.lat || ""} onChange={(e) => set("lat", e.target.value || null)} placeholder="例如：27.9900" />
        <Input label="自定义标签，用 / 分隔" value={(form.tags || []).join("/")} onChange={(e) => set("tags", e.target.value.split(/[\/，,、\s]+/).filter(Boolean))} placeholder="例如：批量优先/价格敏感" />
        <div className="rounded-2xl bg-slate-50 p-3">
          <div className="mb-2 text-xs font-semibold text-slate-600">自动判断</div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="blue">{preview.industry}</Badge>
            <Badge tone={preview.level === "A" ? "green" : preview.level === "B" ? "orange" : "red"}>{preview.level}类</Badge>
            {preview.tags.slice(0, 4).map((t) => <Badge key={t}>{t}</Badge>)}
          </div>
        </div>
      </div>
      <div className="mt-3"><Textarea label="备注" value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} placeholder="例如：对方说有外协供应商，后面让采购发图纸。" /></div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">取消</button>
        <button onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"><Save size={16} />保存客户</button>
      </div>
    </div>
  );
}

function FilterSidebar({ filters, setFilters, customers, stats }) {
  const industries = useMemo(() => uniq(customers.map((c) => c.industry)), [customers]);
  const regions = useMemo(() => uniq(customers.map((c) => c.region).filter(Boolean)).slice(0, 80), [customers]);
  const sources = useMemo(() => uniq(customers.map((c) => c.source).filter(Boolean)), [customers]);
  const set = (k, v) => setFilters({ ...filters, [k]: v });
  const quick = (patch) => setFilters({ q: "", industry: "", status: "", statusGroup: "", level: "", region: "", source: "", wechat_status: "", followToday: false, ...patch });

  return (
    <aside className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-4 xl:self-start">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Filter size={16} />客户筛选</div>
        <button onClick={() => quick({})} className="text-xs font-medium text-slate-500 hover:text-slate-900">清空</button>
      </div>

      <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
        <MiniStat label="全部客户" value={stats.total} icon={<Users size={16} />} active={!filters.level && !filters.status && !filters.followToday && !filters.statusGroup} onClick={() => quick({})} />
        <MiniStat label="A类重点" value={stats.a} icon={<CheckCircle2 size={16} />} active={filters.level === "A"} onClick={() => quick({ level: "A" })} />
        <MiniStat label="已联系" value={stats.contacted} icon={<Phone size={16} />} active={filters.statusGroup === "contacted"} onClick={() => quick({ statusGroup: "contacted" })} />
        <MiniStat label="今日跟进" value={stats.follow} icon={<AlertTriangle size={16} />} active={filters.followToday} onClick={() => quick({ followToday: true })} />
        <MiniStat label="图纸/报价" value={stats.quote} icon={<FileText size={16} />} active={filters.statusGroup === "quote"} onClick={() => quick({ statusGroup: "quote" })} />
      </div>

      <div className="mt-4 space-y-3">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input value={filters.q} onChange={(e) => set("q", e.target.value)} placeholder="搜公司/产品/备注/电话" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
        </label>
        <select value={filters.level} onChange={(e) => set("level", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部等级</option>{LEVEL_OPTIONS.map((s) => <option key={s}>{s}类客户</option>)}</select>
        <select value={filters.status} onChange={(e) => set("status", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部状态</option>{STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={filters.wechat_status} onChange={(e) => set("wechat_status", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部微信状态</option>{WECHAT_OPTIONS.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={filters.industry} onChange={(e) => set("industry", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部行业</option>{industries.map((i) => <option key={i}>{i}</option>)}</select>
        <select value={filters.region} onChange={(e) => set("region", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部地区</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={filters.source} onChange={(e) => set("source", e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"><option value="">全部来源</option>{sources.map((s) => <option key={s}>{s}</option>)}</select>
        <button onClick={() => set("followToday", !filters.followToday)} className={`w-full rounded-xl px-3 py-2 text-sm font-semibold ${filters.followToday ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>今日/逾期跟进</button>
      </div>
    </aside>
  );
}

function CustomerTable({ rows, onEdit, onDelete, onQuickStatus, selectedId, setSelectedId }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div>
          <div className="font-semibold text-slate-900">客户列表</div>
          <div className="text-xs text-slate-500">当前显示 {rows.length} 个客户</div>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">客户</th>
              <th className="px-4 py-3">行业/需求</th>
              <th className="px-4 py-3">联系</th>
              <th className="px-4 py-3">状态</th>
              <th className="px-4 py-3">标签</th>
              <th className="px-4 py-3">跟进备注</th>
              <th className="px-4 py-3">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((c) => (
              <tr key={c.id} onClick={() => setSelectedId(c.id)} className={`cursor-pointer align-top hover:bg-slate-50 ${selectedId === c.id ? "bg-blue-50/70" : ""}`}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{c.company}</div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin size={13} />{c.region || "未填地区"}</div>
                  <div className="mt-1 text-xs text-slate-400">来源：{c.source}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="mb-1 flex gap-1"><Badge tone="blue">{c.industry}</Badge><Badge tone={c.level === "A" ? "green" : c.level === "B" ? "orange" : "red"}>{c.level}类</Badge></div>
                  <div className="text-slate-700">{c.product}</div>
                  <div className="mt-1 max-w-[320px] text-xs leading-5 text-slate-500">{c.possible_demand}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 text-slate-700"><Phone size={14} />{c.phone || "未填电话"}</div>
                  <div className="mt-1 text-xs text-slate-500">联系人：{c.contact || "待确认"}</div>
                  <div className="mt-1 text-xs text-slate-500">微信：{c.wechat_status}</div>
                </td>
                <td className="px-4 py-3">
                  <select value={c.status} onChange={(e) => { e.stopPropagation(); onQuickStatus(c.id, e.target.value); }} className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none">
                    {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3"><div className="flex max-w-[220px] flex-wrap gap-1">{(c.tags || []).slice(0, 5).map((t) => <Badge key={t}>{t}</Badge>)}</div></td>
                <td className="px-4 py-3">
                  <div className="text-sm text-slate-700">{c.next_follow_date || "未设置"}</div>
                  <div className="mt-1 max-w-[220px] text-xs leading-5 text-slate-500 line-clamp-3">{c.notes || "无备注"}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={(e) => { e.stopPropagation(); onEdit(c); }} className="rounded-lg bg-slate-100 p-2 text-slate-600 hover:bg-slate-200" title="编辑"><Edit3 size={15} /></button>
                    <button onClick={(e) => { e.stopPropagation(); onDelete(c.id); }} className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100" title="删除"><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="px-4 py-16 text-center text-slate-500">还没有客户。点击“新增客户”开始录入。</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FallbackChinaMap({ customers, selectedId, setSelectedId }) {
  const withPos = customers.filter((c) => c.lng && c.lat);
  const selected = customers.find((c) => c.id === selectedId);
  return (
    <div className="relative min-h-[470px] overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-sky-50 via-white to-emerald-50 shadow-sm">
      <div className="absolute left-4 top-4 z-10 rounded-2xl bg-white/90 p-3 shadow-sm backdrop-blur">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Globe2 size={16} />客户地图</div>
        <p className="mt-1 text-xs text-slate-500">填经纬度显示点位；接入高德 Key 后显示真地图。</p>
      </div>
      <svg viewBox="0 0 1000 680" className="absolute inset-0 h-full w-full opacity-70">
        <path d="M205 165 C275 100 380 92 460 125 C545 70 675 100 750 190 C850 215 885 310 835 390 C780 500 670 565 535 595 C400 632 275 570 210 470 C135 390 125 250 205 165 Z" fill="none" stroke="currentColor" strokeWidth="5" className="text-slate-300" />
        <path d="M600 520 C650 510 700 535 720 575" fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200" />
        <path d="M760 470 C805 455 850 475 875 520" fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200" />
      </svg>
      {withPos.map((c) => {
        const [x, y] = lngLatToFallbackPos(c.lng, c.lat);
        return <button key={c.id} onClick={() => setSelectedId(c.id)} className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-lg transition hover:scale-125 ${selectedId === c.id ? "h-5 w-5 bg-blue-600 ring-4 ring-blue-200" : c.level === "A" ? "h-4 w-4 bg-emerald-500 ring-4 ring-emerald-100" : c.level === "B" ? "h-3.5 w-3.5 bg-orange-400 ring-4 ring-orange-100" : "h-3 w-3 bg-slate-400 ring-4 ring-slate-100"}`} style={{ left: `${x}%`, top: `${y}%` }} title={c.company} />;
      })}
      {selected && (
        <div className="absolute bottom-4 left-4 right-4 z-30 rounded-2xl bg-white p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div><h3 className="font-semibold text-slate-900">{selected.company}</h3><p className="mt-1 text-sm text-slate-500">{selected.region} · {selected.industry}</p></div>
            <Badge tone={selected.level === "A" ? "green" : selected.level === "B" ? "orange" : "red"}>{selected.level}类</Badge>
          </div>
          <p className="mt-3 text-sm text-slate-700">{selected.possible_demand}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
            <div>状态：{selected.status}</div><div>微信：{selected.wechat_status}</div>
            <div>电话：{selected.phone || "未填"}</div><div>跟进：{selected.next_follow_date || "未设置"}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function AMapPanel({ customers, selectedId, setSelectedId }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [error, setError] = useState("");
  const amapKey = import.meta.env.VITE_AMAP_KEY;
  const amapSecurity = import.meta.env.VITE_AMAP_SECURITY_JS_CODE;

  useEffect(() => {
    if (!amapKey || !ref.current) return;
    let cancelled = false;
    setError("");
    const load = () => new Promise((resolve, reject) => {
      if (window.AMap) return resolve(window.AMap);
      if (amapSecurity) window._AMapSecurityConfig = { securityJsCode: amapSecurity };
      const existing = document.querySelector("script[data-amap-jsapi]");
      if (existing) {
        existing.addEventListener("load", () => resolve(window.AMap));
        existing.addEventListener("error", reject);
        return;
      }
      const script = document.createElement("script");
      script.dataset.amapJsapi = "true";
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(amapKey)}&plugin=AMap.Geocoder`;
      script.onload = () => resolve(window.AMap);
      script.onerror = () => reject(new Error("高德地图脚本加载失败，请检查 Key 或网络。"));
      document.head.appendChild(script);
    });
    load().then((AMap) => {
      if (cancelled) return;
      if (!mapRef.current) mapRef.current = new AMap.Map(ref.current, { zoom: 5, center: [105.0, 35.0], viewMode: "2D" });
    }).catch((e) => setError(e.message || "地图加载失败"));
    return () => { cancelled = true; };
  }, [amapKey, amapSecurity]);

  useEffect(() => {
    const AMap = window.AMap;
    const map = mapRef.current;
    if (!AMap || !map) return;
    markersRef.current.forEach((m) => map.remove(m));
    markersRef.current = [];
    const info = new AMap.InfoWindow({ offset: new AMap.Pixel(0, -25) });
    customers.filter((c) => c.lng && c.lat).forEach((c) => {
      const marker = new AMap.Marker({ position: [Number(c.lng), Number(c.lat)], title: c.company });
      marker.on("click", () => {
        setSelectedId(c.id);
        info.setContent(`<div style="min-width:240px;font-size:13px;line-height:1.7"><b>${c.company}</b><br/>地区：${c.region || "未填"}<br/>行业：${c.industry || "未填"}<br/>状态：${c.status || "未填"}<br/>需求：${c.possible_demand || "待确认"}<br/>电话：${c.phone || "未填"}</div>`);
        info.open(map, marker.getPosition());
      });
      map.add(marker);
      markersRef.current.push(marker);
    });
    if (markersRef.current.length) map.setFitView(markersRef.current);
  }, [customers, setSelectedId]);

  if (!amapKey) return <FallbackChinaMap customers={customers} selectedId={selectedId} setSelectedId={setSelectedId} />;
  return <div className="relative min-h-[470px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div ref={ref} className="absolute inset-0" />{error && <div className="absolute left-4 top-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700 shadow-sm">{error}</div>}</div>;
}

function MapBlock({ customers, selectedId, setSelectedId }) {
  return (
    <section className="space-y-3">
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-800"><MapPin size={16} />第三板块：客户地图</span>
        <p className="mt-1 text-xs text-slate-500">没有高德 Key 时使用简易图；正式部署可在环境变量填写高德 Key。</p>
      </div>
      <AMapPanel customers={customers} selectedId={selectedId} setSelectedId={setSelectedId} />
    </section>
  );
}

function Dashboard({ session }) {
  const [memberships, setMemberships] = useState([]);
  const [currentOrgId, setCurrentOrgId] = useState(localStorage.getItem("dexiang_current_org") || "");
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({ q: "", industry: "", status: "", statusGroup: "", level: "", region: "", source: "", wechat_status: "", followToday: false });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadMemberships = async () => {
    const { data, error } = await supabase
      .from("org_members")
      .select("org_id, role, organizations(id, name, invite_code)")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: true });
    if (error) throw error;
    setMemberships(data || []);
    if (!currentOrgId && data?.[0]?.org_id) setCurrentOrgId(data[0].org_id);
    if (currentOrgId && !data?.some((m) => m.org_id === currentOrgId) && data?.[0]?.org_id) setCurrentOrgId(data[0].org_id);
    return data || [];
  };

  const loadCustomers = async (orgId = currentOrgId) => {
    if (!orgId) return;
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    setCustomers(data || []);
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      const ms = await loadMemberships();
      const orgId = currentOrgId || ms?.[0]?.org_id;
      if (orgId) await loadCustomers(orgId);
    } catch (err) {
      alert(err.message || "加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refreshAll(); }, []);

  useEffect(() => {
    if (!currentOrgId) return;
    localStorage.setItem("dexiang_current_org", currentOrgId);
    loadCustomers(currentOrgId);
    const channel = supabase
      .channel(`customers-${currentOrgId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "customers", filter: `org_id=eq.${currentOrgId}` }, () => loadCustomers(currentOrgId))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentOrgId]);

  if (!loading && memberships.length === 0) return <Onboarding onDone={refreshAll} />;
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">正在加载客户系统...</div>;

  const stats = {
    total: customers.length,
    a: customers.filter((c) => c.level === "A").length,
    contacted: customers.filter((c) => c.status !== "未联系" && c.status !== "无效").length,
    follow: customers.filter((c) => c.next_follow_date && c.next_follow_date <= todayStr() && !["已成交", "无效"].includes(c.status)).length,
    quote: customers.filter((c) => ["有图纸", "已报价", "打样中", "已成交"].includes(c.status)).length,
  };

  const filtered = customers.filter((c) => {
    const q = filters.q.trim().toLowerCase();
    const hay = JSON.stringify(c).toLowerCase();
    if (q && !hay.includes(q)) return false;
    if (filters.industry && c.industry !== filters.industry) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (filters.statusGroup === "contacted" && (c.status === "未联系" || c.status === "无效")) return false;
    if (filters.statusGroup === "quote" && !["有图纸", "已报价", "打样中", "已成交"].includes(c.status)) return false;
    if (filters.level && c.level !== filters.level) return false;
    if (filters.region && c.region !== filters.region) return false;
    if (filters.source && c.source !== filters.source) return false;
    if (filters.wechat_status && c.wechat_status !== filters.wechat_status) return false;
    if (filters.followToday && (!c.next_follow_date || c.next_follow_date > todayStr() || ["已成交", "无效"].includes(c.status))) return false;
    return true;
  }).sort((a, b) => {
    const lv = { A: 0, B: 1, C: 2 };
    return (lv[a.level] ?? 9) - (lv[b.level] ?? 9) || (a.next_follow_date || "9999").localeCompare(b.next_follow_date || "9999");
  });

  const saveCustomer = async (customer) => {
    const payload = normalizeCustomer(customer, currentOrgId);
    if (!payload.company.trim()) return alert("公司名称不能为空");
    try {
      if (payload.id) {
        const { error } = await supabase.from("customers").update(payload).eq("id", payload.id);
        if (error) throw error;
      } else {
        const { id, ...insertPayload } = payload;
        const { error } = await supabase.from("customers").insert(insertPayload);
        if (error) throw error;
      }
      setEditing(null); setShowForm(false);
      await loadCustomers(currentOrgId);
    } catch (err) {
      alert(err.message || "保存失败");
    }
  };

  const deleteCustomer = async (id) => {
    if (!confirm("确认删除这个客户？删除后团队其他人也看不到。")) return;
    const { error } = await supabase.from("customers").delete().eq("id", id);
    if (error) return alert(error.message);
    if (selectedId === id) setSelectedId("");
    await loadCustomers(currentOrgId);
  };

  const quickStatus = async (id, status) => {
    const current = customers.find((c) => c.id === id);
    const payload = normalizeCustomer({ ...current, status }, currentOrgId);
    const { error } = await supabase.from("customers").update({ status: payload.status, level: payload.level, tags: payload.tags }).eq("id", id);
    if (error) alert(error.message);
  };

  const importJson = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error("格式不对");
        const payloads = data.map((row) => {
          const normalized = normalizeCustomer(row, currentOrgId);
          const { id, created_at, updated_at, created_by, updated_by, ...payload } = normalized;
          return payload;
        });
        const { error } = await supabase.from("customers").insert(payloads);
        if (error) throw error;
        await loadCustomers(currentOrgId);
      } catch (err) {
        alert(`导入失败：${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 text-slate-900 md:p-5">
      <div className="mx-auto max-w-[1600px] space-y-5">
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-2 shadow-sm">
          <div className="text-sm text-slate-600">当前账号：<b>{session.user.email}</b></div>
          <button onClick={() => supabase.auth.signOut()} className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200"><LogOut size={15} />退出</button>
        </div>

        <WorkflowBlock
          onAdd={() => { setEditing(null); setShowForm(true); }}
          onExportCsv={() => exportCsv(filtered)}
          onImportJson={importJson}
          memberships={memberships}
          currentOrgId={currentOrgId}
          setCurrentOrgId={setCurrentOrgId}
          onRefresh={refreshAll}
        />

        {showForm && <CustomerForm initial={editing} orgId={currentOrgId} onSave={saveCustomer} onCancel={() => { setShowForm(false); setEditing(null); }} />}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[280px_minmax(0,1.25fr)_minmax(420px,0.85fr)]">
          <FilterSidebar filters={filters} setFilters={setFilters} customers={customers} stats={stats} />

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <div className="flex items-center gap-2 font-semibold text-slate-900"><BarChart3 size={17} />第二板块：客户管理</div>
                <div className="mt-1 text-xs text-slate-500">团队数据云端同步，左侧筛选，列表增删改查。</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone="black">全部 {stats.total}</Badge>
                <Badge tone="green">A类 {stats.a}</Badge>
                <Badge tone="blue">已联系 {stats.contacted}</Badge>
                <Badge tone="orange">今日跟进 {stats.follow}</Badge>
                <Badge tone="purple">图纸/报价 {stats.quote}</Badge>
                <button onClick={() => { setEditing(null); setShowForm(true); }} className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"><Plus size={14} />新增</button>
              </div>
            </div>
            <CustomerTable rows={filtered} onEdit={(c) => { setEditing(c); setShowForm(true); }} onDelete={deleteCustomer} onQuickStatus={quickStatus} selectedId={selectedId} setSelectedId={setSelectedId} />
          </section>

          <MapBlock customers={filtered} selectedId={selectedId} setSelectedId={setSelectedId} />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  if (!ready) return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">正在启动...</div>;
  if (!session) return <AuthPage />;
  return <Dashboard session={session} />;
}
