'use strict';

(() => {
  const STAGES = ['CPT', 'MOD', 'LDV', 'ENV', 'LGT'];
  const STAGE_NAMES = {
    CPT: 'CPT 概念图',
    MOD: 'MOD 建模',
    LDV: 'LDV/TEX LookDev',
    ENV: 'ENV 场景组装',
    LGT: 'LGT 灯光渲染',
    PM: 'PM 资料库'
  };
  const AUTO_SCAN_SECONDS = 600; // 10 minutes

  const state = {
    manifest: null,
    scoresStore: { gateThreshold: 90, scores: {} },
    ticketsStore: { tickets: [] },
    scanStatus: null,
    activeTab: 'OVERVIEW',
    selectedAssetId: null,
    selectedRoundIdx: 0,
    viewMode: 'single', // single | curtain | side | model3d
    mode3d: 'material', // clay | wireframe | material
    autoRotate3d: false,
    showGrid3d: true,
    compareSource: 'MASTER_REF', // MASTER_REF | ASSET_REF | PREV_ROUND | ROUND:<idx>
    curtainPos: 50,
    zoom: 1,
    nativeZoom: false,
    panX: 0,
    panY: 0,
    darkroomBg: '#101012',
    selectedTags: new Set(),
    lightboxOpen: false,
    lightboxMode: 'single',
    selectedPmPath: null,
    // Auto-refresh timer & runtime mode
    staticMode: false,
    clientModifiedIds: new Set(),
    autoScanEnabled: true,
    countdownSec: AUTO_SCAN_SECONDS,
    autoScanBusy: false
  };
  const CLIENT_STORAGE_KEY = 'wineclub_v1_client_scores_v1';

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const esc = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function mediaUrl(relPath) {
    if (!relPath) return '';
    return (
      './media/' +
      relPath
        .split('/')
        .map((s) => encodeURIComponent(s))
        .join('/')
    );
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '--';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatTimecode(sec) {
    if (!Number.isFinite(sec)) return '00:00.00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const f = Math.floor((sec - Math.floor(sec)) * 24);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(f).padStart(2, '0')}`;
  }

  function formatMMSS(totalSec) {
    const clamped = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function showToast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    el.textContent = msg;
    $('toastContainer').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function showUpdateBanner(msg) {
    $('updateBannerText').textContent = msg;
    $('updateBanner').classList.remove('hidden');
  }

  async function copyText(text, okMsg = '已复制到剪贴板') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg, 'success');
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(okMsg, 'success');
    }
  }

  function downloadJson(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // =========================================================
  // UNREAD RED BADGE LOGIC (Clears Immediately After Scoring)
  // =========================================================
  function getAssetLatestRound(asset) {
    const rounds = (asset && asset.rounds) || [];
    if (!rounds.length) return null;
    return Math.max(...rounds.map((r) => Number(r.round ?? 0)));
  }

  function getAssetUnreadCount(asset) {
    if (!asset) return 0;
    const rounds = asset.rounds || [];
    if (!rounds.length) return 0;

    const uniqueRounds = [...new Set(rounds.map((r) => Number(r.round ?? 0)))].sort(
      (a, b) => a - b
    );
    const latestRound = uniqueRounds[uniqueRounds.length - 1];
    const sc = getAssetScore(asset.id);

    if (!sc) {
      // Never scored by user yet -> 1 unread pending review
      return 1;
    }

    const scoredRounds = Object.keys(sc.byRound || {})
      .map((k) => Number(k))
      .filter((n) => !Number.isNaN(n));
    if (typeof sc.round === 'number') scoredRounds.push(sc.round);
    const maxScoredRound = scoredRounds.length ? Math.max(...scoredRounds) : -1;

    if (latestRound > maxScoredRound) {
      const newer = uniqueRounds.filter((r) => r > maxScoredRound);
      return Math.max(1, newer.length);
    }

    // Latest round has already been scored (whether >=90 or <90) -> 0!
    return 0;
  }

  function getStageUnreadTotal(stage) {
    return getAssets()
      .filter((a) => a.stage === stage)
      .reduce((sum, a) => sum + getAssetUnreadCount(a), 0);
  }

  function getTotalUnreadCount() {
    return STAGES.reduce((sum, st) => sum + getStageUnreadTotal(st), 0);
  }

  // =========================================================
  // API CALLS & 10-MIN AUTO-REFRESH ENGINE
  // =========================================================
  function syncCountdownFromServer(statusObj) {
    if (!statusObj || !statusObj.nextScanAt) return;
    const diffMs = new Date(statusObj.nextScanAt).getTime() - Date.now();
    if (Number.isFinite(diffMs) && diffMs > 5000 && diffMs <= AUTO_SCAN_SECONDS * 1000) {
      state.countdownSec = Math.round(diffMs / 1000);
    } else {
      state.countdownSec = AUTO_SCAN_SECONDS;
    }
    updateCountdownUI();
  }

  function updateCountdownUI() {
    const dot = $('autoScanDot');
    const txt = $('autoScanTimerText');
    const btn = $('btnToggleAutoScan');
    if (!txt) return;
    if (state.autoScanEnabled) {
      dot.classList.remove('paused');
      btn.classList.add('active');
      btn.textContent = '开';
      txt.textContent = state.autoScanBusy
        ? '自动扫描中...'
        : `自动扫描: ${formatMMSS(state.countdownSec)}`;
    } else {
      dot.classList.add('paused');
      btn.classList.remove('active');
      btn.textContent = '停';
      txt.textContent = '自动扫描: 已暂停';
    }
  }

  function startAutoScanTicker() {
    setInterval(() => {
      if (state.staticMode || !state.autoScanEnabled || state.autoScanBusy) return;
      state.countdownSec -= 1;
      if (state.countdownSec <= 0) {
        triggerScan({ silentAuto: true });
      } else {
        updateCountdownUI();
      }
    }, 1000);
  }

  async function detectStaticMode() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const res = await fetch('./api/health', {
        signal: controller.signal,
        cache: 'no-store'
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) return false;
      }
    } catch (_) {
      clearTimeout(timer);
    }
    return true;
  }

  function rebuildTicketsClientSide(scoresStore) {
    const gate = (scoresStore && scoresStore.gateThreshold) || 90;
    const tickets = [];
    for (const [, rec] of Object.entries((scoresStore && scoresStore.scores) || {})) {
      if (rec.score < gate) {
        const targetAgent = rec.agent || rec.stage || 'MOD';
        tickets.push({
          ticketId: `REV-${rec.assetId}-R${rec.round ?? 0}`,
          project: 'WineClub_V1',
          status: 'OPEN',
          gateDecision: 'REVISION_REQUIRED',
          targetAgent,
          stage: rec.stage || targetAgent,
          assetId: rec.assetId,
          assetName: rec.assetName || rec.assetId,
          reviewedRound: rec.round ?? 0,
          nextRequiredRound: typeof rec.round === 'number' ? rec.round + 1 : 6,
          userScore: rec.score,
          gateThreshold: gate,
          scoreGap: Math.max(0, gate - rec.score),
          mediaPath: rec.mediaPath || '',
          defectTags: rec.tags || [],
          feedback: rec.notes || '未达到 90 分门禁，请按审片批注进行针对性返工优化。',
          dispatchPrompt: `你是 ${targetAgent}，客户对资产 [${rec.assetName || rec.assetId}]（Round ${rec.round ?? 0}）的审片打分为 ${rec.score}/100（未达 ${gate} 分门禁）。问题标签：${(rec.tags || []).join('、') || '综合质量提升'}。修改意见：${rec.notes || '请参照主参考图与评分标准全面优化。'}`,
          updatedAt: rec.updatedAt
        });
      }
    }
    tickets.sort((a, b) => a.userScore - b.userScore);
    return {
      schemaVersion: '1.0.0',
      project: 'WineClub_V1',
      gateThreshold: gate,
      updatedAt: new Date().toISOString(),
      openCount: tickets.length,
      tickets
    };
  }

  function loadClientLocalScoresOverlay() {
    try {
      const raw = localStorage.getItem(CLIENT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.scores && typeof parsed.scores === 'object') {
        if (!state.scoresStore.scores) state.scoresStore.scores = {};
        for (const [id, rec] of Object.entries(parsed.scores)) {
          state.scoresStore.scores[id] = rec;
          state.clientModifiedIds.add(id);
        }
        state.ticketsStore = rebuildTicketsClientSide(state.scoresStore);
      }
    } catch (_) {}
  }

  function persistClientLocalScore(assetId, record) {
    try {
      let existing = { updatedAt: new Date().toISOString(), scores: {} };
      const raw = localStorage.getItem(CLIENT_STORAGE_KEY);
      if (raw) existing = JSON.parse(raw) || existing;
      if (!existing.scores) existing.scores = {};
      existing.scores[assetId] = record;
      existing.updatedAt = new Date().toISOString();
      localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(existing));
    } catch (_) {}
  }

  function exportClientFeedbackJson() {
    const clientEdits = {};
    for (const id of state.clientModifiedIds) {
      if (state.scoresStore.scores && state.scoresStore.scores[id]) {
        clientEdits[id] = state.scoresStore.scores[id];
      }
    }
    downloadJson('WineClub_V1_client_review_feedback.json', {
      exportedAt: new Date().toISOString(),
      mode: state.staticMode ? 'GitHub_Pages_Client_Preview' : 'Local_Review_Suite',
      project: 'WineClub_V1',
      clientEditedCount: Object.keys(clientEdits).length,
      clientEditedScores: clientEdits,
      allScores: state.scoresStore,
      openRevisionTickets: state.ticketsStore
    });
    showToast('已导出客户评审意见 JSON，可直接发回制作团队', 'success');
  }

  function applyRuntimeModeUI() {
    if (state.staticMode) {
      $('staticModeBadge')?.classList.remove('hidden');
      $('btnExportClientFeedback')?.classList.remove('hidden');
      $('autoScanPill')?.classList.add('hidden');
      $('btnScan')?.classList.add('hidden');
      $('btnNasSync')?.classList.add('hidden');
      const saveBtn = $('btnSaveScore');
      if (saveBtn) saveBtn.textContent = '保存评审意见 (浏览器本地缓存)';
      const dot = $('serverStatusDot');
      if (dot) {
        dot.style.background = '#c8a96e';
        dot.title = 'GitHub Pages 静态预览模式';
      }
    }
  }

  async function fetchAllData() {
    try {
      state.staticMode = await detectStaticMode();
      applyRuntimeModeUI();

      if (state.staticMode) {
        const [mRes, sRes, tRes] = await Promise.all([
          fetch('./data/manifest.json', { cache: 'no-cache' }),
          fetch('./data/scores.json', { cache: 'no-cache' }).catch(() => null),
          fetch('./data/revision_tickets.json', { cache: 'no-cache' }).catch(() => null)
        ]);
        state.manifest = await mRes.json();
        if (sRes && sRes.ok) {
          state.scoresStore = await sRes.json();
        }
        if (tRes && tRes.ok) {
          state.ticketsStore = await tRes.json();
        } else {
          state.ticketsStore = rebuildTicketsClientSide(state.scoresStore);
        }
        loadClientLocalScoresOverlay();
        renderAll();
      } else {
        const [mRes, sRes, tRes, stRes] = await Promise.all([
          fetch('./api/manifest'),
          fetch('./api/scores'),
          fetch('./api/tickets'),
          fetch('./api/scan-status')
        ]);
        state.manifest = await mRes.json();
        state.scoresStore = await sRes.json();
        state.ticketsStore = await tRes.json();
        state.scanStatus = await stRes.json();
        syncCountdownFromServer(state.scanStatus);
        renderAll();
      }
    } catch (err) {
      showToast('加载审片数据失败: ' + err.message, 'error');
    }
  }

  async function triggerScan({ silentAuto = false } = {}) {
    if (state.staticMode || state.autoScanBusy) return;
    state.autoScanBusy = true;
    updateCountdownUI();
    const spinner = $('scanSpinner');
    spinner.classList.add('spinning');

    const prevRoundCount = getAssets().reduce((s, a) => s + (a.rounds || []).length, 0);
    const prevUnread = getTotalUnreadCount();

    try {
      const url = silentAuto ? './api/scan?trigger=auto' : './api/scan';
      const [scanRes, sRes, tRes] = await Promise.all([
        fetch(url, { method: 'POST' }),
        fetch('./api/scores'),
        fetch('./api/tickets')
      ]);
      const data = await scanRes.json();
      if (!data.ok) throw new Error(data.error || '扫描失败');
      state.manifest = data.manifest;
      state.scanStatus = data.scanStatus || state.scanStatus;
      state.scoresStore = await sRes.json();
      state.ticketsStore = await tRes.json();
      state.countdownSec = AUTO_SCAN_SECONDS;

      renderAll();

      const s = data.stats || {};
      const newRoundCount = getAssets().reduce((sum, a) => sum + (a.rounds || []).length, 0);
      const newUnread = getTotalUnreadCount();
      const hasNew =
        (s.addedMedia || 0) > 0 ||
        (s.addedModels || 0) > 0 ||
        newRoundCount > prevRoundCount ||
        newUnread > prevUnread;

      if (silentAuto) {
        if (hasNew) {
          showUpdateBanner(
            `定时扫描完成 (${new Date().toLocaleTimeString('zh-CN')})：发现新更新（新增 ${s.addedMedia || 0} 媒体 / ${s.addedModels || 0} 模型），当前共 ${newUnread} 项待审片打分。`
          );
        }
      } else {
        showToast(
          `扫描完成：检查 ${s.scannedFiles || 0} 文件，新增 ${s.addedMedia || 0} 媒体，关联 ${s.totalModelsLinked || 0} 个 3D 模型`,
          'success'
        );
      }
    } catch (err) {
      if (!silentAuto) showToast('目录扫描出错: ' + err.message, 'error');
    } finally {
      state.autoScanBusy = false;
      spinner.classList.remove('spinning');
      updateCountdownUI();
    }
  }

  async function triggerNasSync() {
    if (state.staticMode) return;
    const btn = $('btnNasSync');
    if (btn) btn.disabled = true;
    try {
      const res = await fetch('./api/nas-sync', { method: 'POST' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || '同步启动失败');
      state.scanStatus = data.scanStatus || state.scanStatus;
      showToast(data.message || '已触发同步至 NAS', 'success');
      renderOverview();
      // Poll status once after 4s to refresh result
      setTimeout(async () => {
        try {
          const st = await (await fetch('./api/scan-status')).json();
          state.scanStatus = st;
          if (state.activeTab === 'OVERVIEW') renderOverview();
        } catch (_) {}
      }, 4000);
    } catch (err) {
      showToast('NAS 同步失败: ' + err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function getAssets() {
    return (state.manifest && state.manifest.assets) || [];
  }

  function getGateThreshold() {
    return (state.scoresStore && state.scoresStore.gateThreshold) || 90;
  }

  function getAssetScore(assetId) {
    return (state.scoresStore.scores && state.scoresStore.scores[assetId]) || null;
  }

  function getSelectedAsset() {
    return getAssets().find((a) => a.id === state.selectedAssetId) || null;
  }

  function getSelectedRound(asset) {
    if (!asset || !Array.isArray(asset.rounds) || asset.rounds.length === 0) return null;
    const idx = Math.max(0, Math.min(state.selectedRoundIdx, asset.rounds.length - 1));
    return asset.rounds[idx];
  }

  // =========================================================
  // RENDERING: TOP BADGES (TOTAL + RED UNREAD BADGES)
  // =========================================================
  function renderBadges() {
    const assets = getAssets();
    $('badge-OVERVIEW').textContent = assets.length;
    for (const st of STAGES) {
      const cnt = assets.filter((a) => a.stage === st).length;
      const el = $(`badge-${st}`);
      if (el) el.textContent = cnt;

      const unread = getStageUnreadTotal(st);
      const uEl = $(`unread-${st}`);
      if (uEl) {
        if (unread > 0) {
          uEl.textContent = unread > 99 ? '99+' : String(unread);
          uEl.classList.remove('hidden');
          uEl.title = `${STAGE_NAMES[st]} 有 ${unread} 项待打分新更新`;
        } else {
          uEl.classList.add('hidden');
        }
      }
    }

    const pmCount = ((state.manifest && state.manifest.pmDocs) || []).length;
    $('badge-PM').textContent = pmCount;

    const openTickets = (state.ticketsStore.tickets || []).length;
    $('openTicketsBadge').textContent = openTickets;
  }

  // =========================================================
  // RENDERING: OVERVIEW DASHBOARD
  // =========================================================
  function renderOverview() {
    const assets = getAssets();
    const gate = getGateThreshold();
    let approved = 0;
    let revision = 0;
    let unreviewed = 0;
    let totalRounds = 0;
    let models3dCount = 0;

    for (const a of assets) {
      totalRounds += (a.rounds || []).length;
      if (a.modelPath) models3dCount++;
      const sc = getAssetScore(a.id);
      if (!sc) unreviewed++;
      else if (sc.score >= gate) approved++;
      else revision++;
    }
    const totalUnread = getTotalUnreadCount();

    $('kpiGrid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">已收录资产 / 3D 模型</div>
        <div class="kpi-value">${assets.length} <span style="font-size:14px;color:var(--accent)">/ ${models3dCount} 3D</span></div>
        <div class="kpi-sub">总审片轮次产出 ${totalRounds} 轮</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">待打分新更新 (红标提醒)</div>
        <div class="kpi-value" style="color:${totalUnread ? '#f43f5e' : 'var(--green)'}">${totalUnread}</div>
        <div class="kpi-sub">${totalUnread ? '打分保存后红标即刻清零' : '所有最新轮次均已审片打分 ✓'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">已通过门禁 (≥ ${gate} 分)</div>
        <div class="kpi-value" style="color:var(--green)">${approved}</div>
        <div class="kpi-sub">通过率 ${assets.length ? Math.round((approved / assets.length) * 100) : 0}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">需返工优化 (&lt; ${gate} 分)</div>
        <div class="kpi-value" style="color:var(--red)">${revision}</div>
        <div class="kpi-sub">已生成可执行返工工单</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">从未打分资产</div>
        <div class="kpi-value" style="color:var(--text-secondary)">${unreviewed}</div>
        <div class="kpi-sub">进入对应环节 Tab 进行打分</div>
      </div>
    `;

    // Stage Matrix
    $('stageMatrix').innerHTML = STAGES.map((st) => {
      const list = assets.filter((a) => a.stage === st);
      const stUnread = getStageUnreadTotal(st);
      const stApproved = list.filter((a) => {
        const sc = getAssetScore(a.id);
        return sc && sc.score >= gate;
      }).length;
      const stRev = list.filter((a) => {
        const sc = getAssetScore(a.id);
        return sc && sc.score < gate;
      }).length;
      const pct = list.length ? Math.round((stApproved / list.length) * 100) : 0;
      return `
        <div class="stage-card" data-jump-stage="${st}" style="position:relative;">
          ${stUnread > 0 ? `<span class="asset-unread-badge" title="${stUnread} 项待打分更新">${stUnread}</span>` : ''}
          <div class="stage-card-top">
            <span class="stage-card-name">${STAGE_NAMES[st]}</span>
            <span class="stage-card-count">${list.length} 项</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <div class="stage-card-meta">
            <span style="color:var(--green)">通过 ${stApproved}</span>
            <span style="color:${stRev ? 'var(--red)' : 'var(--text-muted)'}">返工 ${stRev}</span>
            <span>待更新 ${stUnread}</span>
          </div>
        </div>
      `;
    }).join('');

    $('stageMatrix').querySelectorAll('[data-jump-stage]').forEach((card) => {
      card.addEventListener('click', () => switchTab(card.dataset.jumpStage));
    });

    // Master Reference Card
    const ref = state.manifest && state.manifest.masterReference;
    if (ref && ref.path) {
      $('masterRefPreview').innerHTML = `<img src="${mediaUrl(ref.path)}" alt="Master Reference" />`;
      $('masterRefPreview').onclick = () => {
        const masterAsset = assets.find((a) => a.id === 'CPT_MASTER_REF');
        if (masterAsset) {
          switchTab('CPT');
          selectAsset(masterAsset.id);
          openLightbox();
        }
      };
      const dimText = ref.width && ref.height ? `${ref.width} × ${ref.height} px` : '原图加载中';
      $('masterRefMeta').innerHTML = `
        <div><strong>${esc(ref.title)}</strong></div>
        <div class="hint">${esc(ref.path)} · ${dimText} · ${formatBytes(ref.fileSize)}</div>
        <div>${esc(ref.notes || '')}</div>
      `;
    }

    // LAN & NAS Collaboration Box (or Client Preview Feedback Card in Static Mode)
    if (state.staticMode) {
      const titleEl = $('lanNasCardTitle');
      if (titleEl) titleEl.textContent = '客户在线审片 & 意见回传';
      const editedCnt = state.clientModifiedIds.size;
      $('lanNasBox').innerHTML = `
        <div class="lan-url-row">
          <div>
            <div class="hint">当前模式</div>
            <div class="lan-url-code">GitHub Pages 静态在线预览 (零外网依赖 3D 实时检视)</div>
          </div>
        </div>
        <div class="hint">您可以在各栏目下查看高清概念图、全轮次对比与 15 件实时 Three.js 3D 模型（灰模 / 带网格灰模 / 材质 3 模式），在右侧打分与填写批注（自动缓存于本机浏览器，当前已新增/修改 <strong>${editedCnt}</strong> 项）。</div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button class="btn btn-sm btn-primary" id="btnOverviewExportClient">导出客户评审意见 JSON</button>
          <button class="btn btn-sm btn-ghost" id="btnResetClientLocal">重置本地试评缓存</button>
        </div>
      `;
      $('btnOverviewExportClient')?.addEventListener('click', exportClientFeedbackJson);
      $('btnResetClientLocal')?.addEventListener('click', () => {
        try { localStorage.removeItem(CLIENT_STORAGE_KEY); } catch (_) {}
        state.clientModifiedIds.clear();
        fetchAllData();
        showToast('已恢复为发布快照的原始评分数据');
      });
    } else {
      const stInfo = state.scanStatus || {};
      const lanUrls = stInfo.lanUrls || [];
      const primaryLan = lanUrls[0] || window.location.origin;
      const nasPath = stInfo.nasPath || 'Z:\\Work\\Majc\\AI\\3D_ENV_TEST';
      const syncNote = stInfo.nasSyncRunning
        ? '同步进行中...'
        : stInfo.lastNasSyncAt
        ? `${stInfo.lastNasSyncOk ? '✓' : '⚠'} ${stInfo.lastNasSyncMsg} (${new Date(stInfo.lastNasSyncAt).toLocaleTimeString('zh-CN')})`
        : '点击右上角按钮可一键增量同步全项目成果至 NAS';

      $('lanNasBox').innerHTML = `
        <div class="lan-url-row">
          <div>
            <div class="hint">局域网同事实时访问地址</div>
            <div class="lan-url-code">${esc(primaryLan)}</div>
          </div>
          <button class="btn btn-sm btn-ghost" id="btnCopyLanUrl">复制链接</button>
        </div>
        <div class="lan-url-row">
          <div style="min-width:0;">
            <div class="hint">NAS 共享归档目录</div>
            <div class="lan-url-code" title="${esc(nasPath)}">${esc(nasPath)}</div>
          </div>
          <button class="btn btn-sm btn-ghost" id="btnCopyNasPath">复制路径</button>
        </div>
        <div class="hint">${esc(syncNote)}</div>
      `;
      const copyLanBtn = $('btnCopyLanUrl');
      if (copyLanBtn) {
        copyLanBtn.onclick = () => copyText(primaryLan, '已复制局域网访问地址');
      }
      const copyNasBtn = $('btnCopyNasPath');
      if (copyNasBtn) {
        copyNasBtn.onclick = () => copyText(nasPath, '已复制 NAS 目录路径');
      }
    }

    // Overview Revision Tickets
    const tickets = (state.ticketsStore && state.ticketsStore.tickets) || [];
    if (!tickets.length) {
      $('overviewTicketsList').innerHTML = `<div class="hint" style="padding:14px 4px;">当前没有待返工工单。当任意资产用户打分 &lt; ${gate} 分时，将自动出现在此处并可一键复制指令派发给对应 Agent。</div>`;
    } else {
      $('overviewTicketsList').innerHTML = tickets
        .map(
          (tk, idx) => `
          <div class="ticket-item">
            <div class="ticket-top">
              <div class="ticket-title">
                <span class="stage-pill">${esc(tk.targetAgent)}</span>
                <span>${esc(tk.assetName)} (Round ${tk.reviewedRound})</span>
              </div>
              <span class="status-dot-pill pill-revision">${tk.userScore} / 100 (差 ${tk.scoreGap} 分)</span>
            </div>
            <div class="ticket-feedback">${esc(tk.feedback)}</div>
            <div class="ticket-actions">
              <button class="btn btn-sm btn-ghost" data-jump-ticket="${esc(tk.assetId)}" data-jump-stage="${esc(tk.stage)}">前往审片</button>
              <button class="btn btn-sm btn-danger" data-copy-ticket="${idx}">复制返工 JSON</button>
              <button class="btn btn-sm btn-ghost" data-copy-prompt="${idx}">复制 Agent 派发词</button>
            </div>
          </div>
        `
        )
        .join('');

      $('overviewTicketsList').querySelectorAll('[data-jump-ticket]').forEach((btn) => {
        btn.addEventListener('click', () => {
          switchTab(btn.dataset.jumpStage);
          selectAsset(btn.dataset.jumpTicket);
        });
      });
      $('overviewTicketsList').querySelectorAll('[data-copy-ticket]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tk = tickets[Number(btn.dataset.copyTicket)];
          copyText(JSON.stringify(tk, null, 2), `已复制 ${tk.ticketId} 返工 JSON`);
        });
      });
      $('overviewTicketsList').querySelectorAll('[data-copy-prompt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tk = tickets[Number(btn.dataset.copyPrompt)];
          copyText(tk.dispatchPrompt, `已复制 ${tk.targetAgent} 派发指令`);
        });
      });
    }

    // Scan stats
    const st = (state.manifest && state.manifest.lastScanStats) || {};
    $('lastScanTime').textContent = state.manifest?.updatedAt
      ? new Date(state.manifest.updatedAt).toLocaleString('zh-CN')
      : '--';
    $('scanStatsBox').innerHTML = `
      <div class="scan-stat"><div class="scan-stat-label">已扫描文件数</div><div class="scan-stat-val">${st.scannedFiles ?? '--'}</div></div>
      <div class="scan-stat"><div class="scan-stat-label">关联 Web3D 模型</div><div class="scan-stat-val" style="color:var(--accent)">${st.totalModelsLinked ?? models3dCount}</div></div>
      <div class="scan-stat"><div class="scan-stat-label">定时刷新周期</div><div class="scan-stat-val">10 min</div></div>
      <div class="scan-stat"><div class="scan-stat-label">PM 参考文档</div><div class="scan-stat-val">${st.pmDocsCount ?? 0}</div></div>
    `;
  }

  // =========================================================
  // RENDERING: STAGE ASSET LIST (WITH UNREAD RED BADGES + 3D TAG)
  // =========================================================
  function getFilteredStageAssets() {
    const stage = state.activeTab;
    const query = ($('assetSearch').value || '').trim().toLowerCase();
    const cat = $('categoryFilter').value || 'ALL';
    const status = $('statusFilter').value || 'ALL';
    const gate = getGateThreshold();

    return getAssets().filter((a) => {
      if (a.stage !== stage) return false;
      if (cat !== 'ALL' && (a.category || '默认') !== cat) return false;
      if (query) {
        const hay = `${a.name} ${a.id} ${a.category || ''} ${a.description || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (status !== 'ALL') {
        const sc = getAssetScore(a.id);
        if (status === 'UNREAD' && getAssetUnreadCount(a) === 0) return false;
        if (status === 'UNREVIEWED' && sc) return false;
        if (status === 'APPROVED' && (!sc || sc.score < gate)) return false;
        if (status === 'REVISION_REQUIRED' && (!sc || sc.score >= gate)) return false;
      }
      return true;
    });
  }

  function populateCategoryFilter() {
    const stageAssets = getAssets().filter((a) => a.stage === state.activeTab);
    const cats = [...new Set(stageAssets.map((a) => a.category || '默认'))];
    const sel = $('categoryFilter');
    const prev = sel.value;
    sel.innerHTML =
      `<option value="ALL">全部分类 (${stageAssets.length})</option>` +
      cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (cats.includes(prev)) sel.value = prev;
  }

  function renderAssetList() {
    const list = getFilteredStageAssets();
    const gate = getGateThreshold();
    const container = $('assetList');

    if (!list.length) {
      container.innerHTML = `<div class="hint" style="padding:18px;text-align:center;">暂无符合条件的资产<br/>可点击「刷新扫描」同步新产出</div>`;
      if (!list.some((a) => a.id === state.selectedAssetId)) {
        state.selectedAssetId = null;
        renderViewer();
        renderInspector();
      }
      return;
    }

    if (!list.some((a) => a.id === state.selectedAssetId)) {
      state.selectedAssetId = list[0].id;
      state.selectedRoundIdx = Math.max(0, (list[0].rounds || []).length - 1);
    }

    container.innerHTML = list
      .map((a) => {
        const rounds = a.rounds || [];
        const latest = rounds[rounds.length - 1];
        const sc = getAssetScore(a.id);
        const unread = getAssetUnreadCount(a);

        let badgeHtml = `<span class="status-dot-pill pill-pending">待打分</span>`;
        if (sc) {
          badgeHtml =
            sc.score >= gate
              ? `<span class="status-dot-pill pill-approved">${sc.score} ✓</span>`
              : `<span class="status-dot-pill pill-revision">${sc.score} 返工</span>`;
        }
        const thumbHtml =
          latest && latest.mediaType === 'video'
            ? `<span class="video-badge-mini">MP4</span>`
            : latest && latest.path
            ? `<img src="${mediaUrl(latest.path)}" loading="lazy" alt="" />`
            : `<span class="hint">--</span>`;

        const tag3d = a.modelPath ? `<span class="badge-3d-mini" title="支持 3D 实时交互检视">3D</span>` : '';
        const unreadHtml =
          unread > 0
            ? `<span class="asset-unread-badge" title="有 ${unread} 个新轮次待打分">${unread}</span>`
            : '';

        return `
          <div class="asset-item ${a.id === state.selectedAssetId ? 'active' : ''}" data-asset-id="${esc(a.id)}">
            ${unreadHtml}
            <div class="asset-thumb">${thumbHtml}${tag3d}</div>
            <div class="asset-meta">
              <div class="asset-name" title="${esc(a.name)}">${esc(a.name)}</div>
              <div class="asset-sub">
                <span>${rounds.length} 轮 · ${esc(a.category || a.stage)}</span>
                ${badgeHtml}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.asset-item').forEach((el) => {
      el.addEventListener('click', () => selectAsset(el.dataset.assetId));
    });
  }

  function selectAsset(assetId) {
    state.selectedAssetId = assetId;
    const asset = getSelectedAsset();
    state.selectedRoundIdx = asset && asset.rounds ? Math.max(0, asset.rounds.length - 1) : 0;
    // If asset has no 3D model while in 3D mode, gracefully return to single 2D view
    if (state.viewMode === 'model3d' && !(asset && asset.modelPath)) {
      state.viewMode = 'single';
    }
    resetZoomPan();
    renderAssetList();
    renderViewer();
    renderInspector();
  }

  // =========================================================
  // RENDERING: CENTER DARKROOM VIEWER + THREE.JS 3D INSPECTOR
  // =========================================================
  function getCompareOptions(asset, roundIdx) {
    const opts = [];
    const masterPath = state.manifest?.masterReference?.path;
    if (masterPath) {
      opts.push({
        value: 'MASTER_REF',
        label: '主参考图 (BATCH-0014-S06)',
        path: masterPath
      });
    }
    if (asset?.referencePath && asset.referencePath !== masterPath) {
      opts.push({
        value: 'ASSET_REF',
        label: '资产专属概念参考图',
        path: asset.referencePath
      });
    }
    if (asset && Array.isArray(asset.rounds)) {
      if (roundIdx > 0 && asset.rounds[roundIdx - 1]?.mediaType !== 'video') {
        const prev = asset.rounds[roundIdx - 1];
        opts.push({
          value: 'PREV_ROUND',
          label: `上一轮 (${prev.label || 'Round ' + prev.round})`,
          path: prev.path
        });
      }
      asset.rounds.forEach((r, idx) => {
        if (idx !== roundIdx && r.mediaType !== 'video') {
          opts.push({
            value: `ROUND:${idx}`,
            label: `${r.label || 'Round ' + r.round} (${r.title || ''})`,
            path: r.path
          });
        }
      });
    }
    return opts;
  }

  function resolveCompareMedia(asset, roundIdx) {
    const opts = getCompareOptions(asset, roundIdx);
    if (!opts.length) return { label: '无基准图', path: '' };
    const found = opts.find((o) => o.value === state.compareSource);
    return found || opts[0];
  }

  function applyZoomPan() {
    const img = $('singleImg');
    const wrap = $('mediaSingle');
    if (!img) return;
    if (state.nativeZoom) {
      wrap.classList.add('native-mode');
      img.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
      $('zoomReadout').textContent = `${Math.round(state.zoom * 100)}%`;
    } else {
      wrap.classList.remove('native-mode');
      img.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
      $('zoomReadout').textContent = state.zoom === 1 ? '适应' : `${Math.round(state.zoom * 100)}%`;
    }
  }

  function resetZoomPan() {
    state.zoom = 1;
    state.nativeZoom = false;
    state.panX = 0;
    state.panY = 0;
    applyZoomPan();
  }

  function updateCurtainUI(stageEl, wrapEl, dividerEl, pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    state.curtainPos = clamped;
    wrapEl.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    dividerEl.style.left = `${clamped}%`;
  }

  function mount3DForAsset(asset) {
    const v3d = window.WineClub3DViewer;
    if (!v3d) {
      $('viewer3dStats').textContent = 'Three.js 3D 引擎初始化中，请稍候...';
      window.addEventListener(
        'wineclub-3d-ready',
        () => {
          if (state.viewMode === 'model3d' && getSelectedAsset()?.id === asset.id) {
            mount3DForAsset(asset);
          }
        },
        { once: true }
      );
      return;
    }

    v3d.init($('viewer3dCanvas'));
    v3d.setBackground(state.darkroomBg);
    v3d.setAutoRotate(state.autoRotate3d);
    v3d.setShowGrid(state.showGrid3d);
    v3d.applyDisplayMode(state.mode3d);
    v3d.setActive(true);

    const loaderEl = $('viewer3dLoader');
    const loaderText = $('viewer3dLoaderText');
    const loaderFill = $('viewer3dLoaderFill');
    loaderEl.classList.remove('hidden');
    loaderText.textContent = `正在加载 ${asset.modelPath.split('/').pop()} ...`;
    loaderFill.style.width = '12%';

    const url = mediaUrl(asset.modelPath);
    v3d.loadModel(url, {
      onProgress: (pct, loaded, total) => {
        if (pct !== null) {
          loaderFill.style.width = `${Math.max(10, pct)}%`;
          loaderText.textContent = `加载 3D 模型 ${pct}% (${formatBytes(loaded)} / ${formatBytes(total)})`;
        } else {
          loaderText.textContent = `正在解析 Draco 几何 (${formatBytes(loaded)})...`;
        }
      },
      onLoaded: (stats) => {
        loaderEl.classList.add('hidden');
        const dim = stats.dimensions
          ? `${stats.dimensions.x}×${stats.dimensions.y}×${stats.dimensions.z}m`
          : '';
        $('viewer3dStats').textContent = `顶点 ${(stats.verts || 0).toLocaleString()} · 三角面 ${(stats.tris || 0).toLocaleString()} · 材质 ${stats.materials || 0} · ${formatBytes(asset.modelSizeBytes)}${dim ? ' · ' + dim : ''}`;
        $('curResolutionChip').textContent = `3D GLB · ${(stats.tris || 0).toLocaleString()} Tris`;
        $('curFileSizeChip').textContent = formatBytes(asset.modelSizeBytes);
        $('curPathChip').textContent = asset.modelPath;
      },
      onError: (err) => {
        loaderEl.classList.add('hidden');
        $('viewer3dStats').textContent = `3D 模型加载失败: ${err?.message || err}`;
        showToast('3D 模型加载失败: ' + (err?.message || '未知错误'), 'error');
      }
    });
  }

  function renderViewer() {
    const asset = getSelectedAsset();
    const round = getSelectedRound(asset);
    const viewport = $('canvasViewport');
    viewport.style.background = state.darkroomBg;

    // Hide all media containers first
    $('emptyCanvas').classList.add('hidden');
    $('mediaSingle').classList.add('hidden');
    $('mediaCurtain').classList.add('hidden');
    $('mediaSide').classList.add('hidden');
    $('media3D').classList.add('hidden');
    $('mediaVideo').classList.add('hidden');

    // Pause 3D render loop if not in model3d mode
    if (window.WineClub3DViewer && (state.viewMode !== 'model3d' || !STAGES.includes(state.activeTab))) {
      window.WineClub3DViewer.setActive(false);
    }

    // Stop video if playing when switching away
    const vid = $('reviewVideo');
    if (vid && !vid.paused) vid.pause();

    if (!asset || !round) {
      $('curStagePill').textContent = state.activeTab;
      $('curAssetTitle').textContent = '暂无可审片资产';
      $('curResolutionChip').textContent = '-- × --';
      $('curFileSizeChip').textContent = '--';
      $('curPathChip').textContent = '--';
      $('btnMode3D').classList.add('hidden');
      $('emptyCanvas').classList.remove('hidden');
      $('roundPills').innerHTML = '';
      return;
    }

    const has3D = Boolean(asset.modelPath);
    $('btnMode3D').classList.toggle('hidden', !has3D);
    if (!has3D && state.viewMode === 'model3d') {
      state.viewMode = 'single';
    }

    // Sync viewMode buttons highlight
    document.querySelectorAll('#viewModeGroup [data-mode]').forEach((b) =>
      b.classList.toggle('active', b.dataset.mode === state.viewMode)
    );

    $('curStagePill').textContent = asset.stage;
    $('curAssetTitle').textContent =
      state.viewMode === 'model3d'
        ? `${asset.name} — 实时 3D 交互检视`
        : `${asset.name} — ${round.label || 'Round ' + round.round}`;
    $('curResolutionChip').textContent =
      round.width && round.height
        ? `${round.width} × ${round.height} px`
        : round.mediaType === 'video'
        ? '1080p Video'
        : '读取分辨率...';
    $('curFileSizeChip').textContent = formatBytes(round.fileSize);
    $('curPathChip').textContent = round.path || '--';
    $('curPathChip').title = round.path || '';

    // Populate compare dropdown
    const cmpOpts = getCompareOptions(asset, state.selectedRoundIdx);
    const cmpSel = $('compareTargetSelect');
    cmpSel.innerHTML = cmpOpts
      .map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`)
      .join('');
    if (cmpOpts.some((o) => o.value === state.compareSource)) {
      cmpSel.value = state.compareSource;
    } else if (cmpOpts[0]) {
      state.compareSource = cmpOpts[0].value;
      cmpSel.value = cmpOpts[0].value;
    }

    const isVideo = round.mediaType === 'video' && state.viewMode !== 'model3d';
    const is3D = state.viewMode === 'model3d' && has3D;
    $('viewModeGroup').style.display = round.mediaType === 'video' && !has3D ? 'none' : 'flex';
    $('zoomControlsGroup').style.display = isVideo || is3D || state.viewMode !== 'single' ? 'none' : 'flex';
    $('compareTargetGroup').style.display = !isVideo && !is3D && state.viewMode !== 'single' ? 'flex' : 'none';

    const curUrl = mediaUrl(round.path);

    if (is3D) {
      $('media3D').classList.remove('hidden');
      mount3DForAsset(asset);
    } else if (isVideo) {
      $('mediaVideo').classList.remove('hidden');
      if (vid.getAttribute('src') !== curUrl) {
        vid.src = curUrl;
        vid.load();
      }
      vid.playbackRate = Number($('videoSpeedSelect').value || 1);
    } else if (state.viewMode === 'single') {
      $('mediaSingle').classList.remove('hidden');
      const img = $('singleImg');
      img.onload = () => {
        if (!round.width && img.naturalWidth) {
          $('curResolutionChip').textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
        }
      };
      img.src = curUrl;
      applyZoomPan();
    } else if (state.viewMode === 'curtain') {
      $('mediaCurtain').classList.remove('hidden');
      const cmp = resolveCompareMedia(asset, state.selectedRoundIdx);
      const afterImg = $('curtainAfterImg');
      const beforeImg = $('curtainBeforeImg');
      afterImg.src = curUrl;
      beforeImg.src = cmp.path ? mediaUrl(cmp.path) : curUrl;
      $('curtainLeftLabel').textContent = `BEFORE · ${cmp.label}`;
      $('curtainRightLabel').textContent = `AFTER · ${round.label || 'Round ' + round.round}`;
      updateCurtainUI($('curtainStage'), $('curtainBeforeWrap'), $('curtainDivider'), state.curtainPos);
    } else if (state.viewMode === 'side') {
      $('mediaSide').classList.remove('hidden');
      const cmp = resolveCompareMedia(asset, state.selectedRoundIdx);
      $('sideLeftImg').src = cmp.path ? mediaUrl(cmp.path) : curUrl;
      $('sideRightImg').src = curUrl;
      $('sideLeftLabel').textContent = `对比基准 · ${cmp.label}`;
      $('sideRightLabel').textContent = `当前审片 · ${round.label || 'Round ' + round.round} (${round.width || '?'}×${round.height || '?'})`;
    }

    renderRoundTimeline(asset);
  }

  function renderRoundTimeline(asset) {
    const rounds = asset.rounds || [];
    const container = $('roundPills');
    container.innerHTML = rounds
      .map((r, idx) => {
        const isActive = idx === state.selectedRoundIdx;
        const isPostReject = r.round >= 6;
        let deltaHtml = `<span class="hint">--</span>`;
        if (typeof r.improvementPct === 'number') {
          if (r.improvementPct >= 20) {
            deltaHtml = `<span class="delta-pass" title="已达 ≥20% 提升标准">▲ +${r.improvementPct}% ✓</span>`;
          } else if (r.improvementPct >= 0) {
            deltaHtml = `<span class="delta-warn" title="低于 20% 提升标准">▲ +${r.improvementPct}%</span>`;
          } else {
            deltaHtml = `<span class="delta-down">▼ ${r.improvementPct}%</span>`;
          }
        }
        const scoreStr = typeof r.cptScore === 'number' ? `CPT ${r.cptScore}` : r.mediaType === 'video' ? 'MP4' : 'IMG';
        return `
          <div class="round-pill ${isActive ? 'active' : ''}" data-round-idx="${idx}">
            <div class="round-pill-top">
              <span class="round-pill-label">${esc(r.label || 'Round ' + r.round)}</span>
              ${isPostReject ? `<span class="round-pill-rev">返工迭代</span>` : ''}
            </div>
            <div class="round-pill-bottom">
              <span>${scoreStr}</span>
              ${deltaHtml}
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.round-pill').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedRoundIdx = Number(el.dataset.roundIdx);
        // Clicking a specific 2D round switches smoothly back to 2D if currently in 3D
        if (state.viewMode === 'model3d') {
          state.viewMode = 'single';
        }
        resetZoomPan();
        renderViewer();
        renderInspector();
      });
    });
  }

  // =========================================================
  // RENDERING: RIGHT INSPECTOR (SCORING + RUBRIC CHART)
  // =========================================================
  function updateLiveGatePreview(scoreVal, asset, round) {
    const gate = getGateThreshold();
    const banner = $('gateBanner');
    const scoreNum = Number(scoreVal);
    banner.classList.remove('gate-approved', 'gate-revision', 'gate-pending');

    if (scoreNum >= gate) {
      banner.classList.add('gate-approved');
      $('gateStatusText').textContent = '已通过 (APPROVED)';
      $('gateScoreBig').textContent = `${scoreNum}`;
      $('gateStatusSub').textContent = `达到 ${gate} 分质量门禁，允许流入下一管线环节`;
      $('revisionCard').classList.add('hidden');
    } else {
      banner.classList.add('gate-revision');
      $('gateStatusText').textContent = '需返工优化 (REVISION REQUIRED)';
      $('gateScoreBig').textContent = `${scoreNum}`;
      $('gateStatusSub').textContent = `低于 ${gate} 分门禁（差 ${Math.max(0, gate - scoreNum)} 分），保存后自动写入返工工单`;

      if (asset && round) {
        const previewTicket = buildClientTicketPreview(asset, round, scoreNum);
        $('revTargetAgent').textContent = previewTicket.targetAgent;
        $('revisionJsonPreview').textContent = JSON.stringify(previewTicket, null, 2);
        $('revisionCard').classList.remove('hidden');
      }
    }
  }

  function buildClientTicketPreview(asset, round, scoreNum) {
    const gate = getGateThreshold();
    const targetAgent = asset.agent || asset.stage;
    const tags = [...state.selectedTags];
    const notes = ($('reviewNotes').value || '').trim();
    return {
      ticketId: `REV-${asset.id}-R${round.round}`,
      project: 'WineClub_V1',
      status: 'OPEN',
      targetAgent,
      stage: asset.stage,
      assetId: asset.id,
      assetName: asset.name,
      reviewedRound: round.round,
      nextRequiredRound: Math.max(round.round + 1, 6),
      userScore: scoreNum,
      gateThreshold: gate,
      scoreGap: Math.max(0, gate - scoreNum),
      mediaPath: round.path,
      defectTags: tags,
      feedback: notes || '未达到 90 分门禁，请参照主参考图与评分标准返工优化。',
      dispatchPrompt: `你是 ${targetAgent}，用户对资产 [${asset.name}]（Round ${round.round}）的审片打分为 ${scoreNum}/100（未达 ${gate} 分门禁）。问题标签：${tags.join('、') || '综合质量提升'}。修改意见：${notes || '请参照主参考图全面优化。'} 请执行返工迭代并输出新轮次审核图。`
    };
  }

  function renderInspector() {
    const asset = getSelectedAsset();
    const round = getSelectedRound(asset);

    if (!asset || !round) {
      $('gateBanner').className = 'gate-banner gate-pending';
      $('gateStatusText').textContent = '未选择资产';
      $('gateScoreBig').textContent = '--';
      $('revisionCard').classList.add('hidden');
      $('scoreHistoryList').innerHTML = '';
      $('scoreChartContainer').innerHTML = '';
      $('rubricList').innerHTML = '';
      $('changesBox').innerHTML = '';
      return;
    }

    const saved = getAssetScore(asset.id);
    const roundSnap = saved?.byRound?.[String(round.round)] || saved;
    const initialScore = roundSnap ? roundSnap.score : 90;
    $('scoreSlider').value = initialScore;
    $('scoreNumber').value = initialScore;
    $('reviewNotes').value = roundSnap?.notes || '';

    state.selectedTags = new Set(roundSnap?.tags || []);
    $('defectTags').querySelectorAll('.tag-toggle').forEach((btn) => {
      btn.classList.toggle('active', state.selectedTags.has(btn.dataset.tag));
    });

    if (saved) {
      updateLiveGatePreview(initialScore, asset, round);
    } else {
      $('gateBanner').className = 'gate-banner gate-pending';
      $('gateStatusText').textContent = '待审片打分';
      $('gateScoreBig').textContent = '--';
      $('gateStatusSub').textContent = '拖动滑块评分并点击下方「保存打分与门禁状态」';
      $('revisionCard').classList.add('hidden');
    }

    const hist = (saved && saved.history) || [];
    if (!hist.length) {
      $('scoreHistoryList').innerHTML = `<div class="hint">尚无历史评分记录</div>`;
    } else {
      $('scoreHistoryList').innerHTML = [...hist]
        .reverse()
        .slice(0, 6)
        .map((h) => {
          const pass = h.score >= getGateThreshold();
          return `
            <div class="history-item">
              <div class="history-top">
                <span>Round ${h.round}</span>
                <span style="color:${pass ? 'var(--green)' : 'var(--red)'}">${h.score} 分 (${pass ? '通过' : '返工'})</span>
              </div>
              <div class="hint">${esc(h.notes || '无批注')}</div>
              <div class="hint" style="font-size:10px;margin-top:2px;">${new Date(h.updatedAt).toLocaleString('zh-CN')}</div>
            </div>
          `;
        })
        .join('');
    }

    renderProgressionChart(asset);
    renderRubricDetails(asset, round);
  }

  function renderProgressionChart(asset) {
    const rounds = (asset.rounds || []).filter((r) => typeof r.cptScore === 'number');
    const box = $('scoreChartContainer');
    if (!rounds.length) {
      box.innerHTML = `<div class="hint" style="padding:18px 0;text-align:center;">该资产尚未写入 CPT 轮次分项得分<br/>(Agent 可在 manifest.json 写入 cptScore)</div>`;
      return;
    }

    const W = 290;
    const H = 132;
    const padL = 28;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xFor = (i) =>
      rounds.length === 1 ? padL + plotW / 2 : padL + (i / (rounds.length - 1)) * plotW;
    const yFor = (s) => padT + plotH - (Math.max(0, Math.min(100, s)) / 100) * plotH;

    const gateY = yFor(getGateThreshold());
    const points = rounds.map((r, i) => `${xFor(i).toFixed(1)},${yFor(r.cptScore).toFixed(1)}`).join(' ');

    const dots = rounds
      .map((r, i) => {
        const cx = xFor(i);
        const cy = yFor(r.cptScore);
        const fill =
          r.meets20PctRule === true
            ? '#34d399'
            : r.meets20PctRule === false
            ? '#fbbf24'
            : '#c8a96e';
        return `
          <circle cx="${cx}" cy="${cy}" r="4" fill="${fill}" stroke="#141416" stroke-width="1.5" />
          <text x="${cx}" y="${cy - 8}" fill="#ececef" font-size="9.5" text-anchor="middle" font-family="monospace">${r.cptScore}</text>
          <text x="${cx}" y="${H - 6}" fill="#a1a1aa" font-size="9.5" text-anchor="middle" font-family="monospace">R${r.round}</text>
        `;
      })
      .join('');

    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">
        <line x1="${padL}" y1="${yFor(0)}" x2="${W - padR}" y2="${yFor(0)}" stroke="#2c2c31" />
        <line x1="${padL}" y1="${yFor(50)}" x2="${W - padR}" y2="${yFor(50)}" stroke="#232327" stroke-dasharray="2 3" />
        <line x1="${padL}" y1="${gateY}" x2="${W - padR}" y2="${gateY}" stroke="#34d399" stroke-opacity="0.5" stroke-dasharray="4 3" />
        <text x="4" y="${gateY + 3}" fill="#34d399" font-size="8.5" font-family="monospace">90</text>
        <text x="4" y="${yFor(50) + 3}" fill="#71717a" font-size="8.5" font-family="monospace">50</text>
        <polyline fill="none" stroke="#c8a96e" stroke-width="2" points="${points}" />
        ${dots}
      </svg>
    `;
  }

  function renderRubricDetails(asset, round) {
    const rubric =
      (asset.rubric && asset.rubric.length
        ? asset.rubric
        : state.manifest?.stageDefaults?.[asset.stage]?.rubric) || [];
    const subScores = round.subScores || {};

    if (!rubric.length) {
      $('rubricList').innerHTML = `<div class="hint">暂无评分标准定义</div>`;
    } else {
      $('rubricList').innerHTML = rubric
        .map((item) => {
          const val = subScores[item.key];
          const pct = typeof val === 'number' ? Math.max(0, Math.min(100, val)) : 0;
          return `
            <div class="rubric-row">
              <div class="rubric-row-top">
                <span>${esc(item.name)} <span class="hint">(${item.weight}%)</span></span>
                <span style="font-family:var(--font-mono)">${typeof val === 'number' ? val : '--'}</span>
              </div>
              <div class="rubric-bar"><div class="rubric-bar-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        })
        .join('');
    }

    const changes = round.changes || [];
    const notes = round.notes || '';
    let html = '';
    if (changes.length) {
      html += `<ul>${changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`;
    }
    if (notes) {
      html += `<p style="margin:8px 0 0;color:var(--text-secondary)">${esc(notes)}</p>`;
    }
    if (!html) {
      html = `<div class="hint">本轮暂无修改要点说明。</div>`;
    }
    $('changesBox').innerHTML = html;
  }

  async function saveCurrentScore() {
    const asset = getSelectedAsset();
    const round = getSelectedRound(asset);
    if (!asset || !round) return;

    const score = Number($('scoreNumber').value);
    if (Number.isNaN(score) || score < 0 || score > 100) {
      showToast('请输入 0 - 100 之间的有效分数', 'error');
      return;
    }

    // If user is in 3D mode (viewing latest prop model), ensure we credit the asset's latest round so the red badge clears cleanly
    const targetRoundNum =
      state.viewMode === 'model3d'
        ? (getAssetLatestRound(asset) ?? round.round)
        : round.round;

    const payload = {
      assetId: asset.id,
      assetName: asset.name,
      stage: asset.stage,
      agent: asset.agent || asset.stage,
      round: targetRoundNum,
      mediaPath: round.path,
      score,
      tags: [...state.selectedTags],
      notes: ($('reviewNotes').value || '').trim()
    };

    if (state.staticMode) {
      const gate = getGateThreshold();
      const now = new Date().toISOString();
      const status = score >= gate ? 'APPROVED' : 'REVISION_REQUIRED';
      if (!state.scoresStore.scores) state.scoresStore.scores = {};
      const prev = state.scoresStore.scores[asset.id] || {};
      const history = Array.isArray(prev.history) ? [...prev.history] : [];
      const entry = {
        ...payload,
        score: Math.round(score * 10) / 10,
        status,
        gatePassed: score >= gate,
        reviewer: 'Client (Online)',
        updatedAt: now
      };
      history.push({
        round: entry.round,
        score: entry.score,
        status: entry.status,
        tags: entry.tags,
        notes: entry.notes,
        updatedAt: now
      });
      const byRound = { ...(prev.byRound || {}) };
      byRound[String(entry.round)] = {
        score: entry.score,
        status: entry.status,
        tags: entry.tags,
        notes: entry.notes,
        updatedAt: now
      };
      const record = { ...entry, byRound, history: history.slice(-30) };
      state.scoresStore.scores[asset.id] = record;
      state.scoresStore.updatedAt = now;
      state.clientModifiedIds.add(asset.id);
      persistClientLocalScore(asset.id, record);
      state.ticketsStore = rebuildTicketsClientSide(state.scoresStore);

      renderAll();
      showToast(
        score >= gate
          ? `已缓存在浏览器：${asset.name} (${score} 分) — 通过 ✓，完成后可点击顶部导出评审意见`
          : `已缓存在浏览器：${asset.name} (${score} 分) — 需返工，可点击顶部导出评审意见发回团队`,
        score >= gate ? 'success' : 'error'
      );
      return;
    }

    try {
      const res = await fetch('./api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || '保存失败');

      state.scoresStore = data.scores;
      const tRes = await fetch('./api/tickets');
      state.ticketsStore = await tRes.json();

      // Re-render all badges (instantly clears asset red badge & updates stage tab red badge!)
      renderAll();

      if (score >= getGateThreshold()) {
        showToast(`已保存：${asset.name} (${score} 分) — 通过门禁 ✓`, 'success');
      } else {
        showToast(`已保存：${asset.name} (${score} 分) — 已生成返工指令工单`, 'error');
      }
    } catch (err) {
      showToast('保存打分失败: ' + err.message, 'error');
    }
  }

  // =========================================================
  // PM DOCS WORKSPACE
  // =========================================================
  function renderPmDocs() {
    const docs = (state.manifest && state.manifest.pmDocs) || [];
    const listEl = $('pmDocList');
    if (!docs.length) {
      listEl.innerHTML = `<div class="hint" style="padding:16px;">G:\\WineClub_V1\\PM 目录下暂无文档。<br/>PM Agent 输出文档后点击「刷新扫描」即可查看。</div>`;
      return;
    }

    listEl.innerHTML = docs
      .map(
        (d) => `
        <div class="pm-doc-item ${d.path === state.selectedPmPath ? 'active' : ''}" data-pm-path="${esc(d.path)}">
          <div style="font-weight:600;font-size:12.5px;">${esc(d.title)}</div>
          <div class="hint" style="margin-top:3px;font-family:var(--font-mono);font-size:10.5px;">
            ${esc(d.ext.toUpperCase())} · ${formatBytes(d.sizeBytes)}
          </div>
        </div>
      `
      )
      .join('');

    listEl.querySelectorAll('.pm-doc-item').forEach((el) => {
      el.addEventListener('click', () => openPmDoc(el.dataset.pmPath));
    });
  }

  async function openPmDoc(relPath) {
    state.selectedPmPath = relPath;
    renderPmDocs();
    const docs = state.manifest?.pmDocs || [];
    const doc = docs.find((d) => d.path === relPath);
    const viewer = $('pmViewer');
    if (!doc) return;

    if (doc.mediaType === 'image') {
      viewer.innerHTML = `<div class="pm-doc-content"><h3>${esc(doc.title)}</h3><img src="${mediaUrl(doc.path)}" style="max-width:100%;border-radius:6px;" /></div>`;
      return;
    }
    if (doc.ext === 'pdf') {
      viewer.innerHTML = `<div class="pm-doc-content"><div style="display:flex;justify-content:space-between;margin-bottom:12px;"><h3>${esc(doc.title)}</h3><a class="btn btn-sm btn-primary" href="${mediaUrl(doc.path)}" target="_blank">新窗口打开 PDF</a></div><iframe src="${mediaUrl(doc.path)}" style="width:100%;height:72vh;border:1px solid var(--border-subtle);border-radius:6px;"></iframe></div>`;
      return;
    }

    try {
      let textContent = '';
      if (state.staticMode) {
        const res = await fetch(mediaUrl(doc.path), { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        textContent = await res.text();
      } else {
        const res = await fetch(`./api/doc?path=${encodeURIComponent(doc.path)}`);
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        textContent = data.content;
      }
      viewer.innerHTML = `
        <div class="pm-doc-content">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--border-subtle);">
            <div>
              <h3 style="margin:0;">${esc(doc.title)}</h3>
              <span class="hint">${esc(doc.path)}</span>
            </div>
            <a class="btn btn-sm btn-ghost" href="${mediaUrl(doc.path)}" target="_blank">下载 / 原始文件</a>
          </div>
          <pre class="pm-doc-pre">${esc(textContent)}</pre>
        </div>
      `;
    } catch (err) {
      viewer.innerHTML = `<div class="pm-doc-content"><p style="color:var(--red)">无法预览该文件：${esc(err.message)}</p></div>`;
    }
  }

  // =========================================================
  // FULLSCREEN LIGHTBOX
  // =========================================================
  function openLightbox() {
    const asset = getSelectedAsset();
    const round = getSelectedRound(asset);
    if (!asset || !round) return;
    if (state.viewMode === 'model3d') {
      // Fullscreen the 3D container natively
      const el = $('media3D');
      if (el.requestFullscreen) el.requestFullscreen();
      return;
    }
    state.lightboxOpen = true;
    state.lightboxMode = round.mediaType === 'video' ? 'single' : state.viewMode;
    $('lightboxModal').classList.remove('hidden');
    renderLightbox();
  }

  function closeLightbox() {
    state.lightboxOpen = false;
    $('lightboxModal').classList.add('hidden');
    $('lbStage').innerHTML = '';
  }

  function renderLightbox() {
    const asset = getSelectedAsset();
    const round = getSelectedRound(asset);
    if (!asset || !round) return;

    $('lbStagePill').textContent = asset.stage;
    $('lbTitle').textContent = `${asset.name} — ${round.label || 'Round ' + round.round}`;
    $('lbRes').textContent =
      round.width && round.height ? `${round.width} × ${round.height} px` : round.mediaType.toUpperCase();

    const cmpOpts = getCompareOptions(asset, state.selectedRoundIdx);
    const lbSel = $('lbCompareSelect');
    lbSel.innerHTML = cmpOpts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
    lbSel.value = state.compareSource;
    lbSel.style.display = state.lightboxMode === 'single' || round.mediaType === 'video' ? 'none' : 'inline-block';

    document.querySelectorAll('[data-lb-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.lbMode === state.lightboxMode);
      b.style.display = round.mediaType === 'video' ? 'none' : 'inline-flex';
    });

    const stage = $('lbStage');
    stage.style.background = state.darkroomBg;
    const curUrl = mediaUrl(round.path);

    if (round.mediaType === 'video') {
      stage.innerHTML = `<video src="${curUrl}" controls autoplay style="max-width:96%;max-height:94%;background:#000;"></video>`;
      return;
    }

    if (state.lightboxMode === 'single') {
      stage.innerHTML = `<div class="media-single" id="lbSingleWrap"><img id="lbSingleImg" src="${curUrl}" draggable="false" /></div>`;
      attachZoomPan($('lbSingleWrap'), $('lbSingleImg'));
    } else if (state.lightboxMode === 'curtain') {
      const cmp = resolveCompareMedia(asset, state.selectedRoundIdx);
      stage.innerHTML = `
        <div class="media-curtain">
          <div class="curtain-stage" id="lbCurtainStage">
            <img class="curtain-img curtain-after" src="${curUrl}" draggable="false" />
            <div class="curtain-before-wrap" id="lbCurtainWrap" style="clip-path:inset(0 ${100 - state.curtainPos}% 0 0)">
              <img class="curtain-img curtain-before" src="${cmp.path ? mediaUrl(cmp.path) : curUrl}" draggable="false" />
            </div>
            <div class="curtain-divider" id="lbCurtainDivider" style="left:${state.curtainPos}%">
              <div class="curtain-handle">⇄</div>
            </div>
            <div class="curtain-label label-left">BEFORE · ${esc(cmp.label)}</div>
            <div class="curtain-label label-right">AFTER · ${esc(round.label || 'Round ' + round.round)}</div>
          </div>
        </div>
      `;
      bindCurtainDrag($('lbCurtainStage'), $('lbCurtainWrap'), $('lbCurtainDivider'));
    } else {
      const cmp = resolveCompareMedia(asset, state.selectedRoundIdx);
      stage.innerHTML = `
        <div class="media-side">
          <div class="side-pane">
            <div class="side-label">对比基准 · ${esc(cmp.label)}</div>
            <div class="side-img-wrap"><img src="${cmp.path ? mediaUrl(cmp.path) : curUrl}" draggable="false" /></div>
          </div>
          <div class="side-pane">
            <div class="side-label">当前审片 · ${esc(round.label || 'Round ' + round.round)}</div>
            <div class="side-img-wrap"><img src="${curUrl}" draggable="false" /></div>
          </div>
        </div>
      `;
    }
  }

  function attachZoomPan(wrap, img) {
    let z = 1, px = 0, py = 0, dragging = false, sx = 0, sy = 0;
    const apply = () => {
      img.style.transform = `translate(${px}px, ${py}px) scale(${z})`;
    };
    wrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      z = Math.max(0.25, Math.min(6, z * factor));
      apply();
    }, { passive: false });
    wrap.addEventListener('mousedown', (e) => {
      dragging = true;
      sx = e.clientX - px;
      sy = e.clientY - py;
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      px = e.clientX - sx;
      py = e.clientY - sy;
      apply();
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    $('lbZoomFit').onclick = () => {
      wrap.classList.remove('native-mode');
      z = 1; px = 0; py = 0;
      apply();
    };
    $('lbZoom100').onclick = () => {
      wrap.classList.add('native-mode');
      z = 1; px = 0; py = 0;
      apply();
    };
  }

  function bindCurtainDrag(stageEl, wrapEl, dividerEl) {
    let active = false;
    const move = (clientX) => {
      const rect = stageEl.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      updateCurtainUI(stageEl, wrapEl, dividerEl, pct);
    };
    stageEl.addEventListener('mousedown', (e) => {
      active = true;
      move(e.clientX);
    });
    window.addEventListener('mousemove', (e) => {
      if (active) move(e.clientX);
    });
    window.addEventListener('mouseup', () => { active = false; });
    stageEl.addEventListener('touchstart', (e) => {
      active = true;
      if (e.touches[0]) move(e.touches[0].clientX);
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (active && e.touches[0]) move(e.touches[0].clientX);
    }, { passive: true });
    window.addEventListener('touchend', () => { active = false; });
  }

  // =========================================================
  // TAB SWITCHING & MASTER RENDER
  // =========================================================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.stage-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    $('view-OVERVIEW').classList.toggle('active', tabName === 'OVERVIEW');
    $('view-PM').classList.toggle('active', tabName === 'PM');
    $('view-STAGE').classList.toggle('active', STAGES.includes(tabName));

    if (!STAGES.includes(tabName) && window.WineClub3DViewer) {
      window.WineClub3DViewer.setActive(false);
    }

    if (tabName === 'OVERVIEW') {
      renderOverview();
    } else if (tabName === 'PM') {
      renderPmDocs();
    } else {
      populateCategoryFilter();
      renderAssetList();
      renderViewer();
      renderInspector();
    }
  }

  function renderAll() {
    renderBadges();
    if (state.activeTab === 'OVERVIEW') {
      renderOverview();
    } else if (state.activeTab === 'PM') {
      renderPmDocs();
    } else {
      populateCategoryFilter();
      renderAssetList();
      renderViewer();
      renderInspector();
    }
  }

  // =========================================================
  // EVENT BINDINGS
  // =========================================================
  function bindEvents() {
    // Stage tabs
    document.querySelectorAll('.stage-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Auto-scan toggle & dismiss update banner
    $('btnToggleAutoScan').addEventListener('click', () => {
      state.autoScanEnabled = !state.autoScanEnabled;
      updateCountdownUI();
      showToast(state.autoScanEnabled ? '已开启每 10 分钟自动刷新扫描' : '已暂停自动刷新扫描');
    });
    $('btnDismissBanner').addEventListener('click', () => {
      $('updateBanner').classList.add('hidden');
    });

    // Topbar actions
    $('btnScan').addEventListener('click', () => triggerScan({ silentAuto: false }));
    $('btnNasSync').addEventListener('click', triggerNasSync);
    $('btnExportClientFeedback')?.addEventListener('click', exportClientFeedbackJson);

    $('btnExportTickets').addEventListener('click', () => {
      $('ticketsModalCode').textContent = JSON.stringify(state.ticketsStore, null, 2);
      $('ticketsModal').classList.remove('hidden');
    });
    $('btnCloseTicketsModal').addEventListener('click', () => {
      $('ticketsModal').classList.add('hidden');
    });
    $('btnCopyModalTickets').addEventListener('click', () => {
      copyText(JSON.stringify(state.ticketsStore, null, 2), '已复制全部返工工单 JSON');
    });
    $('btnDownloadTicketsJson').addEventListener('click', () => {
      downloadJson('WineClub_V1_revision_tickets.json', state.ticketsStore);
    });
    $('btnCopyAllTickets').addEventListener('click', () => {
      copyText(JSON.stringify(state.ticketsStore, null, 2), '已复制全部返工工单 JSON');
    });
    $('btnExportScores').addEventListener('click', () => {
      downloadJson('WineClub_V1_scores_report.json', {
        exportedAt: new Date().toISOString(),
        project: 'WineClub_V1',
        scores: state.scoresStore,
        tickets: state.ticketsStore
      });
      showToast('已导出全量评分报表 JSON', 'success');
    });

    // Filters
    $('assetSearch').addEventListener('input', renderAssetList);
    $('categoryFilter').addEventListener('change', renderAssetList);
    $('statusFilter').addEventListener('change', renderAssetList);

    // View mode switching (Single / Curtain / Side / 3D Interactive)
    document.querySelectorAll('#viewModeGroup [data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.mode;
        renderViewer();
      });
    });

    // Three.js 3 Display Mode Buttons: 灰模 / 带网格的灰模 / 带材质的效果
    document.querySelectorAll('[data-3d-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode3d = btn.dataset['3dMode'];
        document.querySelectorAll('[data-3d-mode]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        if (window.WineClub3DViewer) {
          window.WineClub3DViewer.applyDisplayMode(state.mode3d);
        }
      });
    });

    // Three.js Helper Controls
    $('btn3dResetCam').addEventListener('click', () => {
      if (window.WineClub3DViewer) window.WineClub3DViewer.resetCamera();
    });
    $('btn3dAutoRotate').addEventListener('click', () => {
      state.autoRotate3d = !state.autoRotate3d;
      $('btn3dAutoRotate').classList.toggle('active', state.autoRotate3d);
      if (window.WineClub3DViewer) window.WineClub3DViewer.setAutoRotate(state.autoRotate3d);
    });
    $('btn3dToggleGrid').addEventListener('click', () => {
      state.showGrid3d = !state.showGrid3d;
      $('btn3dToggleGrid').classList.toggle('active', state.showGrid3d);
      if (window.WineClub3DViewer) window.WineClub3DViewer.setShowGrid(state.showGrid3d);
    });

    $('compareTargetSelect').addEventListener('change', (e) => {
      state.compareSource = e.target.value;
      renderViewer();
    });

    // Darkroom backdrop swatches (applies to both 2D & 3D canvas!)
    document.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.darkroomBg = btn.dataset.bg;
        document.querySelectorAll('.swatch-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $('canvasViewport').style.background = state.darkroomBg;
        if (window.WineClub3DViewer) {
          window.WineClub3DViewer.setBackground(state.darkroomBg);
        }
      });
    });

    // Inline zoom & pan
    $('btnZoomIn').addEventListener('click', () => {
      state.zoom = Math.min(5, state.zoom * 1.25);
      applyZoomPan();
    });
    $('btnZoomOut').addEventListener('click', () => {
      state.zoom = Math.max(0.25, state.zoom * 0.8);
      applyZoomPan();
    });
    $('btnZoomNative').addEventListener('click', () => {
      state.nativeZoom = true;
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      applyZoomPan();
    });
    $('btnZoomFit').addEventListener('click', resetZoomPan);

    const singleWrap = $('mediaSingle');
    let isPanning = false, startX = 0, startY = 0;
    singleWrap.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.zoom = Math.max(0.25, Math.min(5, state.zoom * (e.deltaY < 0 ? 1.15 : 0.87)));
      applyZoomPan();
    }, { passive: false });
    singleWrap.addEventListener('mousedown', (e) => {
      isPanning = true;
      startX = e.clientX - state.panX;
      startY = e.clientY - state.panY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!isPanning) return;
      state.panX = e.clientX - startX;
      state.panY = e.clientY - startY;
      applyZoomPan();
    });
    window.addEventListener('mouseup', () => { isPanning = false; });

    // Inline Curtain Drag
    bindCurtainDrag($('curtainStage'), $('curtainBeforeWrap'), $('curtainDivider'));

    // Video Pro Controls
    const vid = $('reviewVideo');
    $('btnFrameBack').addEventListener('click', () => {
      vid.pause();
      vid.currentTime = Math.max(0, vid.currentTime - 1 / 24);
    });
    $('btnFrameFwd').addEventListener('click', () => {
      vid.pause();
      vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + 1 / 24);
    });
    $('btnVideoLoop').addEventListener('click', () => {
      vid.loop = !vid.loop;
      $('btnVideoLoop').textContent = `循环: ${vid.loop ? '开' : '关'}`;
      $('btnVideoLoop').classList.toggle('active', vid.loop);
    });
    $('videoSpeedSelect').addEventListener('change', (e) => {
      vid.playbackRate = Number(e.target.value);
    });
    const updateVidReadout = () => {
      const resStr = vid.videoWidth ? `${vid.videoWidth}×${vid.videoHeight}` : '1080p';
      $('videoReadout').textContent = `${formatTimecode(vid.currentTime)} / ${formatTimecode(vid.duration)} · ${resStr}`;
      if (vid.videoWidth) {
        $('curResolutionChip').textContent = `${vid.videoWidth} × ${vid.videoHeight} px`;
      }
    };
    vid.addEventListener('timeupdate', updateVidReadout);
    vid.addEventListener('loadedmetadata', updateVidReadout);

    // Inspector Tabs
    document.querySelectorAll('.inspector-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.inspector-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.inspector-body').forEach((b) =>
          b.classList.toggle('active', b.id === `itab-${tab.dataset.itab}`)
        );
      });
    });

    // Score slider & input sync
    const syncScore = (val) => {
      const v = Math.max(0, Math.min(100, Number(val) || 0));
      $('scoreSlider').value = v;
      $('scoreNumber').value = v;
      updateLiveGatePreview(v, getSelectedAsset(), getSelectedRound(getSelectedAsset()));
    };
    $('scoreSlider').addEventListener('input', (e) => syncScore(e.target.value));
    $('scoreNumber').addEventListener('input', (e) => syncScore(e.target.value));
    $('reviewNotes').addEventListener('input', () => {
      const score = Number($('scoreNumber').value);
      if (score < getGateThreshold()) {
        updateLiveGatePreview(score, getSelectedAsset(), getSelectedRound(getSelectedAsset()));
      }
    });

    document.querySelectorAll('.quick-scores .chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => syncScore(btn.dataset.score));
    });

    $('defectTags').querySelectorAll('.tag-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.tag;
        if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
        else state.selectedTags.add(tag);
        btn.classList.toggle('active', state.selectedTags.has(tag));
        const score = Number($('scoreNumber').value);
        if (score < getGateThreshold()) {
          updateLiveGatePreview(score, getSelectedAsset(), getSelectedRound(getSelectedAsset()));
        }
      });
    });

    $('btnSaveScore').addEventListener('click', saveCurrentScore);

    $('btnCopyRevisionJson').addEventListener('click', () => {
      const text = $('revisionJsonPreview').textContent;
      if (text) copyText(text, '已复制结构化返工指令 JSON');
    });

    $('btnCopyDispatchPrompt').addEventListener('click', () => {
      const asset = getSelectedAsset();
      const round = getSelectedRound(asset);
      if (!asset || !round) return;
      const tk = buildClientTicketPreview(asset, round, Number($('scoreNumber').value));
      copyText(tk.dispatchPrompt, `已复制派发给 ${tk.targetAgent} 的返工指令`);
    });

    // Lightbox controls
    $('btnFullscreenLightbox').addEventListener('click', openLightbox);
    $('lbClose').addEventListener('click', closeLightbox);
    document.querySelectorAll('[data-lb-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.lightboxMode = btn.dataset.lbMode;
        renderLightbox();
      });
    });
    $('lbCompareSelect').addEventListener('change', (e) => {
      state.compareSource = e.target.value;
      renderLightbox();
    });
    $('lbPrevRound').addEventListener('click', () => stepRound(-1));
    $('lbNextRound').addEventListener('click', () => stepRound(1));

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (state.lightboxOpen) closeLightbox();
        $('ticketsModal').classList.add('hidden');
      } else if (e.key === 'f' || e.key === 'F') {
        if (STAGES.includes(state.activeTab)) {
          if (state.lightboxOpen) closeLightbox();
          else openLightbox();
        }
      } else if (e.key === 'ArrowLeft') {
        stepRound(-1);
      } else if (e.key === 'ArrowRight') {
        stepRound(1);
      } else if (e.key === '0') {
        resetZoomPan();
      } else if (e.key === '1') {
        state.nativeZoom = true;
        state.zoom = 1;
        applyZoomPan();
      }
    });
  }

  function stepRound(delta) {
    const asset = getSelectedAsset();
    if (!asset || !asset.rounds || asset.rounds.length <= 1) return;
    const next = Math.max(0, Math.min(asset.rounds.length - 1, state.selectedRoundIdx + delta));
    if (next !== state.selectedRoundIdx) {
      state.selectedRoundIdx = next;
      if (state.viewMode === 'model3d') state.viewMode = 'single';
      resetZoomPan();
      renderViewer();
      renderInspector();
      if (state.lightboxOpen) renderLightbox();
    }
  }

  // Boot
  bindEvents();
  fetchAllData();
  startAutoScanTicker();
})();
