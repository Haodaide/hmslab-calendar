/* Firebase owns credentials; planner data is kept in memory and saved with UID rules. */
'use strict';
(async () => {
  const ui = window.HMSAccount;
  const config = window.HMSLAB_CONFIG?.firebase;
  const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
  if (!config || required.some(key => typeof config[key] !== 'string' || !config[key].trim())) {
    ui.phase = 'unavailable'; ui.gate(); return;
  }
  let sdk, auth, db, generation = 0, revision = 0;
  let queue = Promise.resolve(), pendingWrites = 0, syncError = '';
  let unsubscribe = null, remoteRevision = 0, refreshing = false, editVersion = 0;
  const redraw = () => { if (!ui.gate()) render(); };
  const status = (message, failed = false) => {
    const el = document.querySelector('#account-sync');
    if (el) { el.textContent = message; el.dataset.error = String(failed); }
  };
  function clearPlanner() {
    clearTimeout(toastTimer);
    document.querySelector('#toast').textContent = '';
    document.querySelector('#toast').classList.remove('toast-show');
    state = {...seed(), projects: [], tasks: [], plan: [], demo: false};
    token = ''; expires = 0; busy = []; busyDay = ''; selectedTaskId = '';
    popupContext = null; filter = {query: '', project: '', group: '', status: 'open'};
    storageBlocked = false; loadError = '';
    clearGoogleMemory();
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    document.body.classList.remove('popup-open', 'connection-open');
    document.querySelector('#account-bar').hidden = true;
  }
  const mainRef = uid => sdk.doc(db, 'hmslabCalendar', uid, 'workspaces', 'main');
  const chunkRef = (uid, index) => sdk.doc(db, 'hmslabCalendar', uid, 'workspaces', 'main', 'chunks', String(index));
  async function readWorkspace(uid) {
    return sdk.runTransaction(db, async tx => {
      const manifest = await tx.get(mainRef(uid));
      if (!manifest.exists()) return {revision: 0, data: null};
      const meta = manifest.data();
      if (!Number.isInteger(meta.revision) || !Number.isInteger(meta.count) || meta.count < 1 || meta.count > 32) throw Error('Dữ liệu tài khoản không hợp lệ.');
      const chunks = await Promise.all(Array.from({length: meta.count}, (_, i) => tx.get(chunkRef(uid, i))));
      const text = chunks.map(chunk => {
        if (!chunk.exists() || typeof chunk.data().text !== 'string') throw Error('Bản dữ liệu chưa đầy đủ.');
        return chunk.data().text;
      }).join('');
      return {revision: meta.revision, data: validate(JSON.parse(text))};
    });
  }
  // Listen to the manifest, then read a consistent set of chunks in a transaction.
  // Never replace local edits, pending writes, or an open editor with remote data.
  async function refreshWorkspace() {
    if (!ui.ready() || pendingWrites || syncError || refreshing || remoteRevision <= revision
        || document.querySelector('dialog[open]')) return;
    const current = generation, edits = editVersion, uid = ui.user.uid;
    refreshing = true;
    try {
      const saved = await readWorkspace(uid);
      if (current !== generation || !ui.ready() || pendingWrites || syncError || edits !== editVersion
          || document.querySelector('dialog[open]') || saved.revision <= revision) return;
      revision = saved.revision; state = saved.data;
      redraw(); status('Đã cập nhật từ thiết bị khác');
    } catch (error) {
      if (current === generation) status('Chưa cập nhật được từ thiết bị khác. Kiểm tra kết nối mạng.', true);
    } finally {
      if (current === generation) refreshing = false;
    }
  }
  document.addEventListener('close', () => refreshWorkspace(), true);
  window.addEventListener('online', () => refreshWorkspace());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshWorkspace();
  });
  async function openWorkspace(user) {
    const current = ++generation;
    unsubscribe?.(); unsubscribe = null; remoteRevision = 0; refreshing = false;
    queue = Promise.resolve(); pendingWrites = 0; syncError = ''; revision = 0;
    ui.user = user; ui.phase = 'loading'; ui.message = ''; clearPlanner(); redraw();
    if (!user) { ui.phase = 'signed-out'; ui.mode = 'login'; redraw(); return; }
    if (!user.emailVerified) { ui.phase = 'verify'; redraw(); return; }
    try {
      const saved = await readWorkspace(user.uid);
      if (current !== generation || auth.currentUser?.uid !== user.uid) return;
      revision = saved.revision; state = saved.data || state;
      queue = Promise.resolve(); pendingWrites = 0; syncError = '';
      ui.phase = 'ready'; document.body.classList.remove('account-locked');
      const bar = document.querySelector('#account-bar'); bar.hidden = false;
      document.querySelector('#account-email').textContent = user.email || 'Tài khoản HMSlab';
      redraw(); status(saved.data ? 'Đã tải dữ liệu tài khoản' : 'Không gian mới của bạn');
      unsubscribe = sdk.onSnapshot(mainRef(user.uid), snapshot => {
        if (current !== generation || snapshot.metadata.hasPendingWrites) return;
        remoteRevision = snapshot.exists() ? snapshot.data().revision : 0;
        refreshWorkspace();
      }, () => {
        if (current === generation) status('Kết nối đồng bộ bị gián đoạn. Xuất JSON trước khi tải lại.', true);
      });
    } catch (error) {
      if (current !== generation) return;
      ui.phase = 'error'; ui.message = error.code === 'permission-denied'
        ? 'Chưa được cấp quyền mở dữ liệu. Hãy xác minh email hoặc liên hệ chủ website.'
        : 'Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.';
      redraw();
    }
  }
  function encodeWorkspace(data) {
    const text = JSON.stringify(validate(data));
    if (new TextEncoder().encode(text).length > 5 * 1024 * 1024) throw Error('Dữ liệu vượt 5 MB. Hãy giảm ảnh tải lên và xuất bản sao lưu.');
    // Cut on code points so a surrogate pair never becomes two replacement characters.
    const chunks = []; let part = '', bytes = 0;
    for (const point of text) {
      const code = point.codePointAt(0);
      const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
      if (bytes + size > 180000) { chunks.push(part); part = ''; bytes = 0; }
      part += point; bytes += size;
    }
    chunks.push(part);
    if (chunks.length > 32) throw Error('Dữ liệu quá lớn. Hãy giảm ảnh tải lên.');
    return chunks;
  }
  ui.save = data => {
    ui.lastSaveError = '';
    if (!ui.ready() || !auth.currentUser?.emailVerified || auth.currentUser.uid !== ui.user?.uid) { ui.lastSaveError = 'Phiên tài khoản chưa sẵn sàng hoặc email chưa xác minh.'; return false; }
    if (syncError) { ui.lastSaveError = syncError; toast('Chưa lưu lên tài khoản: ' + syncError); return false; }
    let chunks;
    try { chunks = encodeWorkspace(data); }
    catch (error) { ui.lastSaveError = error.message; toast(error.message); return false; }
    const uid = ui.user.uid, current = generation;
    editVersion++; pendingWrites++; status('Đang lưu lên tài khoản…');
    queue = queue.then(async () => {
      if (syncError || current !== generation || auth.currentUser?.uid !== uid) throw Error('Phiên lưu đã thay đổi.');
      const expected = revision;
      await sdk.runTransaction(db, async tx => {
        const previous = await tx.get(mainRef(uid));
        const meta = previous.exists() ? previous.data() : {revision: 0, count: 0};
        if (meta.revision !== expected) throw Error('Dữ liệu đã thay đổi ở tab hoặc thiết bị khác. Xuất bản sao JSON rồi tải lại trang.');
        chunks.forEach((text, i) => tx.set(chunkRef(uid, i), {text}));
        for (let i = chunks.length; i < meta.count; i++) tx.delete(chunkRef(uid, i));
        tx.set(mainRef(uid), {revision: expected + 1, count: chunks.length, updatedAt: sdk.serverTimestamp()});
      });
      if (current === generation) revision = expected + 1;
    }).catch(error => {
      if (current !== generation) return;
      syncError = error.code === 'permission-denied' ? 'Firebase từ chối quyền ghi dữ liệu. Kiểm tra email xác minh và Firestore rules.' : error.code === 'unavailable' ? 'Mất kết nối với máy chủ lưu dữ liệu. Hãy thử lưu lại khi có mạng.' : error.message || 'Không lưu được lên tài khoản.';
      ui.lastSaveError = syncError;
      toast('Chưa lưu lên tài khoản. Hãy xuất bản sao JSON để giữ thay đổi.');
    }).finally(() => {
      if (current !== generation) return;
      pendingWrites--;
      status(syncError ? 'Chưa lưu: ' + syncError + ' Xuất JSON trước khi tải lại.' : pendingWrites ? 'Đang lưu…' : 'Đã lưu lên tài khoản', !!syncError);
      if (!pendingWrites) refreshWorkspace();
    });
    return true; // Accepted into the queue; the account bar reports server confirmation.
  };
  ui.rawBackup = () => JSON.stringify(state, null, 2);
  ui.flush = async () => {
    const uid = ui.user?.uid;
    await queue;
    if (!ui.ready() || uid !== ui.user?.uid || syncError || pendingWrites) throw Error(syncError || 'Chưa xác nhận được lưu lên máy chủ.');
  };
  ui.canLeave = () => !pendingWrites && !syncError;
  ui.retrySave = async () => {
    await queue;
    if (!ui.ready()) throw Error('Hãy đăng nhập tài khoản HMSlab trước.');
    syncError = '';
    if (!ui.save(state)) throw Error(ui.lastSaveError || 'Không lưu được dữ liệu tài khoản.');
    await ui.flush();
  };
  window.addEventListener('beforeunload', event => {
    if (!ui.canLeave()) { event.preventDefault(); event.returnValue = ''; }
  });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-account]');
    if (!button || ui.pending) return;
    const action = button.dataset.account;
    if (['login', 'register', 'reset'].includes(action)) {
      ui.mode = action; ui.message = ''; redraw(); return;
    }
    if (action === 'import-legacy' && ui.ready()) {
      try {
        const raw = localStorage.getItem('nhip.research.v1');
        if (!raw) { toast('Không tìm thấy dữ liệu cũ trong trình duyệt này. Bạn có thể nhập bản sao JSON ở mục Dữ liệu.'); return; }
        const imported = validate(JSON.parse(raw));
        modal('Nhập dữ liệu cũ vào tài khoản', `<p>Chuyển ${imported.projects.length} dự án và ${imported.tasks.length} công việc trong trình duyệt này vào <strong>${esc(ui.user.email)}</strong>?</p><p>Dữ liệu tài khoản hiện tại sẽ được thay thế. Hãy xuất JSON trước nếu cần giữ lại.</p>`, '<button type="button" class="button" data-action="close">Hủy</button><button class="button primary" type="submit">Nhập vào tài khoản</button>');
        document.querySelector('#editor-form').onsubmit = event => {
          event.preventDefault(); if (!ui.save(imported)) return;
          state = imported; render(); document.querySelector('#editor').close();
        };
      } catch (error) { toast('Không đọc được dữ liệu cũ. Hãy dùng bản sao JSON hợp lệ.'); }
      return;
    }
    ui.pending = true;
    try {
      if (action === 'google') {
        const provider = new sdk.GoogleAuthProvider(); provider.setCustomParameters({prompt: 'select_account'});
        await sdk.signInWithPopup(auth, provider);
      } else if (action === 'logout') {
        await queue;
        if (!ui.canLeave()) throw Error('Còn thay đổi chưa lưu. Hãy xuất JSON để giữ dữ liệu, rồi tải lại trang và đăng xuất.');
        // Clear private UI before signOut; lock even if the network rejects signOut.
        generation++; ui.phase = 'loading'; clearPlanner(); redraw();
        await sdk.signOut(auth);
      } else if (action === 'resend') {
        await sdk.sendEmailVerification(auth.currentUser);
        ui.message = 'Đã gửi email xác minh. Kiểm tra cả thư mục Spam.';
      } else if (action === 'verified') {
        await sdk.reload(auth.currentUser); await auth.currentUser.getIdToken(true);
        if (!auth.currentUser.emailVerified) ui.message = 'Email chưa được xác minh. Hãy mở liên kết trong hộp thư.';
        else await openWorkspace(auth.currentUser);
      } else if (action === 'retry') await openWorkspace(auth.currentUser);
      else if (action === 'reload') location.reload();
    } catch (error) {
      ui.message = friendly(error);
      if (action === 'logout' && ui.phase === 'loading') ui.phase = 'error';
      if (ui.ready()) toast(ui.message);
    } finally { ui.pending = false; if (!ui.ready()) redraw(); }
  });
  document.addEventListener('submit', async event => {
    if (event.target.id !== 'account-form') return;
    event.preventDefault(); if (ui.pending) return;
    const fields = new FormData(event.target), email = String(fields.get('email') || '').trim();
    const password = String(fields.get('password') || '');
    if (ui.mode === 'register' && (password.length < 12 || password !== fields.get('confirm'))) {
      ui.message = 'Mật khẩu cần ít nhất 12 ký tự và hai lần nhập phải khớp.'; redraw(); return;
    }
    ui.pending = true; ui.message = ''; redraw();
    try {
      if (ui.mode === 'reset') {
        await sdk.sendPasswordResetEmail(auth, email);
        ui.message = 'Nếu email phù hợp với tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu.';
      } else if (ui.mode === 'register') {
        const result = await sdk.createUserWithEmailAndPassword(auth, email, password);
        await sdk.sendEmailVerification(result.user);
        ui.message = 'Đã gửi liên kết xác minh. Hãy kiểm tra hộp thư.';
      } else await sdk.signInWithEmailAndPassword(auth, email, password);
    } catch (error) { ui.message = friendly(error); }
    finally { ui.pending = false; if (!ui.ready()) redraw(); }
  });
  function friendly(error) {
    const messages = {
      'auth/invalid-credential': 'Thông tin đăng nhập chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      'auth/user-not-found': 'Thông tin đăng nhập chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      'auth/wrong-password': 'Thông tin đăng nhập chưa đúng. Kiểm tra lại hoặc đặt lại mật khẩu.',
      'auth/email-already-in-use': 'Chưa tạo được tài khoản. Hãy thử đăng nhập hoặc đặt lại mật khẩu.',
      'auth/weak-password': 'Mật khẩu chưa đạt yêu cầu bảo mật của dịch vụ.',
      'auth/password-does-not-meet-requirements': 'Mật khẩu chưa đạt yêu cầu bảo mật của dịch vụ.',
      'auth/invalid-email': 'Hãy nhập địa chỉ email hợp lệ.',
      'auth/too-many-requests': 'Có nhiều yêu cầu liên tiếp. Hãy đợi một lúc rồi thử lại.',
      'auth/popup-closed-by-user': 'Cửa sổ Google đã đóng. Bạn có thể thử lại.',
      'auth/popup-blocked': 'Trình duyệt đang chặn cửa sổ Google. Hãy cho phép popup cho website này.',
      'auth/account-exists-with-different-credential': 'Hãy đăng nhập bằng phương thức đã dùng để tạo tài khoản này.',
      'auth/network-request-failed': 'Không kết nối được dịch vụ. Kiểm tra mạng rồi thử lại.',
      'auth/unauthorized-domain': 'Tên miền chưa được chủ website cấp quyền đăng nhập.',
      'auth/operation-not-allowed': 'Phương thức đăng nhập này chưa được bật.'
    };
    return messages[error.code] || (error.code ? 'Thao tác chưa thành công. Hãy thử lại sau.' : error.message);
  }
  try {
    const base = 'https://www.gstatic.com/firebasejs/13.4.0/';
    const [appSDK, authSDK, storeSDK] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
    ]);
    sdk = {...authSDK, ...storeSDK};
    const app = appSDK.initializeApp(config);
    auth = sdk.getAuth(app); auth.languageCode = 'vi';
    await sdk.setPersistence(auth, sdk.browserLocalPersistence);
    db = sdk.initializeFirestore(app, {localCache: sdk.memoryLocalCache()});
    sdk.onIdTokenChanged(auth, user => {
      if (user && user.uid === ui.user?.uid && ui.ready() && user.emailVerified) return;
      openWorkspace(user);
    }, () => { ui.phase = 'error'; ui.message = 'Không kiểm tra được phiên đăng nhập.'; clearPlanner(); redraw(); });
  } catch (error) {
    ui.phase = 'unavailable'; ui.message = 'Không kết nối được dịch vụ tài khoản. Hãy thử lại sau.'; redraw();
  }
})();
