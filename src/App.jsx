
import { useEffect, useState } from "react";
import "./App.css";
import { supabase, supabaseReady } from "./lib/supabaseClient";
import {
  friendlyError,
  pad,
  toISODate,
  fmtDate,
  hhmm,
  categoryOf,
  serviceImgKey,
  stylistImgKey,
  ensureCustomer,
  updateCustomer,
  loadServices,
  loadEmployees,
  loadSchedule,
  loadTakenTimes,
  createBooking,
  loadMyBookings,
  invokeRecommend,
} from "./lib/api";

// Semua gambar PNG di folder assets dimuat otomatis.
const imgs = Object.fromEntries(
  Object.entries(
    import.meta.glob("./assets/*.png", {
      eager: true,
      import: "default",
    })
  ).map(([path, url]) => [
    path.split("/").pop().replace(".png", ""),
    url,
  ])
);

// Ikon SVG aplikasi.
const ICONS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  home: <path d="M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5" />,
  booking: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17M8 14h2M14 14h2" /></>,
  riwayat: <><rect x="4" y="3.5" width="16" height="17" rx="3.5" /><circle cx="12" cy="10" r="2.5" /><path d="M8.5 16h7" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>,
  calcheck: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M8 3v4M16 3v4M9 14l2 2 4-4" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /><path d="M8 14h2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  bell: <path d="M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 115 0c0 1.7-2.5 2-2.5 4M12 17h.01" /></>,
  logout: <path d="M10 4H5a1 1 0 00-1 1v14a1 1 0 001 1h5M16 8l4 4-4 4M20 12H9" />,
  card: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h4" /></>,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chev: <path d="M9 5l7 7-7 7" />,
  camera: <><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.2" /></>,
};

function Icon({ name, size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name]}
    </svg>
  );
}

// Gambar warna rambut yang tersedia di folder assets.
const HAIR_COLORS = {
  "Mocha Brown": "col_mocha",
  "Ash Brown": "col_ash",
  "Caramel Brown": "col_caramel",
  "Honey Blonde": "col_honey",
  "Rose Brown": "col_rose",
  "Deep Burgundy": "col_burgundy",
};

const SKIN_TONES = [
  "#fae2d1",
  "#f0ceb9",
  "#daae95",
  "#b18169",
  "#694531",
];

const SKIN_NAMES = [
  "sangat cerah",
  "cerah",
  "sawo muda",
  "sawo matang",
  "gelap",
];

// Pilihan karakteristik rambut.
const OPTIONS = {
  face: ["Oval", "Bulat", "Persegi", "Hati", "Lonjong"],
  texture: ["Lurus", "Bergelombang", "Keriting"],
  length: ["Pendek", "Sedang", "Panjang"],
};

const FAQS = [
  [
    "Bagaimana cara booking?",
    "Pilih layanan, pilih stylist, tentukan tanggal dan jam, lalu konfirmasi dan bayar.",
  ],
  [
    "Bisakah membatalkan booking?",
    "Hubungi salon minimal 3 jam sebelum jadwal untuk membatalkan atau mengubah jadwal.",
  ],
  [
    "Metode pembayaran apa saja?",
    "QRIS, transfer bank, e-wallet, dan tunai di salon.",
  ],
  [
    "Bagaimana cara kerja AI Recommendation?",
    "Pilih karakteristik rambut atau skin tone dan undertone, lalu sistem akan memproses rekomendasi melalui layanan AI.",
  ],
];

const rupiah = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

// Header halaman.
function Header({ title, onBack }) {
  return (
    <div className="header">
      <div className="brand">LUMIÈRE</div>
      <div className="header-row">
        <button className="back" onClick={onBack}>
          <Icon name="back" size={28} />
        </button>
        <h2>{title}</h2>
      </div>
    </div>
  );
}

// Kolom pencarian.
function SearchBar({ value, onChange }) {
  return (
    <div className="search-row">
      <div className="search">
        <Icon name="search" size={20} />
        <input
          placeholder="Search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Icon name="mic" size={20} />
      </div>
      <button className="x-btn" onClick={() => onChange("")}>
        <Icon name="close" size={20} />
      </button>
    </div>
  );
}

// Navigasi bawah.
function BottomNav({ active, go }) {
  const items = [
    { k: "home", label: "Beranda", icon: "home" },
    { k: "services", label: "Booking", icon: "booking" },
    { k: "history", label: "Riwayat", icon: "riwayat" },
    { k: "profile", label: "Profil", icon: "user" },
  ];

  return (
    <div className="bottom-nav">
      {items.map((item) => (
        <button
          key={item.k}
          className={"nav-item " + (active === item.k ? "active" : "")}
          onClick={() => go(item.k)}
        >
          {item.k === "profile" && active === "profile" ? (
            <span className="nav-filled">
              <Icon name="user" size={18} />
            </span>
          ) : (
            <Icon name={item.icon} size={26} />
          )}
          <small>{item.label}</small>
        </button>
      ))}
    </div>
  );
}

// Header sederhana.
function TopBar({ title, onBack }) {
  return (
    <div className="top-bar">
      {onBack ? (
        <button className="back" onClick={onBack}>
          <Icon name="back" size={26} />
        </button>
      ) : (
        <span className="back-spacer" />
      )}
      <h2>{title}</h2>
      <span className="back-spacer" />
    </div>
  );
}

const TIMES = ["10.00", "13.00", "15.00", "17.00", "19.00", "21.00"];

const MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

// Foto profil berupa inisial.
function Initial({ name, size }) {
  return (
    <div
      className="circle-img"
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <span className="init" style={{ fontSize: size / 2.2 }}>
        {(name || "?")[0].toUpperCase()}
      </span>
    </div>
  );
}

// Mengubah hasil backend menjadi array.
function normalizeRecommendation(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);

      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // Jika bukan JSON, hasil dipisahkan berdasarkan koma.
    }

    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

// Aplikasi utama.
export default function App() {
  const today = new Date();

  const todayISO = toISODate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const [screen, setScreen] = useState("splash");
  const [authUser, setAuthUser] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [toast, setToast] = useState("");

  // Data formulir akun.
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
  });

  const [acc, setAcc] = useState({
    name: "",
    phone: "",
  });

  const [newPw, setNewPw] = useState({
    a: "",
    b: "",
  });

  const [mailSent, setMailSent] = useState(false);

  // Data dari database.
  const [services, setServices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [catalogMsg, setCatalogMsg] = useState("");
  const [bookings, setBookings] = useState([]);
  const [historyMsg, setHistoryMsg] = useState("");

  // Data booking.
  const [service, setService] = useState(null);
  const [stylist, setStylist] = useState(null);

  const [cal, setCal] = useState({
    y: today.getFullYear(),
    m: today.getMonth(),
  });

  const [selDate, setSelDate] = useState(todayISO);
  const [time, setTime] = useState("10.00");
  const [schedule, setSchedule] = useState([]);
  const [taken, setTaken] = useState([]);
  const [pay, setPay] = useState("QRIS");
  const [lastBooking, setLastBooking] = useState(null);

  // Data tampilan.
  const [tab, setTab] = useState("Semua");
  const [query, setQuery] = useState("");
  const [homeQuery, setHomeQuery] = useState("");

  const [notif, setNotif] = useState({
    promo: true,
    reminder: true,
    status: true,
  });

  const [openFaq, setOpenFaq] = useState(null);

  // Data rekomendasi AI.
  const [pick, setPick] = useState({
    face: "Oval",
    texture: "Lurus",
    length: "Sedang",
  });

  const [sheet, setSheet] = useState(null);

  const [styleResult, setStyleResult] = useState(null);
  const [colorResult, setColorResult] = useState(null);

  const [styleLoading, setStyleLoading] = useState(false);
  const [colorLoading, setColorLoading] = useState(false);

  const [skin, setSkin] = useState(null);
  const [undertone, setUndertone] = useState("Neutral");
  const [colorPick, setColorPick] = useState(null);

  const go = (target) => {
    setFormErr("");
    setScreen(target);
  };

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  };

  const setF = (key) => (e) => {
    setForm({ ...form, [key]: e.target.value });
  };

  // Memeriksa sesi login.
  useEffect(() => {
    if (!supabaseReady) return;

    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data.session?.user ?? null);

      if (
        data.session &&
        !window.location.hash.includes("type=recovery")
      ) {
        setScreen((current) =>
          current === "splash" ? "home" : current
        );
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setAuthUser(session?.user ?? null);

        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
          setScreen("forgot");
        }
      }
    );

    return () => sub.subscription.unsubscribe();
  }, []);

  // Memuat profil customer, layanan, dan stylist setelah login.
  useEffect(() => {
    if (!authUser) {
      setCustomer(null);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const result = await ensureCustomer(authUser);

        if (!cancelled) {
          setCustomer(result);

          setAcc({
            name: result.nama_customer || "",
            phone: result.no_hp || "",
          });
        }
      } catch (e) {
        if (!cancelled) {
          setCatalogMsg(
            "Profil customer: " + friendlyError(e)
          );
        }
      }

      try {
        const [serviceData, employeeData] = await Promise.all([
          loadServices(),
          loadEmployees(),
        ]);

        if (cancelled) return;

        setServices(serviceData);
        setEmployees(employeeData);

        setCatalogMsg(
          serviceData.length === 0
            ? "Tabel services masih kosong. Minta tim backend mengisi data layanan."
            : employeeData.length === 0
              ? "Tabel employees masih kosong. Minta tim backend mengisi data stylist."
              : ""
        );
      } catch (e) {
        if (!cancelled) {
          setCatalogMsg(
            "Gagal memuat layanan/stylist: " + friendlyError(e)
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authUser]);

  // Memuat jadwal dan jam booking yang sudah terisi.
  useEffect(() => {
    if (screen !== "booking" || !stylist) return;

    let cancelled = false;

    (async () => {
      try {
        const [scheduleData, takenData] = await Promise.all([
          loadSchedule(stylist.id_employee, selDate),
          loadTakenTimes(stylist.id_employee, selDate),
        ]);

        if (!cancelled) {
          setSchedule(scheduleData);
          setTaken(takenData);
        }
      } catch {
        if (!cancelled) {
          setSchedule([]);
          setTaken([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [screen, stylist, selDate]);

  // Memuat riwayat booking customer.
  const customerId = customer?.id_customer;

  useEffect(() => {
    if (screen !== "history" || !customerId) return;

    let cancelled = false;

    (async () => {
      try {
        const rows = await loadMyBookings(customerId);

        if (!cancelled) {
          setBookings(rows);
          setHistoryMsg("");
        }
      } catch (e) {
        if (!cancelled) {
          setHistoryMsg(friendlyError(e));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [screen, customerId]);

  // Proses registrasi akun.
  const doRegister = async () => {
    setFormErr("");

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      form.password.length < 6
    ) {
      return setFormErr(
        "Isi nama, email, dan password (minimal 6 karakter)."
      );
    }

    setBusy(true);

    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: {
          username: form.name.trim(),
          no_hp: form.phone.trim(),
        },
      },
    });

    setBusy(false);

    if (error) {
      return setFormErr(friendlyError(error));
    }

    setForm({ ...form, password: "" });

    if (data.session) {
      go("home");
    } else {
      showToast(
        "Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk."
      );
      go("login");
    }
  };

  // Proses login.
  const doLogin = async () => {
    setFormErr("");

    if (!form.email.trim() || !form.password) {
      return setFormErr("Isi email dan password.");
    }

    setBusy(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    });

    setBusy(false);

    if (error) {
      return setFormErr(friendlyError(error));
    }

    setForm({ ...form, password: "" });
    go("home");
  };

  // Proses logout.
  const doLogout = async () => {
    await supabase.auth.signOut();

    setCustomer(null);
    setBookings([]);
    setServices([]);
    setEmployees([]);
    setService(null);
    setStylist(null);

    setStyleResult(null);
    setColorResult(null);

    go("login");
  };

  // Mengirim email reset password.
  const doForgot = async () => {
    setFormErr("");

    if (!form.email.trim()) {
      return setFormErr("Isi email yang terdaftar.");
    }

    setBusy(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      form.email.trim(),
      {
        redirectTo: window.location.origin,
      }
    );

    setBusy(false);

    if (error) {
      return setFormErr(friendlyError(error));
    }

    setMailSent(true);
  };

  // Menyimpan password baru.
  const doResetPassword = async () => {
    setFormErr("");

    if (newPw.a.length < 6) {
      return setFormErr("Password minimal 6 karakter.");
    }

    if (newPw.a !== newPw.b) {
      return setFormErr("Konfirmasi password tidak sama.");
    }

    setBusy(true);

    const { error } = await supabase.auth.updateUser({
      password: newPw.a,
    });

    setBusy(false);

    if (error) {
      return setFormErr(friendlyError(error));
    }

    setNewPw({ a: "", b: "" });
    setRecovery(false);

    window.history.replaceState(
      null,
      "",
      window.location.pathname
    );

    showToast("Password berhasil diubah.");
    go("home");
  };

  // Menyimpan informasi akun customer.
  const doSaveAccount = async () => {
    if (!customer) return;

    setBusy(true);

    try {
      const result = await updateCustomer(
        customer.id_customer,
        {
          nama_customer:
            acc.name.trim() || customer.nama_customer,
          no_hp: acc.phone.trim() || null,
        }
      );

      setCustomer(result);
      showToast("Data akun disimpan");
      go("profile");
    } catch (e) {
      showToast(friendlyError(e));
    }

    setBusy(false);
  };

  // Menyimpan booking dan transaksi.
  const doPay = async () => {
    if (!customer || !service || !stylist) {
      return showToast("Data booking belum lengkap.");
    }

    setBusy(true);

    try {
      const { booking, paymentError } = await createBooking({
        customerId: customer.id_customer,
        employeeId: stylist.id_employee,
        service,
        date: selDate,
        time,
        method: pay,
      });

      setLastBooking({
        no: "#" + booking.id_booking.slice(0, 8).toUpperCase(),
        service: service.nama_layanan,
        stylist: stylist.nama_employee,
        dateText: fmtDate(selDate),
        time,
      });

      if (paymentError) {
        showToast(
          "Booking tersimpan, tetapi transaksi gagal: " +
          friendlyError(paymentError)
        );
      }

      go("status");
    } catch (e) {
      showToast("Booking gagal: " + friendlyError(e));
    }

    setBusy(false);
  };

  // Meminta rekomendasi gaya rambut dari backend.
  const seeStyleRecommendation = async () => {
    if (!customer) {
      showToast(
        "Profil customer belum tersedia. Silakan login kembali."
      );
      return;
    }

    setStyleLoading(true);
    setStyleResult(null);

    try {
      const result = await invokeRecommend({
        jenis_rekomendasi: "gaya_rambut",
        bentuk_wajah: pick.face,
        tekstur_rambut: pick.texture,
        panjang_rambut: pick.length,
      });

      const recommendations = normalizeRecommendation(
        result.hasil ?? result.hasil_rekomendasi
      );

      if (!recommendations.length) {
        throw new Error(
          "Backend tidak memberikan hasil rekomendasi."
        );
      }

      setStyleResult({
        hasil: recommendations,
        alasan:
          result.alasan ||
          "Rekomendasi dibuat berdasarkan karakteristik rambut Anda.",
        metode: result.metode || "AI",
      });

      showToast("Rekomendasi gaya rambut berhasil dibuat.");
    } catch (e) {
      showToast(
        "Gagal mendapatkan rekomendasi: " + friendlyError(e)
      );
    } finally {
      setStyleLoading(false);
    }
  };

  // Meminta rekomendasi warna rambut dari backend.
  const seeColorRecommendation = async () => {
    if (!customer) {
      showToast(
        "Profil customer belum tersedia. Silakan login kembali."
      );
      return;
    }

    if (skin === null) {
      showToast("Silakan pilih skin tone terlebih dahulu.");
      return;
    }

    setColorLoading(true);
    setColorResult(null);
    setColorPick(null);

    try {
      const result = await invokeRecommend({
        jenis_rekomendasi: "warna_rambut",
        skin_tone: SKIN_NAMES[skin],
        undertone,
      });

      const recommendations = normalizeRecommendation(
        result.hasil ?? result.hasil_rekomendasi
      );

      if (!recommendations.length) {
        throw new Error(
          "Backend tidak memberikan hasil rekomendasi."
        );
      }

      setColorResult({
        hasil: recommendations,
        alasan:
          result.alasan ||
          "Rekomendasi dibuat berdasarkan skin tone dan undertone Anda.",
        metode: result.metode || "AI",
      });

      showToast("Rekomendasi warna rambut berhasil dibuat.");
    } catch (e) {
      showToast(
        "Gagal mendapatkan rekomendasi: " + friendlyError(e)
      );
    } finally {
      setColorLoading(false);
    }
  };

  // Data identitas pengguna.
  const meta = authUser?.user_metadata || {};

  const displayName =
    customer?.nama_customer ||
    meta.username ||
    (authUser?.email
      ? authUser.email.split("@")[0]
      : "Pelanggan");

  const firstName = displayName.split(" ")[0];
  const displayEmail = authUser?.email || "-";
  const initial = displayName[0].toUpperCase();
  const dur = service?.durasi_estimasi || 120;

  let content;

  // Halaman jika Supabase belum dikonfigurasi.
  if (!supabaseReady) {
    content = (
      <div className="page form-page">
        <h1 className="title">Supabase belum terhubung</h1>
        <p className="subtitle">
          File <b>.env.local</b> belum ada atau belum berisi
          VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
          Buat file tersebut di folder utama project,
          lalu jalankan ulang <b>npm run dev</b>.
        </p>
      </div>
    );
  }

  // Halaman splash.
  else if (screen === "splash") {
    content = (
      <div
        className="splash"
        style={{ backgroundImage: `url(${imgs.hero})` }}
      >
        <div className="splash-overlay" />
        <div className="splash-logo">LUMIÈRE</div>
        <div className="splash-bottom">
          <p>Your Style, Our Priority</p>
          <button
            className="btn btn-splash"
            onClick={() => go("register")}
          >
            Get Started
          </button>
        </div>
      </div>
    );
  }

  // Halaman registrasi.
  else if (screen === "register") {
    content = (
      <div className="page form-page">
        <button
          className="back top-back"
          onClick={() => go("splash")}
        >
          <Icon name="back" size={28} />
        </button>

        <h1 className="title">Daftar Akun</h1>
        <p className="subtitle">
          Buat akun untuk mulai menggunakan aplikasi
        </p>

        <label>Nama Lengkap</label>
        <input
          placeholder="Masukkan Nama Lengkap"
          value={form.name}
          onChange={setF("name")}
        />

        <label>Nomor Telepon</label>
        <input
          placeholder="+62********"
          value={form.phone}
          onChange={setF("phone")}
        />

        <label>Email</label>
        <input
          type="email"
          placeholder="@****gmail.com"
          value={form.email}
          onChange={setF("email")}
        />

        <label>Password</label>
        <input
          type="password"
          placeholder="***********"
          value={form.password}
          onChange={setF("password")}
        />

        {formErr && <p className="err">{formErr}</p>}

        <button
          className="btn"
          disabled={busy}
          onClick={doRegister}
        >
          {busy ? "Memproses..." : "Daftar"}
        </button>

        <p
          className="link-center"
          onClick={() => go("login")}
        >
          Sudah punya akun? MASUK
        </p>
      </div>
    );
  }

  // Halaman login.
  else if (screen === "login") {
    content = (
      <div className="page form-page">
        <div className="logo-big">LUMIÈRE</div>

        <h1 className="title">Selamat Datang</h1>
        <p className="subtitle">Masuk untuk melanjutkan</p>

        <label>Nomor Telepon</label>
        <input
          placeholder="+62********"
          value={form.phone}
          onChange={setF("phone")}
        />

        <label>Email</label>
        <input
          type="email"
          placeholder="@****gmail.com"
          value={form.email}
          onChange={setF("email")}
        />

        <label>Password</label>
        <input
          type="password"
          placeholder="***********"
          value={form.password}
          onChange={setF("password")}
          onKeyDown={(e) =>
            e.key === "Enter" && doLogin()
          }
        />

        {formErr && <p className="err">{formErr}</p>}

        <button
          className="btn"
          disabled={busy}
          onClick={doLogin}
        >
          {busy ? "Memproses..." : "Masuk"}
        </button>

        <p
          className="link-center"
          onClick={() => {
            setMailSent(false);
            go("forgot");
          }}
        >
          Lupa Password?
        </p>
      </div>
    );
  }

  // Halaman lupa password.
  else if (screen === "forgot") {
    content = (
      <div className="page form-page">
        {!recovery && (
          <button
            className="back top-back"
            onClick={() => go("login")}
          >
            <Icon name="back" size={28} />
          </button>
        )}

        <h1 className="title">
          {recovery ? "Password Baru" : "Lupa Password"}
        </h1>

        {recovery ? (
          <>
            <p className="subtitle">
              Buat password baru untuk akunmu.
            </p>

            <label>Password Baru</label>
            <input
              type="password"
              placeholder="***********"
              value={newPw.a}
              onChange={(e) =>
                setNewPw({ ...newPw, a: e.target.value })
              }
            />

            <label>Konfirmasi Password</label>
            <input
              type="password"
              placeholder="***********"
              value={newPw.b}
              onChange={(e) =>
                setNewPw({ ...newPw, b: e.target.value })
              }
            />

            {formErr && <p className="err">{formErr}</p>}

            <button
              className="btn"
              disabled={busy}
              onClick={doResetPassword}
            >
              {busy ? "Memproses..." : "Simpan Password"}
            </button>
          </>
        ) : mailSent ? (
          <>
            <p className="subtitle">
              Tautan reset password sudah dikirim ke{" "}
              <b>{form.email}</b>. Buka emailmu, cek juga folder
              spam, lalu klik tautannya.
            </p>

            <button
              className="btn"
              onClick={() => go("login")}
            >
              Kembali ke Login
            </button>
          </>
        ) : (
          <>
            <p className="subtitle">
              Masukkan email yang terdaftar. Kami kirim tautan
              untuk mengatur ulang password.
            </p>

            <label>Email</label>
            <input
              type="email"
              placeholder="@****gmail.com"
              value={form.email}
              onChange={setF("email")}
            />

            {formErr && <p className="err">{formErr}</p>}

            <button
              className="btn"
              disabled={busy}
              onClick={doForgot}
            >
              {busy ? "Mengirim..." : "Kirim Tautan Reset"}
            </button>
          </>
        )}
      </div>
    );
  }

  // Halaman beranda.
  else if (screen === "home") {
    const popular = services
      .filter((item) =>
        item.nama_layanan
          .toLowerCase()
          .includes(homeQuery.toLowerCase())
      )
      .slice(0, 3);

    content = (
      <div className="page">
        <div className="brand">LUMIÈRE</div>

        <div className="greet">
          <Initial name={initial} size={64} />
          <div>
            <h1>Hi, {firstName}!</h1>
            <small>Selamat datang di LUMIÈRE</small>
          </div>
        </div>

        <SearchBar
          value={homeQuery}
          onChange={setHomeQuery}
        />

        <div className="banner">
          <div className="banner-text">
            <h3>
              Temukan gaya terbaikmu dengan AI Recommendation
            </h3>
            <button
              className="chip-btn"
              onClick={() => go("aiStyle")}
            >
              Coba Sekarang →
            </button>
          </div>
          <img
            className="banner-img"
            src={imgs.banner_woman}
            alt=""
          />
        </div>

        <div className="quick">
          {[
            ["Haircut", "ic_haircut"],
            ["Coloring", "ic_coloring"],
            ["Treatment", "ic_treatment"],
          ].map(([label, img]) => (
            <button
              key={label}
              className="quick-item"
              onClick={() => {
                setTab(label);
                go("services");
              }}
            >
              <img src={imgs[img]} alt={label} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="row-between">
          <h3>Layanan populer</h3>
          <button
            className="mini"
            onClick={() => {
              setTab("Semua");
              go("services");
            }}
          >
            Lihat semua
          </button>
        </div>

        {catalogMsg && (
          <p className="notice">{catalogMsg}</p>
        )}

        {popular.map((item) => (
          <div
            key={item.id_layanan}
            className="card"
            onClick={() => {
              setService(item);
              go("stylist");
            }}
          >
            <img
              className="thumb"
              src={imgs[serviceImgKey(item.nama_layanan)]}
              alt=""
            />
            <div className="card-text">
              <b>{item.nama_layanan}</b>
              <small>{rupiah(Number(item.harga))}</small>
            </div>
            <span className="chev">
              <Icon name="chev" size={22} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  // Halaman daftar layanan.
  else if (screen === "services") {
    const list = services.filter(
      (item) =>
        tab === "Semua" ||
        categoryOf(item.nama_layanan) === tab
    );

    content = (
      <div className="page">
        <Header
          title="Semua Layanan"
          onBack={() => go("home")}
        />

        <div className="tabs">
          {["Semua", "Haircut", "Coloring", "Treatment"].map(
            (item) => (
              <button
                key={item}
                className={
                  "tab " + (tab === item ? "active" : "")
                }
                onClick={() => setTab(item)}
              >
                {item}
              </button>
            )
          )}
        </div>

        {catalogMsg && (
          <p className="notice">{catalogMsg}</p>
        )}

        {list.map((item) => (
          <div
            key={item.id_layanan}
            className="card"
            onClick={() => {
              setService(item);
              go("stylist");
            }}
          >
            <img
              className="thumb"
              src={imgs[serviceImgKey(item.nama_layanan)]}
              alt=""
            />
            <div className="card-text">
              <b>{item.nama_layanan}</b>
              <small>{rupiah(Number(item.harga))}</small>
            </div>
            <span className="chev">
              <Icon name="chev" size={22} />
            </span>
          </div>
        ))}
      </div>
    );
  }

  // Halaman pemilihan stylist.
  else if (screen === "stylist") {
    const list = employees.filter((item) =>
      item.nama_employee
        .toLowerCase()
        .includes(query.toLowerCase())
    );

    content = (
      <div className="page">
        <Header
          title="Pilih Stylist"
          onBack={() => go("services")}
        />

        <SearchBar value={query} onChange={setQuery} />

        {catalogMsg && (
          <p className="notice">{catalogMsg}</p>
        )}

        {list.map((item) => {
          const available =
            !item.status_ketersediaan ||
            item.status_ketersediaan.toLowerCase() === "tersedia";

          const img = stylistImgKey(item.nama_employee);

          return (
            <div
              key={item.id_employee}
              className={"card " + (available ? "" : "off")}
              onClick={() => {
                if (!available) {
                  return showToast(
                    item.nama_employee + " sedang tidak tersedia."
                  );
                }

                setStylist(item);
                go("booking");
              }}
            >
              {img ? (
                <img
                  className="thumb"
                  src={imgs[img]}
                  alt=""
                />
              ) : (
                <Initial name={item.nama_employee} size={100} />
              )}

              <div className="card-text">
                <b>{item.nama_employee}</b>
                <small>{item.keahlian || "-"}</small>

                {!available && (
                  <strong className="off-label">
                    {item.status_ketersediaan}
                  </strong>
                )}
              </div>

              <span className="chev">
                <Icon name="chev" size={22} />
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  // Halaman pemilihan tanggal dan jam booking.
  else if (screen === "booking") {
    const first = new Date(cal.y, cal.m, 1).getDay();
    const total = new Date(cal.y, cal.m + 1, 0).getDate();

    const nowHM =
      pad(today.getHours()) + ":" + pad(today.getMinutes());

    const slotOk = (selectedTime) => {
      const hour = selectedTime.replace(".", ":");

      if (taken.includes(hour)) return false;

      if (selDate === todayISO && hour <= nowHM) {
        return false;
      }

      if (
        schedule.length > 0 &&
        !schedule.some(
          (item) =>
            hour >= hhmm(item.jam_mulai) &&
            hour < hhmm(item.jam_selesai)
        )
      ) {
        return false;
      }

      return true;
    };

    const shiftMonth = (direction) => {
      const date = new Date(
        cal.y,
        cal.m + direction,
        1
      );

      setCal({
        y: date.getFullYear(),
        m: date.getMonth(),
      });
    };

    content = (
      <div className="page">
        <Header
          title="Pilih Tanggal & Jam"
          onBack={() => go("stylist")}
        />

        <div className="month-row">
          <button onClick={() => shiftMonth(-1)}>‹</button>
          <h3 className="month">
            {MONTHS[cal.m]} {cal.y}
          </h3>
          <button onClick={() => shiftMonth(1)}>›</button>
        </div>

        <div className="calendar">
          {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map(
            (day) => (
              <div key={day} className="cal-head">
                {day}
              </div>
            )
          )}

          {Array.from({ length: first }).map((_, index) => (
            <div key={"b" + index} />
          ))}

          {Array.from({ length: total }, (_, index) => index + 1).map(
            (day) => {
              const iso = toISODate(cal.y, cal.m, day);

              return (
                <button
                  key={day}
                  disabled={iso < todayISO}
                  className={
                    "cal-day " +
                    (iso === selDate ? "selected" : "")
                  }
                  onClick={() => setSelDate(iso)}
                >
                  {day}
                </button>
              );
            }
          )}
        </div>

        <h3 className="pilih-jam">Pilih Jam</h3>

        <div className="times">
          {TIMES.map((selectedTime) => (
            <button
              key={selectedTime}
              disabled={!slotOk(selectedTime)}
              className={
                "time " +
                (selectedTime === time ? "selected" : "")
              }
              onClick={() => setTime(selectedTime)}
            >
              {selectedTime}
            </button>
          ))}
        </div>

        {schedule.length === 0 && (
          <p className="hint">
            Jadwal kerja stylist untuk tanggal ini belum tercatat;
            semua jam ditampilkan.
          </p>
        )}

        <button
          className="btn"
          onClick={() =>
            slotOk(time)
              ? go("confirm")
              : showToast("Pilih jam yang tersedia.")
          }
        >
          Lanjut
        </button>
      </div>
    );
  }

  // Halaman konfirmasi booking.
  else if (screen === "confirm" && service && stylist) {
    const endH =
      pad(
        parseInt(time) + Math.max(1, Math.round(dur / 60))
      ) + ".00";

    const simg = stylistImgKey(stylist.nama_employee);

    content = (
      <div className="page alt">
        <TopBar
          title="Konfirmasi Booking"
          onBack={() => go("booking")}
        />

        <div className="summary">
          <img
            className="round"
            src={imgs.confirm_photo}
            alt=""
          />
          <div>
            <h2>{service.nama_layanan}</h2>
            <h3>{rupiah(Number(service.harga))}</h3>
            <small>Durasi ± {dur} menit</small>
          </div>
        </div>

        <h4>Stylist</h4>

        <div className="line" onClick={() => go("stylist")}>
          {simg ? (
            <img
              className="round sm"
              src={imgs[simg]}
              alt=""
            />
          ) : (
            <Initial name={stylist.nama_employee} size={52} />
          )}

          <b className="grow">{stylist.nama_employee}</b>
          <Icon name="chev" size={20} />
        </div>

        <h4>Tanggal & Jam</h4>

        <div className="line plain">
          <Icon name="calendar" size={26} />
          <span>{fmtDate(selDate)}</span>
        </div>

        <div className="line plain">
          <Icon name="clock" size={26} />
          <span>{time} – {endH}</span>
        </div>

        <div className="total-box">
          <span>Total Pembayaran</span>
          <b>{rupiah(Number(service.harga))}</b>
        </div>

        <button className="btn" onClick={() => go("payment")}>
          Konfirmasi Booking
        </button>

        <button
          className="btn btn-outline"
          onClick={() => go("booking")}
        >
          Kembali
        </button>
      </div>
    );
  }

  // Halaman pembayaran.
  else if (screen === "payment" && service) {
    const methods = [
      ["QRIS", "pay_qris"],
      ["Transfer Bank", "pay_bank"],
      ["E-Wallet", "pay_wallet"],
      ["Tunai", "pay_cash"],
    ];

    content = (
      <div className="page alt">
        <TopBar
          title="Pembayaran"
          onBack={() => go("confirm")}
        />

        <div className="pay-total">
          <small>Total Pembayaran</small>
          <h1>{rupiah(Number(service.harga))}</h1>
        </div>

        <h4>Pilih Metode Pembayaran</h4>

        {methods.map(([method, img]) => (
          <div
            key={method}
            className="pay-row"
            onClick={() => setPay(method)}
          >
            <span className="small-chev">
              <Icon name="chev" size={14} />
            </span>

            <img
              className="pay-img"
              src={imgs[img]}
              alt=""
            />

            <b className="grow">{method}</b>

            <span className={"radio " + (pay === method ? "on" : "")} />
          </div>
        ))}

        {pay === "QRIS" && (
          <div className="qr">
            <img src={imgs.qr} alt="QRIS" />
            <small>Scan QRIS untuk melakukan pembayaran</small>
          </div>
        )}

        <button
          className="btn"
          disabled={busy}
          onClick={doPay}
        >
          {busy ? "Menyimpan..." : "Bayar Sekarang"}
        </button>
      </div>
    );
  }

  // Halaman status booking.
  else if (screen === "status" && lastBooking) {
    content = (
      <div className="page alt center">
        <TopBar title="Status Booking" />

        <img
          className="status-img"
          src={imgs.status_icon}
          alt=""
        />

        <h1 className="success-title">
          Booking Anda Berhasil!
        </h1>

        <p className="center-text">
          Terima kasih telah melakukan pemesanan di LUMIÈRE
        </p>

        <div className="detail">
          <h3>Detail Booking</h3>

          <div>
            <span>No. Booking</span>
            <b>{lastBooking.no}</b>
          </div>

          <div>
            <span>Layanan</span>
            <b>{lastBooking.service}</b>
          </div>

          <div>
            <span>Stylist</span>
            <b>{lastBooking.stylist}</b>
          </div>

          <div>
            <span>Tanggal & Jam</span>
            <b>
              {lastBooking.dateText} •{" "}
              {lastBooking.time.replace(".", ":")}
            </b>
          </div>
        </div>

        <button
          className="btn"
          onClick={() => go("history")}
        >
          Lihat Riwayat
        </button>
      </div>
    );
  }

  // Halaman rekomendasi gaya rambut.
  else if (screen === "aiStyle") {
    const rows = [
      ["face", "Bentuk Wajah", "pill_face"],
      ["texture", "Tekstur Rambut", "pill_texture"],
      ["length", "Panjang Rambut", "pill_length"],
    ];

    const styleImage = (name) => {
      const normalized = name.toLowerCase();

      if (normalized.includes("soft layer")) {
        return imgs.style_soft;
      }

      if (normalized.includes("curtain bangs")) {
        return imgs.style_curtain;
      }

      return null;
    };

    content = (
      <div className="page alt">
        <TopBar
          title="Rekomendasi Gaya Rambut"
          onBack={() => go("home")}
        />

        <h4>Pilih karakteristik Anda:</h4>

        {rows.map(([key, label, img]) => (
          <div
            key={key}
            className="pill-row"
            onClick={() => setSheet(key)}
          >
            <img
              className="pill-ic"
              src={imgs[img]}
              alt=""
            />

            <div className="grow">
              <b>{label}</b>
              <br />
              <b>{pick[key]}</b>
            </div>

            <Icon name="chev" size={20} />
          </div>
        ))}

        <button
          className="btn"
          disabled={styleLoading}
          onClick={seeStyleRecommendation}
        >
          {styleLoading
            ? "AI sedang menganalisis..."
            : "Lihat Rekomendasi"}
        </button>

        <h4>Rekomendasi Kami:</h4>

        {styleLoading && (
          <p className="reason">
            Mohon tunggu. Sistem sedang menganalisis karakteristik
            rambut Anda.
          </p>
        )}

        {!styleLoading && !styleResult && (
          <p className="reason">
            Pilih karakteristik rambut, kemudian tekan
            Lihat Rekomendasi untuk mendapatkan hasil.
          </p>
        )}

        {styleResult && (
          <>
            <div className="reco">
              {styleResult.hasil.map((name, index) => {
                const image = styleImage(name);

                return (
                  <div key={index}>
                    {image && (
                      <img src={image} alt={name} />
                    )}
                    <b>{name}</b>
                  </div>
                );
              })}
            </div>

            <p className="reason">
              {styleResult.alasan}
            </p>

            <p className="reason">
              <b>Metode:</b> {styleResult.metode}
            </p>
          </>
        )}

        <button
          className="link-btn"
          onClick={() => go("aiColor")}
        >
          Lanjut ke Rekomendasi Warna →
        </button>

        {sheet && (
          <div
            className="sheet-bg"
            onClick={() => setSheet(null)}
          >
            <div
              className="sheet"
              onClick={(e) => e.stopPropagation()}
            >
              <h4>
                Pilih{" "}
                {sheet === "face"
                  ? "Bentuk Wajah"
                  : sheet === "texture"
                    ? "Tekstur Rambut"
                    : "Panjang Rambut"}
              </h4>

              {OPTIONS[sheet].map((option) => (
                <button
                  key={option}
                  className={
                    "sheet-opt " +
                    (pick[sheet] === option ? "on" : "")
                  }
                  onClick={() => {
                    setPick({
                      ...pick,
                      [sheet]: option,
                    });

                    setStyleResult(null);
                    setSheet(null);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Halaman rekomendasi warna rambut.
  else if (screen === "aiColor") {
    content = (
      <div className="page alt">
        <TopBar
          title="Rekomendasi Warna Rambut"
          onBack={() => go("aiStyle")}
        />

        <h4>Pilih Skin Tone Anda:</h4>

        <div className="skins">
          {SKIN_TONES.map((color, index) => (
            <button
              key={color}
              className={
                "skin " + (skin === index ? "on" : "")
              }
              style={{ background: color }}
              onClick={() => {
                setSkin(index);
                setColorResult(null);
                setColorPick(null);
              }}
            />
          ))}
        </div>

        <h4>Pilih Undertone:</h4>

        <div className="tabs">
          {["Warm", "Cool", "Neutral"].map((item) => (
            <button
              key={item}
              className={
                "tab " +
                (undertone === item ? "active" : "")
              }
              onClick={() => {
                setUndertone(item);
                setColorResult(null);
                setColorPick(null);
              }}
            >
              {item}
            </button>
          ))}
        </div>

        <button
          className="btn"
          disabled={colorLoading}
          onClick={seeColorRecommendation}
        >
          {colorLoading
            ? "AI sedang menganalisis..."
            : "Lihat Rekomendasi"}
        </button>

        <h4>Rekomendasi Warna:</h4>

        {colorLoading && (
          <p className="reason">
            Mohon tunggu. Sistem sedang menganalisis warna yang
            cocok untuk Anda.
          </p>
        )}

        {!colorLoading && !colorResult && (
          <p className="reason">
            Pilih skin tone dan undertone, kemudian tekan
            Lihat Rekomendasi.
          </p>
        )}

        {colorResult && (
          <>
            <div className="colors">
              {colorResult.hasil.map((name, index) => {
                const imageKey = HAIR_COLORS[name];
                const image = imageKey ? imgs[imageKey] : null;

                return (
                  <div
                    key={index}
                    className="color-item"
                    onClick={() => setColorPick(name)}
                  >
                    <div
                      className={
                        "color-box " +
                        (colorPick === name ? "on" : "")
                      }
                    >
                      {image ? (
                        <img src={image} alt={name} />
                      ) : (
                        <div className="color-placeholder">
                          {name}
                        </div>
                      )}

                      {index === 0 && (
                        <span className="star">★</span>
                      )}
                    </div>

                    <b>{name}</b>
                  </div>
                );
              })}
            </div>

            <p className="reason">
              {colorResult.alasan}
            </p>

            <p className="reason">
              <b>Metode:</b> {colorResult.metode}
            </p>

            <button
              className="btn"
              disabled={!colorPick}
              onClick={() => {
                showToast(
                  "Anda memilih warna " + colorPick + "."
                );
                go("home");
              }}
            >
              Gunakan Warna Ini
            </button>
          </>
        )}
      </div>
    );
  }

  // Halaman riwayat booking.
  else if (screen === "history") {
    content = (
      <div className="page alt">
        <TopBar title="Riwayat Layanan" />

        {historyMsg && (
          <p className="notice">
            Gagal memuat riwayat: {historyMsg}
          </p>
        )}

        {!historyMsg && bookings.length === 0 ? (
          <div className="empty">
            <Icon name="calcheck" size={64} />
            <p>Belum ada riwayat booking.</p>

            <button
              className="btn"
              onClick={() => go("services")}
            >
              Booking Sekarang
            </button>
          </div>
        ) : (
          bookings.map((booking) => {
            const detail = booking.booking_details?.[0];
            const transaction = booking.transactions?.[0];

            return (
              <div
                className="hist-card"
                key={booking.id_booking}
              >
                <div className="row-between">
                  <b>
                    {detail?.services?.nama_layanan || "Layanan"}
                  </b>
                  <span className="badge">
                    {booking.status_booking}
                  </span>
                </div>

                <small>
                  #{booking.id_booking.slice(0, 8).toUpperCase()}
                </small>

                <small>
                  Stylist:{" "}
                  {booking.employees?.nama_employee || "-"}
                </small>

                <small>
                  {fmtDate(booking.tanggal_booking)} •{" "}
                  {hhmm(booking.jam_booking)}
                </small>

                <small>
                  {transaction
                    ? `${transaction.metode_pembayaran} • ${rupiah(
                        Number(transaction.total_bayar)
                      )} • ${transaction.status_pembayaran}`
                    : detail
                      ? rupiah(Number(detail.harga_saat_booking))
                      : "-"}
                </small>
              </div>
            );
          })
        )}
      </div>
    );
  }

  // Halaman informasi akun.
  else if (screen === "accountInfo") {
    content = (
      <div className="page alt form-page">
        <TopBar
          title="Informasi Akun"
          onBack={() => go("profile")}
        />

        <div className="profile-pic">
          <Initial name={initial} size={100} />
        </div>

        <label>Nama Lengkap</label>
        <input
          value={acc.name}
          onChange={(e) =>
            setAcc({ ...acc, name: e.target.value })
          }
        />

        <label>Nomor Telepon</label>
        <input
          value={acc.phone}
          placeholder="+62********"
          onChange={(e) =>
            setAcc({ ...acc, phone: e.target.value })
          }
        />

        <label>Email</label>
        <input value={displayEmail} disabled />

        <button
          className="btn"
          disabled={busy}
          onClick={doSaveAccount}
        >
          {busy ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    );
  }

  // Halaman metode pembayaran.
  else if (screen === "payMethods") {
    const methods = [
      ["QRIS", "pay_qris"],
      ["Transfer Bank", "pay_bank"],
      ["E-Wallet", "pay_wallet"],
      ["Tunai", "pay_cash"],
    ];

    content = (
      <div className="page alt">
        <TopBar
          title="Metode Pembayaran"
          onBack={() => go("profile")}
        />

        <p className="subtitle">
          Pilih metode utama untuk pembayaran booking.
        </p>

        {methods.map(([method, img]) => (
          <div
            key={method}
            className="pay-row"
            onClick={() => setPay(method)}
          >
            <img
              className="pay-img"
              src={imgs[img]}
              alt=""
            />

            <b className="grow">{method}</b>

            <span
              className={
                "radio " + (pay === method ? "on" : "")
              }
            />
          </div>
        ))}
      </div>
    );
  }

  // Halaman notifikasi.
  else if (screen === "notif") {
    const items = [
      ["promo", "Promo & Penawaran"],
      ["reminder", "Pengingat Jadwal Booking"],
      ["status", "Status Pembayaran"],
    ];

    content = (
      <div className="page alt">
        <TopBar
          title="Notifikasi"
          onBack={() => go("profile")}
        />

        {items.map(([key, label]) => (
          <div
            key={key}
            className="pay-row"
            onClick={() =>
              setNotif({
                ...notif,
                [key]: !notif[key],
              })
            }
          >
            <b className="grow">{label}</b>

            <span
              className={
                "switch " + (notif[key] ? "on" : "")
              }
            >
              <i />
            </span>
          </div>
        ))}
      </div>
    );
  }

  // Halaman bantuan.
  else if (screen === "help") {
    content = (
      <div className="page alt">
        <TopBar
          title="Bantuan"
          onBack={() => go("profile")}
        />

        {FAQS.map(([question, answer], index) => (
          <div
            key={question}
            className="faq"
            onClick={() =>
              setOpenFaq(
                openFaq === index ? null : index
              )
            }
          >
            <div className="row-between">
              <b>{question}</b>
              <span>
                {openFaq === index ? "−" : "+"}
              </span>
            </div>

            {openFaq === index && <p>{answer}</p>}
          </div>
        ))}
      </div>
    );
  }

  // Halaman profil.
  else if (screen === "profile") {
    const menus = [
      ["user", "Informasi Akun", "accountInfo"],
      ["calcheck", "Riwayat Layanan", "history"],
      ["card", "Metode Pembayaran", "payMethods"],
      ["bell", "Notifikasi", "notif"],
      ["help", "Bantuan", "help"],
      ["logout", "Logout", "logout"],
    ];

    content = (
      <div className="page alt">
        <TopBar title="Profil Saya" />

        <div className="profile-pic">
          <Initial name={initial} size={144} />
          <span className="cam">
            <Icon name="camera" size={20} />
          </span>
        </div>

        <h2 className="center-text name">
          {displayName}
        </h2>

        <p className="center-text email">
          {displayEmail}
        </p>

        <div className="menu-box">
          {menus.map(([icon, label, target]) => (
            <div
              key={label}
              className="menu-row"
              onClick={() =>
                target === "logout"
                  ? doLogout()
                  : go(target)
              }
            >
              <Icon name={icon} size={26} />
              <b className="grow">{label}</b>
              <Icon name="chev" size={18} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Halaman cadangan jika halaman tidak ditemukan.
  else {
    content = (
      <div className="page alt">
        <TopBar title="LUMIÈRE" />

        <p className="subtitle">
          Data belum lengkap. Mulai dari memilih layanan.
        </p>

        <button
          className="btn"
          onClick={() => go("services")}
        >
          Pilih Layanan
        </button>
      </div>
    );
  }

  // Menentukan halaman yang menampilkan navigasi bawah.
  const navScreens = [
    "home",
    "services",
    "stylist",
    "history",
    "profile",
    "accountInfo",
    "payMethods",
    "notif",
    "help",
  ];

  const showNav =
    supabaseReady && navScreens.includes(screen);

  const navActive =
    screen === "home"
      ? "home"
      : screen === "services" || screen === "stylist"
        ? "services"
        : screen === "history"
          ? "history"
          : "profile";

  return (
    <div className="stage">
      <div className="phone">
        <div className="screen">{content}</div>

        {showNav && (
          <BottomNav
            active={navActive}
            go={go}
          />
        )}

        {toast && (
          <div className="toast">{toast}</div>
        )}
      </div>
    </div>
  );
}
