document.addEventListener('DOMContentLoaded', async () => {
    const DRAFT_KEY = 'serviceObservationDraft_v1';

    // DOM 元素
    const storageStatusBanner = document.getElementById('storageStatusBanner');
    const storageStatusText = document.getElementById('storageStatusText');
    const tabFormBtn = document.getElementById('tabFormBtn');
    const tabListBtn = document.getElementById('tabListBtn');
    const formTabPanel = document.getElementById('formTabPanel');
    const listTabPanel = document.getElementById('listTabPanel');
    const obsCountBadge = document.getElementById('obsCountBadge');

    const editModeBanner = document.getElementById('editModeBanner');
    const editModeText = document.getElementById('editModeText');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    const formEl = document.getElementById('observationForm');
    const obsTargetInput = document.getElementById('obsTarget');
    const targetSuggestions = document.getElementById('targetSuggestions');
    const obsRecorderInput = document.getElementById('obsRecorder');
    const periodStartInput = document.getElementById('periodStart');
    const periodEndInput = document.getElementById('periodEnd');
    const unitNameInput = document.getElementById('unitName');
    const privacyNoteInput = document.getElementById('privacyNote');
    const manualAbcIndexInput = document.getElementById('manualAbcIndex');
    const healthContextInput = document.getElementById('healthContext');
    const summaryAnalysisInput = document.getElementById('summaryAnalysis');
    const longTermStrategyInput = document.getElementById('longTermStrategy');
    const socialWorkerNameInput = document.getElementById('socialWorkerName');
    const directorNameInput = document.getElementById('directorName');

    const syncPreviewContainer = document.getElementById('syncPreviewContainer');
    const resyncBtn = document.getElementById('resyncBtn');
    const dailyItemsList = document.getElementById('dailyItemsList');
    const addDailyBtn = document.getElementById('addDailyBtn');
    const peerItemsList = document.getElementById('peerItemsList');
    const addPeerBtn = document.getElementById('addPeerBtn');

    const loadSampleBtn = document.getElementById('loadSampleBtn');
    const resetFormBtn = document.getElementById('resetFormBtn');
    const saveObsBtn = document.getElementById('saveObsBtn');
    const previewCurrentBtn = document.getElementById('previewCurrentBtn');

    const obsSearchInput = document.getElementById('obsSearchInput');
    const obsTableBody = document.getElementById('obsTableBody');
    const obsEmptyMessage = document.getElementById('obsEmptyMessage');

    const printModal = document.getElementById('printModal');
    const printSheetArea = document.getElementById('printSheetArea');
    const doPrintBtn = document.getElementById('doPrintBtn');
    const closePrintModalBtn = document.getElementById('closePrintModalBtn');

    const abcDetailModal = document.getElementById('abcDetailModal');
    const abcDetailBody = document.getElementById('abcDetailBody');
    const closeAbcDetailBtn = document.getElementById('closeAbcDetailBtn');

    // 狀態資料
    let comprehensiveRecords = [];
    let observationRecords = [];
    let editingRecordId = null;
    let currentSyncSnapshot = null;

    const DAILY_DOMAINS = [
        '作業參與',
        '清潔／責任分工',
        '書寫／認知學習',
        '班會／團體參與',
        '生活自理',
        '物品與個人界線',
        '其他'
    ];

    const DAILY_TAGS = [
        '優勢維持',
        '進步亮點',
        '需日常引導',
        '身心前兆'
    ];

    const PEER_RELATIONS = [
        '正向連結',
        '界線磨合',
        '需引導協助'
    ];

    const NOTIFY_OPTIONS = [
        '已告知社工',
        '已告知主任',
        '已聯繫家屬',
        '已在情緒表通報',
        '不需通報'
    ];

    const escapeHtml = (str) => {
        if (str == null) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    };

    const formatIsoDate = (dateObj) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const formatRocDateWithWeekday = (isoStr) => {
        if (!isoStr) return '—';
        const parts = isoStr.split('-').map(Number);
        if (parts.length !== 3 || parts.some(isNaN)) return isoStr;
        const [y, m, d] = parts;
        const dt = new Date(y, m - 1, d);
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const rocYear = y - 1911;
        return `${rocYear}年${m}月${d}日（${weekdays[dt.getDay()]}）`;
    };

    const formatRocRange = (startIso, endIso) => {
        if (!startIso && !endIso) return '未填寫';
        if (!endIso || startIso === endIso) return formatRocDateWithWeekday(startIso);
        const sParts = startIso.split('-').map(Number);
        const eParts = endIso.split('-').map(Number);
        if (sParts.length === 3 && eParts.length === 3 && sParts[0] === eParts[0]) {
            const dtEnd = new Date(eParts[0], eParts[1] - 1, eParts[2]);
            const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
            return `${formatRocDateWithWeekday(startIso)}～${eParts[1]}月${eParts[2]}日（${weekdays[dtEnd.getDay()]}）`;
        }
        return `${formatRocDateWithWeekday(startIso)}～${formatRocDateWithWeekday(endIso)}`;
    };

    // =========================================================================
    // 儲存狀態與資料載入
    // =========================================================================
    const refreshStorageBanner = async () => {
        if (typeof AppStorage === 'undefined') return;
        const info = await AppStorage.getStatusSummary();
        if (info.isUnlimited) {
            storageStatusBanner.classList.remove('warning');
            storageStatusText.innerHTML = `✅ <strong>${escapeHtml(info.label)}</strong>｜綜合紀錄 <strong>${info.comprehensiveCount}</strong> 筆、服務觀察 <strong>${info.serviceObservationCount}</strong> 筆、評估表 <strong>${info.assessmentCount}</strong> 筆`;
        } else {
            const nearFull = info.localStorage.percent >= 80;
            storageStatusBanner.classList.toggle('warning', nearFull);
            storageStatusText.innerHTML = `${nearFull ? '⚠️' : '💾'} <strong>${escapeHtml(info.label)}</strong>｜服務觀察 <strong>${info.serviceObservationCount}</strong> 筆｜${escapeHtml(info.capacityText)}`;
        }
    };

    const refreshTargetSuggestions = () => {
        const names = new Set();
        comprehensiveRecords.forEach(r => {
            if (r.serviceTarget && r.serviceTarget.trim()) names.add(r.serviceTarget.trim());
        });
        observationRecords.forEach(r => {
            if (r.serviceTarget && r.serviceTarget.trim()) names.add(r.serviceTarget.trim());
        });
        targetSuggestions.innerHTML = Array.from(names)
            .sort((a, b) => a.localeCompare(b, 'zh-Hant'))
            .map(name => `<option value="${escapeHtml(name)}"></option>`)
            .join('');
    };

    const loadAllData = async () => {
        comprehensiveRecords = await AppStorage.getComprehensiveRecords();
        observationRecords = await AppStorage.getServiceObservationRecords();
        obsCountBadge.textContent = observationRecords.length;
        refreshTargetSuggestions();
        renderRecordsTable();
        await refreshStorageBanner();
    };

    // =========================================================================
    // 分頁切換
    // =========================================================================
    const switchTab = (tabName) => {
        const isForm = tabName === 'form';
        tabFormBtn.classList.toggle('active', isForm);
        tabListBtn.classList.toggle('active', !isForm);
        formTabPanel.style.display = isForm ? 'block' : 'none';
        listTabPanel.style.display = isForm ? 'none' : 'block';
    };

    tabFormBtn.addEventListener('click', () => switchTab('form'));
    tabListBtn.addEventListener('click', () => switchTab('list'));

    // =========================================================================
    // 快速日期區間設定
    // =========================================================================
    const setQuickRange = (type) => {
        const now = new Date();
        const day = now.getDay(); // 0=日..6=六
        const diffToMon = day === 0 ? -6 : 1 - day;
        let start = new Date(now);
        let end = new Date(now);

        if (type === 'thisWeek') {
            start.setDate(now.getDate() + diffToMon);
            end = new Date(start);
            end.setDate(start.getDate() + 4);
        } else if (type === 'lastWeek') {
            start.setDate(now.getDate() + diffToMon - 7);
            end = new Date(start);
            end.setDate(start.getDate() + 4);
        } else if (type === 'last14') {
            start.setDate(now.getDate() - 13);
            end = now;
        } else if (type === 'thisMonth') {
            start = new Date(now.getFullYear(), now.getMonth(), 1);
            end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        }

        periodStartInput.value = formatIsoDate(start);
        periodEndInput.value = formatIsoDate(end);
        updateEmotionSync();
        saveDraft();
    };

    document.querySelectorAll('.quick-chip').forEach(btn => {
        btn.addEventListener('click', () => setQuickRange(btn.dataset.range));
    });

    // =========================================================================
    // 情緒行為資料庫自動連動邏輯（核心零重複機制）
    // =========================================================================
    const buildSyncSummary = (targetName, startIso, endIso) => {
        const cleanTarget = (targetName || '').trim();
        if (!cleanTarget) {
            return {
                matchedCount: 0,
                emotionCounts: {},
                workSummary: { participate: 0, partial: 0, none: 0 },
                abcEvents: [],
                notesRef: [],
                syncedAt: new Date().toLocaleString()
            };
        }

        const matched = comprehensiveRecords
            .filter(r => {
                const nameMatch = (r.serviceTarget || '').trim() === cleanTarget;
                if (!nameMatch) return false;
                if (startIso && r.date && r.date < startIso) return false;
                if (endIso && r.date && r.date > endIso) return false;
                return true;
            })
            .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        const emotionCounts = {};
        const workSummary = { participate: 0, partial: 0, none: 0 };
        const abcEvents = [];
        const notesRef = [];

        matched.forEach(r => {
            if (r.emotion) {
                emotionCounts[r.emotion] = (emotionCounts[r.emotion] || 0) + 1;
            }
            [r.morningPart, r.afternoonPart].forEach(p => {
                if (p === '參與') workSummary.participate++;
                else if (p === '部分') workSummary.partial++;
                else if (p === '完全不參與') workSummary.none++;
            });

            if (r.hasAbc && r.abcData) {
                const a = r.abcData;
                abcEvents.push({
                    recordId: String(r.id),
                    date: r.date || '',
                    time: a.abcTime || r.timeSlot || '',
                    location: r.location || '',
                    categories: Array.isArray(a.behaviorCategory) ? a.behaviorCategory : [],
                    intensity: a.intensity || '',
                    antecedent: a.antecedentDesc || '',
                    behavior: a.behaviorDesc || '',
                    result: a.result || ''
                });
            }

            if ((r.todayNote && r.todayNote.trim()) || (r.tomorrowNote && r.tomorrowNote.trim())) {
                notesRef.push({
                    date: r.date || '',
                    timeSlot: r.timeSlot || '',
                    todayNote: (r.todayNote || '').trim(),
                    tomorrowNote: (r.tomorrowNote || '').trim()
                });
            }
        });

        return {
            matchedCount: matched.length,
            emotionCounts,
            workSummary,
            abcEvents,
            notesRef,
            syncedAt: new Date().toLocaleString()
        };
    };

    const renderSyncPreview = (snapshot, targetName) => {
        if (!targetName || !targetName.trim()) {
            syncPreviewContainer.innerHTML = `<div style="color: var(--text-muted); font-size: 0.92rem;">請先輸入「服務使用者姓名」與「紀錄期間」，系統將自動抓出同期情緒統計與 ABC 事件索引。</div>`;
            return;
        }

        const emotionText = Object.keys(snapshot.emotionCounts).length
            ? Object.entries(snapshot.emotionCounts).map(([k, v]) => `${k} ${v}次`).join('、')
            : '無紀錄';

        const ws = snapshot.workSummary;
        const workTotal = ws.participate + ws.partial + ws.none;
        const workText = workTotal > 0
            ? `參與 ${ws.participate} / 部分 ${ws.partial} / 不參與 ${ws.none}`
            : '無時段評等紀錄';

        let abcHtml = '';
        if (snapshot.abcEvents.length > 0) {
            abcHtml = `
                <div style="font-weight: 700; color: #9e2a2b; font-size: 0.92rem; margin-top: 6px;">
                    ⚠️ 本期重大行為 ABC 事件索引（共 ${snapshot.abcEvents.length} 筆，細節保留於情緒行為紀錄庫，不需重寫）：
                </div>
                <div class="abc-index-list">
                    ${snapshot.abcEvents.map(ev => {
                        const catText = ev.categories.length ? `【${ev.categories.join(' / ')}】` : '';
                        const summary = [ev.behavior, ev.antecedent ? `前事：${ev.antecedent}` : ''].filter(Boolean).join('｜');
                        return `
                            <div class="abc-index-item">
                                <div style="flex: 1;">
                                    <div class="abc-index-meta">${escapeHtml(ev.date)} ${escapeHtml(ev.time)} ${escapeHtml(catText)} ${ev.intensity ? `（強度：${escapeHtml(ev.intensity)}）` : ''}</div>
                                    <div class="abc-index-desc">${escapeHtml(summary || '（詳見情緒行為紀錄庫）')}</div>
                                </div>
                                <button type="button" class="btn-small btn-outline" style="border-color: #d9534f; color: #c9302c;" onclick="openLinkedAbcDetail('${escapeHtml(ev.recordId)}')">查看原紀錄</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else {
            abcHtml = `
                <div style="padding: 9px 12px; background: white; border: 1px solid #d5ecea; border-radius: 6px; font-size: 0.9rem; color: #2b7a78;">
                    ✅ 本期情緒行為紀錄庫中 <strong>無重大行為 ABC 事件</strong>。
                </div>
            `;
        }

        let notesHtml = '';
        if (snapshot.notesRef.length > 0) {
            notesHtml = `
                <details class="note-ref-box">
                    <summary>📎 展開參考同期「每日特別紀錄／明日注意」（共 ${snapshot.notesRef.length} 筆，幫助回憶）</summary>
                    ${snapshot.notesRef.map(n => `
                        <div class="note-ref-item">
                            <strong>${escapeHtml(n.date)} ${escapeHtml(n.timeSlot)}</strong>
                            ${n.todayNote ? `<div>• 特別紀錄：${escapeHtml(n.todayNote)}</div>` : ''}
                            ${n.tomorrowNote ? `<div>• 注意事項：${escapeHtml(n.tomorrowNote)}</div>` : ''}
                        </div>
                    `).join('')}
                </details>
            `;
        }

        syncPreviewContainer.innerHTML = `
            <div class="sync-stats-grid">
                <div class="sync-stat-box">
                    <div class="sync-stat-label">同期每日情緒紀錄</div>
                    <div class="sync-stat-value">${snapshot.matchedCount} 筆</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">整體情緒分佈</div>
                    <div class="sync-stat-value" style="font-size: 0.9rem;">${escapeHtml(emotionText)}</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">作業參與度統計</div>
                    <div class="sync-stat-value" style="font-size: 0.9rem;">${escapeHtml(workText)}</div>
                </div>
                <div class="sync-stat-box">
                    <div class="sync-stat-label">連動 ABC 事件數</div>
                    <div class="sync-stat-value ${snapshot.abcEvents.length > 0 ? 'alert' : ''}">${snapshot.abcEvents.length} 筆</div>
                </div>
            </div>
            ${abcHtml}
            ${notesHtml}
        `;
    };

    const updateEmotionSync = () => {
        const targetName = obsTargetInput.value.trim();
        const startIso = periodStartInput.value;
        const endIso = periodEndInput.value;
        currentSyncSnapshot = buildSyncSummary(targetName, startIso, endIso);
        renderSyncPreview(currentSyncSnapshot, targetName);
    };

    obsTargetInput.addEventListener('input', () => { updateEmotionSync(); saveDraft(); });
    periodStartInput.addEventListener('change', () => { updateEmotionSync(); saveDraft(); });
    periodEndInput.addEventListener('change', () => { updateEmotionSync(); saveDraft(); });
    resyncBtn.addEventListener('click', async () => {
        comprehensiveRecords = await AppStorage.getComprehensiveRecords();
        refreshTargetSuggestions();
        updateEmotionSync();
    });

    window.openLinkedAbcDetail = (recordId) => {
        const r = comprehensiveRecords.find(item => String(item.id) === String(recordId));
        if (!r) {
            alert('在目前資料庫中找不到這筆原始情緒紀錄（可能已被刪除）。');
            return;
        }
        const a = r.abcData || {};
        abcDetailBody.innerHTML = `
            <div style="margin-bottom: 12px; padding: 10px 12px; background: #f8f9fa; border-radius: 6px; font-size: 0.92rem;">
                <strong>服務對象：</strong>${escapeHtml(r.serviceTarget)}　
                <strong>日期：</strong>${escapeHtml(r.date)} ${escapeHtml(r.timeSlot)}　
                <strong>地點：</strong>${escapeHtml(r.location)}　
                <strong>紀錄者：</strong>${escapeHtml(r.recorder)}
            </div>
            <div style="line-height: 1.75; font-size: 0.94rem;">
                <div><strong>行為類別：</strong>${escapeHtml((a.behaviorCategory || []).join('、') || '無')}</div>
                <div><strong>發生時間／強度／持續：</strong>${escapeHtml(a.abcTime || '-')} ／ ${escapeHtml(a.intensity || '-')} ／ ${escapeHtml(a.duration || '-')}</div>
                <div><strong>A 前事（${escapeHtml(a.antecedentType || '-')}）：</strong>${escapeHtml(a.antecedentDesc || '無')}</div>
                <div><strong>先兆：</strong>${escapeHtml(a.precursorDesc || '無')}</div>
                <div><strong>B 標的行為：</strong>${escapeHtml(a.behaviorDesc || '無')}</div>
                <div><strong>C 處理方式：</strong>${escapeHtml((a.handlingMethod || []).join('、') || '無')}</div>
                <div><strong>結果反應：</strong>${escapeHtml(a.result || '無')}</div>
                <div><strong>功能假設（獲得）：</strong>${escapeHtml((a.functionGain || []).join('、') || '無')}</div>
                <div><strong>功能假設（逃避／發洩）：</strong>${escapeHtml((a.functionEscape || []).join('、') || '無')}</div>
            </div>
        `;
        abcDetailModal.showModal();
    };

    closeAbcDetailBtn.addEventListener('click', () => abcDetailModal.close());

    // =========================================================================
    // 動態列表：日常觀察項目
    // =========================================================================
    const renumberEntries = (container, prefix) => {
        container.querySelectorAll('.entry-card').forEach((card, idx) => {
            const numEl = card.querySelector('.entry-num');
            if (numEl) numEl.textContent = `${prefix} #${idx + 1}`;
        });
    };

    const addDailyItemRow = (item = {}) => {
        const card = document.createElement('div');
        card.className = 'entry-card daily-entry';
        card.innerHTML = `
            <div class="entry-card-top">
                <span class="entry-num">日常觀察</span>
                <button type="button" class="btn-small btn-danger remove-entry-btn" style="padding: 4px 10px; font-size: 0.8rem;">移除</button>
            </div>
            <div class="entry-grid-3">
                <div>
                    <label>日期／時段</label>
                    <input type="text" class="daily-dateSlot" value="${escapeHtml(item.dateSlot || '')}" placeholder="例：11/23 上午">
                </div>
                <div>
                    <label>面向／活動</label>
                    <select class="daily-domain">
                        ${DAILY_DOMAINS.map(d => `<option value="${d}" ${item.domain === d ? 'selected' : ''}>${d}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label>觀察性質</label>
                    <select class="daily-tag">
                        ${DAILY_TAGS.map(t => `<option value="${t}" ${item.tag === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="form-group" style="margin-bottom: 10px;">
                <label>觀察到的具體事實</label>
                <textarea class="daily-fact" rows="2" placeholder="記錄客觀行為事實（如：主動要求寫聯絡簿、班會主動回應提問、確認廚房清潔情形…）">${escapeHtml(item.fact || '')}</textarea>
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>備註／即時引導（選填，穩定表現可留空）</label>
                <input type="text" class="daily-note" value="${escapeHtml(item.note || '')}" placeholder="有需要特別備註時再填寫即可...">
            </div>
        `;

        card.querySelector('.remove-entry-btn').addEventListener('click', () => {
            card.remove();
            renumberEntries(dailyItemsList, '日常觀察');
            saveDraft();
        });
        card.addEventListener('input', saveDraft);
        card.addEventListener('change', saveDraft);

        dailyItemsList.appendChild(card);
        renumberEntries(dailyItemsList, '日常觀察');
    };

    const addPeerItemRow = (item = {}) => {
        const card = document.createElement('div');
        card.className = 'entry-card peer-entry';
        card.innerHTML = `
            <div class="entry-card-top">
                <span class="entry-num">同儕互動</span>
                <button type="button" class="btn-small btn-danger remove-entry-btn" style="padding: 4px 10px; font-size: 0.8rem;">移除</button>
            </div>
            <div class="entry-grid-2">
                <div>
                    <label>互動對象（請用代號 ○）</label>
                    <input type="text" class="peer-name" value="${escapeHtml(item.peerName || '')}" placeholder="例：宇○、祐○">
                </div>
                <div>
                    <label>互動性質</label>
                    <select class="peer-relation">
                        ${PEER_RELATIONS.map(r => `<option value="${r}" ${item.relationType === r ? 'selected' : ''}>${r}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="form-group" style="margin-bottom: 10px;">
                <label>觀察到的日常互動事實</label>
                <textarea class="peer-fact" rows="2" placeholder="例：互動多為共同操作計時器、擦乳液及口語聊天...">${escapeHtml(item.fact || '')}</textarea>
            </div>
            <div class="form-group" style="margin-bottom: 0;">
                <label>日常引導／機會教育策略（選填）</label>
                <textarea class="peer-strategy" rows="2" placeholder="例：延伸發展共同興趣；或練習表達不舒服也尊重他人說話權利...">${escapeHtml(item.strategy || '')}</textarea>
            </div>
        `;

        card.querySelector('.remove-entry-btn').addEventListener('click', () => {
            card.remove();
            renumberEntries(peerItemsList, '同儕互動');
            saveDraft();
        });
        card.addEventListener('input', saveDraft);
        card.addEventListener('change', saveDraft);

        peerItemsList.appendChild(card);
        renumberEntries(peerItemsList, '同儕互動');
    };

    addDailyBtn.addEventListener('click', () => { addDailyItemRow(); saveDraft(); });
    addPeerBtn.addEventListener('click', () => { addPeerItemRow(); saveDraft(); });

    // =========================================================================
    // 表單資料收集與回填
    // =========================================================================
    const collectFormData = () => {
        const dailyItems = [];
        dailyItemsList.querySelectorAll('.daily-entry').forEach(card => {
            const dateSlot = card.querySelector('.daily-dateSlot').value.trim();
            const domain = card.querySelector('.daily-domain').value;
            const tag = card.querySelector('.daily-tag').value;
            const fact = card.querySelector('.daily-fact').value.trim();
            const note = card.querySelector('.daily-note').value.trim();
            if (dateSlot || fact || note) {
                dailyItems.push({ dateSlot, domain, tag, fact, note });
            }
        });

        const peerItems = [];
        peerItemsList.querySelectorAll('.peer-entry').forEach(card => {
            const peerName = card.querySelector('.peer-name').value.trim();
            const relationType = card.querySelector('.peer-relation').value;
            const fact = card.querySelector('.peer-fact').value.trim();
            const strategy = card.querySelector('.peer-strategy').value.trim();
            if (peerName || fact || strategy) {
                peerItems.push({ peerName, relationType, fact, strategy });
            }
        });

        const notifyStatus = Array.from(document.querySelectorAll('input[name="notifyStatus"]:checked'))
            .map(el => el.value);

        const target = obsTargetInput.value.trim();
        const start = periodStartInput.value;
        const end = periodEndInput.value;
        const syncSnap = buildSyncSummary(target, start, end);

        return {
            id: editingRecordId || Date.now(),
            serviceTarget: target,
            recorder: obsRecorderInput.value.trim(),
            periodStart: start,
            periodEnd: end,
            unitName: unitNameInput.value.trim() || '瑞翔社區日間作業所',
            privacyNote: privacyNoteInput.value.trim() || '本紀錄中其他服務使用者一律以代號（○）呈現。',
            manualAbcIndex: manualAbcIndexInput.value.trim(),
            linkedSummary: syncSnap,
            dailyItems,
            peerItems,
            healthContext: healthContextInput.value.trim(),
            summaryAnalysis: summaryAnalysisInput.value.trim(),
            longTermStrategy: longTermStrategyInput.value.trim(),
            notifyStatus,
            socialWorkerName: socialWorkerNameInput.value.trim(),
            directorName: directorNameInput.value.trim(),
            updatedAt: new Date().toLocaleString()
        };
    };

    const populateForm = (data, isEditMode = false) => {
        editingRecordId = isEditMode ? data.id : null;
        if (isEditMode) {
            editModeBanner.classList.add('active');
            editModeText.textContent = `✏️ 正在編輯既有紀錄：${data.serviceTarget || '未命名'}（${data.periodStart || ''} ～ ${data.periodEnd || ''}）`;
            saveObsBtn.textContent = '💾 更新服務觀察紀錄';
        } else {
            editModeBanner.classList.remove('active');
            saveObsBtn.textContent = '💾 儲存服務觀察紀錄';
        }

        obsTargetInput.value = data.serviceTarget || '';
        obsRecorderInput.value = data.recorder || '';
        periodStartInput.value = data.periodStart || '';
        periodEndInput.value = data.periodEnd || '';
        unitNameInput.value = data.unitName || '瑞翔社區日間作業所';
        privacyNoteInput.value = data.privacyNote || '本紀錄中其他服務使用者一律以代號（○）呈現。';
        manualAbcIndexInput.value = data.manualAbcIndex || '';
        healthContextInput.value = data.healthContext || '';
        summaryAnalysisInput.value = data.summaryAnalysis || '';
        longTermStrategyInput.value = data.longTermStrategy || '';
        socialWorkerNameInput.value = data.socialWorkerName || '';
        directorNameInput.value = data.directorName || '';

        const notifySet = new Set(data.notifyStatus || []);
        document.querySelectorAll('input[name="notifyStatus"]').forEach(cb => {
            cb.checked = notifySet.has(cb.value);
        });

        dailyItemsList.innerHTML = '';
        if (Array.isArray(data.dailyItems) && data.dailyItems.length > 0) {
            data.dailyItems.forEach(item => addDailyItemRow(item));
        } else {
            addDailyItemRow();
        }

        peerItemsList.innerHTML = '';
        if (Array.isArray(data.peerItems) && data.peerItems.length > 0) {
            data.peerItems.forEach(item => addPeerItemRow(item));
        } else {
            addPeerItemRow();
        }

        updateEmotionSync();
    };

    const resetToBlankForm = () => {
        editingRecordId = null;
        editModeBanner.classList.remove('active');
        saveObsBtn.textContent = '💾 儲存服務觀察紀錄';
        formEl.reset();
        unitNameInput.value = '瑞翔社區日間作業所';
        privacyNoteInput.value = '本紀錄中其他服務使用者一律以代號（○）呈現。';
        dailyItemsList.innerHTML = '';
        peerItemsList.innerHTML = '';
        addDailyItemRow();
        addPeerItemRow();
        setQuickRange('thisWeek');
        sessionStorage.removeItem(DRAFT_KEY);
    };

    // 草稿自動暫存
    function saveDraft() {
        if (editingRecordId) return; // 編輯既有紀錄時不覆蓋空白草稿
        try {
            const draft = collectFormData();
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        } catch (e) {}
    }

    const restoreDraftIfAny = () => {
        try {
            const raw = sessionStorage.getItem(DRAFT_KEY);
            if (!raw) return false;
            const draft = JSON.parse(raw);
            if (draft && (draft.serviceTarget || (draft.dailyItems && draft.dailyItems.length) || (draft.peerItems && draft.peerItems.length))) {
                populateForm(draft, false);
                return true;
            }
        } catch (e) {}
        return false;
    };

    formEl.addEventListener('input', saveDraft);
    formEl.addEventListener('change', saveDraft);

    cancelEditBtn.addEventListener('click', () => {
        if (confirm('確定取消編輯並回到空白表單？')) {
            resetToBlankForm();
        }
    });

    resetFormBtn.addEventListener('click', () => {
        if (confirm('確定要清空目前表單內容重新填寫嗎？')) {
            resetToBlankForm();
        }
    });

    // 套用高齊示範範本（不寫入資料庫，方便直接體驗與列印預覽）
    loadSampleBtn.addEventListener('click', () => {
        if (!confirm('將套用「高齊（115/11/23～11/24）」的零重複示範範例到表單中（尚未儲存至資料庫），方便體驗與預覽列印，是否繼續？')) {
            return;
        }
        populateForm({
            serviceTarget: '高齊',
            recorder: '',
            periodStart: '2026-11-23',
            periodEnd: '2026-11-24',
            unitName: '瑞翔社區日間作業所',
            privacyNote: '本紀錄中其他服務使用者一律以代號（○）呈現。',
            manualAbcIndex: '11/24（二）11:00 丟玩偶、碰撞同儕、威脅性言語（A/B/C 詳細紀錄與當下帶往玻璃屋處理，詳見情緒行為紀錄表）',
            dailyItems: [
                {
                    dateSlot: '11/23 上午',
                    domain: '作業參與',
                    tag: '優勢維持',
                    fact: '金紙作業能穩定參與整體作業活動。',
                    note: ''
                },
                {
                    dateSlot: '11/23 上午',
                    domain: '清潔／責任分工',
                    tag: '優勢維持',
                    fact: '支持者請高齊到廚房確認清潔情形，高齊能正確回報宇○已完成廚房地板拖拭。',
                    note: ''
                },
                {
                    dateSlot: '11/23',
                    domain: '物品與個人界線',
                    tag: '需日常引導',
                    fact: '書寫時寫到芷○的名字，發現芷○想拿紙張時，將紙張放到身後；芷○隨後從身後拿走紙張，支持者請芷○歸還。',
                    note: '引導雙方練習事前口語詢問與表達不想借的方式'
                },
                {
                    dateSlot: '11/23 下午',
                    domain: '班會／團體參與',
                    tag: '進步亮點',
                    fact: '班會能主動回應支持者的敘述與提問；今日仍能穩定主動要求書寫聯絡簿作業。',
                    note: ''
                }
            ],
            peerItems: [
                {
                    peerName: '宇○',
                    relationType: '正向連結',
                    fact: '互動多為共同操作計時器、擦乳液及口語聊天。',
                    strategy: '延伸發展共同興趣；11/24 衝突後可作為逐步修復關係的基礎。'
                },
                {
                    peerName: '祐○',
                    relationType: '界線磨合',
                    fact: '較常提醒祐○避免使用特定用語，或在祐○未照其期待回應時進行制止。',
                    strategy: '利用此情境做機會教育：練習「表達自己不舒服，也尊重他人發表意見」，例如：「我可以表達不舒服，但祐○也有說話的權利。」'
                }
            ],
            healthContext: '11/24 上午主訴身體不舒服、頭痛，煩躁感與情緒敏感度較平常明顯升高。',
            summaryAnalysis: '高齊日常作業、班會回應與聯絡簿書寫穩定度佳，且與宇○具日常正向互動基礎；11/24 之衝突與生理頭痛不適高度相關，而非長期敵意，顯示其在生理不適或人際界線受碰觸時，需更多口語替代策略。',
            longTermStrategy: '1. 人際界線：結合與祐○、芷○之日常互動，持續練習表達不舒服並尊重他人界線與發言權。\n2. 生理預警：建立頭痛或不適時主動口頭告知、先至安靜區休息之日常流程。\n3. 優勢延伸：以共同操作計時器等互動為起點，協助與宇○拓展更多正向共同興趣。',
            notifyStatus: ['已在情緒表通報']
        }, false);
        saveDraft();
    });

    // =========================================================================
    // 儲存表單
    // =========================================================================
    formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        const record = collectFormData();

        if (!record.serviceTarget) {
            alert('請填寫服務使用者姓名！');
            obsTargetInput.focus();
            return;
        }
        if (!record.periodStart || !record.periodEnd) {
            alert('請填寫完整的紀錄期間！');
            return;
        }
        if (record.periodStart > record.periodEnd) {
            alert('紀錄期間的「開始日期」不能晚於「結束日期」喔！');
            return;
        }

        const existingIdx = observationRecords.findIndex(r => String(r.id) === String(record.id));
        if (existingIdx !== -1) {
            observationRecords[existingIdx] = record;
        } else {
            observationRecords.push(record);
        }

        try {
            await AppStorage.saveServiceObservationRecords(observationRecords);
            sessionStorage.removeItem(DRAFT_KEY);
            await loadAllData();
            const actionLabel = existingIdx !== -1 ? '更新' : '儲存';
            if (confirm(`✅ 已成功${actionLabel}「${record.serviceTarget}」的服務觀察紀錄！\n\n要立即開啟正式表單預覽／列印嗎？`)) {
                openPrintPreview(record);
            }
            resetToBlankForm();
            switchTab('list');
        } catch (err) {
            alert('儲存失敗：' + (err.message || err));
        }
    });

    // =========================================================================
    // 觀察紀錄庫列表、編輯、刪除、匯出
    // =========================================================================
    const renderRecordsTable = () => {
        obsTableBody.innerHTML = '';
        const kw = (obsSearchInput.value || '').trim().toLowerCase();

        const sorted = [...observationRecords].sort((a, b) => {
            const cmp = (b.periodEnd || b.periodStart || '').localeCompare(a.periodEnd || a.periodStart || '');
            if (cmp !== 0) return cmp;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });

        const filtered = kw
            ? sorted.filter(r => {
                const text = [
                    r.serviceTarget, r.recorder, r.periodStart, r.periodEnd,
                    r.manualAbcIndex, r.summaryAnalysis, r.longTermStrategy,
                    ...(r.dailyItems || []).map(d => `${d.dateSlot} ${d.domain} ${d.fact}`),
                    ...(r.peerItems || []).map(p => `${p.peerName} ${p.fact} ${p.strategy}`)
                ].filter(Boolean).join(' ').toLowerCase();
                return text.includes(kw);
            })
            : sorted;

        if (filtered.length === 0) {
            obsEmptyMessage.textContent = kw
                ? '找不到符合搜尋條件的服務觀察紀錄。'
                : '目前尚無服務觀察紀錄。請切換至「填寫／編輯觀察紀錄」建立第一筆！';
            obsEmptyMessage.style.display = 'block';
            return;
        }
        obsEmptyMessage.style.display = 'none';

        filtered.forEach(r => {
            const tr = document.createElement('tr');
            const peerNames = (r.peerItems || []).map(p => p.peerName).filter(Boolean).join('、') || '—';
            const liveSync = buildSyncSummary(r.serviceTarget, r.periodStart, r.periodEnd);
            const abcCount = liveSync.abcEvents.length;
            const hasManualAbc = Boolean(r.manualAbcIndex && r.manualAbcIndex.trim());

            let syncBadge = `<span style="color:#666;">每日 ${liveSync.matchedCount} 筆</span>`;
            if (abcCount > 0) {
                syncBadge += `<br><span class="tag-badge tag-health">連動 ABC ${abcCount} 筆</span>`;
            } else if (hasManualAbc) {
                syncBadge += `<br><span class="tag-badge tag-guide">含事件索引</span>`;
            }

            tr.innerHTML = `
                <td>${escapeHtml(r.periodStart || '')}<br>～ ${escapeHtml(r.periodEnd || '')}</td>
                <td><strong>${escapeHtml(r.serviceTarget)}</strong></td>
                <td>${(r.dailyItems || []).length} 筆</td>
                <td>${escapeHtml(peerNames)}</td>
                <td>${syncBadge}</td>
                <td>${escapeHtml(r.recorder || '—')}</td>
                <td style="white-space: nowrap;">
                    <button type="button" class="btn-small" onclick="previewSavedRecord('${escapeHtml(String(r.id))}')">🖨️ 檢視／列印</button>
                    <button type="button" class="btn-small btn-outline" onclick="editSavedRecord('${escapeHtml(String(r.id))}')">✏️ 編輯</button>
                    <button type="button" class="btn-small btn-danger" onclick="deleteSavedRecord('${escapeHtml(String(r.id))}')">刪除</button>
                </td>
            `;
            obsTableBody.appendChild(tr);
        });
    };

    obsSearchInput.addEventListener('input', renderRecordsTable);

    window.previewSavedRecord = (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        // 預覽時同步抓最新情緒庫摘要（若情緒庫有補登也能即時看到）
        const latestSync = buildSyncSummary(rec.serviceTarget, rec.periodStart, rec.periodEnd);
        const merged = { ...rec, linkedSummary: latestSync.matchedCount > 0 ? latestSync : (rec.linkedSummary || latestSync) };
        openPrintPreview(merged);
    };

    window.editSavedRecord = (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        populateForm(rec, true);
        switchTab('form');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.deleteSavedRecord = async (id) => {
        const rec = observationRecords.find(r => String(r.id) === String(id));
        if (!rec) return;
        if (!confirm(`確定要刪除「${rec.serviceTarget}（${rec.periodStart}～${rec.periodEnd}）」的服務觀察紀錄嗎？`)) return;
        observationRecords = observationRecords.filter(r => String(r.id) !== String(id));
        await AppStorage.saveServiceObservationRecords(observationRecords);
        await loadAllData();
    };

    // =========================================================================
    // 正式 A4 表單預覽與列印
    // =========================================================================
    const openPrintPreview = (rec) => {
        const snap = rec.linkedSummary || buildSyncSummary(rec.serviceTarget, rec.periodStart, rec.periodEnd);
        const emotionEntries = Object.entries(snap.emotionCounts || {});
        const emotionSummaryText = emotionEntries.length
            ? emotionEntries.map(([k, v]) => `${k} ${v} 次`).join('、')
            : '本期無每日情緒打卡紀錄';

        const ws = snap.workSummary || { participate: 0, partial: 0, none: 0 };
        const workTotal = ws.participate + ws.partial + ws.none;
        const workSummaryText = workTotal > 0
            ? `作業參與度（共 ${workTotal} 時段）：參與 ${ws.participate} 次、部分 ${ws.partial} 次、不參與 ${ws.none} 次`
            : '';

        const abcLines = [];
        if (snap.abcEvents && snap.abcEvents.length > 0) {
            snap.abcEvents.forEach(ev => {
                const cat = ev.categories && ev.categories.length ? `【${ev.categories.join('/')}】` : '';
                abcLines.push(`• ${ev.date} ${ev.time} ${cat} ${ev.behavior || '（詳見情緒行為紀錄庫）'}${ev.intensity ? `（強度：${ev.intensity}）` : ''}`);
            });
        }
        if (rec.manualAbcIndex) {
            abcLines.push(`• ${rec.manualAbcIndex}`);
        }

        const dailyRowsHtml = (rec.dailyItems && rec.dailyItems.length > 0)
            ? rec.dailyItems.map(d => `
                <tr>
                    <td style="width: 16%;">${escapeHtml(d.dateSlot || '—')}</td>
                    <td style="width: 18%;">${escapeHtml(d.domain || '—')}</td>
                    <td style="width: 14%;">${escapeHtml(d.tag || '—')}</td>
                    <td>${escapeHtml(d.fact || '—')}${d.note ? `\n（備註：${escapeHtml(d.note)}）` : ''}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4" style="text-align: center; color: #777;">本期無特別登錄之日常觀察項目</td></tr>`;

        const peerRowsHtml = (rec.peerItems && rec.peerItems.length > 0)
            ? rec.peerItems.map(p => `
                <tr>
                    <td style="width: 14%;">${escapeHtml(p.peerName || '—')}</td>
                    <td style="width: 14%;">${escapeHtml(p.relationType || '—')}</td>
                    <td style="width: 36%;">${escapeHtml(p.fact || '—')}</td>
                    <td style="width: 36%;">${escapeHtml(p.strategy || '—')}</td>
                </tr>
            `).join('')
            : `<tr><td colspan="4" style="text-align: center; color: #777;">本期無特別登錄之同儕互動項目</td></tr>`;

        const notifySet = new Set(rec.notifyStatus || []);
        const notifyLine = NOTIFY_OPTIONS.map(opt => `${notifySet.has(opt) ? '☑' : '☐'} ${opt}`).join('　');

        const recorderSign = rec.recorder ? `${escapeHtml(rec.recorder)}` : '＿＿＿＿＿＿';
        const swSign = rec.socialWorkerName ? `${escapeHtml(rec.socialWorkerName)}` : '＿＿＿＿＿＿';
        const dirSign = rec.directorName ? `${escapeHtml(rec.directorName)}` : '＿＿＿＿＿＿';

        printSheetArea.innerHTML = `
            <div class="print-sheet">
                <div class="print-title">服務觀察紀錄｜${escapeHtml(rec.serviceTarget || '未填寫')}</div>
                <div class="print-meta">
                    <div><strong>服務使用者：</strong>${escapeHtml(rec.serviceTarget || '—')}</div>
                    <div><strong>紀錄期間：</strong>${escapeHtml(formatRocRange(rec.periodStart, rec.periodEnd))}</div>
                    <div><strong>單位：</strong>${escapeHtml(rec.unitName || '瑞翔社區日間作業所')}</div>
                </div>
                <div class="print-privacy">註：${escapeHtml(rec.privacyNote || '本紀錄中其他服務使用者一律以代號（○）呈現。')}</div>

                <div class="print-section-title">一、情緒行為資料庫期間摘要（ABC 細節留存於情緒行為紀錄表，不重複填寫）</div>
                <div class="print-sync-box">
                    <div><strong>同期每日紀錄：</strong>共 ${snap.matchedCount || 0} 筆（整體情緒：${escapeHtml(emotionSummaryText)}）${workSummaryText ? `｜${escapeHtml(workSummaryText)}` : ''}</div>
                    <div style="margin-top: 5px;">
                        <strong>重大行為 ABC 事件索引：</strong>
                        ${abcLines.length > 0
                            ? `<div style="margin-top: 3px; white-space: pre-wrap;">${escapeHtml(abcLines.join('\n'))}</div>`
                            : '☑ 本期無重大行為 ABC 事件'}
                    </div>
                </div>

                <div class="print-section-title">二、日常能力、優勢與具體觀察紀錄</div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>日期／時段</th>
                            <th>面向／活動</th>
                            <th>觀察性質</th>
                            <th>觀察到的具體事實</th>
                        </tr>
                    </thead>
                    <tbody>${dailyRowsHtml}</tbody>
                </table>

                <div class="print-section-title">三、同儕互動觀察</div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>互動對象</th>
                            <th>互動性質</th>
                            <th>觀察到的日常互動事實</th>
                            <th>日常引導／機會教育策略</th>
                        </tr>
                    </thead>
                    <tbody>${peerRowsHtml}</tbody>
                </table>

                <div class="print-section-title">四、期間綜合分析、中長期支持策略與通報聯繫</div>
                <table class="print-table">
                    <tbody>
                        ${rec.healthContext ? `<tr><th style="width: 20%;">身心／環境背景</th><td>${escapeHtml(rec.healthContext)}</td></tr>` : ''}
                        <tr>
                            <th style="width: 20%;">支持者綜合分析</th>
                            <td>${escapeHtml(rec.summaryAnalysis || '—')}</td>
                        </tr>
                        <tr>
                            <th>後續中長期策略</th>
                            <td>${escapeHtml(rec.longTermStrategy || '—')}</td>
                        </tr>
                        <tr>
                            <th>通報／聯繫</th>
                            <td>${notifyLine}</td>
                        </tr>
                    </tbody>
                </table>

                <div class="print-sign-row">
                    <div>紀錄者：${recorderSign}</div>
                    <div>社工：${swSign}</div>
                    <div>主任：${dirSign}</div>
                </div>
            </div>
        `;
        printModal.showModal();
    };

    previewCurrentBtn.addEventListener('click', () => {
        const draftRec = collectFormData();
        openPrintPreview(draftRec);
    });

    doPrintBtn.addEventListener('click', () => window.print());
    closePrintModalBtn.addEventListener('click', () => printModal.close());

    // =========================================================================
    // 匯出 CSV / 完整備份 / 還原
    // =========================================================================
    document.getElementById('exportObsCsvBtn').addEventListener('click', () => {
        if (observationRecords.length === 0) {
            alert('目前沒有服務觀察紀錄可以匯出！');
            return;
        }
        const escCsv = (val) => '"' + String(val || '').replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
        let csv = '\uFEFF紀錄期間(起),紀錄期間(迄),服務使用者,紀錄者,單位,連動ABC事件數,手動事件索引,日常觀察摘要,同儕互動摘要,身心背景,支持者綜合分析,後續中長期策略,通報聯繫\n';

        observationRecords.forEach(r => {
            const snap = buildSyncSummary(r.serviceTarget, r.periodStart, r.periodEnd);
            const dailyText = (r.dailyItems || []).map(d => `[${d.dateSlot}/${d.domain}/${d.tag}] ${d.fact}${d.note ? '(' + d.note + ')' : ''}`).join('；');
            const peerText = (r.peerItems || []).map(p => `[${p.peerName}/${p.relationType}] ${p.fact} => ${p.strategy}`).join('；');
            const row = [
                r.periodStart, r.periodEnd, r.serviceTarget, r.recorder, r.unitName,
                snap.abcEvents.length, r.manualAbcIndex, dailyText, peerText,
                r.healthContext, r.summaryAnalysis, r.longTermStrategy,
                (r.notifyStatus || []).join(';')
            ];
            csv += row.map(escCsv).join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `服務觀察紀錄_${formatIsoDate(new Date())}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('exportObsJsonBtn').addEventListener('click', async () => {
        await AppStorage.exportAllBackup();
    });

    const importInput = document.getElementById('importObsJsonInput');
    document.getElementById('importObsJsonBtn').addEventListener('click', () => {
        importInput.value = '';
        importInput.click();
    });

    importInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const res = await AppStorage.importBackup(text, false);
            await loadAllData();
            alert(
                `匯入完成！\n` +
                `• 綜合情緒紀錄：新增 ${res.addedComprehensive} 筆（共 ${res.totalComprehensive} 筆）\n` +
                `• 服務觀察紀錄：新增 ${res.addedServiceObservation} 筆（共 ${res.totalServiceObservation} 筆）\n` +
                `• 接案評估表：新增 ${res.addedAssessment} 筆（共 ${res.totalAssessment} 筆）`
            );
        } catch (err) {
            alert('匯入失敗：' + err.message);
        }
    });

    // =========================================================================
    // 初始化
    // =========================================================================
    await AppStorage.init();
    await loadAllData();

    if (!restoreDraftIfAny()) {
        addDailyItemRow();
        addPeerItemRow();
        setQuickRange('thisWeek');
    }
});
