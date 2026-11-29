/* Loaded before the planner: no stored planner data is read before authentication. */
'use strict';
window.HMSAccount = {
  phase: 'loading', user: null, message: '', mode: 'login', pending: false,
  ready() { return this.phase === 'ready'; },
  gate() {
    if (this.ready()) return false;
    document.body.classList.add('account-locked');
    const escape = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const mode = this.mode, disabled = this.pending ? 'disabled' : '';
    let body = '';
    if (this.phase === 'loading') body = '<h1>Đang mở không gian của bạn</h1><p>Đang kiểm tra phiên đăng nhập…</p>';
    else if (this.phase === 'unavailable') body = '<h1>Đăng nhập chưa sẵn sàng</h1><p>Dịch vụ tài khoản đang chờ thiết lập. Vui lòng quay lại sau.</p><button class="button" data-account="reload">Thử lại</button>';
    else if (this.phase === 'error') body = '<h1>Chưa mở được dữ liệu</h1><p>Để bảo vệ dữ liệu, không gian làm việc đang tạm khóa.</p><button class="button primary" data-account="retry">Thử tải lại</button><div class="account-links"><button data-account="logout">Đăng xuất</button></div>';
    else if (this.phase === 'verify') body = '<h1>Xác minh email của bạn</h1><p>Kiểm tra hộp thư của <strong>' + escape(this.user?.email) + '</strong> rồi mở liên kết xác minh.</p><button class="button primary" data-account="verified" ' + disabled + '>Tôi đã xác minh email</button><div class="account-links"><button data-account="resend" ' + disabled + '>Gửi lại email</button><button data-account="logout" ' + disabled + '>Đăng xuất</button></div>';
    else {
      const register = mode === 'register', reset = mode === 'reset';
      body = '<h1>' + (register ? 'Tạo tài khoản HMSlab' : reset ? 'Đặt lại mật khẩu' : 'Chào bạn trở lại') + '</h1><p>' + (reset ? 'Nhận liên kết đặt lại mật khẩu qua email.' : 'Đăng nhập để mở dự án và công việc của riêng bạn.') + '</p>';
      if (!reset) body += '<button class="button" data-account="google" ' + disabled + '>Tiếp tục với Google</button><div class="account-divider">hoặc dùng email</div>';
      body += '<form id="account-form"><label>Email<input name="email" type="email" autocomplete="email" maxlength="254" required ' + disabled + '></label>';
      if (!reset) body += '<label>Mật khẩu<input name="password" type="password" autocomplete="' + (register ? 'new-password' : 'current-password') + '" ' + (register ? 'minlength="12" ' : '') + 'maxlength="128" required ' + disabled + '></label>';
      if (register) body += '<label>Nhập lại mật khẩu<input name="confirm" type="password" autocomplete="new-password" minlength="12" maxlength="128" required ' + disabled + '></label><small>Dùng ít nhất 12 ký tự. Bạn sẽ cần xác minh email trước khi mở dữ liệu.</small>';
      body += '<button class="button primary" type="submit" ' + disabled + '>' + (this.pending ? 'Đang xử lý…' : reset ? 'Gửi liên kết' : register ? 'Tạo tài khoản' : 'Đăng nhập') + '</button></form><div class="account-links"><button data-account="' + (register || reset ? 'login' : 'register') + '" ' + disabled + '>' + (register || reset ? 'Quay lại đăng nhập' : 'Tạo tài khoản') + '</button>' + (!reset && !register ? '<button data-account="reset" ' + disabled + '>Quên mật khẩu?</button>' : '') + '</div><p><small>Dữ liệu theo tài khoản và cập nhật giữa các thiết bị. Phiên đăng nhập được giữ trên thiết bị này; hãy đăng xuất khi dùng máy chung.</small></p>';
    }
    document.querySelector('#content').innerHTML = '<section class="account-screen" aria-label="Tài khoản HMSlab"><div class="eyebrow">HMSLAB · TÀI KHOẢN</div>' + body + (this.message ? '<p class="account-notice" role="status">' + escape(this.message) + '</p>' : '') + '</section>';
    document.title = 'Tài khoản · HMSlab';
    return true;
  }
};

// Stop planner shortcuts and handlers while signed out, including hidden dialogs.
for (const type of ['click', 'change', 'input', 'submit', 'keydown', 'pointerdown']) {
  document.addEventListener(type, event => {
    if (window.HMSAccount.ready()) return;
    if (event.target.closest?.('[data-account="reload"]')) { location.reload(); return; }
    if (event.target.closest?.('.account-screen')) return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
}
