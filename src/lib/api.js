// Semua komunikasi dengan Supabase ada di file ini,
// supaya App.jsx tetap fokus ke tampilan.
import { supabase } from './supabaseClient'

// ---------- bantuan umum ----------
export function friendlyError(err) {
  const m = (err && (err.message || err.error_description)) || String(err || "");
  const l = m.toLowerCase();
  if (l.includes("invalid login credentials")) return "Email atau password salah.";
  if (l.includes("email not confirmed")) return "Email belum dikonfirmasi. Cek inbox/spam emailmu.";
  if (l.includes("already registered")) return "Email ini sudah terdaftar. Silakan masuk.";
  if (l.includes("password should be at least")) return "Password minimal 6 karakter.";
  if (l.includes("rate limit")) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (l.includes("row-level security") || l.includes("permission denied"))
    return "Akses ditolak oleh database (RLS). Beri tahu tim backend: " + m;
  if (l.includes("failed to fetch")) return "Tidak bisa terhubung ke Supabase. Periksa internet dan file .env.local.";
  return m;
}

export const pad = (n) => String(n).padStart(2, "0");
export const toISODate = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const fmtDate = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString("id-ID", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric",
  });
export const hhmm = (t) => (t ? String(t).slice(0, 5) : "");

// Tabel services tidak punya kolom kategori/gambar,
// jadi kategori dan gambar ditebak dari nama layanan.
export function categoryOf(name = "") {
  const n = name.toLowerCase();
  if (/colo|warna|cat rambut|highlight|bleach/.test(n)) return "Coloring";
  if (/cut|potong|trim|haircut/.test(n)) return "Haircut";
  return "Treatment";
}
export function serviceImgKey(name = "") {
  const n = name.toLowerCase();
  if (/cream/.test(n)) return "svc_cream";
  if (/colo|warna/.test(n)) return "svc_colour";
  if (/cut|potong|trim/.test(n)) return "svc_cut";
  return "svc_treatment";
}
export function stylistImgKey(name = "") {
  const n = name.toLowerCase();
  if (n.includes("sarah")) return "sty_sarah";
  if (n.includes("jessica")) return "sty_jessica";
  if (n.includes("jenifer") || n.includes("jennifer")) return "sty_jenifer";
  if (n.includes("seyli")) return "sty_seyli";
  return null;
}

// ---------- customer (profil pelanggan) ----------
export async function ensureCustomer(authUser) {
  const { data, error } = await supabase
    .from("customers").select("*").eq("id_user", authUser.id).maybeSingle();
  if (error) throw error;
  if (data) return data;

  const meta = authUser.user_metadata || {};
  const { data: created, error: e2 } = await supabase
    .from("customers")
    .insert({
      id_user: authUser.id,
      nama_customer: meta.username || authUser.email.split("@")[0],
      no_hp: meta.no_hp || null,
    })
    .select().single();
  if (e2) throw e2;
  return created;
}

export async function updateCustomer(id, fields) {
  const { data, error } = await supabase
    .from("customers").update(fields).eq("id_customer", id).select().single();
  if (error) throw error;
  return data;
}

// ---------- katalog ----------
export async function loadServices() {
  const { data, error } = await supabase.from("services").select("*").order("nama_layanan");
  if (error) throw error;
  return data || [];
}
export async function loadEmployees() {
  const { data, error } = await supabase.from("employees").select("*").order("nama_employee");
  if (error) throw error;
  return data || [];
}
export async function loadSchedule(idEmployee, date) {
  const { data, error } = await supabase
    .from("schedules").select("jam_mulai, jam_selesai, status_kerja")
    .eq("id_employee", idEmployee).eq("tanggal", date);
  if (error) throw error;
  return data || [];
}
export async function loadTakenTimes(idEmployee, date) {
  const { data, error } = await supabase
    .from("bookings").select("jam_booking, status_booking")
    .eq("id_employee", idEmployee).eq("tanggal_booking", date);
  if (error) throw error;
  return (data || [])
    .filter((b) => !/batal|cancel/i.test(b.status_booking || ""))
    .map((b) => hhmm(b.jam_booking));
}

// ---------- booking ----------
export async function createBooking({ customerId, employeeId, service, date, time, method }) {
  const { data: booking, error } = await supabase
    .from("bookings")
    .insert({
      id_customer: customerId,
      id_employee: employeeId,
      tanggal_booking: date,
      jam_booking: time.replace(".", ":") + ":00",
    })
    .select().single();
  if (error) throw error;

  const { error: e2 } = await supabase.from("booking_details").insert({
    id_booking: booking.id_booking,
    id_layanan: service.id_layanan,
    harga_saat_booking: service.harga,
  });
  if (e2) throw e2;

  const { error: e3 } = await supabase.from("transactions").insert({
    id_booking: booking.id_booking,
    total_bayar: service.harga,
    metode_pembayaran: method,
    status_pembayaran: "menunggu",
  });
  return { booking, paymentError: e3 || null };
}

export async function loadMyBookings(customerId) {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id_booking, tanggal_booking, jam_booking, status_booking," +
      "employees(nama_employee)," +
      "booking_details(harga_saat_booking, services(nama_layanan))," +
      "transactions(total_bayar, metode_pembayaran, status_pembayaran)"
    )
    .eq("id_customer", customerId)
    .order("tanggal_booking", { ascending: false });
  if (error) throw error;
  return data || [];
}

// ---------- AI recommendation ----------
export async function saveRecommendation(row) {
  const { error } = await supabase.from("ai_recommendations").insert(row);
  if (error) throw error;
}