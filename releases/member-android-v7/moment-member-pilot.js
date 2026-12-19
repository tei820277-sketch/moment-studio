(() => {
  const apiRoot = 'https://phpdloqrdssdrrzuzzuk.supabase.co';
  const publishableKey = 'sb_publishable_emXW7yedhahRIyxtp2J7VA_Z7ppILKf';
  const storageKey = 'moment-member-pilot';
  const byId = id => document.getElementById(id);
  const authStatus = byId('member-auth-status');
  const exportStatus = byId('member-export-status');
  const inviteForm = byId('member-invite-form');
  const emailToggle = byId('member-email-toggle');
  const emailForm = byId('member-email-form');
  const codeForm = byId('member-code-form');
  const signout = byId('member-signout');
  const save = byId('member-save');
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  const isEmbedded = /MicroMessenger|\bLine\//i.test(navigator.userAgent || '');
  const originalSave = byId('png');
  const androidSave = byId('member-android-save');
  const downloadLink = byId('member-download');
  const photoPreview = byId('member-photo');
  const photoDetails = byId('member-photo-preview');
  const androidShare = byId('member-android-share');

  function canSharePhoto(file) {
    if (!file || !navigator.share || !navigator.canShare) return false;
    try { return navigator.canShare({files: [file]}); } catch { return false; }
  }

  function readPhotoDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.onabort = () => reject(new Error('Reading photo cancelled'));
      reader.readAsDataURL(file);
    });
  }
  let androidPhotoUrl;
  let session, remaining, challengeEmail, pendingExport, issuedFile, issuedVersion;
  let busy = false;
  let showEmail = false;
  const validInvite = value => typeof value === 'string' && /^[A-Za-z0-9_-]{32}$/.test(value);

  function inviteFromUrl(url) {
    return url.searchParams.get('invite') ?? new URLSearchParams(url.hash.slice(1)).get('invite');
  }

  async function request(path, body, token) {
    const response = await fetch(apiRoot + path, {
      method: 'POST',
      headers: {
        apikey: publishableKey,
        'Content-Type': 'application/json',
        ...(token ? {Authorization: 'Bearer ' + token} : {}),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(String(response.status));
    return response.status === 204 ? null : response.json();
  }

  function updateControls() {
    signout.hidden = !session;
    signout.textContent = session?.invite ? '離開本次邀請' : '登出';
    inviteForm.hidden = Boolean(session) || showEmail;
    emailToggle.hidden = Boolean(session);
    emailToggle.textContent = showEmail ? '改用內測邀請' : '使用測試信箱登入';
    emailToggle.setAttribute('aria-expanded', String(showEmail));
    emailForm.hidden = Boolean(session) || !showEmail;
    codeForm.hidden = Boolean(session) || !showEmail || !challengeEmail;
    save.hidden = isAndroid && Boolean(issuedFile);
    androidSave.hidden = !isAndroid || !issuedFile;
    downloadLink.hidden = isEmbedded;
    androidShare.hidden = !isAndroid || !canSharePhoto(issuedFile);
    if (isAndroid && issuedFile) {
      downloadLink.textContent = issuedVersion === exportVersion ? '下載照片' : '重新下載上一張';
    }
    save.textContent = issuedFile && issuedVersion !== exportVersion ? '重新儲存上一張' : '儲存照片';
    save.disabled = busy || !session || (!issuedFile && !pendingExport &&
      (remaining !== 1 || originalSave.disabled));
  }

  function setSession(next) {
    session = next;
    remaining = undefined;
    pendingExport = issuedFile = undefined;
    if (androidPhotoUrl) {
      URL.revokeObjectURL(androidPhotoUrl);
      androidPhotoUrl = undefined;
      downloadLink.removeAttribute('href');
      photoPreview.removeAttribute('src');
      photoDetails.open = false;
    }
    exportStatus.textContent = '';
    try {
      if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
      else sessionStorage.removeItem(storageKey);
    } catch {}
    updateControls();
  }

  function quotaRequest(operation, body, active) {
    if (active.invite) return request('/rest/v1/rpc/moment_member_invite_' + operation, {
      ...body, p_invite: active.invite,
    });
    return request('/rest/v1/rpc/moment_member_pilot_' + operation, body, active.token);
  }

  function showBalance() {
    authStatus.textContent = remaining === null
      ? session.invite ? '這組邀請連結無效。請向邀請人確認。' : '此信箱尚未取得本次測試資格。'
      : (session.invite ? '邀請已確認' : '已登入') + ' · 剩餘 ' + remaining + ' 次下載額度';
  }

  async function refreshBalance() {
    const active = session;
    if (!active) return;
    try {
      const balance = await quotaRequest('balance', {}, active);
      if (session !== active) return;
      if (![null, 0, 1].includes(balance)) throw new Error('Invalid balance');
      if (active.invite && balance === null) {
        setSession(undefined);
        authStatus.textContent = '找不到這組邀請。請確認複製了完整網址或邀請碼。';
        return;
      }
      remaining = balance;
      showBalance();
    } catch (error) {
      if (session !== active) return;
      if (error.message === '401') {
        setSession(undefined);
        authStatus.textContent = '登入已過期，請重新驗證。';
      } else {
        authStatus.textContent = '目前無法查詢額度。請重新整理再試。';
      }
    }
    updateControls();
  }

  function runForm(form, action) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      form.querySelector('button').disabled = true;
      try { await action(); }
      finally {
        busy = false;
        form.querySelector('button').disabled = false;
        updateControls();
      }
    });
  }

  emailToggle.addEventListener('click', () => {
    if (busy) return;
    showEmail = !showEmail;
    updateControls();
  });

  runForm(inviteForm, async () => {
    const input = byId('member-invite');
    const raw = input.value.trim();
    let invite = raw;
    if (!validInvite(invite)) {
      try { invite = inviteFromUrl(new URL(raw)); }
      catch { invite = null; }
    }
    if (!validInvite(invite)) {
      authStatus.textContent = '請貼上完整邀請網址，或貼上 #invite= 後面的邀請碼。';
      return;
    }
    setSession({invite});
    await refreshBalance();
    if (session?.invite) input.value = '';
  });

  runForm(emailForm, async () => {
    const email = byId('member-email').value.trim().toLowerCase();
    try {
      await request('/auth/v1/otp', {email, create_user: false});
      challengeEmail = email;
      byId('member-code').value = '';
      authStatus.textContent = '請查收 ' + email + ' 的驗證碼。';
    } catch (error) {
      authStatus.textContent = error.message === '429'
        ? '寄送太頻繁，請稍後再試。'
        : '無法寄送。請確認使用既有測試信箱，再試一次。';
    }
  });

  runForm(codeForm, async () => {
    try {
      const result = await request('/auth/v1/verify', {
        email: challengeEmail, token: byId('member-code').value.trim(), type: 'email',
      });
      if (!result?.access_token || !result.expires_in) throw new Error('Invalid session');
      challengeEmail = undefined;
      byId('member-code').value = '';
      setSession({token: result.access_token, expires: Date.now() + result.expires_in * 1000});
      await refreshBalance();
    } catch {
      authStatus.textContent = '驗證碼無效或已過期。請檢查郵件，必要時重新寄送。';
    }
  });

  signout.addEventListener('click', async () => {
    if (busy) return;
    const active = session;
    setSession(undefined);
    authStatus.textContent = active.invite ? '已離開本次邀請。' : '已登出。';
    if (active.token) {
      try { await request('/auth/v1/logout?scope=local', {}, active.token); } catch {}
    }
  });

  function downloadPhoto(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    exportStatus.textContent = '請到瀏覽器的「下載」查看照片。';
  }

  async function saveFile(file) {
    if (!isAndroid && navigator.share && navigator.canShare?.({files: [file]})) {
      try {
        await navigator.share({files: [file], title: '拾光 MOMENT'});
        exportStatus.textContent = '在分享選單選「儲存影像」後，可到相簿查看。';
      } catch (error) {
        exportStatus.textContent = error.name === 'AbortError'
          ? '照片已準備好，可再按一次「儲存照片」。'
          : '請再按一次「儲存照片」開啟分享選單。';
      }
      return;
    }
    if (!isAndroid && saveDevicePhoto(file, file.name, exportStatus)) return;
    downloadPhoto(file);
  }

  async function authorize() {
    if (busy || !session || (!pendingExport && (remaining !== 1 || originalSave.disabled))) return;
    busy = true;
    updateControls();
    try {
      if (!pendingExport) {
        if (!preparedPNG || loadingPhoto) {
          exportStatus.textContent = '作品仍在處理，請確認預覽後再試。';
          return;
        }
        const file = new File([preparedPNG], 'MOMENT.png', {type: 'image/png'});
        const version = exportVersion;
        let dataUrl;
        if (isAndroid) {
          try { dataUrl = await readPhotoDataUrl(file); }
          catch {
            exportStatus.textContent = '無法準備圖片，尚未扣除額度。請再試一次。';
            return;
          }
        }
        pendingExport = {file, dataUrl, version, id: crypto.randomUUID()};
      }
      const result = await quotaRequest('export', {p_request_id: pendingExport.id}, session);
      if (typeof result?.allowed !== 'boolean' || ![null, 0, 1].includes(result.remaining))
        throw new Error('Invalid export response');
      remaining = result.remaining;
      if (result.allowed) {
        issuedFile = pendingExport.file;
        issuedVersion = pendingExport.version;
        if (isAndroid) {
          androidPhotoUrl = URL.createObjectURL(issuedFile);
          downloadLink.href = androidPhotoUrl;
          photoPreview.src = pendingExport.dataUrl;
          photoDetails.open = isEmbedded;
          exportStatus.textContent = isEmbedded
            ? '照片已備妥。請長按下方圖片，選「保存图片」或「儲存圖片」。'
            : '照片已備妥。按「下載照片」後，可到瀏覽器的「下載」查看。';
        } else {
          exportStatus.textContent = '照片已準備好。若未開啟分享選單，請再按一次「儲存照片」。';
        }
      } else {
        exportStatus.textContent = remaining === 0 ? '下載額度已用完。' : '目前沒有下載資格。';
      }
      pendingExport = undefined;
      showBalance();
      if (issuedFile && !isAndroid && navigator.userActivation?.isActive) {
        await saveFile(issuedFile);
      }
    } catch (error) {
      if (error.message === '401') {
        setSession(undefined);
        authStatus.textContent = '登入已過期，請重新驗證。';
      } else {
        exportStatus.textContent = '暫時無法確認，請再按一次「儲存照片」。';
      }
    } finally {
      busy = false;
      updateControls();
    }
  }

  downloadLink.addEventListener('click', () => {
    photoDetails.open = true;
  });
  androidShare.addEventListener('click', async () => {
    if (!isAndroid || !canSharePhoto(issuedFile)) return;
    try {
      await navigator.share({files: [issuedFile], title: '拾光 MOMENT'});
    } catch (error) {
      if (error.name === 'AbortError') return;
      photoDetails.open = true;
      exportStatus.textContent = '無法開啟分享，請長按下方圖片儲存。';
    }
  });
  save.addEventListener('click', () => {
    if (busy) return;
    if (issuedFile) return saveFile(issuedFile);
    return authorize();
  });
  const observer = new MutationObserver(updateControls);
  observer.observe(originalSave, {attributes: true, attributeFilter: ['disabled']});
  originalSave.onclick = null;
  byId('jpg').onclick = null;
  const pageUrl = new URL(location.href);
  const invite = inviteFromUrl(pageUrl);
  if (invite !== null) {
    pageUrl.searchParams.delete('invite');
    history.replaceState(null, '', pageUrl.pathname + pageUrl.search);
    if (validInvite(invite)) setSession({invite});
    else authStatus.textContent = '這組邀請連結格式不正確。請向邀請人確認。';
  } else {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if ((saved?.token && saved.expires > Date.now()) || validInvite(saved?.invite)) setSession(saved);
    } catch {}
  }
  updateControls();
  void refreshBalance();
})();
