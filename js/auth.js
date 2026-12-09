import { auth } from "./firebase.js";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const MSG = {
  "auth/invalid-email": "Email không hợp lệ",
  "auth/missing-password": "Hãy nhập mật khẩu",
  "auth/weak-password": "Mật khẩu cần ít nhất 6 ký tự",
  "auth/email-already-in-use": "Email này đã được đăng ký",
  "auth/invalid-credential": "Sai email hoặc mật khẩu",
  "auth/user-not-found": "Không tìm thấy tài khoản",
  "auth/wrong-password": "Sai mật khẩu",
  "auth/too-many-requests": "Thử quá nhiều lần, vui lòng đợi một lúc",
  "auth/network-request-failed": "Không có kết nối mạng",
  "auth/popup-closed-by-user": "Bạn đã đóng cửa sổ đăng nhập",
  "auth/unauthorized-domain":
    "Tên miền chưa được thêm vào Authorized domains trong Firebase",
};
const errText = (e) => MSG[e.code] || `Lỗi: ${e.code || e.message}`;

let mode = "login";
function screen() {
  let el = document.getElementById("auth");
  if (!el) {
    el = document.createElement("div");
    el.id = "auth";
    document.body.appendChild(el);
  }
  return el;
}
function showLogin(msg = "", ok = false) {
  const reg = mode === "register";
  const el = screen();
  el.hidden = false;
  document.body.classList.add("lock");
  el.innerHTML = `<div class="auth-card">
    <div class="brand"><i>M</i>MoneyToMe</div>
    <h2>${reg ? "Tạo tài khoản" : "Đăng nhập"}</h2>
    <p class="muted">Dữ liệu được lưu riêng cho tài khoản của bạn và đồng bộ giữa các thiết bị.</p>
    <form id="authForm" novalidate>
      <label>Email<input type="email" name="email" autocomplete="email" required></label>
      <label>Mật khẩu<input type="password" name="password" autocomplete="${reg ? "new-password" : "current-password"}" required minlength="6"></label>
      <div class="auth-msg ${ok ? "ok" : ""}" role="alert">${msg}</div>
      <button class="btn primary" style="width:100%">${reg ? "Đăng ký" : "Đăng nhập"}</button>
    </form>
    <button class="btn" id="gBtn" style="width:100%;margin-top:10px">Tiếp tục với Google</button>
    <div class="auth-links">
      <button class="link" id="swap">${reg ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}</button>
      ${reg ? "" : '<button class="link" id="forgot">Quên mật khẩu?</button>'}
    </div></div>`;
  const form = el.querySelector("#authForm");
  const setMsg = (t, good) => {
    const m = el.querySelector(".auth-msg");
    m.textContent = t;
    m.classList.toggle("ok", !!good);
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(form));
    try {
      setMsg("Đang xử lý…", true);
      if (reg)
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setMsg(errText(err));
    }
  });
  el.querySelector("#gBtn").onclick = async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      setMsg(errText(err));
    }
  };
  el.querySelector("#swap").onclick = () => {
    mode = reg ? "login" : "register";
    showLogin();
  };
  el.querySelector("#forgot")?.addEventListener("click", async () => {
    const email = form.email.value.trim();
    if (!email) return setMsg('Nhập email trước rồi bấm "Quên mật khẩu"');
    try {
      await sendPasswordResetEmail(auth, email);
      setMsg("Đã gửi email đặt lại mật khẩu", true);
    } catch (err) {
      setMsg(errText(err));
    }
  });
}
function hideLogin() {
  const el = document.getElementById("auth");
  if (el) el.hidden = true;
  document.body.classList.remove("lock");
}

export const currentUser = () => auth.currentUser;
export const logout = () => signOut(auth);
export function watchAuth(onUser) {
  onAuthStateChanged(auth, (user) => {
    if (user) {
      hideLogin();
      onUser(user);
    } else showLogin();
  });
}
